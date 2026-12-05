import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

/**
 * Apakah sinkronisasi sudah dikonfigurasi.
 * Kalau belum, aplikasi tetap berjalan penuh dalam mode lokal (local-first).
 */
export const isSupabaseConfigured = Boolean(url && anonKey)

/** Klien Supabase, atau null bila env var belum diisi. */
export const supabase = isSupabaseConfigured ? createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
}) : null

export const SUPABASE_URL = url || ''
export const SUPABASE_ANON_KEY = anonKey || ''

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
  if (/Failed to fetch|NetworkError|network/i.test(msg)) {
    return 'Tidak bisa menghubungi server. Periksa koneksi internetmu.'
  }
  return msg
}
