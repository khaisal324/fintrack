/**
 * Uji end-to-end fitur akun: daftar akun baru (data harus BERSIH),
 * lalu hapus akun (data cloud + lokal hilang, akun dinonaktifkan).
 *
 * Menjalankan:
 *   VITE_SUPABASE_URL=... \
 *   VITE_SUPABASE_PUBLISHABLE_KEY=... \
 *   node scripts/account-e2e.mjs
 *
 * Skrip ini membangun aplikasi dengan env var di atas, disajikan secara
 * lokal, lalu mengendarai browser sungguhan.
 *
 * CATATAN: skrip ini membuat akun uji sungguhan di Supabase. Akun HARUS
 * dibersihkan manual setelahnya (dari SQL Editor:
 *   delete from auth.users where email = '<email-uji>';
 * ) atau skrip cleanup bawaan.
 */
import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { execSync } from 'node:child_process'

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '')
const PORT = 4188
const EMAIL = `e2e-akun-${Date.now()}@example.com`
const PASSWORD = 'E2eAkun12345!z'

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

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
}

function startServer(root, port) {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        let p = decodeURIComponent(req.url.split('?')[0])
        if (p.startsWith('/fintrack')) p = p.replace(/^\/fintrack/, '') || '/'
        if (p === '/' || p === '') p = '/index.html'
        const file = join(root, normalize(p).replace(/^(\.\.[/\\])+/, ''))
        if (!existsSync(file)) {
          res.writeHead(404)
          res.end('nf')
          return
        }
        const buf = await readFile(file)
        res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' })
        res.end(buf)
      } catch (e) {
        res.writeHead(500)
        res.end(String(e))
      }
    })
    server.listen(port, '127.0.0.1', () => resolve(server))
  })
}

/** Ambil access token dari session Supabase yang disimpan di localStorage. */
async function getToken(page) {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
    if (!key) return null
    try {
      return JSON.parse(localStorage.getItem(key))?.access_token ?? null
    } catch {
      return null
    }
  })
}

