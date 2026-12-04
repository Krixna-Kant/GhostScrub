import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  worker: {
    format: 'es',
  },
  json: {
    // Stringify large JSON as a module export string rather than parsing
    // This avoids rollup choking on compressed base64 JSON strings in pdf-lib
    stringify: 'auto',
  },
  build: {
    target: 'es2022',
    // Keep sample files as real same-origin assets (not data: URLs).
    // fetch('data:...') is blocked by CSP connect-src 'self' in production.
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'd3-vendor': ['d3-geo', 'd3-zoom', 'd3-selection', 'topojson-client'],
          'pdf-vendor': ['pdf-lib'],
        },
      },
    },
  },
  optimizeDeps: {
    include: ['exifr', 'pdf-lib', 'd3-geo', 'd3-zoom', 'd3-selection', 'topojson-client', 'jszip'],
  },
})
