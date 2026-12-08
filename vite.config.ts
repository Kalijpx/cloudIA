import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' — funciona no GitHub Pages em subpasta (ex.: /cloudIA/)
// e também servido de qualquer pasta estática.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/util', '@ffmpeg/core']
  },
  server: {
    headers: {
      // Em dev, libera SharedArrayBuffer; no GitHub Pages esses cabeçalhos
      // NÃO existem, por isso a build usa o núcleo single-thread.
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp'
    }
  }
})
