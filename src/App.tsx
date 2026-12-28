import { MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { EmptyState } from './components/EmptyState'
import { Mark } from './components/Logo'
import { ToastProvider } from './components/ToastProvider'
import { NotificationsProvider } from './lib/NotificationsProvider'
import { useSession } from './lib/session'
import { SessionProvider } from './lib/SessionProvider'
import { AppShell } from './shell/AppShell'
import { CommandMenuProvider } from './shell/CommandMenuProvider'

const SignIn = lazy(() => import('./pages/auth/SignIn'))
const SignUp = lazy(() => import('./pages/auth/SignUp'))
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'))
// Editor pages, loaded ahead once someone is signed in, so opening one doesn't wait.
const pages = {
  Dashboard: () => import('./pages/Dashboard'),
  Form: () => import('./pages/ProjectForm'),
  Project: () => import('./pages/Project'),
  Payments: () => import('./pages/Payments'),
  Notifications: () => import('./pages/Notifications'),
  Settings: () => import('./pages/Settings'),
}
const Dashboard = lazy(pages.Dashboard)
const NewProject = lazy(() => pages.Form().then((page) => ({ default: page.NewProject })))
const EditProject = lazy(() => pages.Form().then((page) => ({ default: page.EditProject })))
const Project = lazy(pages.Project)
const Payments = lazy(pages.Payments)
const Notifications = lazy(pages.Notifications)
const Settings = lazy(pages.Settings)
const HowItWorks = lazy(() => import('./pages/HowItWorks'))
const Legal = lazy(() => import('./pages/Legal'))
const ClientPage = lazy(() => import('./pages/client/ClientPage'))
// Temporary: delete this route and pages/Kit.tsx once real screens cover the components.
const Kit = lazy(() => import('./pages/Kit'))
// Every screen on sample data, to look through while developing. Left out of the published app.
const KitExample = import.meta.env.DEV ? lazy(() => import('./pages/KitExample')) : null
const KitEmail = import.meta.env.DEV ? lazy(() => import('./pages/KitEmail')) : null

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <SessionProvider>
          <BrowserRouter>
            <Suspense fallback={<Splash />}>
              <Routes>
                <Route element={<SignedOut />}>
                  <Route path="/signin" element={<SignIn />} />
                  <Route path="/signup" element={<SignUp />} />
                </Route>
                {/* Open to both: the emailed code signs people in before they pick a password. */}
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route element={<SignedIn />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/projects/new" element={<NewProject />} />
                  <Route path="/projects/:id" element={<Project />} />
                  <Route path="/projects/:id/edit" element={<EditProject />} />
                  <Route path="/payments" element={<Payments />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/settings/:section?" element={<Settings />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
                {/* Open to everyone, clients included. */}
                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/privacy" element={<Legal page="privacy" />} />
                <Route path="/terms" element={<Legal page="terms" />} />
                {/* The private link: /c#token. No account. */}
                <Route path="/c" element={<ClientPage />} />
                <Route path="/kit" element={<CommandMenuProvider><Kit /></CommandMenuProvider>} />
                {KitExample && <Route path="/kitexample" element={<KitExample />} />}
                {KitEmail && <Route path="/kitexample/email/:kind" element={<KitEmail />} />}
              </Routes>
            </Suspense>
          </BrowserRouter>
        </SessionProvider>
      </ToastProvider>
    </MotionConfig>
  )
}

/** Only on a slow first visit: it stays invisible for the first moment. */
function Splash() {
  return (
    <div role="status" className="visible-area grid place-items-center opacity-100 transition-opacity delay-300 duration-200 starting:opacity-0">
      <Mark size={32} />
      <span className="sr-only">Loading</span>
    </div>
  )
}

function SignedIn() {
  const session = useSession()
  const signedIn = Boolean(session)
  useEffect(() => {
    if (!signedIn) return
    const timer = setTimeout(() => Object.values(pages).forEach((load) => void load().catch(() => {})), 1000)
    return () => clearTimeout(timer)
  }, [signedIn])
  const { pathname } = useLocation()
  if (session === undefined) return null
  if (!session) return <Navigate to="/signin" replace state={{ from: pathname }} />
  return (
    <NotificationsProvider key={session.user.id} userId={session.user.id}>
      <CommandMenuProvider>
        <Outlet />
      </CommandMenuProvider>
    </NotificationsProvider>
  )
}

function SignedOut() {
  const session = useSession()
  const from = (useLocation().state as { from?: string } | null)?.from
  if (session === undefined) return null
  return session ? <Navigate to={from ?? '/'} replace /> : <Outlet />
}

function NotFound() {
  return (
    <AppShell title="Page not found" kay={null}>
      <EmptyState kay="error" title="This page doesn’t exist">
        Check the link, or go back to{' '}
        <Link to="/" className="font-medium text-ink underline underline-offset-4">
          your projects
        </Link>
        .
      </EmptyState>
    </AppShell>
  )
}

