import { useMemo } from 'react';
import type { Categoria, Transaction } from '../types';
import type { Balde } from '../hooks/usePresupuestos';
import { Barra, dinero, IconoCategoria, Titulo } from '../components/ui';
import { ListaMovimientos } from '../components/Movimientos';
import { cn } from '../lib/utils';

export const NOMBRE_BALDE = { necesidades: 'Necesidades', deseos: 'Deseos', ahorro: 'Ahorro' };

export function Inicio({ movimientos, categorias, baldes, ingresos, gastos, esMes, onElegir, onVerTodos }: {
  movimientos: Transaction[];
  categorias: Categoria[];
  baldes: Balde[];
  ingresos: number;
  gastos: number;
  esMes: boolean;
  onElegir: (t: Transaction) => void;
  onVerTodos: () => void;
}) {
  const balance = ingresos - gastos;
  const egresos = useMemo(() => movimientos.filter(t => t.tipo === 'Egreso'), [movimientos]);

  const porCategoria = useMemo(() => categorias
    .map(c => ({ c, total: egresos.filter(t => t.categoria_id === c.id).reduce((s, t) => s + t.monto, 0) }))
    .filter(x => x.total > 0)
    .sort((a, b) => b.total - a.total), [categorias, egresos]);
  const mayor = porCategoria[0]?.total || 0;
  const conCategorias = baldes.filter(b => b.categorias.length);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:items-start">
      <section className="tarjeta lg:col-span-5 lg:flex lg:items-end lg:justify-between">
        <div>
          <p className="text-sm text-foreground-muted">Balance</p>
          <p className={cn('mt-1 break-words text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl', balance < 0 && 'text-gasto')}>
            {dinero(balance)}
          </p>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 lg:mt-0 lg:gap-12">
          <div><dt className="text-sm text-foreground-muted">Ingresos</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ingreso">{dinero(ingresos)}</dd></div>
          <div><dt className="text-sm text-foreground-muted">Gastos</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">{dinero(gastos)}</dd></div>
        </dl>
      </section>

      <div className="space-y-4 lg:col-span-2">
        <section className="tarjeta">
          <Titulo>Gastos por categoría</Titulo>
          {porCategoria.length ? (
            <ul className="space-y-4">
              {porCategoria.map(({ c, total }) => {
                // El límite es mensual: solo se compara cuando se mira un mes
                const limite = esMes ? Number(c.limite_gastos) : 0;
                const pasado = limite > 0 && total > limite;
                return (
                  <li key={c.id} className="flex items-center gap-3">
                    <IconoCategoria icono={c.icono} color={c.color} />
                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-medium">{c.nombre}</span>
                        <span className="shrink-0 tabular-nums">
                          {dinero(total)}{limite > 0 && <span className="text-foreground-muted"> de {dinero(limite)}</span>}
                        </span>
                      </div>
                      <Barra valor={total} total={limite || mayor} color={pasado ? 'var(--gasto)' : c.color} />
                      {pasado && <p className="mt-1 text-sm text-gasto">Pasaste el límite por {dinero(total - limite)}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="py-6 text-center text-sm text-foreground-muted">Sin gastos en este periodo.</p>}
        </section>

        {ingresos > 0 && conCategorias.length > 0 && (
          <section className="tarjeta">
            <Titulo>Presupuesto</Titulo>
            <ul className="space-y-4">
              {conCategorias.map(b => {
                const meta = (ingresos * b.porcentaje) / 100;
                const usado = egresos.filter(t => b.categorias.includes(t.categoria_id)).reduce((s, t) => s + t.monto, 0);
                return (
                  <li key={b.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium">{NOMBRE_BALDE[b.nombre]}</span>
                      <span className="tabular-nums">{dinero(usado)}<span className="text-foreground-muted"> de {dinero(meta)}</span></span>
                    </div>
                    <Barra valor={usado} total={meta} color={usado > meta && b.nombre !== 'ahorro' ? 'var(--gasto)' : undefined} />
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <section className="tarjeta lg:col-span-3">
        <Titulo accion={movimientos.length > 8 && <button type="button" onClick={onVerTodos} className="enlace">Ver todos</button>}>
          Últimos movimientos
        </Titulo>
        <ListaMovimientos movimientos={movimientos.slice(0, 8)} onElegir={onElegir} vacio="Todavía no hay movimientos. Agrega el primero con el botón +." />
      </section>
    </div>
  );
}
