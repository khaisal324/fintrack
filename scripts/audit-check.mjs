/**
 * Skrip audit otomatis — memverifikasi logika inti FinTrack.
 * Jalankan: node scripts/audit-check.mjs
 */
import {
  computeAllocation,
  normalizeRatios,
  rebalanceRatios,
  splitEven,
  suggestBudgets,
} from '../src/lib/budget.js'
import { BUILTIN_PRESETS, CATEGORIES } from '../src/lib/presets.js'
import { buildSeedBudgets, buildSeedGoals, buildSeedTransactions, buildSampleState } from '../src/lib/seed.js'
import { createEmptyState } from '../src/lib/defaultState.js'
import { normalizeShape } from '../src/lib/merge.js'
import { readFileSync } from 'node:fs'
import { budgetLimits } from '../src/lib/merge.js'
import {
  formatIDR,
  formatDate,
  monthKey,
  lastMonths,
  parseAmount,
  pct,
  shiftMonth,
  currentMonthKey,
} from '../src/lib/format.js'

let pass = 0
let fail = 0
const failures = []

function check(name, condition, detail = '') {
  if (condition) {
    pass += 1
    console.log(`  \u2713 ${name}`)
  } else {
    fail += 1
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  \u2717 ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

function eq(name, actual, expected) {
  check(name, actual === expected, `harapan ${expected},got ${actual}`)
}

console.log('\n=== 1. Formatting ===')
eq('formatIDR thousands', formatIDR(1500000), 'Rp 1.500.000')
eq('formatIDR zero', formatIDR(0), 'Rp 0')
eq('parseAmount strip non-numeric', parseAmount('25.000'), 25000)
eq('parseAmount empty', parseAmount(''), 0)
eq('parseAmount letters', parseAmount('abc12'), 12)
eq('pct normal', pct(50, 200), 25)
eq('pct zero whole', pct(10, 0), 0)
eq('formatDate', formatDate('2026-12-05'), '5 Des 2026')
eq('currentMonthKey format', /^\d{4}-\d{2}$/.test(currentMonthKey()), true)

console.log('\n=== 2. Navigasi bulan ===')
eq('shiftMonth +1', shiftMonth('2026-12', 1), '2027-01')
eq('shiftMonth -1', shiftMonth('2026-01', -1), '2025-12')
eq('lastMonths length', lastMonths('2026-12', 6).length, 6)
eq('lastMonths terakhir = bulan acuan', lastMonths('2026-12', 6)[5], '2026-12')
eq('lastModules urut', lastMonths('2026-03', 6)[0], '2025-10')

console.log('\n=== 3. Preset 50/30/20 ===')
const p503020 = BUILTIN_PRESETS.find((p) => p.id === 'rule-503020')
const income = 10000000
const a1 = computeAllocation({
  preset: p503020,
  income,
  expenses: [],
  budgets: {},
})
const g1 = Object.fromEntries(a1.groups.map((g) => [g.key, g]))
eq('total budget = pemasukan', a1.totalBudget, income)
eq('needs = 50%', g1.needs.budget, 5000000)
eq('wants = 30%', g1.wants.budget, 3000000)
eq('savings = 20%', g1.savings.budget, 2000000)
eq('sisa = 0', a1.leftover, 0)
eq('jumlah kategori baris', a1.categories.length, CATEGORIES.length)
eq('total budget kategori = total budget grup', a1.categories.reduce((s, c) => s + c.budget, 0), a1.totalBudget)
eq('budget kategori tidak bocor pembulatan', a1.totalBudget, income)

console.log('\n=== 4. Preset 70/20/10 ===')
const p702010 = BUILTIN_PRESETS.find((p) => p.id === 'rule-702010')
const a2 = computeAllocation({ preset: p702010, income, expenses: [], budgets: {} })
const g2 = Object.fromEntries(a2.groups.map((g) => [g.key, g]))
eq('needs = 70%', g2.needs.budget, 7000000)
eq('wants = 20%', g2.wants.budget, 2000000)
eq('total budget 70/20/10 tepat', a2.totalBudget, income)
eq('sisa 70/20/10 = 0', a2.leftover, 0)
eq('savings = 10%', g2.savings.budget, 1000000)

console.log('\n=== 5. Pengeluaran & over-budget ===')
const expenses = [
  { id: '1', type: 'expense', amount: 3000000, categoryId: 'makanan', date: '2026-12-02' },
  { id: '2', type: 'expense', amount: 2500000, categoryId: 'makanan', date: '2026-12-03' },
  { id: '3', type: 'expense', amount: 500000, categoryId: 'hiburan', date: '2026-12-04' },
]
const a3 = computeAllocation({ preset: p503020, income, expenses, budgets: {} })
eq('total pengeluaran', a3.totalExpense, 6000000)
eq('saldo = pemasukan - pengeluaran', a3.balance, 4000000)
const makan = a3.categories.find((c) => c.id === 'makanan')
eq('pengeluaran makanan teragregasi', makan.spent, 5500000)
check('kategori over budget terdeteksi', makan.over === true, `over=${makan.over}`)
check('kategori over punya remaining negatif', makan.remaining < 0)
const hib = a3.categories.find((c) => c.id === 'hiburan')
check('kategori non-over', hib?.over === false)

console.log('\n=== 6. Envelope Method ===')
const pEnv = BUILTIN_PRESETS.find((p) => p.id === 'envelope')
const envBudgets = { makanan: 2000000, hiburan: 1000000 }
const a4 = computeAllocation({ preset: pEnv, income, expenses, budgets: envBudgets })
const m4 = a4.categories.find((c) => c.id === 'makanan')
eq('budget kategori dari manual', m4.budget, 2000000)
eq('total budget envelope = jumlah manual', a4.totalBudget, 3000000)
eq('sisa envelope', a4.leftover, 7000000)

console.log('\n=== 7. Zero-Based Budgeting ===')
const pZero = BUILTIN_PRESETS.find((p) => p.id === 'zero')
const zeroBudgets = { makanan: 4000000, tagihan: 3000000, hiburan: 3000000 }
const a5 = computeAllocation({ preset: pZero, income, expenses, budgets: zeroBudgets })
eq('total budget zero-based', a5.totalBudget, 10000000)
eq('sisa zero-based = 0', a5.leftover, 0)
const a5b = computeAllocation({
  preset: pZero,
  income,
  expenses,
  budgets: { makanan: 4000000 },
})
eq('sisa zero-based > 0 bila kurang dialokasikan', a5b.leftover, 6000000)
const a5c = computeAllocation({
  preset: pZero,
  income,
  expenses,
  budgets: { makanan: 4000000, tagihan: 9000000 },
})
eq('sisa negatif bila kelebihan alokasi', a5c.leftover, -3000000)

console.log('\n=== 8. Pay Yourself First ===')
const pPF = BUILTIN_PRESETS.find((p) => p.id === 'pay-yourself-first')
const a6 = computeAllocation({ preset: pPF, income, expenses: [], budgets: {} })
const g6 = Object.fromEntries(a6.groups.map((g) => [g.key, g]))
eq('savings default 10%', g6.savings.budget, 1000000)
eq('sisa dibagi needs+wants', g6.needs.budget + g6.wants.budget, 9000000)
eq('total budget = pemasukan', a6.totalBudget, income)
const a7 = computeAllocation({
  preset: pPF,
  config: { savings: 20 },
  income,
  expenses: [],
  budgets: {},
})
const g7 = Object.fromEntries(a7.groups.map((g) => [g.key, g]))
eq('savings 20% via config', g7.savings.budget, 2000000)
eq('pay-first config total 100', a7.ratios.needs + a7.ratios.wants + a7.ratios.savings, 100)
eq('pay-first total budget = pemasukan', a7.totalBudget, income)
eq('pay-first sisa nol', a7.leftover, 0)

console.log('\n=== 9. Normalisasi rasio ===')
const nr = normalizeRatios({ type: 'ratio', ratios: { needs: 50, wants: 30, savings: 30 } })
eq('rasio dinormalisasi ke 100', nr.needs + nr.wants + nr.savings, 100)
const nr2 = normalizeRatios({ type: 'ratio', ratios: { needs: 50, wants: 30, savings: 20 } })
eq('rasio valid tidak diubah', nr2.savings, 20)
const nr3 = normalizeRatios({ type: 'ratio', ratios: { needs: 50, wants: 30, savings: 20 } }, {
  needs: 44,
  wants: 26,
  savings: 30,
})
eq('config override dipakai', nr3.savings, 30)
eq('config override total 100', nr3.needs + nr3.wants + nr3.savings, 100)

console.log('\n=== 9b. Rebalance rasio (edit satu field) ===')
const rb1 = rebalanceRatios({ needs: 50, wants: 30, savings: 20 }, 'savings', 30)
eq('savings mengikuti input', rb1.savings, 30)
eq('total rebalance tetap 100', rb1.needs + rb1.wants + rb1.savings, 100)
eq('needs sisa proporsional', rb1.needs, 44)
eq('wants sisa proporsional', rb1.wants, 26)
const rb2 = rebalanceRatios({ needs: 50, wants: 30, savings: 20 }, 'needs', 70)
eq('needs mengikuti input', rb2.needs, 70)
eq('total rebalance tetap 100 (needs)', rb2.needs + rb2.wants + rb2.savings, 100)
const rb3 = rebalanceRatios({ needs: 0, wants: 0, savings: 0 }, 'savings', 40)
eq('rebalance dari nol membagi rata', rb3.needs, 30)
eq('rebalance dari nol total 100', rb3.needs + rb3.wants + rb3.savings, 100)
const rb4 = rebalanceRatios({ needs: 50, wants: 30, savings: 20 }, 'savings', 150)
eq('nilai >100 dibatasi', rb4.savings, 100)
eq('nilai >100 total 100', rb4.needs + rb4.wants + rb4.savings, 100)
const rb5 = rebalanceRatios({ needs: 50, wants: 30, savings: 20 }, 'savings', 0)
eq('nilai 0 valid', rb5.savings, 0)
eq('nilai 0 total 100', rb5.needs + rb5.wants + rb5.savings, 100)

console.log('\n=== 9c. splitEven tidak bocor pembulatan ===')
const se = splitEven(2000000, 3)
eq('jumlah bagian = 3', se.length, 3)
eq('jumlah splitEven = total', se.reduce((s, v) => s + v, 0), 2000000)
const se2 = splitEven(1000000, 5)
eq('jumlah splitEven (5 bagian) = total', se2.reduce((s, v) => s + v, 0), 1000000)
eq('splitEven 0 kategori', splitEven(500, 0).length, 0)

console.log('\n=== 10. Budget manual pada preset ratio ===')
const a8 = computeAllocation({
  preset: p503020,
  income,
  expenses: [],
  budgets: { makanan: 1000000 },
})
const m8 = a8.categories.find((c) => c.id === 'makanan')
eq('budget manual diprioritaskan', m8.budget, 1000000)

console.log('\n=== 11. Rekomendasi budget ===')
const sug = suggestBudgets({ preset: p503020, income, config: {} })
eq('jumlah rekomendasi = jumlah kategori', Object.keys(sug).length, CATEGORIES.length)
const sugSum = Object.values(sug).reduce((s, v) => s + v, 0)
check('total rekomendasi mendekati pemasukan', Math.abs(sugSum - income) < 100000, `total=${sugSum}`)
const sugEnv = suggestBudgets({ preset: pEnv, income, config: {} })
eq('envelope tidak diberi rekomendasi otomatis', Object.keys(sugEnv).length, 0)

console.log('\n=== 12. Edge case: pemasukan 0 ===')
const a9 = computeAllocation({ preset: p503020, income: 0, expenses: [], budgets: {} })
eq('budget 0 tanpa NaN', a9.totalBudget, 0)
eq('balance 0', a9.balance, 0)
check('tidak ada NaN di groups', a9.groups.every((g) => Number.isFinite(g.budget)))

console.log('\n=== 13. Edge case: pengeluaran melebihi budget ===')
const a10 = computeAllocation({
  preset: p503020,
  income: 1000000,
  expenses: [
    { id: 'x', type: 'expense', amount: 5000000, categoryId: 'makanan', date: '2026-12-01' },
  ],
  budgets: {},
})
check('saldo negatif terdeteksi', a10.balance < 0, `balance=${a10.balance}`)

console.log('\n=== 14. Edge case: kategori tak dikenal ===')
const a11 = computeAllocation({
  preset: p503020,
  income,
  expenses: [
    { id: 'z', type: 'expense', amount: 1000, categoryId: 'kategori-hilang', date: '2026-12-01' },
  ],
  budgets: {},
})
eq('total pengeluaran tetap terhitung', a11.totalExpense, 1000)

console.log('\n=== 15. Validasi income vs expense ===')
const mixed = computeAllocation({
  preset: p503020,
  income: 10000000,
  expenses: [
    { id: 'a', type: 'income', amount: 5000000, date: '2026-12-01' },
    { id: 'b', type: 'expense', amount: 1000000, date: '2026-12-02' },
  ],
  budgets: {},
})
eq('income tidak dihitung sebagai pengeluaran', mixed.totalExpense, 1000000)

console.log('\n=== 16. Konsistensi data seed (tampilan awal) ===')
const seedTx = buildSeedTransactions()
const nowMonth = currentMonthKey()
const seedThisMonth = seedTx.filter((t) => monthKey(t.date) === nowMonth)
const seedIncome = seedThisMonth
  .filter((t) => t.type === 'income')
  .reduce((s, t) => s + t.amount, 0)
eq('pemasukan seed bulan ini = 20.500.000', seedIncome, 20500000)
const seedBudgets = buildSeedBudgets()
const seedLimits = budgetLimits(seedBudgets)
const seedBudgetTotal = Object.values(seedLimits).reduce((s, v) => s + v, 0)
eq('total limit seed = 20.500.000', seedBudgetTotal, 20500000)
eq('semua kategori punya limit seed', Object.keys(seedBudgets).length, CATEGORIES.length)
check(
  'setiap limit seed punya updatedAt',
  Object.values(seedBudgets).every((b) => typeof b?.updatedAt === 'number' && b.updatedAt > 0),
)
const aSeed = computeAllocation({
  preset: p503020,
  income: seedIncome,
  expenses: seedThisMonth.filter((t) => t.type === 'expense'),
  budgets: seedLimits,
})
eq('sisa alokasi awal = 0', aSeed.leftover, 0)
eq('total budget awal = pemasukan', aSeed.totalBudget, seedIncome)
check('tidak ada kategori over budget di awal', aSeed.categories.every((c) => !c.over))
check('ada kategori mendekati batas (demo alert)', aSeed.categories.some((c) => c.warning))
check('saldo awal positif', aSeed.balance > 0, `balance=${aSeed.balance}`)
eq('target seed terisi', buildSeedGoals().length, 2)

// Data 6 bulan untuk grafik tren
const monthsCovered = new Set(seedTx.map((t) => monthKey(t.date)))
check('data mencakup 6 bulan (grafik tren)', monthsCovered.size >= 6, `bulan=${monthsCovered.size}`)
check('data bulan lama bermasalah', seedTx.every((t) => Number(t.amount) > 0))
check('tidak ada transaksi duplikat id', new Set(seedTx.map((t) => t.id)).size === seedTx.length)

/* =======================================================================
 * DATA AWAL BERSIH — app tidak boleh memuat data contoh otomatis
 * ======================================================================= */
console.log('\n=== Data awal bersih ===')

const freshState = createEmptyState()
eq('state kosong: transaksi', freshState.transactions.length, 0)
eq('state kosong: budget', Object.keys(freshState.budgets).length, 0)
eq('state kosong: target', freshState.goals.length, 0)
eq('state kosong: preset kustom', freshState.customPresets.length, 0)
eq('state kosong: sampleLoaded', freshState.sampleLoaded, false)
eq(
  'state kosong punya bentuk kanonik sama dengan normalizeShape',
  Object.keys(normalizeShape(freshState)).sort().join(','),
  Object.keys(freshState).filter((k) => k !== 'sampleLoaded').sort().join(','),
)

const sampleState = buildSampleState(1700000000000)
check('data contoh: punya transaksi', sampleState.transactions.length > 0)
check('data contoh: punya budget', Object.keys(sampleState.budgets).length > 0)
check('data contoh: punya target', sampleState.goals.length > 0)
check('data contoh: ditandai sampleLoaded', sampleState.sampleLoaded === true)
check(
  'data contoh: semua transaksi punya updatedAt',
  sampleState.transactions.every((t) => typeof t.updatedAt === 'number' && t.updatedAt > 0),
)
check(
  'data contoh: semua target punya updatedAt',
  sampleState.goals.every((g) => typeof g.updatedAt === 'number' && g.updatedAt > 0),
)
eq(
  'sampleLoaded tidak ikut ke bentuk kanonik (tidak terkirim ke server)',
  'sampleLoaded' in normalizeShape(sampleState),
  false,
)

/*
 * Guard regresi: hook useFinance TIDAK boleh memuat data contoh otomatis.
 * Dipindai langsung dari source supaya tidak bisa terulang diam-diam.
 */
const useFinanceSource = readFileSync(
  new URL('../src/hooks/useFinance.js', import.meta.url),
  'utf8',
)
const initializerBlock = useFinanceSource.slice(
  useFinanceSource.indexOf('useState(() =>'),
  useFinanceSource.indexOf('const [month'),
)
check(
  'useFinance tidak memuat data contoh di state awal',
  !/buildSeedTransactions|buildSampleState/.test(initializerBlock),
  'ditemukan pemanggilan builder data contoh di initializer',
)
check('useFinance menyediakan aksi resetForNewAccount', /resetForNewAccount/.test(useFinanceSource))
check('useFinance menyediakan aksi loadSampleData', /loadSampleData/.test(useFinanceSource))

console.log(`\n${'='.repeat(46)}`)
console.log(`HASIL AUDIT: ${pass} lulus, ${fail} gagal`)
if (fail > 0) {
  console.log('\nGagal:')
  failures.forEach((f) => console.log(`  - ${f}`))
  process.exit(1)
}
console.log('Semua pemeriksaan logika inti lulus.\n')
