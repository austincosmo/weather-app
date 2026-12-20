import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Register service worker in production and keep it up to date across deploys
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  let isReloading = false
  // True once this page is known to have been controlled by a service worker.
  // The very first install must not trigger a reload (there was nothing to
  // replace), only takeovers of an existing controller do.
  let hadController = navigator.serviceWorker.controller !== null

  const updateServiceWorker = async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      // Ask the browser to check for a new service worker on every load and
      // every time the tab becomes visible, so deploys are picked up promptly.
      await registration.update()
    } catch {
      // Service worker registration/update failures are non-fatal
    }
  }

  // A new worker has taken over: reload once so the page runs the fresh version.
  // Skip the first-ever install (no previous controller) and guard against
  // reload loops.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (isReloading || !navigator.serviceWorker.controller) {
      return
    }
    if (!hadController) {
      hadController = true
      return
    }
    isReloading = true
    window.location.reload()
  })

  window.addEventListener('load', updateServiceWorker)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      updateServiceWorker()
    }
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
