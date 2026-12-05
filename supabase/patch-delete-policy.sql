-- =====================================================================
-- FinTrack — PATCH untuk project yang SUDAH jalan
--
-- Menambahkan policy DELETE yang belum ada di schema versi awal.
-- Tanpa ini, penghapusan baris profil diam-diam gagal (0 baris terhapus)
-- meskipun API membalas HTTP 204.
--
-- Cara pakai: Supabase Dashboard → SQL Editor → New query → salin ini → Run
-- =====================================================================

drop policy if exists "Users can delete own profile" on public.profiles;
create policy "Users can delete own profile"
  on public.profiles for delete
  using (auth.uid() = id);

-- Verifikasi: harus muncul 4 policy
select
  p.polname as policy,
  p.cmd     as aksi
from pg_policies p
where p.schemaname = 'public' and p.tablename = 'profiles'
order by p.cmd;
