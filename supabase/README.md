# 🔄 Setup Sinkronisasi (Supabase)

Panduan ini mengaktifkan **sinkronisasi progress antar perangkat** untuk FinTrack.
Tanpa setup ini, aplikasi tetap berjalan **penuh dalam mode lokal** — semua fitur
berfungsi, data tersimpan di browser, hanya tidak tersinkron antar perangkat.

---

## ⏱️ Ringkasan (kurang lebih 5 menit)

| # | Langkah | Tempat | Estimasi |
|---|---------|--------|----------|
| 1 | Buat akun & project Supabase | supabase.com | 2 menit |
| 2 | Jalankan skema SQL | Supabase Dashboard → SQL Editor | 1 menit |
| 3 | Matikan "Confirm email" | Supabase Dashboard → Authentication | 30 detik |
| 4 | Ambil URL + publishable key | Dashboard → **Connect** atau ⚙️ Settings → **API Keys** | 30 detik |
| 5 | Tambahkan GitHub Secrets | GitHub → Settings → Secrets | 1 menit |
| 6 | Push & tunggu deploy | Terminal | 1 menit |

---

## Langkah 1 — Buat Project Supabase

1. Buka **https://supabase.com/dashboard** → **New project**
2. **Organization**: pilih/organisasi bebas (atau buat baru)
3. **Project name**: `fintrack`
4. **Database password**: buat password kuat → **simpan di password manager** (penting!)
5. **Region**: pilih yang terdekat dengan kamu (mis. **Singapore** untuk Indonesia)
6. Tunggu ±2 menit sampai project selesai dibuat

---

## Langkah 2 — Jalankan Skema SQL

1. Di Dashboard Supabase → menu **SQL Editor** → **New query**
2. Buka file `supabase/schema.sql` di repo ini, salin seluruh isinya
3. Tempel ke SQL Editor → klik **Run**

Yang dibuat:
- Tabel `profiles` (1 baris per user, kolom `data` jsonb)
- **Row Level Security** + 4 policy (user hanya bisa akses datanya sendiri)
- Realtime publication (agar sinkronisasi instan)
- Index pada `updated_at`

> ⚠️ **RLS itu wajib.** Tanpa itu, `anon key` (yang memang publik di aplikasi web)
> bisa membaca data semua pengguna. Policy di atas yang membatasi akses ke baris sendiri.

### 🩹 Project yang SUDAH jalan? Tambahkan policy DELETE

Versi skema awal hanya membuat **3 policy** (select / insert / update) — policy
`DELETE` terlewat. Akibatnya, menghapus baris profil **diam-diam gagal**: API
membalas `HTTP 204` padahal **0 baris benar-benar terhapus** (`Content-Range: */0`).

Aplikasi FinTrack sendiri **tidak terpengaruh** — seluruh sinkronisasi memakai
*upsert* (INSERT + UPDATE), keduanya tetap berjalan normal. Policy DELETE baru
dibutuhkan kalau kamu ingin menghapus baris profil di cloud secara eksplisit.

Untuk project yang sudah memakai skema versi lama, jalankan file ini **satu kali**:

**Supabase Dashboard → SQL Editor → New query → salin `supabase/patch-delete-policy.sql` → Run**

Isinya singkat (hanya menambahkan satu policy) dan aman dijalankan berulang kali.
Kalau mau mengembalikan ke skema penuh, jalankan ulang `supabase/schema.sql`.

---

## Langkah 3 — Matikan "Confirm Email"

Supabase free tier membatasi email konfirmasi **2 jam** — cukup untukmu, tapi
merepotkan. Untuk pemakaian pribadi, lebih baik dimatikan:

1. Dashboard → **Authentication** → **Providers** → **Email**
2. Matikan toggle **"Confirm email"**
3. Klik **Save**

Dengan ini, pendaftaran langsung menghasilkan sesi login (tidak perlu klik link di email).

> Kalau kamu memang mau email konfirmasi aktif, biarkan saja — tinggal klik linknya.

---

## Langkah 4 — Ambil URL & API Key

### Di mana mencarinya

Ada **2 cara**, pilih yang mana saja:

**Cara A — lewat tombol "Connect" (paling cepat)**
1. Di Dashboard project kamu, klik tombol **Connect** (biasanya pojok kiri atas)
2. Pilih framework **React** atau **Vite**
3. Muncul kotak berisi **Project URL** + **publishable key** — siap pakai

**Cara B — lewat menu Settings**
1. Sidebar kiri bawah → ikon **⚙️ Settings** → **API Keys**
   *(menu ini dulunya bernama "API" saja — sudah berubah di 2026)*
2. Di tab **"Publishable and secret API keys"**, salin:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **Publishable key** (`sb_publishable_...`) → `VITE_SUPABASE_PUBLISHABLE_KEY`

> **Kalau project kamu masih pakai key lama**, buka tab **Legacy API keys**
> (URL: `/settings/api-keys/legacy`) dan pakai **anon public** (`eyJ...`) →
> `VITE_SUPABASE_ANON_KEY`. **Keduanya sama-sama berfungsi.**

### Kalau belum ada publishable key

Kalau di halaman itu kamu cuma lihat tombol **"Create new API keys"**, berarti
project kamu masih key lama. Klik tombol tersebut — aman, karena:
- Menambah publishable key **di samping** key lama (key lama tetap jalan)
- Tidak ada yang dinonaktifkan, jadi bisa balik ke key lama kapan saja

### ⚠️ Yang TIDAK boleh dipakai

