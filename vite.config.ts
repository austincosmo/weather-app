import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs/promises'
import path from 'path'

// https://vite.dev/config/

// Emits dist/sw.js from sw.template.js on production builds only, injecting a
// build id (current timestamp) into the cache names. The service worker file
// therefore differs byte-wise on every build, so browsers detect the update
// instead of stranding visitors on a stale cached version.
function serviceWorkerBuildPlugin(): Plugin {
  return {
    name: 'weather-service-worker',
    apply: 'build', // build only; `npm run dev` is untouched
    async generateBundle() {
      const buildId = String(Date.now())
      const templatePath = path.resolve(__dirname, 'sw.template.js')
      const template = await fs.readFile(templatePath, 'utf-8')
      const source = template.replace(/__BUILD_ID__/g, buildId)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source,
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), serviceWorkerBuildPlugin()],
  server: {
    host: true, // Listen on all addresses including LAN and public
    port: 5173,
    allowedHosts: [
      'demo.digitalenergy.work',
      '.digitalenergy.work', // Allow all subdomains
    ],
  },
})
