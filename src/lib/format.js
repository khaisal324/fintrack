export const IDR = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
})

export const num = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

export function formatIDR(value) {
  const v = Number(value) || 0
  // id-ID memakai non-breaking space; dinormalkan ke spasi biasa agar
  // konsisten saat disalin/dibandingkan sebagai string.
  return IDR.format(v).replace(/\u00a0/g, ' ').replace('IDR', 'Rp')
}

export function formatCompact(value) {
  const v = Math.abs(Number(value) || 0)
  const sign = (Number(value) || 0) < 0 ? '-' : ''
  if (v >= 1_000_000_000) return `${sign}Rp ${(v / 1_000_000_000).toFixed(1).replace('.', ',')} M`
  if (v >= 1_000_000) return `${sign}Rp ${(v / 1_000_000).toFixed(1).replace('.', ',')} jt`
  if (v >= 1_000) return `${sign}Rp ${Math.round(v / 1000).toLocaleString('id-ID')} rb`
  return `${sign}Rp ${num.format(v)}`
}

/** "2026-12-05" -> "5 Des 2026" */
export function formatDate(iso) {
  if (!iso) return '-'
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
  ]
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`
}

export function monthKey(iso) {
  return (iso || '').slice(0, 7)
}

export function currentMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(key) {
  if (!key) return '-'
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ]
  const [y, m] = key.split('-')
  return `${months[Number(m) - 1] || m} ${y}`
}

export function shortMonthLabel(key) {
  if (!key) return '-'
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const [, m] = key.split('-')
  return months[Number(m) - 1] || m
}

/** Menghasilkan 6 bulan terakhir (terlama -> terbaru) dari bulan acuan */
export function lastMonths(baseKey, count = 6) {
  const [y, m] = baseKey.split('-').map(Number)
  const out = []
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(y, m - 1 - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Membersihkan input user menjadi angka positif */
export function parseAmount(input) {
  if (typeof input === 'number') return Math.max(0, Math.round(input))
  const digits = String(input).replace(/[^0-9]/g, '')
  return digits ? Number(digits) : 0
}

export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n))
}

export function pct(part, whole) {
  if (!whole) return 0
  return clamp(Math.round((part / whole) * 100), 0, 999)
}
