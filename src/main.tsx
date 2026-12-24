import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from './App'
import './styles/global.css'
import type { ViewerChoice } from './utils/viewerMode'

/** `?viewer=3d` or `?viewer=photos` skips the automatic choice, for audits. */
const requested = new URLSearchParams(window.location.search).get('viewer')
const viewer: ViewerChoice = requested === '3d' || requested === 'photos' ? requested : 'auto'

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App viewer={viewer} />
  </StrictMode>
)

// The built page already contains its HTML (scripts/prerender.mjs).
if (root.firstElementChild) hydrateRoot(root, app)
else createRoot(root).render(app)
