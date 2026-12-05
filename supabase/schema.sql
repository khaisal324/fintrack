-- =====================================================================
-- FinTrack — Skema Supabase (Postgres)
-- Jalankan di Supabase Dashboard → SQL Editor → New query → Run
-- Aman dijalankan berulang kali (idempoten).
-- =====================================================================

-- 1. Tabel profil: 1 baris per user, berisi seluruh state aplikasi (JSON)
--    State FinTrack memang satu blob JSON, jadi satu baris per user
--    sudah cukup dan paling sederhana.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Satu baris per user. Kolom data berisi seluruh state FinTrack (JSON).';

-- 2. Row Level Security — WAJIB aktif untuk app publik.
--    Tanpa RLS, siapa pun bisa membaca data semua orang.
alter table public.profiles enable row level security;

-- 3. Policy: user hanya boleh melihat & mengubah baris miliknya sendiri.
--    Empat policy (select / insert / update / delete) — semua diperlukan:
--    tanpa policy DELETE, penghapusan baris diam-diam gagal (0 baris terhapus).
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- 4. Realtime — agar perubahan dari perangkat lain langsung diterima.
--    Perintah ini idempoten (aman dijalankan berkali-kali).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end
$$;

-- 5. Index pada updated_at (membantu query & housekeeping)
create index if not exists profiles_updated_at_idx
  on public.profiles (updated_at desc);

-- =====================================================================
-- 6. VERIFIKASI — jalankan query ini setelah Run, hasil idealnya:
--    - 4 policy tercentang ✓
--    - rls_enabled = true
--    - realtime_publication = true
-- =====================================================================
select
  p.polname                                   as policy,
  p.cmd                                       as aksi,
  (select count(*) from pg_publication_tables pt
    where pt.pubname = 'supabase_realtime'
      and pt.schemaname = 'public'
      and pt.tablename = 'profiles')          as realtime_publication,
  (select relrowsecurity from pg_class
    where oid = 'public.profiles'::regclass)  as rls_enabled
from pg_policies p
where p.schemaname = 'public' and p.tablename = 'profiles'
order by p.cmd;
