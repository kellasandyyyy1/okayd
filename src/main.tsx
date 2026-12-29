import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { trackVisibleArea } from './lib/viewport'

const { pathname, search, hash } = location
const under = (names: string) => new RegExp(`^/(${names})(/|$)`).test(pathname)

// Loaded apart, so a visitor or client doesn't download the whole app.
const app = (base: string) => import('./App').then(({ default: App }) => <App base={base} />)
const site = () => import('./Site').then(({ default: Site }) => <Site />)

async function start() {
  trackVisibleArea()
  const kit = import.meta.env.DEV && under('kit|kitexample')
  const page = await (under('webapp') ? app('/webapp') : kit ? app('/') : site())
  createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>)
}

// The app was at the front until December 2026. Bookmarks and old notifications still go there.
if (under('signin|signup|reset-password|projects|payments|notifications|settings|how-it-works')) location.replace(`/webapp${pathname}${search}${hash}`)
else void start()
