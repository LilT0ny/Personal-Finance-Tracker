-- Facturas para el SRI: cada persona ve y guarda solo las suyas.
-- Necesita migration_v4_auth_rls.sql. Se puede ejecutar más de una vez.

CREATE TABLE IF NOT EXISTS public.facturas (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id     UUID,
    fecha          DATE NOT NULL,
    emisor         TEXT NOT NULL,
    ruc_emisor     TEXT,
    numero         TEXT,
    clave_acceso   TEXT,
    base_iva       NUMERIC(12,2) NOT NULL DEFAULT 0,
    base_0         NUMERIC(12,2) NOT NULL DEFAULT 0,
    iva            NUMERIC(12,2) NOT NULL DEFAULT 0,
    total          NUMERIC(12,2) NOT NULL,
    categoria      TEXT NOT NULL DEFAULT 'Otro' CHECK (categoria IN ('Actividad profesional','Alimentación','Salud','Educación','Vivienda','Vestimenta','Turismo','Otro')),
    a_mi_nombre    BOOLEAN NOT NULL DEFAULT FALSE,
    foto           BYTEA,
    origen         TEXT NOT NULL DEFAULT 'foto' CHECK (origen IN ('foto','correo')),
    cat_gasto      TEXT,
    transaccion_id UUID UNIQUE REFERENCES public.transacciones(id) ON DELETE SET NULL,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    eliminada_en   TIMESTAMPTZ
);

-- Si se borra una cuenta, sus facturas se van con ella y nunca pasan a otra persona.
ALTER TABLE public.facturas DROP CONSTRAINT IF EXISTS facturas_usuario_id_fkey;
ALTER TABLE public.facturas ADD CONSTRAINT facturas_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES public.usuarios(id) ON DELETE CASCADE;

ALTER TABLE public.facturas ADD COLUMN IF NOT EXISTS con_foto BOOLEAN GENERATED ALWAYS AS (foto IS NOT NULL) STORED;
ALTER TABLE public.facturas DROP CONSTRAINT IF EXISTS facturas_foto_tamano;
ALTER TABLE public.facturas ADD CONSTRAINT facturas_foto_tamano CHECK (foto IS NULL OR octet_length(foto) <= 1500000);

-- Sin repetidas, pero por persona: dos personas pueden tener la misma factura.
DROP INDEX IF EXISTS public.facturas_ruc_numero_uk;
DROP INDEX IF EXISTS public.facturas_clave_uk;
CREATE UNIQUE INDEX facturas_ruc_numero_uk ON public.facturas (usuario_id, ruc_emisor, numero) WHERE eliminada_en IS NULL AND ruc_emisor IS NOT NULL AND numero IS NOT NULL;
CREATE UNIQUE INDEX facturas_clave_uk ON public.facturas (usuario_id, clave_acceso) WHERE eliminada_en IS NULL AND clave_acceso IS NOT NULL;

ALTER TABLE public.facturas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "facturas: solo las propias" ON public.facturas;
CREATE POLICY "facturas: solo las propias" ON public.facturas
    FOR ALL TO authenticated
    USING (usuario_id = (SELECT privado.mi_usuario_id()))
    WITH CHECK (
        usuario_id = (SELECT privado.mi_usuario_id())
        AND (transaccion_id IS NULL OR EXISTS (SELECT 1 FROM public.transacciones t
             WHERE t.id = transaccion_id AND t.usuario_id = (SELECT privado.mi_usuario_id())))
    );
REVOKE ALL ON public.facturas FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.facturas TO authenticated;

-- Guarda la factura y su gasto en un solo paso. Corre con los permisos de quien la llama.
CREATE OR REPLACE FUNCTION public.guardar_factura(p JSONB) RETURNS UUID
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    yo  UUID := privado.mi_usuario_id();
    f   public.facturas;
    v   UUID := NULLIF(p->>'id','')::uuid;
    cat UUID := NULLIF(p->>'categoria_gasto_id','')::uuid;
    dia DATE := (p->>'fecha')::date;
    tot NUMERIC := ROUND((p->>'total')::numeric, 2);
    emi TEXT := LEFT(BTRIM(p->>'emisor'), 200);
BEGIN
    IF yo IS NULL THEN RAISE EXCEPTION 'Inicia sesión' USING ERRCODE = '42501'; END IF;
    IF COALESCE(emi,'') = '' OR dia IS NULL OR tot IS NULL OR tot < 0 THEN RAISE EXCEPTION 'Faltan datos de la factura' USING ERRCODE = '22023'; END IF;
    IF v IS NOT NULL THEN
        SELECT * INTO f FROM public.facturas WHERE id = v AND usuario_id = yo AND eliminada_en IS NULL FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'No existe esa factura' USING ERRCODE = 'P0002'; END IF;
    END IF;

    IF f.transaccion_id IS NOT NULL THEN
        UPDATE public.transacciones SET monto = tot, descripcion = emi, categoria_id = COALESCE(cat, categoria_id),
            fecha = CASE WHEN f.fecha = dia THEN fecha ELSE (dia + TIME '12:00') AT TIME ZONE 'America/Guayaquil' END
        WHERE id = f.transaccion_id;
    ELSIF cat IS NOT NULL AND tot > 0 THEN
        INSERT INTO public.transacciones (usuario_id, categoria_id, monto, tipo, descripcion, fecha)
        VALUES (yo, cat, tot, 'Egreso', emi, (dia + TIME '12:00') AT TIME ZONE 'America/Guayaquil')
        RETURNING id INTO f.transaccion_id;
    END IF;

    IF v IS NULL THEN
        INSERT INTO public.facturas (usuario_id, fecha, emisor, ruc_emisor, numero, clave_acceso, base_iva, base_0, iva, total, categoria, a_mi_nombre, foto, transaccion_id)
        VALUES (yo, dia, emi, NULLIF(BTRIM(p->>'ruc_emisor'),''), NULLIF(BTRIM(p->>'numero'),''), NULLIF(BTRIM(p->>'clave_acceso'),''),
            COALESCE((p->>'base_iva')::numeric,0), COALESCE((p->>'base_0')::numeric,0), COALESCE((p->>'iva')::numeric,0), tot,
            p->>'categoria', COALESCE((p->>'a_mi_nombre')::boolean,FALSE), decode(NULLIF(p->>'foto',''),'base64'), f.transaccion_id)
        RETURNING id INTO v;
    ELSE
        UPDATE public.facturas SET fecha = dia, emisor = emi, ruc_emisor = NULLIF(BTRIM(p->>'ruc_emisor'),''), numero = NULLIF(BTRIM(p->>'numero'),''),
            clave_acceso = NULLIF(BTRIM(p->>'clave_acceso'),''), base_iva = COALESCE((p->>'base_iva')::numeric,0), base_0 = COALESCE((p->>'base_0')::numeric,0),
            iva = COALESCE((p->>'iva')::numeric,0), total = tot, categoria = p->>'categoria', a_mi_nombre = COALESCE((p->>'a_mi_nombre')::boolean,FALSE),
            foto = COALESCE(decode(NULLIF(p->>'foto',''),'base64'), foto), transaccion_id = f.transaccion_id
        WHERE id = v;
    END IF;
    RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.guardar_factura(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guardar_factura(JSONB) TO authenticated;