| Key | Boleh di frontend? | Kenapa |
|---|---|---|
| **publishable** (`sb_publishable_...`) | ✅ **YA** | Sengaja dibuat publik; RLS yang melindungi |
| **anon** (`eyJ...`, legacy) | ✅ YA | Sama — rendah privilege, hormati RLS |
| **secret** (`sb_secret_...`) | ❌ **JANGAN** | Mengabaikan RLS, akses penuh |
| **service_role** (`eyJ...`, legacy) | ❌ **JANGAN** | Sama — bisa baca/hapus semua data |

> Kalau kamu tanpa sengaja pernah menaruh `service_role` key di frontend,
> **segera rotasi** key-nya di halaman yang sama.

---

## Langkah 5 — Tambahkan GitHub Secrets

1. Buka repo: **https://github.com/khaisal324/fintrack**
2. **Settings** → **Secrets and variables** → **Actions** → **New repository secret**
3. Tambahkan 2 secret:

| Name | Value |
|------|-------|
| `VITE_SUPABASE_URL` | `https://xxxx.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_...` |

> Kalau kamu pakai key **legacy** (`eyJ...`), pakai nama secret
> `VITE_SUPABASE_ANON_KEY` — aplikasinya mengenali keduanya.

4. Klik **Add secret** untuk masing-masing.

---

## Langkah 6 — Deploy

```bash
git add -A
git commit -m "feat: aktifkan sinkronisasi Supabase"
git push origin main
```

GitHub Actions otomatis menjalankan build & deploy ke GitHub Pages.
Tunggu ±1 menit, lalu buka **https://khaisal324.github.io/fintrack/**

---

## ✅ Verifikasi

### Verifikasi cepat (30 detik, tanpa deploy)

Jalankan query ini di **Supabase Dashboard → SQL Editor** untuk memastikan
policy sudah terpasang semua:

```sql
select
  count(*) filter (where cmd = 'select') as select_policies,
  count(*) filter (where cmd = 'insert') as insert_policies,
  count(*) filter (where cmd = 'update') as update_policies,
  count(*) filter (where cmd = 'delete') as delete_policies
from pg_policies
where schemaname = 'public' and tablename = 'profiles';
```

Idealnya: `1 | 1 | 1 | 1`. Kalau `delete_policies` = 0, jalankan
`supabase/patch-delete-policy.sql`.

### Verifikasi lewat aplikasi

1. Buka app → klik badge status di kanan atas (atau tombol **Sinkronisasi** di sidebar)
2. Klik **Daftar** → buat akun dengan email & password kamu
3. Status badge berubah jadi **"Tersinkron"** (hijau)
4. Buka app di **browser/HP lain** (atau incognito) → masuk dengan akun yang sama
5. Transaksi yang kamu buat di perangkat pertama **otomatis muncul** di perangkat kedua

### Menguji resolusi konflik

1. Di **Dua tab** (atau dua browser), login dengan akun yang sama
2. Di tab A, buat transaksi "Uji A" → tunggu badge hijau
3. Di tab B, buat transaksi "Uji B" → tunggu badge hijau
4. Muat ulang tab A → **"Uji A" dan "Uji B" sama-sama ada** (tidak ada yang hilang)
5. Hapus "Uji B" di tab B → muat ulang tab A → "Uji B" **tetap hilang** (tombstone bekerja)

---

## 🧪 Menjalankan Secara Lokal (opsional)

Buat file `.env.local` di root project:

```bash
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# (atau, untuk key legacy:)
# VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Lalu `npm run dev`. File `.env*` sudah masuk `.gitignore` sehingga tidak ter-commit.

---

## 🔐 Catatan Keamanan

| Item | Status |
|------|--------|
| `publishable` / `anon public` key di frontend | ✅ **Aman** — RLS membatasi akses ke data sendiri |
| `secret` / `service_role` key | ❌ **Jangan pernah** masuk frontend |
| Row Level Security | ✅ Aktif (dari `schema.sql`) |
| HTTPS | ✅ Otomatis (GitHub Pages + Supabase) |
| Password user | ✅ Dihandle Supabase Auth (hash + salted) |

---

## ⚠️ Batasan yang Diketahui

- **Project free tier di-pause setelah 7 hari tanpa aktivitas.** App mengirim heartbeat
  harian otomatis, jadi selama sempat dibuka sesekali tetap aman. Kalau terlanjur
  di-pause: Dashboard → **Restore** project, dan **nonaktifkan auto-pause** lewat
  **Settings → General → Usage & Limits**.
- **Tidak ada backup otomatis.** Export JSON manual tetap tersedia sebagai jaring pengaman.
- **Email reset password** butuh SMTP agar tidak kena limit 2 jam.
- **Sinkronisasi per akun**, bukan per perangkat — jadi semua device dengan akun sama
  melihat data yang sama.

---

## 🛠️ Troubleshooting

| Gejala | Penyebab & Solusi |
|--------|-------------------|
| Badge tetap "Mode Lokal" | Env var belum ter-set → cek GitHub Secrets, lalu push ulang |
| Badge "Belum Masuk" lalu error | Akun belum dibuat → klik badge → **Daftar** |
| "Email not confirmed" | Confirm email masih aktif → **Daftar** lagi setelah dimatikan, atau klik link di email |
| Tidak ada perubahan antar perangkat | Realtime belum aktif → pastikan `supabase_realtime` publication berisi tabel `profiles` (dicek di `schema.sql`) |
| Data tidak muncul setelah login | Tekan **"Sinkronkan Sekarang"** di panel sinkronisasi |
| Error "Failed to fetch" | Koneksi internet bermasalah — app tetap jalan normal secara lokal |
| Error "Invalid API key" | Salah pilih key — pastikan bukan `secret`/`service_role` |
| Badge "Mode Lokal" padahal Secret sudah diisi | Secret-nya salah nama — pakai `VITE_SUPABASE_PUBLISHABLE_KEY` (atau `VITE_SUPABASE_ANON_KEY` untuk key legacy) |
