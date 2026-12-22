import { useState, type FormEvent } from 'react';
import { ChevronRight, Loader2, Plus } from 'lucide-react';
import type { Categoria } from '../types';
import type { useCategories } from '../hooks/useCategories';
import { COLORES, dinero, Hoja, IconoCategoria, ICONOS, leerMonto } from '../components/ui';
import { cn } from '../lib/utils';

const NOMBRE_ICONO: Record<string, string> = {
  UtensilsCrossed: 'Cubiertos', Car: 'Auto', Heart: 'Corazón', Gamepad2: 'Juego', ShoppingBag: 'Bolsa',
  Zap: 'Rayo', PiggyBank: 'Alcancía', MoreHorizontal: 'Puntos', Circle: 'Círculo',
};

export function CategoriasPage({ datos, onCambio }: { datos: ReturnType<typeof useCategories>; onCambio: () => void }) {
  const { categories, addCategory, updateCategory, deleteCategory } = datos;
  const [abierta, setAbierta] = useState<Categoria | 'nueva' | null>(null);

  return (
    <>
      <section className="tarjeta">
        <ul className="divide-y divide-border lg:grid lg:grid-cols-2 lg:gap-x-8 lg:divide-y-0">
          {categories.map(c => (
            <li key={c.id}>
              <button type="button" onClick={() => setAbierta(c)}
                className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-border/30">
                <IconoCategoria icono={c.icono} color={c.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.nombre}</span>
                  <span className="text-sm text-foreground-muted">
                    {Number(c.limite_gastos) > 0 ? `Límite ${dinero(Number(c.limite_gastos))} al mes` : 'Sin límite'}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-foreground-muted" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setAbierta('nueva')} className="boton-suave mt-4 w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Nueva categoría
        </button>
      </section>
      {abierta && (
        <HojaCategoria
          categoria={abierta === 'nueva' ? null : abierta}
          onCerrar={() => setAbierta(null)}
          onGuardar={async (d) => {
            if (abierta === 'nueva') await addCategory(d); else await updateCategory(abierta.id, d);
            onCambio();
            setAbierta(null);
          }}
          onBorrar={abierta === 'nueva' ? undefined : async () => {
            await deleteCategory(abierta.id);
            onCambio();
            setAbierta(null);
          }}
        />
      )}
    </>
  );
}

function HojaCategoria({ categoria, onGuardar, onBorrar, onCerrar }: {
  categoria: Categoria | null;
  onGuardar: (d: { nombre: string; icono: string; color: string; limite_gastos: number }) => Promise<void>;
  onBorrar?: () => Promise<void>;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState(categoria?.nombre || '');
  const [icono, setIcono] = useState(categoria?.icono || 'Circle');
  const [color, setColor] = useState(categoria?.color || COLORES[4]);
  const [limite, setLimite] = useState(Number(categoria?.limite_gastos) > 0 ? String(categoria!.limite_gastos).replace('.', ',') : '');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const l = limite.trim() ? leerMonto(limite) : 0;
    if (!nombre.trim()) return setError('Escribe un nombre.');
    if (!(l >= 0)) return setError('El límite no es un número válido.');
    setOcupado(true);
    try {
      await onGuardar({ nombre: nombre.trim(), icono, color, limite_gastos: l });
    } catch (err) {
      const repetida = (err as { code?: string })?.code === '23505';
      setError(repetida ? 'Ya tienes una categoría con ese nombre.' : 'No se pudo guardar. Inténtalo de nuevo.');
      setOcupado(false);
    }
  };

  const borrar = async () => {
    if (!confirmar) return setConfirmar(true);
    setOcupado(true);
    try { await onBorrar!(); } catch { setError('No se pudo borrar. Inténtalo de nuevo.'); setOcupado(false); }
  };

  return (
    <Hoja titulo={categoria ? 'Editar categoría' : 'Nueva categoría'} onCerrar={onCerrar}>
      <form onSubmit={enviar} className="space-y-5" noValidate>
        <div className="flex items-end gap-3">
          <IconoCategoria icono={icono} color={color} className="h-12 w-12" />
          <label className="flex-1"><span className="etiqueta">Nombre</span>
            <input className="campo" value={nombre} maxLength={100} onChange={(e) => setNombre(e.target.value)} />
          </label>
        </div>
        <fieldset>
          <legend className="etiqueta">Icono</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(ICONOS).map(([id, I]) => (
              <button key={id} type="button" aria-label={NOMBRE_ICONO[id]} aria-pressed={icono === id} onClick={() => setIcono(id)}
                className={cn('chip !w-11 justify-center !px-0', icono === id && 'chip-activo')}><I className="h-5 w-5" /></button>
            ))}
          </div>
        </fieldset>
        <SelectorColor color={color} onCambio={setColor} />
        <label className="block"><span className="etiqueta">Límite mensual (opcional)</span>
          <input className="campo" inputMode="decimal" value={limite} placeholder="Sin límite"
            onChange={(e) => /^[\d.,]*$/.test(e.target.value) && setLimite(e.target.value)} />
        </label>
        {confirmar && <p className="text-sm text-gasto">También se borrarán para siempre todos los movimientos de esta categoría.</p>}
        {error && <p role="alert" className="text-sm text-gasto">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={ocupado} className="boton flex-1">{ocupado ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Guardar'}</button>
          {onBorrar && <button type="button" disabled={ocupado} onClick={borrar} className="boton-suave text-gasto">{confirmar ? 'Sí, borrar todo' : 'Borrar'}</button>}
        </div>
      </form>
    </Hoja>
  );
}

export function SelectorColor({ color, onCambio }: { color: string; onCambio: (c: string) => void }) {
  return (
    <fieldset>
      <legend className="etiqueta">Color</legend>
      <div className="flex flex-wrap items-center gap-2">
        {COLORES.map(c => (
          <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={color.toLowerCase() === c} onClick={() => onCambio(c)}
            className={cn('h-9 w-9 rounded-full border-4 border-card', color.toLowerCase() === c && 'ring-2 ring-foreground')} style={{ backgroundColor: c }} />
        ))}
        <input type="color" aria-label="Otro color" value={color} onChange={(e) => onCambio(e.target.value)} className="h-9 w-9 cursor-pointer rounded-lg border border-border bg-transparent p-0.5" />
      </div>
    </fieldset>
  );
}
