import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getCurrentUser,
  pullState,
  pushState,
  signIn,
  signOut,
  signUp,
  subscribeToProfile,
  ping,
  fetchRemote,
  isDeactivated,
  markDeactivated,
  deleteRemoteProfile,
  verifyPassword,
  SyncError,
} from '../lib/sync'
import { isSupabaseConfigured, friendlyAuthError } from '../lib/supabase'
import { stateEquals, stateSignature } from '../lib/merge'
import { createEmptyState } from '../lib/defaultState'

export const SYNC_STATUS = {
  NOT_CONFIGURED: 'not_configured',
  SIGNED_OUT: 'signed_out',
  SYNCING: 'syncing',
  SYNCED: 'synced',
  OFFLINE: 'offline',
  ERROR: 'error',
}

const PUSH_DEBOUNCE_MS = 1500
const POLL_INTERVAL_MS = 60000
const HEARTBEAT_MS = 24 * 60 * 60 * 1000

/**
 * Hook sinkronisasi (local-first).
 *
 * - State lokal SELALU jadi sumber kebenaran saat perangkat offline.
 * - Push: debounce 1.5 detik setelah perubahan lokal.
 * - Pull: saat tab regain focus, saat app dibuka, polling 60 detik,
 *   dan realtime subscription dari Supabase.
 *
 * CATATAN PENTING soal identitas fungsi:
 * Semua callback internal memakai pola "latest ref" (state & onRemoteState
 * disimpan di ref, bukan di dependency array). Kalau callback recreated
 * setiap render, effect push akan terus reset timer dan memicu push
 * berulang tanpa henti (infinite loop ke server).
 */
