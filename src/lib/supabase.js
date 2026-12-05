import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL

/**
 * Perubahan Supabase 2026: key `anon` & `service_role` mulai deprecated,
 * digantikan publishable key (`sb_publishable_...`) & secret key
 * (`sb_secret_...`). Keduanya bisa dipakai berdampingan.
 *
 * Karena itu kita menerima DUA nama env var:
 *   - VITE_SUPABASE_PUBLISHABLE_KEY  (preferensi — key baru)
 *   - VITE_SUPABASE_ANON_KEY         (fallback — key legacy)
 */
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const legacyAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const anonKey = publishableKey || legacyAnonKey

/**
 * Apakah sinkronisasi sudah dikonfigurasi.
 * Kalau belum, aplikasi tetap berjalan penuh dalam mode lokal (local-first).
 */
export const isSupabaseConfigured = Boolean(url && anonKey)

/** Key yang dipakai: 'publishable' | 'anon' | null */
export const keyKind = publishableKey ? 'publishable' : legacyAnonKey ? 'anon' : null

/** Klien Supabase, atau null bila env var belum diisi. */
export const supabase = isSupabaseConfigured ? createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
}) : null

export const SUPABASE_URL = url || ''

/**
 * Pesan error yang lebih ramah untuk errno Supabase yang sering muncul.
 */
export function friendlyAuthError(err) {
  const msg = err?.message || String(err)
  if (/Invalid login credentials/i.test(msg)) {
    return 'Email atau password salah.'
  }
  if (/User already registered/i.test(msg)) {
    return 'Email ini sudah terdaftar. Silakan masuk.'
  }
  if (/Email not confirmed/i.test(msg)) {
    return 'Email belum dikonfirmasi. Buka link konfirmasi di email kamu, atau matikan "Confirm email" di Supabase Dashboard.'
  }
  if (/Password should be at least/i.test(msg)) {
    return 'Password minimal 6 karakter.'
  }
  if (/Unable to validate email|invalid email/i.test(msg)) {
    return 'Format email tidak valid.'
  }
  if (/Invalid API key|API key/i.test(msg)) {
    return 'API key tidak dikenali. Pastikan key yang dipakai adalah publishable/anon key (bukan secret key).'
  }
  if (/Failed to fetch|NetworkError|network/i.test(msg)) {
    return 'Tidak bisa menghubungi server. Periksa koneksi internetmu.'
  }
  return msg
}
