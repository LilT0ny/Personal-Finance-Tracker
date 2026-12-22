import { useEffect, useRef, type ReactNode } from 'react';
import {
  Car, Circle, Gamepad2, Heart, MoreHorizontal, PiggyBank, ShoppingBag, UtensilsCrossed, X, Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../lib/utils';

export const ICONOS: Record<string, LucideIcon> = {
  UtensilsCrossed, Car, Heart, Gamepad2, ShoppingBag, Zap, PiggyBank, MoreHorizontal, Circle,
};

export const COLORES = [
  '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#ef4444', '#6b7280',
];

const formato = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' });
export const dinero = (n: number) => formato.format(n || 0);

/** Acepta 12,50 · 12.50 · 1.234,50 · 1,234.50 */
export function leerMonto(texto: string): number {
  let s = texto.replace(/[$\s]/g, '');
  if (s.includes(',')) {
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  }
  return s === '' ? NaN : Number(s);
}

export function IconoCategoria({ icono, color, className }: { icono?: string; color?: string; className?: string }) {
  const Icono = ICONOS[icono || ''] || Circle;
  return (
    <span
      className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', className)}
      style={{ backgroundColor: `${color || '#6b7280'}1f`, color: color || '#6b7280' }}
      aria-hidden="true"
    >
      <Icono className="h-5 w-5" />
    </span>
  );
}

export function Barra({ valor, total, color }: { valor: number; total: number; color?: string }) {
  const pct = total > 0 ? Math.min(100, (valor / total) * 100) : 0;
  return (
    <div className="h-2 overflow-hidden rounded-full bg-border/60">
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${pct}%`, backgroundColor: color || 'rgb(var(--primary))' }}
      />
    </div>
  );
}

export function Segmentos<T extends string>({ valor, opciones, onCambio, etiqueta }: {
  valor: T;
  opciones: { id: T; texto: string }[];
  onCambio: (v: T) => void;
  etiqueta: string;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex gap-1 rounded-xl bg-border/40 p-1">
      {opciones.map(o => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valor === o.id}
          onClick={() => onCambio(o.id)}
          className={cn(
            'min-h-10 flex-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors',
            valor === o.id ? 'bg-card text-foreground shadow-sm' : 'text-foreground-muted hover:text-foreground'
          )}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Ventana: hoja inferior en el celular, diálogo centrado en pantallas grandes. */
export function Hoja({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={titulo}
      onCancel={(e) => { e.preventDefault(); onCerrar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
      className="hoja"
    >
      <div className="p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="icono-boton -mr-2">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Titulo({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="mb-3 flex min-h-8 items-center justify-between gap-3">
      <h2 className="font-semibold">{children}</h2>
      {accion}
    </div>
  );
}
