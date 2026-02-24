/// <reference types="vitest" />
import { defineConfig } from 'vite'
import { resolve } from 'path'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define: {
    "import.meta.env.VITE_NOMINATIM_URL":
      mode === "development" ? JSON.stringify("/nominatim/search") : JSON.stringify("https://nominatim.openstreetmap.org/search"),
    "import.meta.env.VITE_OTP_URL":
      mode === "development" ? JSON.stringify("/otp/gtfs/v1") : JSON.stringify("https://trainkid.boston/otp/gtfs/v1"),
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    target: 'esnext',
  },
  base: '',
  test: {
    environment: 'jsdom', // or happy-dom, must support window
    setupFiles: ['./model/test/setup.ts'],
  },
  server: {
    proxy: {
      '/otp': {
        target: 'https://trainkid.boston',
        changeOrigin: true,
      },
      "/nominatim": {
        target: "https://nominatim.openstreetmap.org",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/nominatim/, ""),
        headers: {
          "User-Agent": "Train Kid (dev proxy; contact: phipps-costin.l@northeastern.edu)",
        },
      },
      '/mbta-gtfs': {
        target: 'https://cdn.mbta.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/mbta-gtfs/, '/MBTA_GTFS.zip'),
      },
    },
  }
}));
