import * as XLSX from 'xlsx';
import { Transaction } from '../types';
import type { Factura } from '../hooks/useFacturas';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export function exportToExcel(transactions: Transaction[], filename: string = 'transacciones') {
  // Transform transactions to Excel format
  const data = transactions.map(t => {
    return {
      Fecha: format(new Date(t.fecha), 'dd/MM/yyyy', { locale: es }),
      Categoría: t.category || '',
      Tipo: t.tipo === 'Ingreso' || t.tipo === 'income' ? 'Ingreso' : 'Gasto',
      Monto: t.monto,
      Nota: t.descripcion || '',
    };
  });

  // Create workbook and worksheet
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(data);

  // Set column widths
  worksheet['!cols'] = [
    { wch: 12 }, // Fecha
    { wch: 20 }, // Categoría
    { wch: 10 }, // Tipo
    { wch: 12 }, // Monto
    { wch: 30 }, // Nota
  ];

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Transacciones');

  // Generate filename with date
  const dateStr = format(new Date(), 'yyyy-MM-dd');
  const fullFilename = `${filename}-${dateStr}.xlsx`;

  // Download file
  XLSX.writeFile(workbook, fullFilename);
}

export function exportarFacturas(facturas: Factura[], anio: number) {
  const libro = XLSX.utils.book_new();
  const hoja = XLSX.utils.json_to_sheet(facturas.map(f => ({
    Fecha: f.fecha.split('-').reverse().join('/'),
    Emisor: f.emisor,
    RUC: f.ruc_emisor || '',
    Número: f.numero || '',
    'Categoría SRI': f.categoria,
    'Subtotal con IVA': f.base_iva,
    'Subtotal 0 %': f.base_0,
    IVA: f.iva,
    Total: f.total,
    'A mi nombre': f.a_mi_nombre ? 'Sí' : 'No',
    'Clave de acceso': f.clave_acceso || '',
  })));
  hoja['!cols'] = [12, 36, 15, 20, 22, 16, 13, 10, 10, 12, 52].map(wch => ({ wch }));
  XLSX.utils.book_append_sheet(libro, hoja, `Facturas ${anio}`);
  XLSX.writeFile(libro, `facturas-${anio}.xlsx`);
}
