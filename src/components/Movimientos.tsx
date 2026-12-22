import { useMemo, useState, type FormEvent } from 'react';
import { format, isToday, isYesterday, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { Loader2 } from 'lucide-react';
import type { Categoria, Transaction } from '../types';
import { cn } from '../lib/utils';
import { dinero, Hoja, IconoCategoria, leerMonto, Segmentos } from './ui';

export interface DatosMovimiento {
  monto: number;
  categoria_id: string;
  tipo: 'Ingreso' | 'Egreso';
  descripcion: string | null;
  fecha: string;
}

function tituloDia(clave: string) {
  const d = parseISO(clave);
  if (isToday(d)) return 'Hoy';
  if (isYesterday(d)) return 'Ayer';
  const t = format(d, "EEEE d 'de' MMMM", { locale: es });
  return t[0].toUpperCase() + t.slice(1);
}

export function ListaMovimientos({ movimientos, onElegir, vacio }: {
  movimientos: Transaction[];
  onElegir: (t: Transaction) => void;
  vacio: string;
}) {
  const dias = useMemo(() => {
    const g = new Map<string, Transaction[]>();
    for (const t of movimientos) {
      const k = format(parseISO(t.fecha), 'yyyy-MM-dd');
      g.set(k, [...(g.get(k) || []), t]);
    }
    return [...g].sort((a, b) => b[0].localeCompare(a[0]));
  }, [movimientos]);

  if (!dias.length) return <p className="py-10 text-center text-sm text-foreground-muted">{vacio}</p>;

  return (
    <div className="space-y-5">
      {dias.map(([dia, lista]) => (
        <section key={dia}>
          <h3 className="mb-1 text-sm text-foreground-muted">{tituloDia(dia)}</h3>
          <ul className="divide-y divide-border">
            {lista.map(t => {
              const ingreso = t.tipo === 'Ingreso';
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => onElegir(t)}
                    className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-border/30"
                  >
                    <IconoCategoria icono={t.category_icon} color={t.category_color} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.descripcion?.trim() || t.category}</span>
                      <span className="block truncate text-sm text-foreground-muted">{t.category}</span>
                    </span>
                    <span className={cn('shrink-0 font-semibold tabular-nums', ingreso && 'text-ingreso')}>
                      {ingreso ? '+' : ''}{dinero(t.monto)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function HojaMovimiento({ movimiento, categorias, onGuardar, onBorrar, onCerrar }: {
  movimiento: Transaction | null;
  categorias: Categoria[];
  onGuardar: (d: DatosMovimiento) => Promise<void>;
  onBorrar?: () => Promise<void>;
  onCerrar: () => void;
}) {
  const fechaInicial = format(movimiento ? parseISO(movimiento.fecha) : new Date(), 'yyyy-MM-dd');
  const [tipo, setTipo] = useState<'Egreso' | 'Ingreso'>(movimiento?.tipo === 'Ingreso' ? 'Ingreso' : 'Egreso');
  const [monto, setMonto] = useState(movimiento ? movimiento.monto.toFixed(2).replace('.', ',') : '');
  const [categoria, setCategoria] = useState(movimiento?.categoria_id || '');
  const [detalle, setDetalle] = useState(movimiento?.descripcion || '');
  const [fecha, setFecha] = useState(fechaInicial);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const n = leerMonto(monto);
    if (!(n > 0)) return setError('Escribe un monto mayor a cero.');
    if (!categoria) return setError('Elige una categoría.');
    if (!fecha) return setError('Elige una fecha.');
    // Si la fecha no cambió se conserva la hora original
    const cuando = fecha !== fechaInicial ? new Date(`${fecha}T12:00:00`).toISOString()
      : movimiento ? movimiento.fecha : new Date().toISOString();
    setOcupado(true);
    setError('');
    try {
      await onGuardar({ monto: Math.round(n * 100) / 100, categoria_id: categoria, tipo, descripcion: detalle.trim() || null, fecha: cuando });
    } catch {
      setError('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
      setOcupado(false);
    }
  };

  const borrar = async () => {
    if (!confirmar) return setConfirmar(true);
    setOcupado(true);
    try {
      await onBorrar!();
    } catch {
      setError('No se pudo borrar. Inténtalo de nuevo.');
      setOcupado(false);
    }
  };

  return (
    <Hoja titulo={movimiento ? 'Editar movimiento' : 'Nuevo movimiento'} onCerrar={onCerrar}>
      <form onSubmit={enviar} className="space-y-5" noValidate>
        <Segmentos
          etiqueta="Tipo"
          valor={tipo}
          onCambio={setTipo}
          opciones={[{ id: 'Egreso', texto: 'Gasto' }, { id: 'Ingreso', texto: 'Ingreso' }]}
        />
        <label className="flex items-baseline justify-center gap-1 border-b border-border pb-2 focus-within:border-primary">
          <span className="sr-only">Monto</span>
          <span className="text-2xl text-foreground-muted">$</span>
          <input
            autoFocus={!movimiento}
            inputMode="decimal"
            autoComplete="off"
            value={monto}
            onChange={(e) => /^[\d.,]*$/.test(e.target.value) && setMonto(e.target.value)}
            placeholder="0,00"
            className="w-48 bg-transparent text-center text-4xl font-semibold tabular-nums outline-none placeholder:text-foreground-muted/40"
          />
        </label>
        <fieldset>
          <legend className="etiqueta">Categoría</legend>
          <div className="flex flex-wrap gap-2">
            {categorias.map(c => (
              <button
                key={c.id}
                type="button"
                aria-pressed={categoria === c.id}
                onClick={() => setCategoria(c.id)}
                className={cn('chip', categoria === c.id && 'chip-activo')}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                {c.nombre}
              </button>
            ))}
            {!categorias.length && <p className="text-sm text-foreground-muted">Crea una categoría primero.</p>}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="etiqueta">Detalle</span>
            <input className="campo" value={detalle} maxLength={200} onChange={(e) => setDetalle(e.target.value)} placeholder="Almuerzo" />
          </label>
          <label><span className="etiqueta">Fecha</span>
            <input className="campo" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-gasto">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={ocupado} className="boton flex-1">
            {ocupado ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Guardar'}
          </button>
          {onBorrar && (
            <button type="button" disabled={ocupado} onClick={borrar} className="boton-suave text-gasto">
              {confirmar ? 'Sí, borrar' : 'Borrar'}
            </button>
          )}
        </div>
      </form>
    </Hoja>
  );
}
