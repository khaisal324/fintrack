# Perancangan: Hapus Akun · Data Awal Bersih · Redesign UI

**Tanggal:** 2026-12-05
**Status:** ✅ selesai diimplementasikan & diaudit (Gate 1 disetujui: Midnight + RELEASE 1)
**Acuan:** `SYNC-DESIGN.md` (arsitektur sinkronisasi yang sudah berjalan)

---

## 0. Ringkasan

Tiga permintaan terpisah, digabung jadi satu gelombang kerja:

| # | Permintaan | Keputusan user (sudah dikunci) |
|---|------------|-------------------------------|
| 1 | Cara menonaktifkan akun | **Hapus akun permanen** (akun Supabase + data cloud + data lokal), konfirmasi 2 tahap |
| 2 | Data bersih saat buat akun baru | **Buang data contoh sepenuhnya** — app selalu mulai kosong |
| 3 | Perbaikan UI | **Layout & kartu** (sidebar, kartu statistik, bayangan, hierarki teks) |
| 4 | Tema warna | Arah **premium & profesional** — 4 palet sudah di-preview (lihat §5) |

> Tidak ada perubahan pada arsitektur sinkronisasi. Merge per-record, tombstone,
> push debounce, dan realtime tetap apa adanya.

---

## 1. Hapus Akun Permanen

### 1.1 Kenapa ini butuh/backend tambahan

App berjalan di browser dengan **publishable key** saja. Key itu **sengaja**
tidak boleh bisa menghapus user di `auth.users` — itu butuh *service role*.
Sudah dibuktikan: `DELETE /auth/v1/admin/users/<id>` → `401 no_authorization`.

Yang **bisa** dilakukan app sendiri:

| Aksi | Bisa dari browser? | Cara |
|---|---|---|
| Hapus baris data profil | ✅ **Ya** | `DELETE /rest/v1/profiles` — policy DELETE sudah terpasang & teruji (`Content-Range: */1`) |
| Tandai akun nonaktif | ✅ **Ya** | `auth.updateUser()` → tulis `user_metadata.deactivated_at` |
| Hapus user dari `auth.users` | ❌ Tidak | Butuh service_role → butuh server-side |

### 1.2 Dua opsi implementasi

#### **RELEASE 1 — Soft-disable + hapus data (REKOMENDASI, tanpa backend)**

Alur tombol **"Hapus Akun"** di Pengaturan:

1. Modal tahap 1 — peringatan, 3 konsekuensi:
   - Data di cloud **dihapus permanen**
   - Data di perangkat ini **dihapus permanen**
   - Akun **tidak bisa dipakai** lagi (tandai `deactivated_at`)
2. Modal tahap 2 — user **mengetik password akun** untuk konfirmasi (mencegah klik tak sengaja)
3. Eksekusi:
   - `DELETE /rest/v1/profiles?id=eq.<userId>` (hapus data cloud)
   - `auth.updateUser({ data: { deactivated_at: <ISO> } })` (tandai nonaktif)
   - `signOut()` → hapus `localStorage` → reload
4.Efek: app **menolak login** untuk akun bertanda `deactivated_at` dan menampilkan
   "Akun ini dinonaktifkan" + tombol "Daftar ulang dengan email yang sama".

**Sisipan:** user bisa menghapus sisa akunnya sendiri dari
**Supabase Dashboard → Authentication → Users → Delete** (1 klik, sekali saja).

**Kelebihan:** selesai hari ini, tanpa backend, tanpa secret baru, tanpa biaya.
**Kekurangan:** baris di `auth.users` masih ada sampai dihapus manual dari dashboard.

#### **RELEASE 2 — Edge Function `delete-account` (hapus total, otomatis)**

Menambah 1 Supabase Edge Function yang berjalan server-side dengan
`service_role` (disimpan sebagai **Edge Function secret**, bukan di GitHub).

```ts
// supabase/functions/delete-account/index.ts  (disalin lewat Dashboard UI)
Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization') ?? ''
  const supabase = createClient(URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  const { data: { user }, error } = await supabase.auth.getUser(jwtFrom(auth))
  if (error || !user) return new Response('Unauthorized', { status: 401 })
  await supabase.from('profiles').delete().eq('id', user.id)
  await supabase.auth.admin.deleteUser(user.id)
  return new Response('OK')
})
```

**Kelebihan:** akun benar-benar hilang dari sistem, otomatis, sesuai janji
"hapus permanen".
**Kekurangan:** user harus 1× menyalin kode ke Supabase Dashboard + 1× simpan secret
service-role (2 menit). Secret **tidak pernah** masuk ke frontend/repo.

