import { idCopy } from '~/landing/copy/id';

const MORE_NAMES: Readonly<Record<string, string>> = {
  'l2-t05-notes-to-financial-statements': 'Catatan atas Laporan Keuangan',
  'l2-t07-inventory-lifo': 'Persediaan: LIFO',
  'l2-t08-inventory-weighted-average': 'Persediaan: Rata-rata Tertimbang',
  'l2-t09-inventory-lcnrv': 'Nilai Terendah Biaya atau NRV',
  'l2-t10-receivables-bad-debt': 'Piutang dan Kerugian Piutang',
  'l2-t11-pppe-depreciation': 'Aset Tetap dan Penyusutan',
  'l2-t12-intangible-assets': 'Aset Takberwujud',
  'l2-t13-revenue-recognition': 'Pengakuan Pendapatan',
  'l2-t14-current-vs-noncurrent': 'Liabilitas Jangka Pendek dan Panjang',
  'l2-t15-earnings-per-share': 'Laba per Saham',
  'l2-t16-statement-ratios': 'Rasio Laporan Keuangan',
  'l3-t03-process-costing': 'Harga Pokok Proses',
  'l3-t04-activity-based-costing': 'Biaya Berbasis Aktivitas',
  'l3-t06-variable-costing': 'Perhitungan Biaya Variabel',
  'l3-t07-absorption-costing': 'Perhitungan Biaya Penuh',
  'l3-t09-flexible-budget': 'Anggaran Fleksibel',
  'l3-t10-standard-costing-variance': 'Biaya Standar dan Analisis Selisih',
  'l3-t11-responsibility-accounting': 'Akuntansi Pertanggungjawaban',
  'l3-t12-transfer-pricing': 'Harga Transfer',
  'l3-t13-relevant-cost-decisions': 'Biaya Relevan untuk Keputusan',
  'l3-t14-capital-budgeting': 'Penganggaran Modal',
  'l3-t15-balanced-scorecard': 'Balanced Scorecard',
  'l3-t16-inventory-management': 'Manajemen Persediaan',
  'l4-t02-business-combinations': 'Kombinasi Bisnis',
  'l4-t03-intercompany-eliminations': 'Eliminasi Antarperusahaan',
  'l4-t04-foreign-currency-translation': 'Penjabaran Mata Uang Asing',
  'l4-t05-stockholders-equity-transactions': 'Transaksi Ekuitas Pemegang Saham',
  'l4-t08-lease-accounting': 'Akuntansi Sewa',
  'l4-t09-stock-based-compensation': 'Kompensasi Berbasis Saham',
  'l4-t10-earnings-management': 'Manajemen Laba',
  'l4-t12-audit-evidence': 'Bukti Audit',
  'l4-t14-audit-sampling': 'Sampling Audit',
  'l4-t15-audit-report': 'Opini Laporan Audit',
  'l4-t16-tax-planning': 'Perencanaan Pajak',
  'l4-t17-vat-gst': 'PPN dan GST',
  'l4-t18-ethics': 'Etika Profesi',
};

export const CONCEPT_NAMES: Readonly<Record<string, string>> = { ...(idCopy.common.topics as Record<string, string>), ...MORE_NAMES };

export const LEVEL_NAMES: readonly string[] = idCopy.courses.levels.map((level) => level.title);

export function conceptName(id: string): string {
  return CONCEPT_NAMES[id] ?? id;
}