async function apiGet(token, path) {
  const res = await fetch(`${process.env.VITE_SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  })
  const text = await res.text()
  let body = null
  try {
    body = JSON.parse(text)
  } catch {
    body = text
  }
  return { status: res.status, body }
}

const run = async () => {
  console.log('=== Menyiapkan build aplikasi dengan kredensial Supabase ===')
  execSync('npm run build', { cwd: ROOT, stdio: 'pipe' })
  const server = await startServer(join(ROOT, 'dist'), PORT)
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
  const consoleErrors = []
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
  page.on('pageerror', (e) => consoleErrors.push(e.message))
  // "Hapus Semua Data" memakai window.confirm
  page.on('dialog', (d) => d.accept())

  try {
    console.log(`\n=== 1. Install baru mulai bersih ===`)
    await page.goto(`http://127.0.0.1:${PORT}/fintrack/`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(900)
    const fresh = await page.evaluate(() => {
      const raw = localStorage.getItem('ft_state_v1')
      const s = raw ? JSON.parse(raw) : {}
      return { tx: s.transactions?.length ?? -1, sampleLoaded: s.sampleLoaded }
    })
    check('state awal kosong (tanpa data contoh)', fresh.tx === 0, `tx=${fresh.tx}`)
    check('data contoh tidak dimuat otomatis', fresh.sampleLoaded !== true)

    console.log(`\n=== 2. Isi data contoh, lalu daftar akun baru ===`)
    await page.locator('button:has-text("Isi Data Contoh")').first().click()
    await page.waitForTimeout(800)
    const withSample = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('ft_state_v1') || '{}')
      return { tx: s.transactions?.length ?? 0 }
    })
    check('data contoh terisi di lokal', withSample.tx > 0, `tx=${withSample.tx}`)

    // Buka panel sinkronisasi & daftar
    await page.locator('header button[aria-label^="Status sinkronisasi"]').click()
    await page.waitForTimeout(600)
    // Tab auth: pakai selektor yang tidak ikut match badge "Belum Masuk"
    await page.locator('form .grid button', { hasText: 'Daftar' }).first().click()
    await page.waitForTimeout(400)
    await page.locator('input[type="email"]').fill(EMAIL)
    await page.locator('input[type="password"]').fill(PASSWORD)
    await page.locator('form button[type="submit"]').first().click()
    await page.waitForTimeout(3500)

    console.log(`\n=== 3. Akun baru harus BERSIH di cloud ===`)
    const token = await getToken(page)
    check('session login berhasil', Boolean(token))
    if (!token) throw new Error('tidak ada token — akun gagal didaftarkan')

    const me = await apiGet(token, 'profiles?select=id,data')
    check('baris profil dibuat di cloud', me.status === 200 && Array.isArray(me.body) && me.body.length === 1, `status=${me.status} body=${JSON.stringify(me.body).slice(0, 120)}`)

    const cloudData = me.body?.[0]?.data ?? {}
    const cloudTx = cloudData.transactions?.length ?? 0
    check('cloud TIDAK berisi data contoh', cloudTx === 0, `cloudTx=${cloudTx}`)
    check('cloud tidak punya budget', Object.keys(cloudData.budgets ?? {}).length === 0)
    check('cloud tidak punya target', (cloudData.goals ?? []).length === 0)

    const localAfter = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('ft_state_v1') || '{}')
      return { tx: s.transactions?.length ?? -1 }
    })
    check('state lokal ikut dikosongkan', localAfter.tx === 0, `tx=${localAfter.tx}`)
    check(
      'dashboard menampilkan onboarding "Mulai dari nol"',
      (await page.locator('text=Mulai dari nol').count()) > 0,
    )

    console.log(`\n=== 4. Tambah transaksi -> tersinkron ke cloud ===`)
    // Tutup panel sinkronisasi yang masih terbuka
    const closeBtn = page.locator('button[aria-label="Tutup"]')
    if (await closeBtn.count()) {
      await closeBtn.first().click()
      await page.waitForTimeout(400)
    }
    await page.locator('header button:has-text("Transaksi")').first().click()
    await page.waitForTimeout(600)
    await page.locator('#tx-form input[inputmode="numeric"]').fill('777000')
    await page.locator('#tx-form input[placeholder="misal Belanja bulanan supermarket"]').fill('Uji E2E')
    await page.locator('button:has-text("Simpan Transaksi")').click()
    await page.waitForTimeout(3200)

    const afterTx = await apiGet(token, 'profiles?select=data')
    const txCount = afterTx.body?.[0]?.data?.transactions?.length ?? 0
    check('transaksi tersinkron ke cloud', txCount === 1, `tx=${txCount}`)

    console.log(`\n=== 4b. "Hapus Semua Data" juga mengosongkan cloud ===`)
    await page.locator('button:has-text("Kelola Data")').first().click()
    await page.waitForTimeout(600)
    await page.locator('button:has-text("Hapus Semua Data")').click()
    await page.waitForTimeout(3000)
    const afterClear = await apiGet(token, 'profiles?select=id,data')
    const clearedTx = afterClear.body?.[0]?.data?.transactions?.length ?? 0
    const clearedBudgets = Object.keys(afterClear.body?.[0]?.data?.budgets ?? {}).length
    check(
      'data cloud ikut kosong setelah "Hapus Semua Data"',
      clearedTx === 0 && clearedBudgets === 0,
      `tx=${clearedTx} budgets=${clearedBudgets}`,
    )
    const localCleared = await page.evaluate(() => {
      const raw = localStorage.getItem('ft_state_v1')
      const s = raw ? JSON.parse(raw) : {}
      return { tx: s.transactions?.length ?? -1 }
    })
    check('data lokal ikut kosong', localCleared.tx === 0, `tx=${localCleared.tx}`)

    console.log(`\n=== 5. Hapus akun (konfirmasi 2 tahap) ===`)
    const closeBtn2 = page.locator('button[aria-label="Tutup"]')
    if (await closeBtn2.count()) {
      await closeBtn2.first().click()
      await page.waitForTimeout(400)
    }
    await page.locator('button:has-text("Kelola Data")').first().click()
    await page.waitForTimeout(600)
    check(
      'area akun menampilkan tombol "Hapus Akun & Semua Data"',
      (await page.locator('button:has-text("Hapus Akun & Semua Data")').count()) > 0,
    )
    await page.locator('button:has-text("Hapus Akun & Semua Data")').click()
    await page.waitForTimeout(600)
    check(
      'tahap 1: peringatan konsekuensi tampil',
      (await page.locator('text=Yang akan dihapus').count()) > 0,
    )
    await page.locator('button:has-text("Lanjut Hapus")').click()
    await page.waitForTimeout(500)
    check(
      'tahap 2: minta password',
      (await page.locator('input[type="password"]').count()) > 0,
    )

    // Password salah harus ditolak
    await page.locator('input[type="password"]').fill('password-salah')
    await page.locator('button:has-text("Hapus Permanen")').click()
    await page.waitForTimeout(1500)
    check(
      'password salah ditolak',
      (await page.locator('text=Password salah').count()) > 0,
    )

    // Password benar
    await page.locator('input[type="password"]').fill(PASSWORD)
    await page.locator('button:has-text("Hapus Permanen")').click()
    await page.waitForTimeout(3500)
    check(
      'akun dihapus (toast muncul)',
      (await page.locator('text=berhasil dihapus').count()) > 0,
    )

    const localAfterDelete = await page.evaluate(() => {
      const raw = localStorage.getItem('ft_state_v1')
      const s = raw ? JSON.parse(raw) : {}
      return { tx: s.transactions?.length ?? -1 }
    })
    check('data lokal ikut terhapus', localAfterDelete.tx === 0, `tx=${localAfterDelete.tx}`)

    console.log(`\n=== 6. Akun nonaktif tidak bisa login lagi ===`)
    await page.locator('header button[aria-label^="Status sinkronisasi"]').click()
    await page.waitForTimeout(600)
    await page.locator('form .grid button', { hasText: 'Masuk' }).first().click()
    await page.waitForTimeout(400)
    await page.locator('input[type="email"]').fill(EMAIL)
    await page.locator('input[type="password"]').fill(PASSWORD)
    await page.locator('form button[type="submit"]').first().click()
    await page.waitForTimeout(3000)
    check(
      'login ditolak dengan pesan akun dinonaktifkan',
      (await page.locator('text=sudah dinonaktifkan').count()) > 0,
    )

    const realErrors = consoleErrors.filter(
      (e) => !e.includes('favicon') && !e.includes('Failed to load resource'),
    )
    check('tidak ada console error', realErrors.length === 0, realErrors.slice(0, 2).join(' | '))
  } finally {
    await browser.close()
    server.close()
  }

  console.log(`\n${'='.repeat(52)}`)
  console.log(`HASIL UJI E2E AKUN: ${pass} lulus, ${fail} gagal`)
  console.log(`Akun uji yang dibuat: ${EMAIL}`)
  console.log('Hapus manual dari SQL Editor:')
  console.log(`  delete from auth.users where email = '${EMAIL}';`)
  if (fail > 0) {
    console.log('\nGagal:')
    issues.forEach((i) => console.log(`  - ${i}`))
    process.exit(1)
  }
  console.log('Semua pemeriksaan akun lulus.\n')
}

run().catch((e) => {
  console.log('ERROR:', e.message)
  process.exit(1)
})
