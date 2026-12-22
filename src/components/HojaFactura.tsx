import { useEffect, useState, type FormEvent } from 'react';
import { format } from 'date-fns';
import { ImagePlus, Loader2 } from 'lucide-react';
import type { Categoria } from '../types';
import { CATEGORIAS_SRI, reducirFoto, traerFoto, type DatosFactura, type Factura } from '../hooks/useFacturas';
import { Hoja, leerMonto } from './ui';

const GASTO_SUGERIDO: Record<string, string> = { 'Alimentación': 'Comida', Salud: 'Salud', Vestimenta: 'Compras', Vivienda: 'Servicios', Turismo: 'Entretenimiento' };
const MONTOS = [
  { id: 'base_iva', texto: 'Subtotal con IVA' },
  { id: 'base_0', texto: 'Subtotal 0 %' },
  { id: 'iva', texto: 'IVA' },
  { id: 'total', texto: 'Total' },
] as const;
const aTexto = (n?: number) => (n ? n.toFixed(2).replace('.', ',') : '');

export function HojaFactura({ factura, categorias, onGuardar, onQuitar, onCerrar }: {
  factura: Factura | null;
  categorias: Categoria[];
  onGuardar: (d: DatosFactura) => Promise<void>;
  onQuitar?: () => Promise<void>;
  onCerrar: () => void;
}) {
  const sugerida = (sri: string) => (categorias.find(c => c.nombre === (GASTO_SUGERIDO[sri] || 'Otros')) || categorias[0])?.id || '';
  const [d, setD] = useState({
    emisor: factura?.emisor || '', fecha: factura?.fecha || format(new Date(), 'yyyy-MM-dd'), ruc_emisor: factura?.ruc_emisor || '',
    numero: factura?.numero || '', clave_acceso: factura?.clave_acceso || '', categoria: factura?.categoria || 'Otro',
    base_iva: aTexto(factura?.base_iva), base_0: aTexto(factura?.base_0), iva: aTexto(factura?.iva), total: aTexto(factura?.total),
  });
  const [aMiNombre, setAMiNombre] = useState(factura?.a_mi_nombre ?? true);
  const enlazada = !!factura?.transaccion_id;
  const [contar, setContar] = useState(!factura || enlazada);
  const [gasto, setGasto] = useState(factura?.transacciones?.categoria_id || '');
  const [foto, setFoto] = useState<string | null>(null);
  const [fotoNueva, setFotoNueva] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const categoriaGasto = gasto || sugerida(d.categoria);

  useEffect(() => {
    if (!factura?.con_foto) return;
    let vivo = true;
    traerFoto(factura.id).then(f => vivo && setFoto(v => v ?? f)).catch(() => vivo && setError('No se pudo traer la foto.'));
    return () => { vivo = false; };
  }, [factura]);

  const poner = (campo: keyof typeof d, valor: string) => { setD(a => ({ ...a, [campo]: valor })); setError(''); };

  const elegirFoto = async (archivo?: File) => {
    if (!archivo) return;
    try {
      setFoto(await reducirFoto(archivo));
      setFotoNueva(true);
      setError('');
    } catch {
      setError('No se pudo abrir esa imagen. Prueba con otra.');
    }
  };

  const total = leerMonto(d.total);
  const partes = [d.base_iva, d.base_0, d.iva].map(leerMonto);
  const noSuma = total > 0 && partes.some(n => n > 0) && Math.abs(partes.reduce((s, n) => s + (n || 0), 0) - total) > 0.02;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const ruc = d.ruc_emisor.replace(/\D/g, ''), clave = d.clave_acceso.replace(/\D/g, '');
    if (!d.emisor.trim()) return setError('Escribe quién emitió la factura.');
    if (!d.fecha) return setError('Elige la fecha.');
    if (!(total > 0)) return setError('Escribe el total.');
    if (partes.some((n, i) => [d.base_iva, d.base_0, d.iva][i].trim() !== '' && !(n >= 0))) return setError('Revisa los subtotales: uno no es un número.');
    if (ruc && ruc.length !== 13) return setError('El RUC debe tener 13 dígitos.');
    if (clave && clave.length !== 49) return setError('La clave de acceso debe tener 49 dígitos.');
    setOcupado(true);
    setError('');
    try {
      await onGuardar({
        id: factura?.id, fecha: d.fecha, emisor: d.emisor.trim(), ruc_emisor: ruc, numero: d.numero.trim(), clave_acceso: clave,
        base_iva: partes[0] || 0, base_0: partes[1] || 0, iva: partes[2] || 0, total, categoria: d.categoria, a_mi_nombre: aMiNombre,
        categoria_gasto_id: contar ? categoriaGasto || null : null,
        ...(fotoNueva && foto ? { foto: foto.split(',')[1] } : {}),
      });
    } catch (x) {
      setError((x as { code?: string })?.code === '23505' ? 'Esa factura ya está guardada (mismo RUC y número).' : 'No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
      setOcupado(false);
    }
  };

  const quitar = async () => {
    if (!confirmar) return setConfirmar(true);
    setOcupado(true);
    try {
      await onQuitar!();
    } catch {
      setError('No se pudo quitar. Inténtalo de nuevo.');
      setOcupado(false);
    }
  };

  return (
    <Hoja titulo={factura ? 'Editar factura' : 'Nueva factura'} onCerrar={onCerrar}>
      <form onSubmit={enviar} className="space-y-4" noValidate>
        {foto && <img src={foto} alt="Foto de la factura" className="max-h-72 w-full rounded-xl bg-background object-contain" />}
        <label className="boton-suave w-full cursor-pointer focus-within:ring-2 focus-within:ring-primary/30">
          <ImagePlus className="h-5 w-5" /> {foto ? 'Cambiar foto' : 'Agregar foto'}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => { elegirFoto(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        <label className="block"><span className="etiqueta">Emisor</span>
          <input className="campo" value={d.emisor} maxLength={200} onChange={(e) => poner('emisor', e.target.value)} placeholder="Nombre del local" />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label><span className="etiqueta">Fecha</span>
            <input className="campo" type="date" value={d.fecha} onChange={(e) => poner('fecha', e.target.value)} /></label>
          <label><span className="etiqueta">Categoría SRI</span>
            <select className="campo" value={d.categoria} onChange={(e) => poner('categoria', e.target.value)}>
              {CATEGORIAS_SRI.map(c => <option key={c}>{c}</option>)}
            </select></label>
          {MONTOS.map(m => (
            <label key={m.id}><span className="etiqueta">{m.texto}</span>
              <input className="campo tabular-nums" inputMode="decimal" autoComplete="off" placeholder="0,00" value={d[m.id]}
                onChange={(e) => /^[\d.,]*$/.test(e.target.value) && poner(m.id, e.target.value)} /></label>
          ))}
        </div>
        {noSuma && <p className="text-sm text-foreground-muted">Los subtotales más el IVA no suman el total. Puede haber propina o descuento.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="etiqueta">RUC del emisor</span>
            <input className="campo tabular-nums" inputMode="numeric" maxLength={13} value={d.ruc_emisor} onChange={(e) => poner('ruc_emisor', e.target.value)} /></label>
          <label><span className="etiqueta">Número</span>
            <input className="campo tabular-nums" maxLength={20} placeholder="001-001-000000123" value={d.numero} onChange={(e) => poner('numero', e.target.value)} /></label>
        </div>
        <label className="block"><span className="etiqueta">Clave de acceso (49 dígitos, opcional)</span>
          <input className="campo tabular-nums" inputMode="numeric" maxLength={60} value={d.clave_acceso} onChange={(e) => poner('clave_acceso', e.target.value)} /></label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--primary))]" checked={aMiNombre} onChange={(e) => setAMiNombre(e.target.checked)} />
          Emitida a mi nombre
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--primary))]" checked={contar} disabled={enlazada} onChange={(e) => setContar(e.target.checked)} />
          {enlazada ? 'Ya cuenta en mis gastos' : 'Contar también en mis gastos'}
        </label>
        {contar && (
          <label className="block"><span className="etiqueta">Categoría del gasto</span>
            <select className="campo" value={categoriaGasto} onChange={(e) => setGasto(e.target.value)}>
              {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select></label>
        )}
        {error && <p role="alert" className="text-sm text-gasto">{error}</p>}
        <div className="flex gap-2">
          <button type="submit" disabled={ocupado} className="boton flex-1">{ocupado ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Guardar'}</button>
          {onQuitar && <button type="button" disabled={ocupado} onClick={quitar} className="boton-suave text-gasto">{confirmar ? 'Sí, quitar' : 'Quitar'}</button>}
        </div>
      </form>
    </Hoja>
  );
}
