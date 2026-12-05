# Finish: FinTrack Sync — Sinkronisasi Lintas Perangkat ✅

**Tanggal:** 2026-12-05
**Perancangan:** `SYNC-DESIGN.md` · **Audit:** `AUDIT-SYNC-REPORT.md`
**Repo:** https://github.com/khaisal324/fintrack · **Live:** https://khaisal324.github.io/fintrack/

---

## Ringkasan

Sinkronisasi progress antar perangkat sudah **dibangun → diaudit → diperbaiki → di-deploy**.
Aplikasi kini bisa **local-first**: tetap jalan penuh tanpa internet & tanpa login,
lapis sinkronisasi cukup diaktifkan sekali lewat GitHub Secrets (±5 menit).

---

## 🔗 Tautan

| | |
|---|---|
| **Repo** | https://github.com/khaisal324/fintrack |
| **Live demo** | https://khaisal324.github.io/fintrack/ |
| **Panduan setup** | https://github.com/khaisal324/fintrack/blob/main/supabase/README.md |
| **Skema SQL** | https://github.com/khaisal324/fintrack/blob/main/supabase/schema.sql |

---

## ✅ Yang Sudah Selesai

| Komponen | Detail |
|---|---|
| **Mesin merge** | `src/lib/merge.js` — merge per-record, bukan per-blob |
| **Klien sync** | `src/lib/sync.js` — push/pull/realtime/heartbeat |
| **Hook sync** | `src/hooks/useSync.js` — push/pull/status/retry/anti-loop |
| **Badge status** | `src/components/SyncBadge.jsx` — 6 status di header |
| **Panel sync** | `src/components/SyncPanel.jsx` — login/daftar/logout/manual sync |
| **Skema DB** | `supabase/schema.sql` — tabel + RLS + realtime |
| **Panduan setup** | `supabase/README.md` — 6 langkah + troubleshooting |
| **Test sync** | `scripts/sync-test.mjs` — 52 pemeriksaan |

---

## 🚀 Cara Mengaktifkan Sinkronisasi (±5 menit)

**Langkah 1 — Buat project Supabase**
→ https://supabase.com/dashboard → **New project**
Nama: `fintrack` · Region: **Singapore** (terdekat) · Password: simpan di password manager

**Langkah 2 — Jalankan skema SQL**
→ Dashboard → **SQL Editor** → **New query** → salin `supabase/schema.sql` → **Run**

**Langkah 3 — Matikan "Confirm email"**
→ **Authentication** → **Providers** → **Email** → matikan **Confirm email** → **Save**
*(supaya pendaftaran langsung masuk, tidak kena limit email 2/jam)*

**Langkah 4 — Ambil kredensial**
→ ⚙️ **Settings** → **API Keys** → salin **Project URL** + **publishable key** (`sb_publishable_...`)
*(menu ini dulunya bernama "API" saja — sudah berubah di 2026. JANGAN pakai `secret`/`service_role`)*

**Langkah 5 — GitHub Secrets**
→ Repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

