/**
 * Uji UI end-to-end (headless) — menangkap error runtime & console.
 * Jalankan: node scripts/ui-test.mjs [url]
 */
import { chromium } from 'playwright'

const URL = process.argv[2] || 'http://localhost:5173/'

let pass = 0
let fail = 0
const issues = []

function check(name, ok, detail = '') {
  if (ok) {
    pass += 1
    console.log(`  \u2713 ${name}`)
  } else {
    fail += 1
    issues.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  \u2717 ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })

const consoleErrors = []
const pageErrors = []
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text())
})
page.on('pageerror', (err) => pageErrors.push(err.message))

const navBtn = (name) => page.locator('aside nav button').filter({ hasText: name }).first()

await page.goto(URL, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)

console.log('\n=== 0. Install baru mulai BERSIH ===')
/* App tidak boleh memuat data contoh secara otomatis anymore. */
const freshState = await page.evaluate(() => {
  const raw = localStorage.getItem('ft_state_v1')
  if (!raw) return { missing: true }
  const s = JSON.parse(raw)
  return {
    missing: false,
    tx: s.transactions?.length ?? -1,
    goals: s.goals?.length ?? -1,
    budgets: Object.keys(s.budgets ?? {}).length,
    sampleLoaded: s.sampleLoaded,
  }
})
check('state awal tersimpan di localStorage', !freshState.missing)
check(
  'install baru tanpa transaksi (bersih)',
  freshState.tx === 0 && freshState.goals === 0 && freshState.budgets === 0,
  JSON.stringify(freshState),
)
check('data contoh tidak dimuat otomatis', freshState.sampleLoaded !== true)
check(
  'panel welcome "Mulai dari nol" tampil',
  (await page.locator('text=Mulai dari nol').count()) > 0,
)
check(
  'tombol "Isi Data Contoh" tersedia di dashboard kosong',
  (await page.locator('button:has-text("Isi Data Contoh")').count()) > 0,
)
check(
  'kartu statistik tetap tampil dengan nilai nol',
  (await page.locator('text=Saldo Bulan Ini').count()) > 0,
)

console.log('\n=== 0b. Isi Data Contoh (manual) ===')
await page.locator('button:has-text("Isi Data Contoh")').first().click()
await page.waitForTimeout(700)
const filledState = await page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('ft_state_v1') || '{}')
  return { tx: s.transactions?.length ?? 0, sampleLoaded: s.sampleLoaded }
})
check('data contoh terisi setelah klik tombol', filledState.tx > 0, `tx=${filledState.tx}`)
check('ditandai sebagai data contoh', filledState.sampleLoaded === true)
check(
  'peringatan "Ini masih data contoh" tampil',
  (await page.locator('text=Ini masih data contoh').count()) > 0,
)

console.log('\n=== 1. Render awal ===')
check('judul halaman benar', (await page.title()).includes('FinTrack'))
check('kartu statistik tampil', (await page.locator('text=Saldo Bulan Ini').count()) > 0)
check('nama preset aktif tampil', (await page.locator('text=Preset Aktif').count()) > 0)
check(
  'sidebar punya grup menu',
  (await page.locator('aside nav').filter({ hasText: 'Perencanaan' }).count()) > 0,
)
check(
  'sidebar memakai ikon SVG',
  (await page.locator('aside nav button svg').count()) >= 6,
  `svg=${await page.locator('aside nav button svg').count()}`,
)

console.log('\n=== 2. Navigasi tab ===')
const tabs = [
  ['Transaksi', 'Riwayat Transaksi'],
  ['Preset Budget', 'Preset Pengelolaan Uang'],
  ['Budget Kategori', 'Budget per Kategori'],
  ['Laporan', 'Tren Arus Kas 6 Bulan'],
  ['Target Tabungan', 'Target Tabungan'],
]
for (const [nav, expected] of tabs) {
  await navBtn(nav).click()
  await page.waitForTimeout(350)
  const found = await page.locator(`text=${expected}`).count()
  check(`tab "${nav}" menampilkan "${expected}"`, found > 0, `count=${found}`)
}

console.log('\n=== 3. Preset bawaan tersedia ===')
await navBtn('Preset Budget').click()
await page.waitForTimeout(300)
for (const preset of [
  '50/30/20 Rule',
  '70/20/10 Rule',
  'Zero-Based Budgeting',
  'Envelope Method',
  'Pay Yourself First',
]) {
  const c = await page.locator(`text=${preset}`).count()
  check(`preset "${preset}" tersedia`, c > 0, `count=${c}`)
}

console.log('\n=== 4. Ganti preset & cek rasio ===')
await page.getByRole('button', { name: 'Pakai Preset Ini' }).first().click()
await page.waitForTimeout(400)
const activeBadge = await page.locator('text=Aktif').count()
check('preset ditandai Aktif', activeBadge > 0)

