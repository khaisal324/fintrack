import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  // Saat build produksi untuk GitHub Pages, aset dipath relatif ke /fintrack/.
  // Saat dev server lokal, base tetap '/' agar http://localhost:5173/ bekerja normal.
  base: command === 'build' ? '/fintrack/' : '/',
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    chunkSizeWarningLimit: 900,
  },
}))
