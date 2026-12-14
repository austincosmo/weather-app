import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Listen on all addresses including LAN and public
    port: 5173,
    allowedHosts: [
      'demo.digitalenergy.work',
      '.digitalenergy.work', // Allow all subdomains
    ],
  },
})
