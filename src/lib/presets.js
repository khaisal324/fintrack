export const GROUPS = {
  needs: { key: 'needs', label: 'Kebutuhan', short: 'Needs', color: '#0ea5e9', desc: 'Kebutuhan primer: makan, tagihan, transport.' },
  wants: { key: 'wants', label: 'Keinginan', short: 'Wants', color: '#f59e0b', desc: 'Keinginan: hiburan, jajan, belanja.' },
  savings: { key: 'savings', label: 'Tabungan & Investasi', short: 'Savings', color: '#10b981', desc: 'Tabungan, investasi, dana darurat.' },
}

export const GROUP_ORDER = ['needs', 'wants', 'savings']

export const CATEGORIES = [
  { id: 'makanan', name: 'Makanan & Drink', group: 'needs', icon: '\u{1F35C}', color: '#0ea5e9' },
  { id: 'tagihan', name: 'Tagihan & Utilitas', group: 'needs', icon: '\u{1F4E6}', color: '#6366f1' },
  { id: 'transport', name: 'Transport', group: 'needs', icon: '\u{1F697}', color: '#14b8a6' },
  { id: 'kesehatan', name: 'Kesehatan', group: 'needs', icon: '\u{1FA7A}', color: '#ec4899' },
  { id: 'pendidikan', name: 'Pendidikan', group: 'needs', icon: '\u{1F393}', color: '#8b5cf6' },
  { id: 'hiburan', name: 'Hiburan', group: 'wants', icon: '\u{1F3AE}', color: '#f59e0b' },
  { id: 'belanja', name: 'Belanja', group: 'wants', icon: '\u{1F6CD}', color: '#f97316' },
  { id: 'lainnya', name: 'Lainnya', group: 'wants', icon: '\u{1F4E1}', color: '#a3a3a3' },
  { id: 'tabungan', name: 'Tabungan', group: 'savings', icon: '\u{1F4B8}', color: '#10b981' },
  { id: 'investasi', name: 'Investasi', group: 'savings', icon: '\u{1F4C8}', color: '#22c55e' },
]

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]))

export const INCOME_CATEGORIES = [
  { id: 'gaji', name: 'Gaji /-shift' },
  { id: 'bonus', name: 'Bonus' },
  { id: 'freelance', name: 'Freelance / Side Job' },
  { id: 'usaha', name: 'Usaha' },
  { id: 'lain-income', name: 'Lainnya' },
]

/**
 * Built-in preset pengelolaan uang.
 * type:
 *  - ratio      : alokasi proporsional dari total pemasukan (needs/wants/savings)
 *  - envelope   : amplop digital, limit per kategori
 *  - zero       : zero-based budgeting, semua rupiah dialokasikan manual
 *  - pay-first  : tabung dulu di awal bulan, sisanya untuk operasional
 */
export const BUILTIN_PRESETS = [
  {
    id: 'rule-503020',
    name: '50/30/20 Rule',
    type: 'ratio',
    icon: '\u{1F3AF}',
    tagline: '50% kebutuhan \u00B7 30% keinginan \u00B7 20% tabungan',
    description:
      'Metode paling populer. Memakai 50% penghasilan untuk kebutuhan primer, 30% untuk keinginan, dan menyisihkan 20% untuk tabungan serta investasi.',
    ratios: { needs: 50, wants: 30, savings: 20 },
    default: true,
  },
  {
    id: 'rule-702010',
    name: '70/20/10 Rule',
    type: 'ratio',
    icon: '\u{1F4C8}',
    tagline: '70% kebutuhan \u00B7 20% keinginan \u00B7 10% tabungan',
    description:
      'Pilihan untuk pengguna yang baru mulai disiplin keuangan. Alokasi lebih longgar untuk kebutuhan, tabungan tetap dijaga minimal 10%.',
    ratios: { needs: 70, wants: 20, savings: 10 },
  },
  {
    id: 'zero-based',
    name: 'Zero-Based Budgeting',
    type: 'zero',
    icon: '\u{1F5D2}',
    tagline: 'Semua rupiah punya tujuan \u00B7 sisa harus nol',
    description:
      'Setiap rupiah pemasukan wajib dialokasikan ke pos tertentu sampai bersisa nol. Pos "Sisa untuk Dialokasikan" di dashboard membantu menutup kekurangan dengan setoran tabungan.',
    ratios: null,
  },
  {
    id: 'envelope',
    name: 'Envelope Method',
    type: 'envelope',
    icon: '\u{1F4E5}',
    tagline: 'Amplop digital \u00B7 limit per kategori',
    description:
      'Set limit belanja per kategori seperti amplop tunai. Pengeluaran yang melewati limit kategori akan memicu peringatan, dan sisa amplop bisa dipindah antar kategori.',
    ratios: null,
  },
  {
    id: 'pay-yourself-first',
    name: 'Pay Yourself First',
    type: 'pay-first',
    icon: '\u{1F4B0}',
    tagline: 'Tabung dulu di awal bulan \u00B7sisanya untuk hidup',
    description:
      'Sisihkan tabungan lebih dulu begitu pemasukan masuk, baru pakai sisanya untuk kebutuhan dan keinginan. Rasio tabungan bisa diatur sendiri, minimal 10%.',
    ratios: { needs: 60, wants: 30, savings: 10 },
  },
]

export const PRESET_TYPE_LABEL = {
  ratio: 'Aturan Proporsional',
  envelope: 'Amplop Digital',
  zero: 'Alokasi Nol',
  'pay-first': 'Tabung Duluan',
}

export function getPreset(presetId, customPresets = []) {
  return (
    BUILTIN_PRESETS.find((p) => p.id === presetId) ||
    customPresets.find((p) => p.id === presetId) ||
    BUILTIN_PRESETS[0]
  )
}
