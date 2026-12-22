import { useEffect, useState, type FormEvent } from 'react';
import { ChevronRight, LayoutGrid, Loader2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
import { Segmentos } from '../components/ui';
import { SelectorColor } from './CategoriasPage';

const CAMPOS = [
  { id: 'nombre', texto: 'Nombre', auto: 'given-name', obligatorio: true },
  { id: 'apellido_paterno', texto: 'Apellido paterno', auto: 'family-name', obligatorio: true },
  { id: 'apellido_materno', texto: 'Apellido materno', auto: 'off', obligatorio: false },
  { id: 'telefono', texto: 'Teléfono', auto: 'tel', obligatorio: false },
  { id: 'fecha_nacimiento', texto: 'Fecha de nacimiento', auto: 'bday', obligatorio: true },
] as const;

type Perfil = Record<(typeof CAMPOS)[number]['id'], string>;

export default function ConfigPage({ onCategorias }: { onCategorias: () => void }) {
  const { user, signOut } = useAuth();
  const { theme, setTheme, primaryColor, setPrimaryColor } = useTheme();
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; mal?: boolean } | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase.from('usuarios').select('nombre, apellido_paterno, apellido_materno, telefono, fecha_nacimiento').eq('id', user.id).single()
      .then(({ data, error }) => {
        if (error || !data) return setAviso({ texto: 'No se pudo cargar tu perfil.', mal: true });
        setPerfil(Object.fromEntries(CAMPOS.map(c => [c.id, data[c.id] || ''])) as Perfil);
      });
  }, [user]);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!perfil || !user) return;
    setOcupado(true);
    const { error } = await supabase.from('usuarios').update({
      ...perfil,
      apellido_materno: perfil.apellido_materno || null,
      telefono: perfil.telefono || null,
    }).eq('id', user.id);
    setAviso(error ? { texto: 'No se pudo guardar. Inténtalo de nuevo.', mal: true } : { texto: 'Perfil guardado' });
    setOcupado(false);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
      <button type="button" onClick={onCategorias} className="tarjeta flex items-center gap-3 text-left font-medium lg:hidden">
        <LayoutGrid className="h-5 w-5 text-foreground-muted" /> <span className="flex-1">Categorías y límites</span> <ChevronRight className="h-5 w-5 text-foreground-muted" />
      </button>
      <form onSubmit={guardar} className="tarjeta space-y-4">
        <div>
          <h2 className="font-semibold">Perfil</h2>
          <p className="break-words text-sm text-foreground-muted">{user?.email}</p>
        </div>
        {perfil && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {CAMPOS.map(c => (
                <label key={c.id}><span className="etiqueta">{c.texto}</span>
                  <input
                    className="campo"
                    type={c.id === 'fecha_nacimiento' ? 'date' : c.id === 'telefono' ? 'tel' : 'text'}
                    autoComplete={c.auto}
                    required={c.obligatorio}
                    value={perfil[c.id]}
                    onChange={(e) => { setPerfil({ ...perfil, [c.id]: e.target.value }); setAviso(null); }}
                  />
                </label>
              ))}
            </div>
            <button type="submit" disabled={ocupado} className="boton w-full sm:w-auto">{ocupado ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Guardar perfil'}</button>
          </>
        )}
        {aviso && <p role="status" className={aviso.mal ? 'text-sm text-gasto' : 'text-sm text-ingreso'}>{aviso.texto}</p>}
      </form>
      <div className="space-y-4">
        <section className="tarjeta space-y-5">
          <h2 className="font-semibold">Apariencia</h2>
          <Segmentos etiqueta="Tema" valor={theme} onCambio={setTheme} opciones={[{ id: 'light', texto: 'Claro' }, { id: 'dark', texto: 'Oscuro' }]} />
          <SelectorColor color={primaryColor} onCambio={setPrimaryColor} />
        </section>
        <button type="button" onClick={signOut} className="boton-suave w-full"><LogOut className="h-4 w-4" /> Cerrar sesión</button>
      </div>
    </div>
  );
}