> Bibit: apakah `service_role`/`secret key` boleh dipakai di Edge Function? Ya —
> di server-side. Yang dilarang adalah menaruhnya di browser.

### 1.3 Yang sama-sama dilakukan

- Konfirmasi 2 tahap (ketik password) — tidak ada hapus tanpa sengaja
- Redundansi: hapus cloud **dan** lokal
- `signOut()` + reset state setelah hapus
- UI: tombol **"Hapus Akun"** di Pengaturan, berwarna danger, dengan label
  "Hapus akun & semua data"
- Test: `scripts/sync-test.mjs` + `scripts/ui-test.mjs` bertambah kasus baru

---

## 2. Data Awal Bersih (Buang Data Contoh Sepenuhnya)

### 2.1 Masalah yang harus diselesaikan dengan hati-hati

Sekarang: aplikasi mengisi transaksi contoh saat pertama dibuka
(`buildSeedTransactions()`), lalu sync itu **mendorong** data contoh ke cloud.
Kalau data contoh dihapus tanpa dihentikan,  **akun baru akan langsung berisi
puluhan transaksi contoh** — persis kebalikan dari yang diminta.

### 2.2 Aturan baru

| Situasi | Perilaku |
|---|---|
| Aplikasi dibuka, belum pernah pakai | State **kosong** (tanpa data contoh) |
| LocalStorage kosong, belum login | State kosong, mode lokal tetap berfungsi penuh |
| Daftar akun baru (baris `profiles` belum ada di cloud) | State lokal **direset ke kosong** dulu, baru push → cloud kosong |
| Login ke akun yang sudah punya data | Merge normal, data lokal & cloud digabung |
| Klik **"Isi Data Contoh"** di Pengaturan | Data contoh diisi (atas permintaan user), ditandai `is_sample`, tidak otomatis ter-push sebelum user setuju |

### 2.3 Perubahan kode

- `src/lib/seed.js` → tetap ada, tapi **tidak dipanggil otomatis** lagi.
  Diganti jadi fungsi pemicu manual: `loadSampleData()`.
- `src/hooks/useFinance.js` → hapus pemanggilan seed saat `loadState()` null.
  State awal = `DEFAULT_STATE` kosong.
- `src/lib/sync.js` → `fetchRemote()` bedakan "baris tidak ada" (akun baru)
  dari "baris ada tapi data kosong" (akun lama yang datanya sengaja dihapus).
  Fungsi `signUp()` → setelah sukses, reset state lokal ke kosong.
- `src/App.jsx` → tombol "Reset Semua Data" jadi dua:
  - **"Isi Data Contoh"** → mengisi data contoh
  - **"Hapus Semua Data"** → mengosongkan (tetap ada)
- Hapus flag `seeded` dari state (digantikan `sampleLoaded`).

### 2.4 Risiko & mitigasi

| Risiko | Mitigasi |
|---|---|
| Data contoh lama milik user **ikut terhapus** saat update | Saat boot, kalau `seeded === true` dan belum pernah login → biarkan (user mungkin sudah memakai data contoh jadi miliknya sendiri). Yang dihapus hanya pemanggilan seed **otomatis** untuk install baru. |
| Merge lama-vs-baru bentrok | State kosong = `updatedAt` timestamp baru; per-record merge tidak menimpa record cloud yang lebih baru |
| User kehilangan data contoh yang sebelumnya ada | Tombol "Isi Data Contoh" selalu tersedia di Pengaturan |

---

## 3. Redesign UI — Layout & Kartu

Tidak menyentuh grafik (tidak diminta) dan tidak mengubah logika bisnis.

### 3.1 Sidebar (`src/components/Layout.jsx`)

- Ganti emoji ikon (📊💸🎯📈) dengan **ikon SVG garis** yang konsisten
- State aktif: sidebar item dengan **kartu brand** + garis penanda di kiri
- Pemisahan grup: **Utama** (Dashboard, Transaksi) · **Perencanaan** (Preset,
  Budget, Target) · **Analitik** (Laporan)
- Kartu "Preset Aktif" dengan gradient brand yang lebih halus + sudut membulat besar
- Lebar sidebar 15rem → 16rem, padding lebih lapang

### 3.2 Kartu statistik (`src/components/Dashboard.jsx`)