export function useSync({ state, version, onRemoteState, onFreshAccount }) {
  const [status, setStatus] = useState(
    isSupabaseConfigured ? SYNC_STATUS.SIGNED_OUT : SYNC_STATUS.NOT_CONFIGURED,
  )
  const [user, setUser] = useState(null)
  const [lastSyncedAt, setLastSyncedAt] = useState(null)
  const [error, setError] = useState(null)

  const userRef = useRef(null)
  const stateRef = useRef(state)
  const onRemoteRef = useRef(onRemoteState)
  const onFreshAccountRef = useRef(onFreshAccount)
  const pushTimer = useRef(null)
  const inFlight = useRef(false)
  const dirty = useRef(false)
  const mounted = useRef(true)
  /** Signature state terakhir yang sukses di-push — mencegah push berulang. */
  const lastPushedRef = useRef(null)

  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    onRemoteRef.current = onRemoteState
  }, [onRemoteState])

  useEffect(() => {
    onFreshAccountRef.current = onFreshAccount
  }, [onFreshAccount])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (pushTimer.current) clearTimeout(pushTimer.current)
    }
  }, [])

  const safeSetStatus = useCallback((next) => {
    if (mounted.current) setStatus(next)
  }, [])

  /* ------------------------------- Auth ------------------------------- */
  useEffect(() => {
    if (!isSupabaseConfigured) return
    let cancelled = false
    getCurrentUser()
      .then((u) => {
        if (cancelled) return
        userRef.current = u
        setUser(u)
        safeSetStatus(u ? SYNC_STATUS.SYNCED : SYNC_STATUS.SIGNED_OUT)
      })
      .catch(() => {
        if (!cancelled) safeSetStatus(SYNC_STATUS.SIGNED_OUT)
      })
    return () => {
      cancelled = true
    }
  }, [safeSetStatus])

  /* ---------------------------- Core sync ---------------------------- */
  /**
   * Menjalankan sinkronisasi.
   * mode: 'push' | 'pull' | 'both'
   *
   * Named function expression supaya bisa memanggil dirinya sendiri
   * (untuk retry) tanpa masalah "accessed before initialization".
   */
  const runSync = useCallback(async function runSyncImpl(mode = 'both') {
    const u = userRef.current
    if (!u || !isSupabaseConfigured) return
    if (inFlight.current) {
      dirty.current = true
      return
    }

    const current = stateRef.current

    // Guard anti-loop: kalau state lokal identik dengan yang terakhir
    // di-push, tidak perlu kirim ulang.
    if (mode === 'push' || mode === 'both') {
      const sig = stateSignature(current)
      if (sig === lastPushedRef.current) {
        // Sudah sinkron dengan server; jangan push lagi.
        if (mode === 'push') return
      }
    }

    inFlight.current = true
    safeSetStatus(SYNC_STATUS.SYNCING)

    try {
      if (mode === 'pull' || mode === 'both') {
        const { merged, changed } = await pullState(current, u.id)
        if (changed && mounted.current) onRemoteRef.current(merged)
        lastPushedRef.current = stateSignature(merged)
      }
      if (mode === 'push' || mode === 'both') {
        const merged = await pushState(stateRef.current, u.id)
        lastPushedRef.current = stateSignature(merged)
        if (merged && !stateEquals(merged, stateRef.current) && mounted.current) {
          // Server menyumbangkan data dari perangkat lain saat push.
          onRemoteRef.current(merged)
        }
      }
      setLastSyncedAt(Date.now())
      safeSetStatus(SYNC_STATUS.SYNCED)
      setError(null)
    } catch (err) {
      if (!mounted.current) return
      const offline = Boolean(err?.offline) || /fetch|network/i.test(err?.message || '')
      safeSetStatus(offline ? SYNC_STATUS.OFFLINE : SYNC_STATUS.ERROR)
      setError(err?.message || 'Gagal menyinkronkan.')
    } finally {
      inFlight.current = false
      if (dirty.current) {
        dirty.current = false
        window.setTimeout(() => runSyncImpl('push'), 400)
      }
    }
  }, [safeSetStatus])

  const schedulePush = useCallback(() => {
    const u = userRef.current
    if (!u || !isSupabaseConfigured) return
    if (pushTimer.current) clearTimeout(pushTimer.current)
    pushTimer.current = setTimeout(() => {
      runSync('push')
    }, PUSH_DEBOUNCE_MS)
  }, [runSync])

  /* Push saat state lokal berubah (hanya bergantung pada `version`) */
  useEffect(() => {
    if (!userRef.current || !isSupabaseConfigured) return
    if (!version) return
    schedulePush()
  }, [version, schedulePush])

  /* Pull saat tab regain focus / kembali terlihat */
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const onFocus = () => {
      if (userRef.current) runSync('pull')
    }
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && userRef.current) runSync('pull')
    }
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [runSync])

  /* Polling berkala */
  useEffect(() => {
    if (!isSupabaseConfigured) return
    const id = setInterval(() => {
      if (userRef.current && document.visibilityState === 'visible') runSync('pull')
    }, POLL_INTERVAL_MS)
    return () => clearInterval(id)
  }, [runSync])

  /* Realtime subscription */
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    const unsubscribe = subscribeToProfile(user.id, (incoming) => {
      if (!mounted.current) return
      onRemoteRef.current(incoming)
      setLastSyncedAt(Date.now())
    })
    return unsubscribe
  }, [user])

  /* Heartbeat harian agar project free tier tidak di-pause */
  useEffect(() => {
    if (!user || !isSupabaseConfigured) return
    const id = setInterval(() => {
      ping(user.id)
    }, HEARTBEAT_MS)
    return () => clearInterval(id)
  }, [user])

  /* ----------------------------- Actions ----------------------------- */
  const login = useCallback(
    async (email, password) => {
      const data = await signIn(email, password)
      const u = data?.user ?? null

      // Akun yang sudah dinonaktifkan (soft-delete) tidak boleh dipakai lagi.
      if (isDeactivated(u)) {
        try {
          await signOut()
        } catch {
          /* abaikan */
        }
        userRef.current = null
        setUser(null)
        safeSetStatus(SYNC_STATUS.SIGNED_OUT)
        throw new SyncError(
          'Akun ini sudah dinonaktifkan. Daftar ulang dengan email yang sama untuk mulai dari nol.',
        )
      }

      userRef.current = u
      setUser(u)
      safeSetStatus(SYNC_STATUS.SYNCED)
      lastPushedRef.current = null
      await runSync('both')
      return data
    },
    [runSync, safeSetStatus],
  )

  const register = useCallback(
    async (email, password) => {
      const data = await signUp(email, password)
      if (data?.session) {
        const u = data.user
        userRef.current = u
        setUser(u)
        safeSetStatus(SYNC_STATUS.SYNCED)
        lastPushedRef.current = null

        /*
         * Akun BARU (belum ada baris `profiles` di cloud) → state lokal
         * dikosongkan. Tanpa ini, data contoh (atau data lama di perangkat)
         * ikut ter-push ke akun baru. Ini yang membuat "akun baru selalu
         * mulai bersih" benar-benar berlaku.
         */
        const remote = await fetchRemote(u.id)
        if (!remote) {
          const empty = createEmptyState()
          onFreshAccountRef.current?.()
          // Ref diperbarui langsung: push terjadwal (debounce) tidak boleh
          // membawa state lama.
          stateRef.current = empty
          // PENTING: signature baru dicatat SETELAH push berhasil. Kalau
          // dicatat lebih dulu dan push gagal (mis. offline), signature ini
          // akan memblokir semua percobaan push berikutnya.
          await pushState(empty, u.id)
          lastPushedRef.current = stateSignature(empty)
          return data
        }

        await runSync('both')
      }
      return data
    },
    [runSync, safeSetStatus],
  )

  /**
   * Kosongkan data di cloud (baris profil dihapus seluruhnya).
   *
   * PENTING: push state kosong saja TIDAK cukup — merge bersifat per-record,
   * jadi record yang hanya ada di cloud tetap menang dan data lama muncul
   * kembali. Karena itu baris profilnya dihapus langsung (policy DELETE
   * sudah terpasang), lalu state kosong dibuat ulang saat push berikutnya.
   */
  const clearCloudData = useCallback(async () => {
    const u = userRef.current
    if (!u) return 0
    return deleteRemoteProfile(u.id)
  }, [])

  /**
   * Hapus akun: data cloud dihapus, akun ditandai dinonaktifkan, lalu keluar.
   * Password diverifikasi ulang lebih dulu supaya tidak ada yang terhapus
   * karena klik tak sengaja.
   */
  const deleteAccount = useCallback(
    async (password) => {
      const u = userRef.current
      if (!u) throw new SyncError('Tidak ada akun yang sedang login.')

      await verifyPassword(u.email, password)

      // Hapus data di cloud lebih dulu — kalau ini gagal, jangan lanjut
      // menandai akun (supaya tidak ada keadaan setengah hapus).
      const removed = await deleteRemoteProfile(u.id)

      await markDeactivated()

      try {
        await signOut()
      } catch {
        /* abaikan — tetap keluar dari UI */
      }
      userRef.current = null
      setUser(null)
      safeSetStatus(SYNC_STATUS.SIGNED_OUT)
      setLastSyncedAt(null)
      lastPushedRef.current = null

      return { removed }
    },
    [safeSetStatus],
  )

  const logout = useCallback(async () => {
    try {
      await signOut()
    } catch {
      /* abaikan — tetap keluar dari UI */
    }
    userRef.current = null
    setUser(null)
    safeSetStatus(SYNC_STATUS.SIGNED_OUT)
    setLastSyncedAt(null)
    lastPushedRef.current = null
  }, [safeSetStatus])

  const syncNow = useCallback(async () => {
    await runSync('both')
  }, [runSync])

  return {
    status,
    user,
    error,
    lastSyncedAt,
    isConfigured: isSupabaseConfigured,
    isSyncing: status === SYNC_STATUS.SYNCING,
    login,
    register,
    logout,
    syncNow,
    deleteAccount,
    clearCloudData,
    friendlyError: friendlyAuthError,
  }
}
