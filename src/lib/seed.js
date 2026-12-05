import { uid } from './format.js'
import { createEmptyState } from './defaultState.js'

function d(day) {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const mm = String(m).padStart(2, '0')
  return `${y}-${mm}-${String(day).padStart(2, '0')}`
}

/** Tanggal pada bulan ke-(n) lalu, relatif terhadap bulan berjalan. */
function prevMonthDate(monthsBack, day) {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth() - monthsBack, day)
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${String(d.getDate()).padStart(2, '0')}`
}

const tx = (type, amount, categoryId, date, note) => ({
  id: uid(),
  type,
  amount,
  categoryId,
  date,
  note,
})

/**
 * Data contoh.
 *
 * Bulan berjalan: pemasukan Rp 20.500.000, pengeluaran Rp 15.550.000,
 * limit budget Rp 20.500.000 (sisa dialokasikan = 0, tidak ada kategori
 * over budget, beberapa kategori di zona peringatan).
 *
 * 5 bulan sebelumnya diisi agar grafik "Tren Arus Kas 6 Bulan" bermakna
 * sejak aplikasi pertama dibuka.
 */
export function buildSeedTransactions() {
  const rows = []

  // --- 5 bulan sebelumnya -------------------------------------------------
  const history = [
    { back: 5, income: 19000000, extra: 1500000, expenseTotal: 14200000 },
    { back: 4, income: 19000000, extra: 0, expenseTotal: 15800000 },
    { back: 3, income: 19500000, extra: 2200000, expenseTotal: 13100000 },
    { back: 2, income: 19000000, extra: 800000, expenseTotal: 14900000 },
    { back: 1, income: 20500000, extra: 1200000, expenseTotal: 13800000 },
  ]

  for (const h of history) {
    rows.push(tx('income', h.income, 'gaji', prevMonthDate(h.back, 1), 'Gaji bulanan'))
    if (h.extra > 0) {
      rows.push(tx('income', h.extra, 'freelance', prevMonthDate(h.back, 12), 'Proyek freelance'))
    }
    // Sebar pengeluaran ke beberapa kategori inti
    rows.push(tx('expense', Math.round(h.expenseTotal * 0.34), 'tagihan', prevMonthDate(h.back, 2), 'Sewa & tagihan rutin'))
    rows.push(tx('expense', Math.round(h.expenseTotal * 0.18), 'makanan', prevMonthDate(h.back, 5), 'Belanja bulanan'))
    rows.push(tx('expense', Math.round(h.expenseTotal * 0.08), 'transport', prevMonthDate(h.back, 8), 'Transportasi'))
    rows.push(tx('expense', Math.round(h.expenseTotal * 0.12), 'tabungan', prevMonthDate(h.back, 1), 'Setoran tabungan'))
    rows.push(tx('expense', Math.round(h.expenseTotal * 0.16), 'belanja', prevMonthDate(h.back, 11), 'Belanja & hiburan'))
    rows.push(tx('expense', Math.round(h.expenseTotal * 0.12), 'investasi', prevMonthDate(h.back, 3), 'Investasi rutin'))
  }

  // --- Bulan berjalan -----------------------------------------------------
  rows.push(tx('income', 18000000, 'gaji', d(1), 'Gaji bulan ini'))
  rows.push(tx('income', 2500000, 'freelance', d(3), 'Proyek desain freelance'))
  rows.push(tx('expense', 5000000, 'tagihan', d(2), 'Sewa rumah + listrik + air'))
  rows.push(tx('expense', 1800000, 'makanan', d(2), 'Belanja bulanan supermarket'))
  rows.push(tx('expense', 950000, 'makanan', d(6), 'Makan & jajan Empirical'))
  rows.push(tx('expense', 1000000, 'transport', d(4), 'Bensin + ojek online'))
  rows.push(tx('expense', 1200000, 'hiburan', d(5), 'Nonton film & nongkrong'))
  rows.push(tx('expense', 850000, 'belanja', d(7), 'Baju & kebutuhan rumah'))
  rows.push(tx('expense', 2500000, 'tabungan', d(1), 'Setoran tabungan awal bulan'))
  rows.push(tx('expense', 1500000, 'investasi', d(2), 'Reksa dana bulanan'))
  rows.push(tx('expense', 300000, 'kesehatan', d(8), 'Obat & vitamin'))
  rows.push(tx('expense', 450000, 'pendidikan', d(9), 'Kursus online'))

  return rows
}

/**
 * Limit awal disetel realistis dan konsisten dengan data bulan berjalan
 * (pemasukan Rp 20.500.000, total limit Rp 20.500.000 -> sisa nol).
 */
export function buildSeedBudgets() {
  const ts = Date.now()
  const b = (limit) => ({ limit, updatedAt: ts })
  return {
    // Kebutuhan  (total 12.000.000)
    tagihan: b(6000000),
    makanan: b(3000000),
    transport: b(1200000),
    kesehatan: b(800000),
    pendidikan: b(1000000),
    // Keinginan (total 4.300.000)
    hiburan: b(1800000),
    belanja: b(1300000),
    lainnya: b(1200000),
    // Tabungan    (total 4.200.000)
    tabungan: b(2700000),
    investasi: b(1500000),
  }
}

export function buildSeedGoals() {
  return [
    {
      id: uid(),
      name: 'Dana Darurat 3 Bulan',
      target: 45000000,
      saved: 18500000,
      deadline: '2027-06-30',
      note: 'Target 3x pengeluaran bulanan',
    },
    {
      id: uid(),
      name: 'Renovasi Dapur',
      target: 15000000,
      saved: 6200000,
      deadline: '2027-03-31',
      note: 'Target akhir tahun sebelum harga bahan naik',
    },
  ]
}

/**
 * Bentuk state LENGKAP berisi data contoh.
 *
 * Tidak pernah dipanggil otomatis saat aplikasi dibuka — hanya dari
 * tombol "Isi Data Contoh" di Pengaturan. Tujuannya: akun baru selalu
 * mulai dari data yang bersih.
 */
export function buildSampleState(now = Date.now()) {
  const stamp = (record) => ({ ...record, updatedAt: now })
  return {
    ...createEmptyState(),
    transactions: buildSeedTransactions().map((t) => stamp(t)),
    budgets: buildSeedBudgets(),
    goals: buildSeedGoals().map((g) => stamp(g)),
    sampleLoaded: true,
  }
}
