import { useState, type FormEvent, type ReactNode } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Segmentos } from '../components/ui';

const MIN_PASSWORD = 8;
const VACIO = { cedula: '', nombre: '', apellido_paterno: '', apellido_materno: '', telefono: '', fecha_nacimiento: '' };

function mensaje(err: Error, registro: boolean) {
  const code = 'code' in err ? err.code : undefined;
  if (code === 'email_not_confirmed') return 'Confirma tu correo antes de entrar.';
  if (code === 'weak_password') return 'Elige una contraseña más segura.';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Demasiados intentos. Prueba de nuevo en unos minutos.';
  if (code === 'invalid_credentials') return 'Correo o contraseña incorrectos.';
  return registro
    ? 'No se pudo crear la cuenta. Si ese correo o cédula ya están registrados, entra con tu cuenta.'
    : 'No se pudo entrar. Revisa tu conexión e inténtalo de nuevo.';
}

function Campo({ texto, children }: { texto: string; children: ReactNode }) {
  return <label className="block"><span className="etiqueta">{texto}</span>{children}</label>;
}

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [modo, setModo] = useState<'entrar' | 'crear'>('entrar');
  const [paso, setPaso] = useState(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ver, setVer] = useState(false);
  const [perfil, setPerfil] = useState(VACIO);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const cambiarModo = (m: 'entrar' | 'crear') => { setModo(m); setPaso(1); setError(''); setAviso(''); };
  const poner = (k: keyof typeof VACIO) => (e: { target: { value: string } }) => setPerfil(p => ({ ...p, [k]: e.target.value }));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setAviso('');
    if (modo === 'crear' && paso === 1) return setPaso(2);

    setOcupado(true);
    try {
      if (modo === 'entrar') {
        const { error: err } = await signIn(email, password);
        if (err) setError(mensaje(err, false));
      } else {
        const datos = Object.fromEntries(Object.entries(perfil).map(([k, v]) => [k, v.trim()])) as typeof VACIO;
        const { error: err, confirmarCorreo } = await signUp(email, password, datos);
        if (err) setError(mensaje(err, true));
        else if (confirmarCorreo) {
          cambiarModo('entrar');
          setPassword('');
          setAviso('Te enviamos un correo. Confírmalo para entrar.');
        }
      }
    } finally {
      setOcupado(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Finance Tracker</h1>
      <p className="mb-8 mt-2 text-foreground-muted">Tus gastos e ingresos, en un solo lugar.</p>

      <Segmentos etiqueta="Acceso" valor={modo} onCambio={cambiarModo} opciones={[{ id: 'entrar', texto: 'Entrar' }, { id: 'crear', texto: 'Crear cuenta' }]} />

      <form onSubmit={enviar} className="tarjeta mt-4 space-y-4">
        {paso === 1 ? (
          <>
            <Campo texto="Correo">
              <input className="campo" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
            </Campo>
            <div>
              <label htmlFor="clave" className="etiqueta">Contraseña</label>
              <div className="relative">
                <input id="clave" className="campo !pr-12" type={ver ? 'text' : 'password'} required
                  minLength={modo === 'crear' ? MIN_PASSWORD : undefined}
                  autoComplete={modo === 'crear' ? 'new-password' : 'current-password'}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'} className="icono-boton absolute right-1 top-1/2 -translate-y-1/2">
                  {ver ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {modo === 'crear' && <p className="mt-1.5 text-sm text-foreground-muted">Mínimo {MIN_PASSWORD} caracteres.</p>}
            </div>
          </>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo texto="Nombre"><input className="campo" required autoComplete="given-name" value={perfil.nombre} onChange={poner('nombre')} /></Campo>
            <Campo texto="Cédula"><input className="campo" required inputMode="numeric" maxLength={13} value={perfil.cedula} onChange={poner('cedula')} /></Campo>
            <Campo texto="Apellido paterno"><input className="campo" required autoComplete="family-name" value={perfil.apellido_paterno} onChange={poner('apellido_paterno')} /></Campo>
            <Campo texto="Apellido materno (opcional)"><input className="campo" value={perfil.apellido_materno} onChange={poner('apellido_materno')} /></Campo>
            <Campo texto="Nacimiento"><input className="campo" type="date" required autoComplete="bday" value={perfil.fecha_nacimiento} onChange={poner('fecha_nacimiento')} /></Campo>
            <Campo texto="Teléfono (opcional)"><input className="campo" type="tel" autoComplete="tel" value={perfil.telefono} onChange={poner('telefono')} /></Campo>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-gasto">{error}</p>}
        {aviso && <p role="status" className="text-sm text-ingreso">{aviso}</p>}
        <div className="flex gap-2">
          {paso === 2 && <button type="button" onClick={() => { setPaso(1); setError(''); }} className="boton-suave">Atrás</button>}
          <button type="submit" disabled={ocupado} className="boton flex-1">
            {ocupado ? <Loader2 className="h-5 w-5 animate-spin" /> : modo === 'entrar' ? 'Entrar' : paso === 1 ? 'Continuar' : 'Crear cuenta'}
          </button>
        </div>
      </form>
    </main>
  );
}
