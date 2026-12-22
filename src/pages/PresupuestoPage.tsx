import type { Categoria, Transaction } from '../types';
import type { Balde, usePresupuestos } from '../hooks/usePresupuestos';
import { Barra, dinero } from '../components/ui';
import { cn } from '../lib/utils';
import { NOMBRE_BALDE } from './Inicio';

const AYUDA = {
  necesidades: 'Lo que no puedes dejar de pagar.',
  deseos: 'Lo que disfrutas, pero puede esperar.',
  ahorro: 'Lo que guardas o inviertes.',
};

export function PresupuestoPage({ presupuestos, categorias, movimientos, ingresos }: {
  presupuestos: ReturnType<typeof usePresupuestos>;
  categorias: Categoria[];
  movimientos: Transaction[];
  ingresos: number;
}) {
  const { baldes, cargando, error, cambiarPorcentaje, alternarCategoria } = presupuestos;
  const suma = baldes.reduce((s, b) => s + b.porcentaje, 0);
  const usado = (b: Balde) => movimientos
    .filter(t => t.tipo === 'Egreso' && b.categorias.includes(t.categoria_id))
    .reduce((s, t) => s + t.monto, 0);

  if (cargando) return <p className="tarjeta text-foreground-muted">Cargando tu presupuesto</p>;

  return (
    <div className="space-y-4">
      <p className="text-foreground-muted">
        {ingresos > 0 ? `Reparto de tus ingresos del periodo: ${dinero(ingresos)}.` : 'Agrega un ingreso en este periodo para calcular los montos.'}
        {suma !== 100 && <span className="text-gasto"> Los porcentajes suman {suma} %, no 100 %.</span>}
      </p>
      {error && <p role="alert" className="text-sm text-gasto">{error}</p>}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
        {baldes.map(b => {
          const meta = (ingresos * b.porcentaje) / 100;
          const u = usado(b);
          return (
            <section key={b.id} className="tarjeta">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{NOMBRE_BALDE[b.nombre]}</h2>
                  <p className="text-sm text-foreground-muted">{AYUDA[b.nombre]}</p>
                </div>
                <label className="flex shrink-0 items-center gap-1">
                  <span className="sr-only">Porcentaje para {NOMBRE_BALDE[b.nombre]}</span>
                  <input
                    key={b.porcentaje}
                    type="number" min={0} max={100} inputMode="numeric"
                    defaultValue={b.porcentaje}
                    onBlur={(e) => Number(e.target.value) !== b.porcentaje && cambiarPorcentaje(b, Number(e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    className="campo !w-16 !px-2 !py-2 text-center"
                  /> %
                </label>
              </div>
              <p className="mb-2 mt-5 text-sm tabular-nums">
                <b className="text-2xl font-semibold">{dinero(u)}</b>
                <span className="text-foreground-muted"> de {dinero(meta)}</span>
              </p>
              <Barra valor={u} total={meta} color={u > meta && b.nombre !== 'ahorro' ? 'var(--gasto)' : undefined} />
              <fieldset className="mt-5">
                <legend className="etiqueta">Categorías incluidas</legend>
                <div className="flex flex-wrap gap-2">
                  {categorias.map(c => {
                    const puesta = b.categorias.includes(c.id);
                    return (
                      <button key={c.id} type="button" aria-pressed={puesta} onClick={() => alternarCategoria(b, c.id)}
                        className={cn('chip', puesta && 'chip-activo')}>
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                        {c.nombre}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </section>
          );
        })}
      </div>
      <p className="text-sm text-foreground-muted">Cada categoría va en un solo grupo: al elegirla en uno, sale del otro.</p>
    </div>
  );
}
