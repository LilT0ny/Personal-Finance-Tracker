-- =============================================================================
-- MIGRACIÓN v4 — Supabase Auth + RLS por dueño
--
-- Problema: la app usaba políticas abiertas (USING (true)) y un login propio en el
-- navegador. Con la clave publicable, que es pública, cualquiera podía leer y
-- modificar usuarios (cédula, correo, hash de contraseña), gastos y presupuestos.
--
-- Qué hace:
--   1. Elimina la contraseña de public.usuarios: ahora la guarda Supabase Auth.
--   2. Crea el perfil al registrarse, enlazado con auth.users.
--   3. Deja que cada persona vea y cambie solo sus filas.
--
-- Se aplicó con la base vacía: las cuentas del login anterior no se conservan.
-- Va en una transacción: si algo falla, no cambia nada.
-- =============================================================================
BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Esquema privado: la API de Supabase no lo expone. Fuera los hashes.
-- -----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS privado;
REVOKE ALL ON SCHEMA privado FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.preparar_migracion(TEXT, TEXT);
ALTER TABLE public.usuarios DROP COLUMN IF EXISTS password_hash;
ALTER TABLE public.usuarios ALTER COLUMN auth_user_id SET NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. ¿Qué fila de usuarios es la de la sesión actual?
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION privado.mi_usuario_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT id FROM public.usuarios WHERE auth_user_id = (SELECT auth.uid());
$$;
REVOKE ALL ON FUNCTION privado.mi_usuario_id() FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA privado TO authenticated;
GRANT EXECUTE ON FUNCTION privado.mi_usuario_id() TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. Al registrarse se crea el perfil. Correo y cédula repetidos los detiene UNIQUE.
--    (La versión anterior escribía en public.profiles, que no existe.)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    m JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
    INSERT INTO public.usuarios (auth_user_id, email, cedula, nombre, apellido_paterno,
                                 apellido_materno, telefono, fecha_nacimiento)
    VALUES (NEW.id, lower(NEW.email), m->>'cedula', m->>'nombre', m->>'apellido_paterno',
            NULLIF(m->>'apellido_materno', ''), NULLIF(m->>'telefono', ''),
            (m->>'fecha_nacimiento')::date);
    RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Consultaba tablas que no existen y se podía llamar sin sesión.
DROP FUNCTION IF EXISTS public.get_user_balance(UUID);

-- -----------------------------------------------------------------------------
-- 4. Quitar TODAS las políticas anteriores y cerrar el acceso sin sesión
-- -----------------------------------------------------------------------------
DO $$
DECLARE p RECORD; t TEXT;
BEGIN
    FOR p IN
        SELECT policyname, tablename FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN ('usuarios', 'categorias', 'transacciones', 'parametros_sistema',
                            'presupuestos', 'presupuesto_categorias')
    LOOP
        EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
    END LOOP;

    FOREACH t IN ARRAY ARRAY['usuarios', 'categorias', 'transacciones', 'parametros_sistema',
                             'presupuestos', 'presupuesto_categorias']
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
        IF t <> 'usuarios' THEN
            EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
        END IF;
    END LOOP;
END $$;

-- Las vistas corrían con permisos de su dueño y se saltaban RLS.
ALTER VIEW public.v_usuarios_perfil              SET (security_invoker = on);
ALTER VIEW public.v_resumen_gastos_por_categoria SET (security_invoker = on);
REVOKE ALL ON public.v_usuarios_perfil, public.v_resumen_gastos_por_categoria FROM anon, authenticated;
GRANT SELECT ON public.v_usuarios_perfil, public.v_resumen_gastos_por_categoria TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. Políticas por dueño
-- -----------------------------------------------------------------------------
-- usuarios: ver y editar el perfil propio. El correo, la cédula y el enlace con
-- auth no se cambian desde la API; el alta la hace el trigger.
GRANT SELECT ON public.usuarios TO authenticated;
GRANT UPDATE (nombre, apellido_paterno, apellido_materno, telefono, fecha_nacimiento)
    ON public.usuarios TO authenticated;

CREATE POLICY "usuarios: ver el propio" ON public.usuarios
    FOR SELECT TO authenticated USING (auth_user_id = (SELECT auth.uid()));
CREATE POLICY "usuarios: editar el propio" ON public.usuarios
    FOR UPDATE TO authenticated
    USING (auth_user_id = (SELECT auth.uid())) WITH CHECK (auth_user_id = (SELECT auth.uid()));

CREATE POLICY "categorias: solo las propias" ON public.categorias
    FOR ALL TO authenticated
    USING (usuario_id = (SELECT privado.mi_usuario_id()))
    WITH CHECK (usuario_id = (SELECT privado.mi_usuario_id()));

CREATE POLICY "parametros: solo los propios" ON public.parametros_sistema
    FOR ALL TO authenticated
    USING (usuario_id = (SELECT privado.mi_usuario_id()))
    WITH CHECK (usuario_id = (SELECT privado.mi_usuario_id()));

CREATE POLICY "presupuestos: solo los propios" ON public.presupuestos
    FOR ALL TO authenticated
    USING (usuario_id = (SELECT privado.mi_usuario_id()))
    WITH CHECK (usuario_id = (SELECT privado.mi_usuario_id()));

-- La categoría también tiene que ser propia.
CREATE POLICY "transacciones: solo las propias" ON public.transacciones
    FOR ALL TO authenticated
    USING (usuario_id = (SELECT privado.mi_usuario_id()))
    WITH CHECK (
        usuario_id = (SELECT privado.mi_usuario_id())
        AND EXISTS (SELECT 1 FROM public.categorias c
                    WHERE c.id = categoria_id AND c.usuario_id = (SELECT privado.mi_usuario_id()))
    );

CREATE POLICY "presupuesto_categorias: solo las propias" ON public.presupuesto_categorias
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.presupuestos p
                   WHERE p.id = presupuesto_id AND p.usuario_id = (SELECT privado.mi_usuario_id())))
    WITH CHECK (
        EXISTS (SELECT 1 FROM public.presupuestos p
                WHERE p.id = presupuesto_id AND p.usuario_id = (SELECT privado.mi_usuario_id()))
        AND EXISTS (SELECT 1 FROM public.categorias c
                    WHERE c.id = categoria_id AND c.usuario_id = (SELECT privado.mi_usuario_id()))
    );

COMMENT ON TABLE public.usuarios IS 'Perfil de cada usuario de Supabase Auth.';

COMMIT;