console.log('\n=== 5. Edit rasio (rebalance) ===')
const ratioInputs = page.locator('input[type="number"]')
const ratioCount = await ratioInputs.count()
check('input rasio tersedia (3 buah)', ratioCount >= 3, `count=${ratioCount}`)
if (ratioCount >= 3) {
  const before = []
  for (let i = 0; i < 3; i += 1) before.push(await ratioInputs.nth(i).inputValue())
  await ratioInputs.nth(2).fill('30')
  await page.waitForTimeout(350)
  const after = []
  for (let i = 0; i < 3; i += 1) after.push(await ratioInputs.nth(i).inputValue())
  const total = after.reduce((s, v) => s + Number(v || 0), 0)
  check('total rasio tetap 100 setelah edit', total === 100, `total=${total} (${after.join('/')})`)
  check('rasio tabungan mengikuti input', after[2] === '30', `savings=${after[2]}`)
  check('rasio lainnya menyesuaikan', before[0] !== after[0] || before[1] !== after[1], `${before.join('/')} -> ${after.join('/')}`)
}

console.log('\n=== 6. Tambah transaksi ===')
await navBtn('Dashboard').click()
await page.waitForTimeout(250)
await page.locator('header button:has-text("Transaksi")').first().click()
await page.waitForTimeout(400)
check('modal transaksi terbuka', (await page.locator('#tx-form').count()) > 0)
await page.locator('#tx-form input[inputmode="numeric"]').fill('123456')
await page.locator('#tx-form input[placeholder="misal Belanja bulanan supermarket"]').fill('Uji otomatis')
await page.locator('button:has-text("Simpan Transaksi")').click()
await page.waitForTimeout(600)
check('modal tertutup setelah simpan', (await page.locator('#tx-form').count()) === 0)
await navBtn('Transaksi').click()
await page.waitForTimeout(500)
const txFound = await page.locator('text=Uji otomatis').count()
check('transaksi baru muncul di daftar', txFound > 0, `count=${txFound}`)
check('nominal transaksi tersimpan', (await page.locator('text=123.456').count()) > 0)

console.log('\n=== 7. Grafik ter-render ===')
await navBtn('Laporan').click()
await page.waitForTimeout(900)
const svgCount = await page.locator('.recharts-wrapper').count()
check('chart Recharts ter-render', svgCount >= 2, `wrapper=${svgCount}`)

console.log('\n=== 8. Dark mode ===')
await navBtn('Dashboard').click()
await page.waitForTimeout(250)
await page.locator('button[aria-label="Ganti tema"]').click()
await page.waitForTimeout(400)
check('mode gelap aktif', await page.evaluate(() => document.documentElement.classList.contains('dark')))

console.log('\n=== 9. Navigasi bulan ===')
const monthBefore = await page.locator('header span.border-x').innerText()
await page.locator('button[aria-label="Bulan berikutnya"]').click()
await page.waitForTimeout(400)
const monthAfter = await page.locator('header span.border-x').innerText()
check('bulan berpindah', monthBefore !== monthAfter, `${monthBefore} -> ${monthAfter}`)
await page.locator('button[aria-label="Bulan sebelumnya"]').click()
await page.waitForTimeout(400)

console.log('\n=== 10. Target tabungan ===')
await navBtn('Target Tabungan').click()
await page.waitForTimeout(350)
check('kartu target tampil', (await page.locator('text=Dana Darurat 3 Bulan').count()) > 0)

console.log('\n=== 11. Budget kategori ===')
await navBtn('Budget Kategori').click()
await page.waitForTimeout(400)
const budgetInputs = await page.locator('input[inputmode="numeric"]').count()
check('input limit budget per kategori tampil', budgetInputs >= 10, `count=${budgetInputs}`)

console.log('\n=== 12. Panel Sinkronisasi ===')
await navBtn('Dashboard').click()
await page.waitForTimeout(300)
const syncBtn = page.locator('header button[aria-label^="Status sinkronisasi"]')
check('badge sinkronisasi tampil di header', (await syncBtn.count()) > 0)
await syncBtn.click()
await page.waitForTimeout(450)
check('panel sinkronisasi terbuka', (await page.locator('text=Sinkronisasi Lintas Perangkat').count()) > 0)

/*
 * App bisa berada di 2 kondisi, tergantung env var:
 *  - BELUM terkonfigurasi (lokal/dev) → panel menjelaskan mode lokal + cara setup
 *  - SUDAH terkonfigurasi (deploy live) → panel menampilkan form login/daftar
 * Test harus menyesuaikan, bukan menganggap salah satu kondisi sebagai bug.
 */
const configured =
  (await page.locator('text=Sinkronisasi belum dikonfigurasi').count()) === 0
