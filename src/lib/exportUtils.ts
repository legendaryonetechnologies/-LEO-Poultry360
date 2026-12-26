import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BusinessProfile } from '@/domain/types';

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(ws);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, unknown>[]) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function exportTableToPdf(options: {
  title: string;
  subtitle?: string;
  filename: string;
  columns: string[];
  rows: (string | number)[][];
  profile: BusinessProfile;
  summaryLine?: string;
}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header band
  doc.setFillColor(35, 42, 25); // deep olive
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(251, 247, 240);
  doc.setFontSize(16);
  doc.text('LEO Poultry360', 40, 30);
  doc.setFontSize(9);
  doc.setTextColor(223, 155, 53); // amber
  doc.text(`${options.profile.farmName}  |  Powered by ${options.profile.companyName}`, 40, 48);

  doc.setTextColor(251, 247, 240);
  doc.setFontSize(12);
  doc.text(options.title, pageWidth - 40, 30, { align: 'right' });
  doc.setFontSize(8.5);
  doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, pageWidth - 40, 48, { align: 'right' });

  let startY = 88;
  if (options.subtitle) {
    doc.setTextColor(92, 83, 67);
    doc.setFontSize(9.5);
    doc.text(options.subtitle, 40, startY);
    startY += 16;
  }

  autoTable(doc, {
    startY,
    head: [options.columns],
    body: options.rows,
    styles: { fontSize: 8.2, cellPadding: 5, textColor: [38, 33, 24] },
    headStyles: { fillColor: [74, 93, 35], textColor: [255, 253, 249], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 244, 236] },
    margin: { left: 40, right: 40, bottom: 45 },
  });

  if (options.summaryLine) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 40;
    doc.setTextColor(38, 33, 24);
    doc.setFontSize(9);
    doc.text(options.summaryLine, 40, Math.min(finalY + 20, doc.internal.pageSize.getHeight() - 32));
  }

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(7.5);
  doc.setTextColor(132, 121, 102);
  doc.text(
    `${options.profile.invoiceFooter}  ·  Demo records only (frontend browser storage)`,
    40,
    pageHeight - 16
  );

  doc.save(options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`);
}