- Aksen warna per kartu: **brand** (saldo) · **emerald** (pemasukan) · **rose** (pengeluaran)
- Tipografi: label uppercase `text-[11px] tracking-wide`, angka `text-2xl/3xl font-bold tabular-nums`
- Ikon kecil di pojok kanan atas kartu
- Bayangan lembut: `shadow-[0_1px_2px_rgba(15,23,42,.06),0_8px_24px_-12px_rgba(15,23,42,.18)]`
- Sudut konsisten `rounded-2xl`, border `border-slate-200/80`

### 3.3 Permukaan & hierarki

- Latar app: `bg-slate-50` → gradient halus `bg-gradient-to-b from-slate-50 to-slate-100/60`
- Konten utama dibungkus kartu putih dengan border halus
- Semua heading pakai skala yang konsisten (h1 18px bold, h2 15px semibold)
- Dark mode ikut mengikuti (semua token dipakai dua-duanya)

### 3.4 Traceability ke desain

Semua perubahan UI berupa **kelas Tailwind** — tidak ada CSS baru, tidak ada
dependensi baru._bundle tetap di bawah 900 KB.

---

## 4. Rencana Eksekusi

| Tahap | Isi | Output |
|---|---|---|
| T1 | Hapus pemanggilan seed otomatis; `loadSampleData()` manual; tombol "Isi Data Contoh" | Data awal bersih |
| T2 | Deteksi akun baru → reset state lokal kosong sebelum push | Cloud akun baru kosong |
| T3 | Terapkan palet tema terpilih (1 file: `tailwind.config.js`) | Warna baru |
| T4 | Redesign sidebar | Sidebar baru |
| T5 | Redesign kartu statistik + permukaan + hierarki | Kartu & layout baru |
| T6 | Tombol "Hapus Akun" + modal 2 tahap + **[RELEASE 1 atau 2]** | Fitur hapus akun |
| T7 | Tambah test (logika + UI) | Test regression |
| T8 | Audit + build + deploy + screenshot | Laporan |

Estimasi: T1–T7 bisa selesai dalam satu putaran kerja; T8 menyusul.

---

## 5. RELEASE — Palet Tema (preview: `screenshots/tema-perbandingan.png`)

| Opsi | Palet | Ciri | Cocok untuk |
|---|---|---|---|
| **R-1** ⭐ | **A · Zamrud** | Hijau zamrud dalam, hangat, premium tapi tetap aman | Yang sudah jadi DNA FinTrack — migrasi paling mulus |
| **R-2** | **B · Midnight** | Navy malam, klasik, serius | Nuansa bank/wealth-management, paling "trusted" |
| **R-3** | **C · Plum** | Ungu anggur, modern, berani | Tampilan paling kontemporer, sedikit lebih berani |
| **R-4** | **D · Petrol** | Biru petrol, tenang, Tech | Nuansa fintech modern, kontras tinggi di dark mode |

> Semuanya tetap pakai skala 50–900 penuh + dark mode. Perubahan hanya di
> `tailwind.config.js` → seluruh `brand-*` ikut berubah otomatis.

---

## 6. Jawaban Gate 1 (sudah disetujui)

| Pertanyaan | Jawaban |
|---|---|
| Palet tema | **R-2 · Midnight (navy malam)** |
| Hapus akun | **RELEASE 1** — soft-delete tanpa backend tambahan |
| Data contoh lama | Dibiarkan (tidak dihapus diam-diam); tombol "Isi Data Contoh" tetap ada |

Hasil implementasi & temuan audit: **`AUDIT-REDESIGN-REPORT.md`**

---

## 7. Pertanyaan yang Perlu Dijawab (Gate 1)

1. **Palet tema** → pilih R-1 / R-2 / R-3 / R-4?
2. **Hapus akun** → RELEASE 1 (soft-disable, hari ini) atau RELEASE 2 (Edge Function, hapus total)?
3. **Data contoh lama** → waktu kamu buka versi baru, transaksi contoh yang
   sudah ada di perangkat **tetap ada** (kita tidak menghapus data diam-diam),
   dan tombol "Isi Data Contoh" bisa dipakai lagi kapan saja. Setuju?

---

## 8. Yang Tidak Berubah

- Arsitektur sinkronisasi (merge per-record, tombstone, debounce, realtime)
- Struktur tabel `profiles` & 4 policy RLS
- Format state di LocalStorage (kecuali flag `seeded` → `sampleLoaded`)
- Strategi local-first: app tetap berfungsi penuh tanpa internet & tanpa login
- Password & secret: tidak ada secret baru di frontend; tidak ada secret baru
  di repo
