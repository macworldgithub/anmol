import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// The Rust API (backend/) listens on :8080; dev and preview servers forward /api to it, so cookies stay same-origin.
const api = { '/api': { target: process.env.API_URL ?? 'http://127.0.0.1:8080', changeOrigin: false } }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy: api },
  preview: { proxy: api },
})
