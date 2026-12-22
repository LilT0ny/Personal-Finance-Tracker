import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { Categoria, Transaction } from '../types';
import { dinero, Segmentos } from '../components/ui';
import { ListaMovimientos } from '../components/Movimientos';

type Tipo = 'todos' | 'Egreso' | 'Ingreso';

export function MovimientosPage({ movimientos, categorias, onElegir }: {
  movimientos: Transaction[];
  categorias: Categoria[];
  onElegir: (t: Transaction) => void;
}) {
  const [tipo, setTipo] = useState<Tipo>('todos');
  const [categoria, setCategoria] = useState('');
  const [texto, setTexto] = useState('');

  const visibles = useMemo(() => {
    const q = texto.trim().toLowerCase();
    return movimientos.filter(t =>
      (tipo === 'todos' || t.tipo === tipo) &&
      (!categoria || t.categoria_id === categoria) &&
      (!q || `${t.descripcion || ''} ${t.category || ''}`.toLowerCase().includes(q)));
  }, [movimientos, tipo, categoria, texto]);

  const suma = (x: string) => visibles.filter(t => t.tipo === x).reduce((s, t) => s + t.monto, 0);

  const exportar = async () => {
    const { exportToExcel } = await import('../lib/exportExcel');
    exportToExcel(visibles, 'mis-transacciones');
  };

  return (
    <section className="tarjeta">
      <div className="grid gap-3 lg:grid-cols-[auto_1fr_auto_auto] lg:items-center">
        <Segmentos
          etiqueta="Mostrar"
          valor={tipo}
          onCambio={setTipo}
          opciones={[{ id: 'todos', texto: 'Todos' }, { id: 'Egreso', texto: 'Gastos' }, { id: 'Ingreso', texto: 'Ingresos' }]}
        />
        <label className="relative">
          <span className="sr-only">Buscar</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground-muted" />
          <input type="search" className="campo !pl-10" placeholder="Buscar" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <select aria-label="Categoría" className="campo lg:!w-48" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <button type="button" onClick={exportar} disabled={!visibles.length} className="boton-suave">
          <Download className="h-4 w-4" /> Excel
        </button>
      </div>
      <p className="my-5 border-y border-border py-3 text-sm text-foreground-muted">
        {visibles.length} {visibles.length === 1 ? 'movimiento' : 'movimientos'}
        {tipo !== 'Ingreso' && <> · Gastos <b className="font-semibold tabular-nums text-foreground">{dinero(suma('Egreso'))}</b></>}
        {tipo !== 'Egreso' && <> · Ingresos <b className="font-semibold tabular-nums text-ingreso">{dinero(suma('Ingreso'))}</b></>}
      </p>
      <ListaMovimientos movimientos={visibles} onElegir={onElegir} vacio="No hay movimientos con estos filtros." />
    </section>
  );
}
