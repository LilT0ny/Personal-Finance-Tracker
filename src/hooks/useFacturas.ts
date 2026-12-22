import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export const CATEGORIAS_SRI = ['Actividad profesional', 'Alimentación', 'Salud', 'Educación', 'Vivienda', 'Vestimenta', 'Turismo', 'Otro'] as const;

export interface Factura {
  id: string;
  fecha: string;
  emisor: string;
  ruc_emisor: string | null;
  numero: string | null;
  clave_acceso: string | null;
  base_iva: number;
  base_0: number;
  iva: number;
  total: number;
  categoria: string;
  a_mi_nombre: boolean;
  con_foto: boolean;
  origen: 'foto' | 'correo';
  transaccion_id: string | null;
  transacciones: { categoria_id: string } | null;
}

export interface DatosFactura {
  id?: string;
  fecha: string;
  emisor: string;
  ruc_emisor: string;
  numero: string;
  clave_acceso: string;
  base_iva: number;
  base_0: number;
  iva: number;
  total: number;
  categoria: string;
  a_mi_nombre: boolean;
  categoria_gasto_id: string | null;
  foto?: string;
}

const COLUMNAS = 'id, fecha, emisor, ruc_emisor, numero, clave_acceso, base_iva, base_0, iva, total, categoria, a_mi_nombre, con_foto, origen, transaccion_id, transacciones (categoria_id)';

export function useFacturas(anio: number) {
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('facturas')
      .select(COLUMNAS)
      .is('eliminada_en', null)
      .gte('fecha', `${anio}-01-01`)
      .lte('fecha', `${anio}-12-31`)
      .order('fecha', { ascending: false })
      .order('creado_en', { ascending: false });
    if (e) {
      setError('No se pudieron cargar tus facturas.');
    } else {
      setError('');
      setFacturas((data as unknown as Factura[]).map(f => ({
        ...f, base_iva: Number(f.base_iva), base_0: Number(f.base_0), iva: Number(f.iva), total: Number(f.total),
      })));
    }
    setCargando(false);
  }, [anio]);

  useEffect(() => { setCargando(true); setFacturas([]); cargar(); }, [cargar]);

  const guardar = async (p: DatosFactura) => {
    const { error: e } = await supabase.rpc('guardar_factura', { p });
    if (e) throw e;
    await cargar();
  };

  const quitar = async (id: string) => {
    const { error: e } = await supabase.from('facturas').update({ eliminada_en: new Date().toISOString() }).eq('id', id);
    if (e) throw e;
    await cargar();
  };

  return { facturas, cargando, error, cargar, guardar, quitar };
}

/** Trae la foto guardada como data URL (la base la entrega en hexadecimal). */
export async function traerFoto(id: string): Promise<string | null> {
  const { data, error } = await supabase.from('facturas').select('foto').eq('id', id).single();
  if (error) throw error;
  const hex = (data?.foto as string | null)?.replace(/^\\x/, '');
  if (!hex) return null;
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result as string);
    lector.onerror = mal;
    lector.readAsDataURL(new Blob([bytes], { type: 'image/jpeg' }));
  });
}

/** Reduce la foto a menos de 280 KB, legible como respaldo. */
export async function reducirFoto(archivo: File): Promise<string> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let lado = 1500, calidad = 0.7;
    for (;;) {
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const lienzo = document.createElement('canvas');
      lienzo.width = Math.round(img.naturalWidth * k);
      lienzo.height = Math.round(img.naturalHeight * k);
      const c = lienzo.getContext('2d')!;
      c.fillStyle = '#fff';
      c.fillRect(0, 0, lienzo.width, lienzo.height);
      c.drawImage(img, 0, 0, lienzo.width, lienzo.height);
      const datos = lienzo.toDataURL('image/jpeg', calidad);
      if (datos.length * 0.75 <= 280000 || lado < 700) return datos;
      lado *= 0.85;
      calidad = Math.max(0.5, calidad - 0.05);
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
