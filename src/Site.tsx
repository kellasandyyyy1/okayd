import { MotionConfig } from 'motion/react'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { EmptyState } from './components/EmptyState'
import { ToastProvider } from './components/ToastProvider'

const Landing = lazy(() => import('./site/Landing'))
const Legal = lazy(() => import('./pages/Legal'))
const ClientPage = lazy(() => import('./pages/client/ClientPage'))

/** What anyone can open without an account. The web app is in App.tsx. */
export default function Site() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <Suspense>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/privacy" element={<Legal page="privacy" />} />
              <Route path="/terms" element={<Legal page="terms" />} />
              {/* The private link: /c#token. No account. */}
              <Route path="/c" element={<ClientPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  )
}

function NotFound() {
  return (
    <main className="visible-area px-edge grid place-items-center">
      <EmptyState kay="error" title="This page doesn’t exist">
        Check the link, or go to{' '}
        <Link to="/" className="font-medium text-ink underline underline-offset-4">
          okayd’s front page
        </Link>
        .
      </EmptyState>
    </main>
  )
}
