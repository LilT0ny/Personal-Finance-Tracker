import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export type BaldeId = 'necesidades' | 'deseos' | 'ahorro';

export interface Balde {
  id: string;
  nombre: BaldeId;
  porcentaje: number;
  categorias: string[];
}

const ORDEN: BaldeId[] = ['necesidades', 'deseos', 'ahorro'];

export function usePresupuestos() {
  const [baldes, setBaldes] = useState<Balde[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    const usuarioId = localStorage.getItem('usuario_id');
    if (!usuarioId) return;
    const { data, error: e } = await supabase
      .from('presupuestos')
      .select('id, nombre, porcentaje, presupuesto_categorias (categoria_id)')
      .eq('usuario_id', usuarioId);
    if (e) {
      setError('No se pudo cargar el presupuesto.');
    } else {
      setError('');
      setBaldes((data || [])
        .filter(b => ORDEN.includes(b.nombre))
        .sort((a, b) => ORDEN.indexOf(a.nombre) - ORDEN.indexOf(b.nombre))
        .map(b => ({
          id: b.id,
          nombre: b.nombre,
          porcentaje: Number(b.porcentaje),
          categorias: (b.presupuesto_categorias || []).map((c: { categoria_id: string }) => c.categoria_id),
        })));
    }
    setCargando(false);
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiarPorcentaje = async (balde: Balde, porcentaje: number) => {
    const valor = Math.max(0, Math.min(100, Math.round(porcentaje) || 0));
    const { error: e } = await supabase.from('presupuestos').update({ porcentaje: valor }).eq('id', balde.id);
    await cargar();
    if (e) setError('No se pudo guardar el porcentaje.');
  };

  /** Pone la categoría en el balde (y la quita de los demás), o la quita si ya estaba. */
  const alternarCategoria = async (balde: Balde, categoriaId: string) => {
    const estaba = balde.categorias.includes(categoriaId);
    const { error: e1 } = await supabase
      .from('presupuesto_categorias')
      .delete()
      .in('presupuesto_id', baldes.map(b => b.id))
      .eq('categoria_id', categoriaId);
    let fallo = e1;
    if (!fallo && !estaba) {
      const { error: e2 } = await supabase
        .from('presupuesto_categorias')
        .insert({ presupuesto_id: balde.id, categoria_id: categoriaId });
      fallo = e2;
    }
    await cargar();
    if (fallo) setError('No se pudo guardar el cambio.');
  };

  return { baldes, cargando, error, cambiarPorcentaje, alternarCategoria };
}
