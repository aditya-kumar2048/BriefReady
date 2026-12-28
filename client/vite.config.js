import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { loadEnvFile } from 'node:process'
import { existsSync } from 'node:fs'

if (existsSync('.env')) loadEnvFile('.env')
const { port } = await import('../server/port.js')

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${port}` },
  },
})
