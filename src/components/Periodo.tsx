import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, addMonths, addYears, endOfDay, endOfMonth, endOfWeek, endOfYear, format, startOfDay, startOfMonth, startOfWeek, startOfYear } from 'date-fns';
import { es } from 'date-fns/locale';
import type { CustomDateRange, PeriodFilter } from '../hooks/useTransactions';

type Modo = 'dia' | 'semana' | 'mes' | 'anio' | 'todo';

function rango(modo: Modo, f: Date): CustomDateRange {
  switch (modo) {
    case 'dia': return { startDate: startOfDay(f), endDate: endOfDay(f) };
    case 'semana': return { startDate: startOfWeek(f, { weekStartsOn: 1 }), endDate: endOfWeek(f, { weekStartsOn: 1 }) };
    case 'anio': return { startDate: startOfYear(f), endDate: endOfYear(f) };
    default: return { startDate: startOfMonth(f), endDate: endOfMonth(f) };
  }
}

function nombre(modo: Modo, f: Date): string {
  if (modo === 'todo') return 'Todo';
  if (modo === 'dia') return format(f, 'd MMM yyyy', { locale: es });
  if (modo === 'anio') return format(f, 'yyyy');
  if (modo === 'semana') {
    const r = rango(modo, f);
    return `${format(r.startDate, 'd MMM', { locale: es })} – ${format(r.endDate, 'd MMM', { locale: es })}`;
  }
  const t = format(f, 'MMMM yyyy', { locale: es });
  return t[0].toUpperCase() + t.slice(1);
}

export function Periodo({ onCambio }: { onCambio: (p: PeriodFilter, r: CustomDateRange | null) => void }) {
  const [modo, setModo] = useState<Modo>('mes');
  const [fecha, setFecha] = useState(() => new Date());

  useEffect(() => {
    if (modo === 'todo') onCambio('all', null);
    else onCambio('custom', rango(modo, fecha));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modo, fecha]);

  const mover = (n: number) => setFecha(f =>
    modo === 'dia' ? addDays(f, n) : modo === 'semana' ? addDays(f, 7 * n) : modo === 'anio' ? addYears(f, n) : addMonths(f, n));

  return (
    <div className="flex items-center gap-2">
      <div className="flex min-w-0 flex-1 items-center justify-between rounded-xl border border-border bg-card sm:flex-none">
        <button type="button" onClick={() => mover(-1)} disabled={modo === 'todo'} aria-label="Periodo anterior" className="icono-boton">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="truncate px-1 text-center text-sm font-medium sm:min-w-36" aria-live="polite">{nombre(modo, fecha)}</span>
        <button type="button" onClick={() => mover(1)} disabled={modo === 'todo'} aria-label="Periodo siguiente" className="icono-boton">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
      <select
        aria-label="Tipo de periodo"
        value={modo}
        onChange={(e) => { setModo(e.target.value as Modo); setFecha(new Date()); }}
        className="campo !w-auto !py-2 text-sm"
      >
        <option value="dia">Día</option>
        <option value="semana">Semana</option>
        <option value="mes">Mes</option>
        <option value="anio">Año</option>
        <option value="todo">Todo</option>
      </select>
    </div>
  );
}
