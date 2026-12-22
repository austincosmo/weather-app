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


// Curated city photos are stored as base64 text in src/cities/*.jpg.b64
// (the GitHub snapshot push used for this repo cannot carry binary files)
// and decoded here into dist/cities/*.jpg at build time, so both Phoenix
// and Amplify serve them as plain static files at /cities/<slug>.jpg.
function cityPhotosPlugin(): Plugin {
  return {
    name: 'weather-city-photos',
    apply: 'build',
    async generateBundle() {
      const dir = path.resolve(__dirname, 'src/cities')
      let files: string[] = []
      try {
        files = await fs.readdir(dir)
      } catch {
        return
      }
      for (const file of files) {
        if (!file.endsWith('.jpg.b64')) continue
        const b64 = await fs.readFile(path.join(dir, file), 'utf-8')
        this.emitFile({
          type: 'asset',
          fileName: `cities/${file.replace(/\.b64$/, '')}`,
          source: Buffer.from(b64.replace(/\s/g, ''), 'base64'),
        })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), serviceWorkerBuildPlugin(), cityPhotosPlugin()],
  server: {
    host: 'localhost', // opt in to LAN/public hosting explicitly when needed
    port: 5173,
    allowedHosts: [
      'demo.digitalenergy.work',
      '.digitalenergy.work', // Allow all subdomains
    ],
  },
})
