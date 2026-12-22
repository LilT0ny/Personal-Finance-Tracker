import { useCallback, useState } from 'react';
import { FileText, LayoutGrid, Loader2, PieChart, Plus, ReceiptText, Settings, Wallet, type LucideIcon } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { useTransactions, type CustomDateRange, type PeriodFilter } from './hooks/useTransactions';
import { useCategories } from './hooks/useCategories';
import { usePresupuestos } from './hooks/usePresupuestos';
import { HojaMovimiento } from './components/Movimientos';
import { Periodo } from './components/Periodo';
import { LoginPage } from './pages/LoginPage';
import { Inicio } from './pages/Inicio';
import { MovimientosPage } from './pages/MovimientosPage';
import { FacturasPage } from './pages/FacturasPage';
import { PresupuestoPage } from './pages/PresupuestoPage';
import { CategoriasPage } from './pages/CategoriasPage';
import ConfigPage from './pages/ConfigPage';
import type { Transaction } from './types';
import { cn } from './lib/utils';

type Seccion = 'inicio' | 'movimientos' | 'facturas' | 'presupuesto' | 'categorias' | 'config';

const SECCIONES: { id: Seccion; texto: string; corto: string; icono: LucideIcon }[] = [
  { id: 'inicio', texto: 'Inicio', corto: 'Inicio', icono: Wallet },
  { id: 'movimientos', texto: 'Movimientos', corto: 'Lista', icono: ReceiptText },
  { id: 'facturas', texto: 'Facturas', corto: 'Facturas', icono: FileText },
  { id: 'presupuesto', texto: 'Presupuesto', corto: 'Plan', icono: PieChart },
  { id: 'categorias', texto: 'Categorías', corto: 'Categorías', icono: LayoutGrid },
  { id: 'config', texto: 'Configuración', corto: 'Ajustes', icono: Settings },
];

// En el celular caben cinco: Categorías se abre desde Ajustes.
const BARRA = SECCIONES.filter(s => s.id !== 'categorias');

function Panel() {
  const [seccion, setSeccion] = useState<Seccion>('inicio');
  const [hoja, setHoja] = useState<Transaction | 'nuevo' | null>(null);
  const [esMes, setEsMes] = useState(true);
  const mov = useTransactions();
  const cat = useCategories();
  const presupuestos = usePresupuestos();
  const { setPeriod, setCustomDateRange } = mov;

  const cambiarPeriodo = useCallback((p: PeriodFilter, r: CustomDateRange | null) => {
    setCustomDateRange(r);
    setPeriod(p);
    const dias = r ? (r.endDate.getTime() - r.startDate.getTime()) / 86400000 : 0;
    setEsMes(dias > 27 && dias < 32);
  }, [setPeriod, setCustomDateRange]);

  const ir = (s: Seccion) => { setSeccion(s); window.scrollTo(0, 0); };
  const activa = (id: Seccion) => seccion === id || (id === 'config' && seccion === 'categorias');
  const actual = SECCIONES.find(s => s.id === seccion)!;
  const conPeriodo = seccion === 'inicio' || seccion === 'movimientos' || seccion === 'presupuesto';

  return (
    <div className="min-h-dvh lg:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-card p-4 lg:flex">
        <p className="px-3 pb-6 pt-2 text-lg font-semibold tracking-tight">Finance Tracker</p>
        <button type="button" onClick={() => setHoja('nuevo')} className="boton mb-6"><Plus className="h-5 w-5" /> Agregar</button>
        <nav aria-label="Principal" className="space-y-1">
          {SECCIONES.map(s => (
            <button key={s.id} type="button" onClick={() => ir(s.id)} aria-current={seccion === s.id ? 'page' : undefined}
              className={cn('flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
                seccion === s.id ? 'bg-border/50 text-foreground' : 'text-foreground-muted hover:bg-border/30 hover:text-foreground')}>
              <s.icono className="h-5 w-5" /> {s.texto}
            </button>
          ))}
        </nav>
      </aside>

      <main className="mx-auto max-w-6xl px-4 pb-32 pt-[calc(1.25rem+env(safe-area-inset-top))] lg:px-8 lg:pb-12 lg:pt-8">
        <header className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-semibold tracking-tight">{actual.texto}</h1>
          {/* Montado siempre para conservar el periodo al cambiar de pantalla */}
          <div className={conPeriodo ? undefined : 'hidden'}><Periodo onCambio={cambiarPeriodo} /></div>
        </header>

        {mov.error && (
          <div role="alert" className="tarjeta mb-4 flex items-center justify-between gap-3 text-sm text-gasto">
            No se pudieron cargar tus movimientos. <button type="button" onClick={mov.refetch} className="boton-suave">Reintentar</button>
          </div>
        )}

        {mov.loading && !mov.cargado ? (
          <div className="grid place-items-center py-24"><Loader2 className="h-7 w-7 animate-spin text-foreground-muted" /></div>
        ) : (
          <>
            {seccion === 'inicio' && (
              <Inicio movimientos={mov.transactions} categorias={cat.categories} baldes={presupuestos.baldes} ingresos={mov.income}
                gastos={mov.expenses} esMes={esMes} onElegir={setHoja} onVerTodos={() => ir('movimientos')} />
            )}
            {seccion === 'movimientos' && <MovimientosPage movimientos={mov.transactions} categorias={cat.categories} onElegir={setHoja} />}
            {seccion === 'facturas' && <FacturasPage categorias={cat.categories} onCambio={mov.refetch} />}
            {seccion === 'presupuesto' && <PresupuestoPage presupuestos={presupuestos} categorias={cat.categories} movimientos={mov.transactions} ingresos={mov.income} />}
            {seccion === 'categorias' && <CategoriasPage datos={cat} onCambio={mov.refetch} />}
            {seccion === 'config' && <ConfigPage onCategorias={() => ir('categorias')} />}
          </>
        )}
      </main>

      {seccion !== 'config' && seccion !== 'facturas' && (
        <button type="button" onClick={() => setHoja('nuevo')} aria-label="Agregar movimiento"
          className="boton fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-20 !h-14 !w-14 !rounded-2xl !p-0 shadow-lg lg:hidden">
          <Plus className="h-7 w-7" />
        </button>
      )}

      <nav aria-label="Principal" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {BARRA.map(s => (
          <button key={s.id} type="button" onClick={() => ir(s.id)} aria-label={s.texto} aria-current={activa(s.id) ? 'page' : undefined}
            className={cn('flex min-h-16 flex-col items-center justify-center gap-1 text-xs', activa(s.id) ? 'font-semibold text-foreground' : 'text-foreground-muted')}>
            <s.icono className="h-5 w-5" /> {s.corto}
          </button>
        ))}
      </nav>

      {hoja && (
        <HojaMovimiento
          movimiento={hoja === 'nuevo' ? null : hoja}
          categorias={cat.categories}
          onCerrar={() => setHoja(null)}
          onGuardar={async (d) => {
            if (hoja === 'nuevo') await mov.addTransaction(d); else await mov.updateTransaction(hoja.id, d);
            setHoja(null);
          }}
          onBorrar={hoja === 'nuevo' ? undefined : async () => { await mov.deleteTransaction(hoja.id); setHoja(null); }}
        />
      )}
    </div>
  );
}

function Contenido() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-dvh place-items-center"><Loader2 className="h-8 w-8 animate-spin text-foreground-muted" /></div>;
  return user ? <Panel key={user.id} /> : <LoginPage />;
}

export default function App() {
  return <AuthProvider><ThemeProvider><Contenido /></ThemeProvider></AuthProvider>;
}