if (configured) {
  check('form auth tampil saat sudah terkonfigurasi', (await page.locator('input[type="email"]').count()) > 0)
  check('input password tampil saat sudah terkonfigurasi', (await page.locator('input[type="password"]').count()) > 0)
  check('tombol Daftar tampil saat sudah terkonfigurasi', (await page.locator('button:has-text("Daftar")').count()) > 0)
} else {
  check(
    'mode lokal dijelaskan saat belum dikonfigurasi',
    (await page.locator('text=Sinkronisasi belum dikonfigurasi').count()) > 0,
  )
  const envHint = await page.locator('text=VITE_SUPABASE_URL').count()
  check('petunjuk env var ditampilkan', envHint > 0)
}
await page.locator('button[aria-label="Tutup"]').first().click()
await page.waitForTimeout(300)

console.log('\n=== 13. Tombol Sinkronisasi di sidebar ===')
const sidebarSync = page.locator('aside button:has-text("Sinkronisasi")')
check('tombol sinkronisasi ada di sidebar', (await sidebarSync.count()) > 0)
await sidebarSync.click()
await page.waitForTimeout(450)
check('panel terbuka dari sidebar', (await page.locator('text=Sinkronisasi Lintas Perangkat').count()) > 0)
await page.locator('button[aria-label="Tutup"]').first().click()
await page.waitForTimeout(300)

console.log('\n=== 13b. Pengaturan & Data ===')
await page.locator('button:has-text("Kelola Data")').first().click()
await page.waitForTimeout(450)
check(
  'modal Kelola Data terbuka',
  (await page.locator('text=Kelola Data').count()) > 0,
)
check(
  'tombol "Isi Data Contoh" ada di pengaturan',
  (await page.locator('button:has-text("Isi Data Contoh")').count()) > 0,
)
check(
  'tombol "Hapus Semua Data" ada di pengaturan',
  (await page.locator('button:has-text("Hapus Semua Data")').count()) > 0,
)
check(
  'tombol export CSV tetap ada',
  (await page.locator('button:has-text("Export CSV")').count()) > 0,
)
await page.locator('button[aria-label="Tutup"]').first().click()
await page.waitForTimeout(300)

console.log('\n=== 14. Data tersimpan (local-first) ===')
await navBtn('Transaksi').click()
await page.waitForTimeout(400)
const persisted = await page.evaluate(() => {
  const raw = localStorage.getItem('ft_state_v1')
  if (!raw) return null
  const s = JSON.parse(raw)
  return {
    hasTransactions: Array.isArray(s.transactions),
    hasUpdatedAt: s.transactions?.every((t) => typeof t.updatedAt === 'number'),
    budgetShape: typeof s.budgets?.makanan === 'object',
  }
})
check('state tersimpan di localStorage', persisted !== null)
check('transaksi punya updatedAt', persisted?.hasUpdatedAt === true)
check('budget format sinkronisasi-aware', persisted?.budgetShape === true)

console.log('\n=== 15. Ikon emoji ter-render (regresi escape JSX) ===')
await navBtn('Dashboard').click()
await page.waitForTimeout(400)
const bodyText = await page.locator('body').innerText()
check('tidak ada escape unicode literal di DOM', !bodyText.includes('\\u{'), 'ditemukan \\u{ di teks')
const emojiIcons = await page.locator('span').filter({ hasText: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u }).count()
check('ikon emoji tampil', emojiIcons > 0, `jumlah=${emojiIcons}`)

console.log('\n=== 16. Error runtime ===')
const realPageErrors = pageErrors.filter((e) => !e.includes('Download the React DevTools'))
check('tidak ada uncaught exception', realPageErrors.length === 0, realPageErrors.join(' | '))
const realConsoleErrors = consoleErrors.filter(
  (e) => !e.includes('favicon') && !e.includes('Failed to load resource'),
)
check('tidak ada console error', realConsoleErrors.length === 0, realConsoleErrors.slice(0, 3).join(' | '))

await page.screenshot({ path: 'screenshots/dashboard.png', fullPage: false })
await navBtn('Laporan').click()
await page.waitForTimeout(900)
await page.screenshot({ path: 'screenshots/laporan.png', fullPage: false })
await navBtn('Preset Budget').click()
await page.waitForTimeout(500)
await page.screenshot({ path: 'screenshots/preset.png', fullPage: false })

await browser.close()

console.log(`\n${'='.repeat(46)}`)
console.log(`HASIL UJI UI: ${pass} lulus, ${fail} gagal`)
if (fail > 0) {
  console.log('\nGagal:')
  issues.forEach((i) => console.log(`  - ${i}`))
  process.exit(1)
}
console.log('Semua pemeriksaan UI lulus.\n')
