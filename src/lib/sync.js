import { supabase, isSupabaseConfigured, friendlyAuthError } from './supabase'
import { mergeState, stateEquals, normalizeShape } from './merge'

const TABLE = 'profiles'

/** Error dengan pesan ramah + penanda apakah ini masalah jaringan. */
export class SyncError extends Error {
  constructor(message, { offline = false } = {}) {
    super(message)
    this.name = 'SyncError'
    this.offline = offline
  }
}

function isNetworkError(err) {
  const msg = err?.message || String(err)
  return /fetch|network|timeout|ECONN|ENOTFOUND|Failed to fetch/i.test(msg)
}

export function requireSupabase() {
  if (!isSupabaseConfigured) {
    throw new SyncError(
      'Sinkronisasi belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY lalu build ulang.',
    )
  }
  return supabase
}

export async function getCurrentUser() {
  const sb = requireSupabase()
  const { data, error } = await sb.auth.getUser()
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
  return data?.user ?? null
}

export async function signUp(email, password) {
  const sb = requireSupabase()
  const { data, error } = await sb.auth.signUp({ email: email.trim(), password })
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
  return data
}

export async function signIn(email, password) {
  const sb = requireSupabase()
  const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
  return data
}

export async function signOut() {
  const sb = requireSupabase()
  const { error } = await sb.auth.signOut()
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
}

/**
 * Apakah akun ini sudah dinonaktifkan (soft-delete)?
 *
 * Penanda disimpan di `user_metadata` — field yang BOLEH ditulis user
 * sendiri lewat `updateUser()`. Field `app_metadata` hanya bisa diubah
 * server-side, jadi tidak dipakai di sini.
 */
export function isDeactivated(user) {
  return Boolean(user?.user_metadata?.deactivated_at)
}

/** Tandai akun sebagai dinonaktifkan (langkah terakhir soft-delete). */
export async function markDeactivated() {
  const sb = requireSupabase()
  const { error } = await sb.auth.updateUser({
    data: { deactivated_at: new Date().toISOString() },
  })
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
}

/**
 * Hapus seluruh data profil milik user di cloud.
 * Memakai policy DELETE yang sudah terpasang di tabel `profiles`.
 * Mengembalikan jumlah baris yang terhapus.
 */
export async function deleteRemoteProfile(userId) {
  const sb = requireSupabase()
  const { data, error } = await sb
    .from(TABLE)
    .delete()
    .eq('id', userId)
    .select('id')
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
  return data?.length ?? 0
}

/**
 * Verifikasi ulang password user (dipakai sebelum menghapus akun).
 * Memakai sign-in ulang supaya password benar-benar dicek, bukan sekadar
 * mengandalkan session yang sudah ada.
 */
export async function verifyPassword(email, password) {
  const sb = requireSupabase()
  const { error } = await sb.auth.signInWithPassword({
    email: String(email).trim(),
    password,
  })
  if (error) {
    throw new SyncError(
      /invalid login credentials/i.test(error.message)
        ? 'Password salah.'
        : friendlyAuthError(error),
      { offline: isNetworkError(error) },
    )
  }
  return true
}

/** Ambil data profil (blob JSON) milik user yang sedang login. */
export async function fetchRemote(userId) {
  const sb = requireSupabase()
  const { data, error } = await sb
    .from(TABLE)
    .select('data')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })
  return data?.data ?? null
}

/**
 * Push state lokal ke server.
 * Sebelum menulis, state lokal di-merge dengan versi server supaya
 * perubahan dari perangkat lain tidak tertimpa.
 */
export async function pushState(localState, userId) {
  const sb = requireSupabase()
  const remote = await fetchRemote(userId)
  const merged = mergeState(localState, remote ?? {})

  const { error } = await sb.from(TABLE).upsert({
    id: userId,
    data: merged,
    updated_at: new Date().toISOString(),
  })
  if (error) throw new SyncError(error.message, { offline: isNetworkError(error) })

  return merged
}

/**
 * Tarik data dari server dan merge dengan state lokal.
 * Mengembalikan { merged, changed }.
 */
export async function pullState(localState, userId) {
  const remote = await fetchRemote(userId)
  if (!remote) return { merged: localState, changed: false }

  const merged = mergeState(localState, remote)
  return { merged, changed: !stateEquals(merged, localState) }
}

/**
 * Tarik-perChanges via Realtime.
 * Callback dipanggil setiap ada perubahan di baris profil user ini.
 * Mengembalikan fungsi unsubscribe.
 */
export function subscribeToProfile(userId, onChange) {
  const sb = requireSupabase()
  const channel = sb
    .channel(`profile:${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: TABLE, filter: `id=eq.${userId}` },
      (payload) => {
        const incoming = payload?.new?.data
        if (incoming) onChange(incoming)
      },
    )
    .subscribe()

  return () => {
    try {
      sb.removeChannel(channel)
    } catch {
      /* channel sudah tertutup */
    }
  }
}

/**
 * Heartbeat ringan untuk menjaga project Supabase tetap aktif
 * (free tier melakukan pause setelah 7 hari tanpa aktivitas).
 */
export async function ping(userId) {
  const sb = requireSupabase()
  try {
    await sb.from(TABLE).select('id').eq('id', userId).limit(1)
    return true
  } catch {
    return false
  }
}

/**
 * Normalisasi state sebelum dikirim (pastikan bentuk kanonik & nullable-safe).
 */
export function prepareForWire(state) {
  return normalizeShape(state)
}
