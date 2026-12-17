import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // map libraries are large and change rarely: separate chunks cache well and keep the app code small
    rollupOptions: { output: { manualChunks: (id) => (id.includes('maplibre-gl') ? 'maplibre' : id.includes('terra-draw') ? 'terra-draw' : id.includes('polygon-clipping') || id.includes('proj4') ? 'geometry' : undefined) } },
    chunkSizeWarningLimit: 1100,
  },
})
