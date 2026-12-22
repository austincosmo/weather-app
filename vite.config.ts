import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs/promises'
import { readFileSync } from 'fs'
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
    async generateBundle(_, bundle) {
      const buildId = String(Date.now())
      const templatePath = path.resolve(__dirname, 'sw.template.js')
      let template = await fs.readFile(templatePath, 'utf-8')

      // Precache the app shell for offline startup after a fresh install:
      // /index.html plus every emitted immutable JS/CSS asset (excluding sw.js
      // itself). Sorted for stable output across builds.
      const shellAssets = new Set<string>()
      shellAssets.add('/index.html')
      for (const fileName of Object.keys(bundle)) {
        if (fileName === 'sw.js') continue
        if (/\.(html|js|css)$/i.test(fileName)) shellAssets.add(`/${fileName}`)
      }
      const assetsList = [...shellAssets]
        .sort()
        .map((p) => `  '${p}'`)
        .join(',\n')
      template = template.replace(/__STATIC_ASSETS__/, `[\n${assetsList}\n]`)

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
// In `pnpm dev` the same URLs are served by a Vite middleware so behavior
// matches production.
function cityPhotosPlugin(): Plugin {
  const photoDir = path.resolve(__dirname, 'src/cities')
  const photoCache = new Map<string, Buffer>()

  const getPhoto = (slug: string): Buffer | null => {
    if (photoCache.has(slug)) return photoCache.get(slug)!
    try {
      const b64 = readFileSync(path.join(photoDir, `${slug}.b64`), 'utf-8')
      const buf = Buffer.from(b64.replace(/\s/g, ''), 'base64')
      photoCache.set(slug, buf)
      return buf
    } catch {
      return null
    }
  }

  return {
    name: 'weather-city-photos',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = (req.url ?? '').match(/^\/cities\/([^?]+\.jpg)(?:\?.*)?$/)
        if (!m) return next()
        const buf = getPhoto(m[1])
        if (!buf) {
          res.statusCode = 404
          res.end('not found')
          return
        }
        res.setHeader('Content-Type', 'image/jpeg')
        res.setHeader('Cache-Control', 'public, max-age=2592000, immutable')
        res.end(buf)
      })
    },
    async generateBundle() {
      let files: string[] = []
      try {
        files = await fs.readdir(photoDir)
      } catch {
        return
      }
      for (const file of files) {
        if (!file.endsWith('.jpg.b64')) continue
        const b64 = await fs.readFile(path.join(photoDir, file), 'utf-8')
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