| Name | Value |
|------|-------|
| `VITE_SUPABASE_URL` | `https://fgvvlklmqlkplgayvnwr.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |

> Key legacy (`eyJ...`) tetap bisa dipakai dengan nama secret `VITE_SUPABASE_ANON_KEY`.

**Langkah 6 — Deploy**
```bash
git push origin main
```
→ Tunggu ±1 menit, buka https://khaisal324.github.io/fintrack/

**Langkah 7 — Daftar akun**
→ Klik badge status di kanan atas (atau tombol **Sinkronisasi** di sidebar) → **Daftar** → buat akun

**Langkah 8 (opsional, hardening) — Tambahkan policy DELETE**
→ SQL Editor → salin `supabase/patch-delete-policy.sql` → **Run**
→ Hanya perlu kalau kamu ingin menghapus baris profil di cloud. Sinkronisasi app
   sendiri sudah jalan penuh tanpa ini (memakai upsert, bukan delete).
→ ✅ **Sudah dijalankan di project ini** — semua policy sudah lengkap.

---

## 🧪 Cara Menguji

### Test 1 — Sync antar 2 perangkat
1. Buka app di browser → daftar akun
2. Badge berubah jadi **"Tersinkron"** (hijau)
3. Buka app di **HP / browser lain / incognito** → masuk dengan akun yang sama
4. Transaksi yang dibuat di perangkat pertama **otomatis muncul** di perangkat kedua ✅

### Test 2 — Resolusi konflik
1. Buka **2 tab** (atau 2 browser), login dengan akun yang sama
2. Tab A → buat transaksi **"Uji A"** → tunggu badge hijau
3. Tab B → buat transaksi **"Uji B"** → tunggu badge hijau
4. Refresh tab A → **"Uji A" dan "Uji B" sama-sama ada** (tidak ada yang hilang) ✅
5. Tab B → hapus **"Uji B"** → refresh tab A → **"Uji B" tetap hilang** ✅

### Test 3 — Mode offline
1. Matikan internet (DevTools → Network → Offline)
2. Tetap bisa catat transaksi ✅ (data aman di LocalStorage)
3. Nyalakan internet → otomatis terkirim ke server ✅

---

## 📊 Bukti Kualitas

| Metrik | Hasil |
|--------|-------|
| Lint (oxlint, 27 file) | **0 warning / 0 error** |
| Test logika sinkronisasi | **52 / 52** |
| Test logika inti | **90 / 90** |
| Test UI end-to-end (live URL) | **40 / 40** |
| Error runtime | 0 |
| CI workflow | ✅ success |
| Deploy workflow | ✅ success |

### 🔬 Verifikasi Langsung ke Cloud (Supabase project aktif)

Diuji langsung ke project `fgvvlklmqlkplgayvnwr` memakai publishable key yang
sama dengan yang ter-deploy di GitHub Pages:

| Yang diuji | Hasil |
|---|---|
| Auth server health (`/auth/v1/health`) | ✅ `HTTP 200` — GoTrue v2.199.0 |
| Pembuatan akun (signup) | ✅ `HTTP 200`, `email_confirmed_at` terisi (Confirm email sudah dimatikan) |
| Login (password) | ✅ `HTTP 200` — token JWT valid |
| Tulis data (`upsert` ke `profiles`) | ✅ `HTTP 201` — baris tersimpan utuh |
| Baca data balik | ✅ `HTTP 200` — data identik |
| Update data (`patch`) | ✅ `HTTP 204` |
| **RLS aktif** | ✅ permintaan tanpa token **tidak** bisa membaca baris orang lain (`[]`) |
| **Realtime** | ✅ subscribe `postgres_changes` → event `UPDATE` benar-benar diterima client (diuji dengan `supabase-js` versi sama dengan app) |
| Delete baris profil | ✅ **sudah diperbaiki** — `Content-Range: */1`, 1 baris benar-benar terhapus |
| Uji negatif RLS | ✅ user lain **tidak** bisa menghapus baris orang (0 baris terhapus) |
| Kebersihan database | ✅ 0 baris `profiles`, 0 akun uji tersisa |

> **Temuan terakhir (sudah diperbaiki):** skema awal hanya membuat 3 policy
> (select/insert/update). Policy `DELETE` terlewat → API membalas `HTTP 204`
> padahal 0 baris terhapus (`Content-Range: */0`). **Aplikasi tidak terpengaruh**
> karena sinkronisasi memakai *upsert*. Diperbaiki di `supabase/schema.sql` +
> `supabase/patch-delete-policy.sql`, lalu patch **sudah dijalankan** di project
> aktif dan diverifikasi (4 policy, RLS tetap menolak akses silang).

### Temuan audit yang sudah diperbaiki

### Temuan audit yang sudah diperbaiki
| Level | Temuan |
|---|---|
| 🔴 Kritis | `normalizeShape(null)` crash · budget selalu Rp 0 · format budget tidak kompatibel lama · **potensi infinite loop push** |
| 🟡 Sedang | `stateEquals` order-sensitive · tie-break `updatedAt` tidak konsisten · referensi file salah · listener effect menumpuk |
| 🟢 Minor | import tak terpakai · recursive callback init · ekspektasi test usang |

Detail lengkap: `AUDIT-SYNC-REPORT.md`

---

## ⚠️ Batasan yang Diketahui

| Batasan | Catatan |
|---|---|
| Project Supabase free bisa di-**pause** setelah 7 hari idle | App kirim heartbeat harian; kalau terlanjur paused → Dashboard → **Restore** |
| Belum ada **backup otomatis** di server | Export JSON manual tetap tersedia |
| Email reset password kena limit 2 jam | Perlu SMTP sendiri |
| `updatedAt` bergantung jam perangkat | Jam meleset jauh bisa memicu konflik |
| Tombstone menunda penghapusan fisik | Di-prune otomatis setelah 30 hari |

---

## 🧹 Update 2026-12-05 — Data Awal Bersih, Hapus Akun & Tema Baru

Satu gelombang kerja tambahan (perancangan: `REDESIGN-DESIGN.md`,
audit: `AUDIT-REDESIGN-REPORT.md`):

| Perubahan | Detail |
|---|---|
| **Data awal bersih** | Aplikasi tidak lagi memuat transaksi contoh otomatis. Akun & perangkat baru mulai dari nol. Data contoh hanya diisi lewat tombol **"Isi Data Contoh"**. |
| **Akun baru selalu kosong** | Saat daftar, state lokal dikosongkan **sebelum** push — jadi data contoh tidak pernah masuk ke akun baru. |
| **Hapus akun** | Pengaturan → "Hapus Akun & Semua Data", konfirmasi 2 tahap (ketik password). Data cloud + lokal dihapus, akun ditandai `deactivated_at` → login berikutnya ditolak. |
| **"Hapus Semua Data" diperbaiki** | Sekarang ikut menghapus baris profil di cloud. Sebelumnya push state kosong tidak cukup — merge per-record membuat data lama kembali. |
| **Tema Midnight** | Palet navy malam (`tailwind.config.js`), sidebar ikon SVG + grup menu, kartu statistik dengan aksen warna, permukaan & bayangan lebih rapi. |

Test: **106** logika inti · **74** sinkronisasi · **55** UI E2E · **21** E2E akun
(Supabase sungguhan). Lint 0/0.

> ⚠️ **Akun yang dibuat sebelum versi ini masih menyimpan data contoh lama di
> cloud.** Klik **Pengaturan & Data → Hapus Semua Data** sekali untuk
> mengosongkannya (sekarang ikut menghapus data di cloud).

---

## 💡 Yang Tersisa Untuk Kamu (1 langkah)

**Daftar akun kamu sendiri, lalu uji di 2 perangkat.** Semua backend sudah
terverifikasi otomatis (auth, RLS, upsert, realtime, delete) — tinggal
membuktikan pakai mata/klik:

1. Buka https://khaisal324.github.io/fintrack/ → klik badge status → **Daftar**
2. Buat transaksi → pastikan badge jadi **"Tersinkron"**
3. Buka di HP / browser lain / incognito → masuk dengan akun yang sama
4. Transaksi harus muncul otomatis di perangkat kedua

## 💡 Saran Further

1. **Transaksi berulang** (sewa, langganan) otomatis jadi transaksi
2. **Push notification** via Realtime untuk progres target
3. **Multi-anggaran** (rumah tangga vs pribadi terpisah)
4. **Code-split Recharts** — bundle masih 794 KB (gzip 228 KB)

---

## ✅ Definition of Done — Terpenuhi

- [x] Perancangan disetujui user (Gate 1)
- [x] Sistem dibangun sesuai perancangan (17/17 item)
- [x] Audit dilakukan & dilaporkan (Gate 2) — 11 temuan, semuanya diperbaiki
- [x] 52 + 90 + 40 test lulus, lint bersih, build sukses, 0 error runtime
- [x] Handover + panduan setup lengkap
- [x] Ter-deploy ke GitHub Pages & live terverifikasi
- [x] GitHub Secrets terisi → sinkronisasi **aktif di URL live**
- [x] Backend tervalidasi langsung ke cloud: auth, RLS, upsert, realtime, delete ✅
- [x] Database bersih: 4 policy lengkap, 0 baris/akun uji tersisa
- [ ] Validasi manual 2 perangkat oleh user (1 langkah di atas)

---

**Silakan coba.** Kalau ada yang ingin diubah atau ditambah fiturnya, bilang saja —
untuk perubahan signifikan saya kembali ke Tahap 1 (Perancangan) dulu sesuai skill
`design-build-audit-finish`.
