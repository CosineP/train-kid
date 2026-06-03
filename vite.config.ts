/// <reference types="vitest" />
import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { resolve } from 'path'
import react from '@vitejs/plugin-react'
import pkg from './package.json'

const manifestPath = resolve(__dirname, 'public/manifest.json')

function manifestVersion(): Plugin {
  const withVersion = () => ({
    ...JSON.parse(readFileSync(manifestPath, 'utf-8')),
    version: pkg.version,
  })
  const body = () => JSON.stringify(withVersion(), null, 2) + '\n'

  return {
    name: 'manifest-version',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] === '/manifest.json') {
          res.setHeader('Content-Type', 'application/manifest+json')
          res.end(body())
          return
        }
        next()
      })
    },
    closeBundle() {
      writeFileSync(resolve(__dirname, 'dist/manifest.json'), body())
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), manifestVersion()],
  define: {
    "import.meta.env.VITE_NOMINATIM_URL":
      mode === "development" ? JSON.stringify("/nominatim/search") : JSON.stringify("https://nominatim.openstreetmap.org/search"),
    "import.meta.env.VITE_OTP_URL":
      mode === "development" ? JSON.stringify("/otp/gtfs/v1") : JSON.stringify("https://trainkid.boston/otp/gtfs/v1"),
    "import.meta.env.VITE_FEEDBACK_URL":
      mode === "development" ? JSON.stringify("/feedback") : JSON.stringify("https://trainkid.boston/feedback"),
    "import.meta.env.VITE_TELEMETRY_URL": JSON.stringify("https://trainkid.boston/telemetry"),
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
    // Fixed position for local dev (Allston-ish); null in production builds
    'import.meta.env.VITE_DEV_GEO':
      mode === 'development'
        ? JSON.stringify({ lat: 42.3517, lon: -71.1349 })
        : 'null',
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
      '/feedback': {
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
