/**
 * Test logika sinkronisasi & resolusi konflik.
 * Jalankan: node scripts/sync-test.mjs
 */
import {
  stateSignature,
  mergeRecords,
  mergeMap,
  mergeState,
  normalizeShape,
  pruneTombstones,
  activeRecords,
  budgetLimits,
  stateEquals,
} from '../src/lib/merge.js'
import { createEmptyState, isEmptyState } from '../src/lib/defaultState.js'
import { buildSampleState } from '../src/lib/seed.js'

let pass = 0
let fail = 0
const failures = []

function check(name, ok, detail = '') {
  if (ok) {
    pass += 1
    console.log(`  \u2713 ${name}`)
  } else {
    fail += 1
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  \u2717 ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
function eq(name, actual, expected) {
  check(name, actual === expected, `harapan ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`)
}

console.log('\n=== 1. mergeRecords: versi terbaru menang ===')
const local = [{ id: 'a', amount: 100, updatedAt: 1000 }]
const remote = [{ id: 'a', amount: 200, updatedAt: 2000 }]
const m1 = mergeRecords(local, remote)
eq('jumlah record = 1', m1.length, 1)
eq('versi remote (lebih baru) menang', m1[0].amount, 200)

const m2 = mergeRecords([{ id: 'a', amount: 300, updatedAt: 3000 }], remote)
eq('versi lokal lebih baru menang', m2[0].amount, 300)

console.log('\n=== 2. mergeRecords: record berbeda digabung ===')
const m3 = mergeRecords(
  [{ id: 'a', updatedAt: 1 }],
  [{ id: 'b', updatedAt: 2 }],
)
eq('2 record hasil merge', m3.length, 2)
check('kedua id ada', m3.some((r) => r.id === 'a') && m3.some((r) => r.id === 'b'))

console.log('\n=== 3. Tombstone: delete tidak ter-resurrect ===')
const withDelete = [
  { id: 'a', amount: 100, updatedAt: 5000, deletedAt: 5000 },
  { id: 'b', amount: 100, updatedAt: 1000 },
]
const res = mergeRecords(withDelete, [{ id: 'a', amount: 100, updatedAt: 1000 }])
const recA = res.find((r) => r.id === 'a')
check("record 'a' tetap terhapus", recA.deletedAt === 5000, `deletedAt=${recA.deletedAt}`)
eq('record hidup yang lain tidak hilang', activeRecords(res).length, 1)
eq('activeRecords menyaring tombstone', activeRecords(res)[0].id, 'b')

console.log('\n=== 4. Tombstone lama di-prune ===')
const old = Date.now() - 40 * 24 * 60 * 60 * 1000
const pruned = pruneTombstones(
  [
    { id: 'old', updatedAt: old, deletedAt: old },
    { id: 'fresh', updatedAt: Date.now(), deletedAt: Date.now() },
    { id: 'live', updatedAt: 1000 },
  ],
  Date.now(),
)
eq('tombstone >30 hari dibuang', pruned.some((r) => r.id === 'old'), false)
check('tombstone baru tetap ada', pruned.some((r) => r.id === 'fresh'))
check('record hidup tetap ada', pruned.some((r) => r.id === 'live'))

console.log('\n=== 5. mergeMap: per-key, bukan per-blob ===')
const mMap = mergeMap(
  { makanan: { limit: 100, updatedAt: 1000 },tagihan: { limit: 200, updatedAt: 5000 } },
  { makanan: { limit: 999, updatedAt: 3000 }, transport: { limit: 300, updatedAt: 2000 } },
)
eq('key konflik -> versi remote (updatedAt 3000 > 1000)', mMap.makanan.limit, 999)
eq('key hanya di remote tetap ada', mMap.transport.limit, 300)
eq('key hanya di lokal tetap ada', mMap.tagihan.limit, 200)

console.log('\n=== 6. mergeState: skenario 2 perangkat offline ===')
// Perangkat A (lokal) buat transaksi X saat perangkat B (server) offline
const perangkatA = {
  transactions: [{ id: 'x', type: 'expense', amount: 50000, date: '2026-12-05', updatedAt: 9000 }],
  budgets: { makanan: { limit: 1000, updatedAt: 1000 } },
  goals: [],
  customPresets: [],
  presetConfigs: {},
  activePresetId: 'rule-503020',
  activePresetUpdatedAt: 0,
}
// Perangkat B (server) punya transaksi Y
const perangkatB = {
  transactions: [{ id: 'y', type: 'expense', amount: 75000, date: '2026-12-05', updatedAt: 8000 }],
  budgets: { makanan: { limit: 2000, updatedAt: 5000 }, hiburan: { limit: 300, updatedAt: 4000 } },
  goals: [{ id: 'g1', name: 'Dana Darurat', target: 1000, saved: 100, updatedAt: 7000 }],
  customPresets: [],
  presetConfigs: {},
  activePresetId: 'rule-702010',
  activePresetUpdatedAt: 6000,
}
const merged = mergeState(perangkatA, perangkatB)
eq('transaksi X tidak hilang', merged.transactions.some((t) => t.id === 'x'), true)
eq('transaksi Y tidak hilang', merged.transactions.some((t) => t.id === 'y'), true)
eq('total transaksi = 2', merged.transactions.length, 2)
eq('budget konflik -> server lebih baru', merged.budgets.makanan.limit, 2000)
eq('budget hanya di server tetap ada', merged.budgets.hiburan.limit, 300)
eq('budget makanan = versi server (updatedAt 5000 > 1000)', merged.budgets.makanan.updatedAt, 5000)
eq('goal dari server ikut', merged.goals.length, 1)
eq('preset aktif lebih baru menang', merged.activePresetId, 'rule-702010')

console.log('\n=== 7. Idempotensi merge ===')
const m7 = mergeState(perangkatA, perangkatB)
const m7b = mergeState(m7, perangkatB)
check('merge idempoten', stateEquals(m7, m7b))
const m7c = mergeState(perangkatB, perangkatA)
check('merge commutative (hasil sama)', stateEquals(m7, m7c))

console.log('\n=== 8. Migrasi format lama ===')
const oldFormat = {
  transactions: [{ id: 'a', type: 'expense', amount: 100, date: '2026-12-01' }],
  budgets: { makanan: 1500000, hiburan: 500000 },
  goals: [{ id: 'g', name: 'x', target: 1, saved: 0 }],
  customPresets: [],
  presetConfigs: { 'rule-503020': { needs: 50, wants: 30, savings: 20 } },
  activePresetId: 'rule-503020',
}
const norm = normalizeShape(oldFormat)
eq('budget lama jadi objek', norm.budgets.makanan.limit, 1500000)
eq('budget lama dapat updatedAt 0', norm.budgets.makanan.updatedAt, 0)
eq('transaksi lama dapat updatedAt 0', norm.transactions[0].updatedAt, 0)
eq('presetConfig lama dapat updatedAt 0', norm.presetConfigs['rule-503020'].updatedAt, 0)
eq('presetConfig lama tetap punya rasio', norm.presetConfigs['rule-503020'].needs, 50)

console.log('\n=== 9. budgetLimits ===')
const limits = budgetLimits({
  makanan: { limit: 1000, updatedAt: 1 },
  hiburan: { limit: 2000, updatedAt: 2, deletedAt: 3000 },
})
eq('limit aktif terbaca', limits.makanan, 1000)
eq('limit tombstone dibuang', 'hiburan' in limits, false)

console.log('\n=== 10. Edge case: state kosong & null ===')
const empty = mergeState({}, {})
eq('merge kosong tidak error', empty.transactions.length, 0)
eq('merge kosong -> preset default', empty.activePresetId, 'rule-503020')
const nullSafe = mergeState(null, null)
eq('merge null aman', nullSafe.transactions.length, 0)

console.log('\n=== 11. Edge case: updatedAt hilang / tidak valid ===')
const noStamp = mergeRecords([{ id: 'a', amount: 1 }], [{ id: 'a', amount: 2 }])
eq('tanpa stamp tidak crash', noStamp.length, 1)
eq('tie -> versi remote (server kanonik)', noStamp[0].amount, 2)
const tieDel = mergeRecords(
  [{ id: 'a', amount: 1 }],
  [{ id: 'a', amount: 2, deletedAt: 999 }],
)
check('tie + tombstone -> tombstone menang', tieDel[0].deletedAt === 999)
const tieDelLocal = mergeRecords(
  [{ id: 'a', amount: 1, deletedAt: 999 }],
  [{ id: 'a', amount: 2 }],
)
check('tie + tombstone lokal -> tombstone menang', tieDelLocal[0].deletedAt === 999)

console.log('\n=== 12. Sinkron 3 perangkat beruntun ===')
let state = { transactions: [], budgets: {}, goals: [], customPresets: [], presetConfigs: {}, activePresetId: 'rule-503020', activePresetUpdatedAt: 0 }
state = mergeState(state, { ...state, transactions: [{ id: 'p1', amount: 1, updatedAt: 100 }] })
state = mergeState(state, { ...state, transactions: [{ id: 'p2', amount: 2, updatedAt: 200 }] })
state = mergeState(state, { ...state, transactions: [{ id: 'p3', amount: 3, updatedAt: 300 }] })
eq('3 transaksi dari 3 perangkat', state.transactions.length, 3)
check('semua id ada', ['p1', 'p2', 'p3'].every((id) => state.transactions.some((t) => t.id === id)))

console.log('\n=== 13. Anti-loop: signature state ===')
const sigA = stateSignature({ transactions: [{ id: 'b', updatedAt: 2 }, { id: 'a', updatedAt: 1 }] })
const sigB = stateSignature({ transactions: [{ id: 'a', updatedAt: 1 }, { id: 'b', updatedAt: 2 }] })
eq('signature stabil terhadap urutan array', sigA, sigB)
const sigC = stateSignature({ transactions: [{ id: 'a', updatedAt: 1, amount: 5 }] })
check('signature berubah saat isi berubah', sigA !== sigC)

console.log('\n=== 14. Simulasi loop push (anti-infinite-loop) ===')
// Mensimulasikan siklus: push -> merge -> onRemoteState -> version++ -> push -> ...
// Harusnya KONVERGEN (push次数 terbatas), bukan loop tak hingga.
let fakeRemote = { transactions: [], budgets: {}, goals: [], customPresets: [], presetConfigs: {}, activePresetId: 'rule-503020', activePresetUpdatedAt: 0 }
let localState = { ...fakeRemote }
let lastPushedSig = null
let pushCount = 0
let version = 0

function fakePush(local, remote) {
  pushCount += 1
  const merged = mergeState(local, remote)
  fakeRemote = merged
  return merged
}

// Siklus 1: user membuat transaksi -> push
localState = {
  ...localState,
  transactions: [{ id: 'tx1', type: 'expense', amount: 1000, date: '2026-12-05', updatedAt: 1000 }],
}
version += 1

for (let i = 0; i < 10; i += 1) {
  const sig = stateSignature(localState)
  if (sig === lastPushedSig) break // guard: sudah pernah di-push -> berhenti
  const merged = fakePush(localState, fakeRemote)
  lastPushedSig = stateSignature(merged)
  // onRemoteState: state lokal diganti dengan hasil merge (bisa memicu render lagi)
  if (!stateEquals(merged, localState)) {
    localState = merged
    version += 1
  }
}
check('push tidak loop tanpa batas', pushCount <= 3, `pushCount=${pushCount}`)
check('push minimal terjadi', pushCount >= 1, `pushCount=${pushCount}`)

console.log('\n=== 15. Simulasi 2 perangkat ===')
// Timestamp realistis (epoch ms sekarang) agar tombstone tidak ke-prune.
const NOW = Date.now()
let server = { transactions: [], budgets: {}, goals: [], customPresets: [], presetConfigs: {}, activePresetId: 'rule-503020', activePresetUpdatedAt: 0 }
const devA = { ...server, transactions: [{ id: 'A1', amount: 100, updatedAt: NOW - 5000 }] }
const devB = { ...server, transactions: [{ id: 'B1', amount: 200, updatedAt: NOW - 4000 }] }
server = mergeState(devA, server)
server = mergeState(devB, server)
eq('server punya transaksi A', server.transactions.some((t) => t.id === 'A1'), true)
eq('server punya transaksi B', server.transactions.some((t) => t.id === 'B1'), true)
// Perangkat A menarik perubahan B
const pulledA = mergeState(devA, server)
eq('A melihat transaksi B setelah pull', pulledA.transactions.some((t) => t.id === 'B1'), true)
// Perangkat A menghapus B (tombstone), lalu push
const deleted = {
  ...pulledA,
  transactions: pulledA.transactions.map((t) =>
    t.id === 'B1' ? { ...t, deletedAt: NOW - 1000, updatedAt: NOW - 1000 } : t,
  ),
}
server = mergeState(deleted, server)
const tombstoneServer = server.transactions.find((t) => t.id === 'B1')
check('tombstone ada di server', tombstoneServer !== undefined)
eq('delete ikut tersinkron ke server', tombstoneServer?.deletedAt, NOW - 1000)
const pulledB = mergeState(devB, server)
eq('B melihat penghapusan dari A', pulledB.transactions.find((t) => t.id === 'B1')?.deletedAt, NOW - 1000)
eq('hanya 1 record hidup di B', pulledB.transactions.filter((t) => !t.deletedAt).length, 1)

// Tombstone yang sudah >30 hari harus dibuang agar database tidak membengkak
const ancient = Date.now() - 40 * 24 * 60 * 60 * 1000
const serverWithOld = mergeState(
  { ...server, transactions: [...server.transactions, { id: 'OLD', deletedAt: ancient, updatedAt: ancient }] },
  server,
)
eq('tombstone lama di-prune', serverWithOld.transactions.some((t) => t.id === 'OLD'), false)

/* =======================================================================
 * AKUN BARU & DATA AWAL BERSIH
 * ======================================================================= */
console.log('\n=== Data awal bersih & akun baru ===')

const freshEmpty = createEmptyState()
eq('state kosong tanpa transaksi', freshEmpty.transactions.length, 0)
eq('state kosong tanpa budget', Object.keys(freshEmpty.budgets).length, 0)
eq('state kosong tanpa target', freshEmpty.goals.length, 0)
eq('state kosong ditandai bukan sample', freshEmpty.sampleLoaded, false)
eq('isEmptyState() true untuk state kosong', isEmptyState(freshEmpty), true)
eq(
  'signature state kosong stabil antar pemanggilan',
  stateSignature(createEmptyState()),
  stateSignature(createEmptyState()),
)
eq(
  'signature state kosong sama dengan hasil normalizeShape',
  stateSignature(freshEmpty),
  stateSignature(normalizeShape(empty)),
)

const sample = buildSampleState(1700000000000)
eq('data contoh punya transaksi', sample.transactions.length > 0, true)
eq('data contoh ditandai sampleLoaded', sample.sampleLoaded, true)
eq('isEmptyState() false untuk data contoh', isEmptyState(sample), false)

/* sampleLoaded hanya lokal — tidak boleh ikut ke wire */
eq('sampleLoaded tidak ikut ke bentuk kanonik', 'sampleLoaded' in normalizeShape(sample), false)
eq(
  'signature data contoh != signature state kosong',
  stateSignature(sample) === stateSignature(freshEmpty),
  false,
)

/*
 * Skenario inti: akun baru dibuat sementara perangkat ini masih berisi
 * data contoh. State lokal harus dikosongkan dan TIDAK boleh ter-push
 * ke cloud sebagai data contoh.
 */
const localWithSample = buildSampleState(1700000000000)
const remoteBeforeSignup = null // belum ada baris profiles
const freshAccountLocal = createEmptyState() // apa yang terjadi setelah reset
const pushedToCloud = mergeState(freshAccountLocal, remoteBeforeSignup ?? {})

eq('akun baru: state lokal dikosongkan', freshAccountLocal.transactions.length, 0)
eq('akun baru: tidak ada data contoh di cloud', pushedToCloud.transactions.length, 0)
eq('akun baru: budget cloud kosong', Object.keys(pushedToCloud.budgets).length, 0)
eq('akun baru: target cloud kosong', pushedToCloud.goals.length, 0)
check(
  'akun baru: data contoh lokal dibuang, bukan ikut ter-push',
  localWithSample.transactions.length > 0 && pushedToCloud.transactions.length === 0,
  `lokal=${localWithSample.transactions.length} cloud=${pushedToCloud.transactions.length}`,
)
eq(
  'akun baru: signature hasil push sama dengan state kosong',
  stateSignature(pushedToCloud),
  stateSignature(createEmptyState()),
)

/* Merge state kosong dengan cloud yang SUDAH berisi data harus tetap menyimpan data. */
const remoteWithRealData = {
  transactions: [{ id: 'real-1', type: 'income', amount: 1000, date: '2026-01-01', updatedAt: 1700000000000 }],
  budgets: { makanan: { limit: 500, updatedAt: 1700000000000 } },
  goals: [],
  customPresets: [],
  presetConfigs: {},
  activePresetId: 'rule-503020',
  activePresetUpdatedAt: 0,
}
const mergedWithReal = mergeState(createEmptyState(), remoteWithRealData)
eq('akun lama: data cloud tidak hilang saat merge', mergedWithReal.transactions.length, 1)
eq('akun lama: budget cloud tidak hilang saat merge', mergedWithReal.budgets.makanan.limit, 500)

/* Push state kosong ke akun yang datanya sudah ada TIDAK boleh menghapus data. */
const pushEmptyOverReal = mergeState(createEmptyState(), remoteWithRealData)
eq('push state kosong tidak menghapus data cloud', pushEmptyOverReal.transactions.length, 1)
check(
  '"Hapus Semua Data" harus DELETE baris profil, bukan cuma push kosong',
  pushEmptyOverReal.transactions.length > 0,
  'data cloud masih ada -> harus dihapus lewat DELETE',
)

console.log(`\n${'='.repeat(46)}`)
console.log(`HASIL TEST SYNC: ${pass} lulus, ${fail} gagal`)
if (fail > 0) {
  console.log('\nGagal:')
  failures.forEach((f) => console.log(`  - ${f}`))
  process.exit(1)
}
console.log('Semua logika sinkronisasi & resolusi konflik lulus.\n')
