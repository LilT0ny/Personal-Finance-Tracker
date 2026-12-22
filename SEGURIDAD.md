# Acceso a los datos

- El login es de Supabase Auth. La app no guarda ni compara contraseñas.
- Cada tabla tiene RLS: una persona solo puede ver y cambiar sus filas, aunque llame a la API directamente. Sin sesión no se lee nada.
- `usuario_id` en `localStorage` solo indica qué filas pedir. No da acceso.
- La clave publicable (`VITE_SUPABASE_ANON_KEY`) es pública por diseño. La clave `service_role` nunca va en este repositorio ni en Vercel con el prefijo `VITE_`.

Base nueva: ejecuta `supabase/schema.sql` y después `supabase/migration_v4_auth_rls.sql`. No vuelvas a ejecutar `migration_v3.sql`: abre las tablas.

"Confirm email" está apagado en Supabase, así que un registro no comprueba que el correo sea de esa persona. Para activarlo, y para tener "olvidé mi contraseña", configura antes un SMTP propio.
