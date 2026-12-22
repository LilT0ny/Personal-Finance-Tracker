import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Loader2, Plus, Search } from 'lucide-react';
import type { Categoria } from '../types';
import { CATEGORIAS_SRI, useFacturas, type Factura } from '../hooks/useFacturas';
import { HojaFactura } from '../components/HojaFactura';
import { Barra, dinero, Titulo } from '../components/ui';

const ESTE_ANIO = new Date().getFullYear();
const fecha = (f: string) => f.split('-').reverse().join('/');

export function FacturasPage({ categorias, onCambio }: { categorias: Categoria[]; onCambio: () => void }) {
  const [anio, setAnio] = useState(ESTE_ANIO);
  const [hoja, setHoja] = useState<Factura | 'nueva' | null>(null);
  const [texto, setTexto] = useState('');
  const { facturas, cargando, error, cargar, guardar, quitar } = useFacturas(anio);

  const total = facturas.reduce((s, f) => s + f.total, 0);
  const iva = facturas.reduce((s, f) => s + f.iva, 0);
  const sinNombre = facturas.filter(f => !f.a_mi_nombre).length;
  const porCategoria = useMemo(() => CATEGORIAS_SRI
    .map(c => ({ c, total: facturas.filter(f => f.categoria === c).reduce((s, f) => s + f.total, 0) }))
    .filter(x => x.total > 0).sort((a, b) => b.total - a.total), [facturas]);
  const visibles = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return facturas.filter(f => !q || `${f.emisor} ${f.ruc_emisor || ''} ${f.numero || ''} ${f.categoria}`.toLowerCase().includes(q));
  }, [facturas, texto]);

  const exportar = async () => {
    const { exportarFacturas } = await import('../lib/exportExcel');
    exportarFacturas([...facturas].reverse(), anio);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:items-start">
      <section className="tarjeta lg:col-span-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-foreground-muted">Total facturado</p>
          <div className="flex items-center rounded-xl border border-border">
            <button type="button" className="icono-boton" aria-label="Año anterior" onClick={() => setAnio(a => a - 1)}><ChevronLeft className="h-5 w-5" /></button>
            <span aria-live="polite" className="min-w-12 text-center font-medium tabular-nums">{anio}</span>
            <button type="button" className="icono-boton" aria-label="Año siguiente" disabled={anio >= ESTE_ANIO} onClick={() => setAnio(a => a + 1)}><ChevronRight className="h-5 w-5" /></button>
          </div>
        </div>
        <div className="lg:flex lg:items-end lg:justify-between">
          <p className="mt-1 break-words text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">{dinero(total)}</p>
          <dl className="mt-5 grid grid-cols-2 gap-4 lg:mt-0 lg:gap-12">
            <div><dt className="text-sm text-foreground-muted">Facturas</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{facturas.length}</dd></div>
            <div><dt className="text-sm text-foreground-muted">IVA</dt><dd className="mt-0.5 text-lg font-semibold tabular-nums">{dinero(iva)}</dd></div>
          </dl>
        </div>
        {sinNombre > 0 && <p className="mt-3 text-sm text-gasto">{sinNombre} {sinNombre === 1 ? 'factura no está' : 'facturas no están'} a tu nombre.</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => setHoja('nueva')} className="boton grow whitespace-nowrap !px-4 sm:grow-0"><Plus className="h-5 w-5" /> Agregar factura</button>
          <button type="button" onClick={exportar} disabled={!facturas.length} className="boton-suave grow !px-4 sm:grow-0"><Download className="h-4 w-4" /> Excel</button>
        </div>
      </section>

      {error && (
        <div role="alert" className="tarjeta flex items-center justify-between gap-3 text-sm text-gasto lg:col-span-5">
          {error} <button type="button" onClick={cargar} className="boton-suave">Reintentar</button>
        </div>
      )}

      <section className="tarjeta lg:col-span-2">
        <Titulo>Por categoría SRI</Titulo>
        {porCategoria.length ? (
          <ul className="space-y-4">
            {porCategoria.map(x => (
              <li key={x.c}>
                <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{x.c}</span><span className="shrink-0 tabular-nums">{dinero(x.total)}</span>
                </div>
                <Barra valor={x.total} total={porCategoria[0].total} />
              </li>
            ))}
          </ul>
        ) : <p className="py-6 text-center text-sm text-foreground-muted">{cargando ? 'Cargando' : `Sin facturas en ${anio}.`}</p>}
      </section>

      <section className="tarjeta lg:col-span-3">
        <label className="relative mb-2 block">
          <span className="sr-only">Buscar factura</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
          <input type="search" className="campo !pl-10" placeholder="Buscar emisor, RUC o número" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        {cargando ? <div className="grid place-items-center py-10"><Loader2 className="h-6 w-6 animate-spin text-foreground-muted" /></div>
          : visibles.length ? (
            <ul className="divide-y divide-border">
              {visibles.map(f => (
                <li key={f.id}>
                  <button type="button" onClick={() => setHoja(f)} className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-border/30">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{f.emisor}</span>
                      <span className="block truncate text-sm text-foreground-muted">{fecha(f.fecha)} · {f.categoria}{f.origen === 'correo' ? ' · Del correo' : f.con_foto ? ' · Con foto' : ''}</span>
                      {!f.a_mi_nombre && <span className="block text-sm text-gasto">No está a tu nombre</span>}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">{dinero(f.total)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="py-10 text-center text-sm text-foreground-muted">{texto ? 'Nada coincide con la búsqueda.' : `Todavía no hay facturas en ${anio}.`}</p>}
      </section>

      {hoja && (
        <HojaFactura
          key={hoja === 'nueva' ? 'nueva' : hoja.id}
          factura={hoja === 'nueva' ? null : hoja}
          categorias={categorias}
          onCerrar={() => setHoja(null)}
          onGuardar={async (d) => {
            await guardar(d);
            onCambio();
            setHoja(null);
            const a = Number(d.fecha.slice(0, 4));
            if (a !== anio && a <= ESTE_ANIO) setAnio(a);
          }}
          onQuitar={hoja === 'nueva' ? undefined : async () => { await quitar(hoja.id); setHoja(null); }}
        />
      )}
    </div>
  );
}
