import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useToast } from '../components/toast'
import { listNotifications, markNotificationsRead } from './api'
import { listen } from './live'
import { describe, NotificationsContext } from './notifications'
import { startPush } from './push'
import { useQuery } from './useQuery'

/** Keeps every open editor page live, and says what clients just did. */
export function NotificationsProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const toast = useToast()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { data: items, error, reload, mutate } = useQuery(`notifications:${userId}`, listNotifications, { every: 60 })
  const unread = items?.filter((item) => !item.read_at).length ?? 0

  useEffect(() => listen(`editor:${userId}`), [userId])

  // Tried again on the next visit if it fails.
  useEffect(() => void startPush(userId).catch(() => {}), [userId])

  // Someone tapped a notification while this page was open. An open sheet may hold
  // an upload or unsaved writing, so then it opens in a new window instead.
  useEffect(() => {
    const worker = navigator.serviceWorker as ServiceWorkerContainer | undefined
    function onMessage({ data, ports }: MessageEvent) {
      if (data?.type !== 'open' || !/^\/projects\/[0-9a-f-]{36}$/.test(data.path)) return
      const free = !document.querySelector('dialog[open]')
      if (free) navigate(data.path)
      ports[0]?.postMessage(free)
    }
    worker?.addEventListener('message', onMessage)
    return () => worker?.removeEventListener('message', onMessage)
  }, [navigate])

  const markRead = useCallback(
    async (project?: string) => {
      const now = new Date().toISOString()
      mutate((all) => all.map((item) => (item.read_at || (project && item.project_id !== project) ? item : { ...item, read_at: now })))
      try {
        await markNotificationsRead(project)
      } catch (error) {
        if (!project) await reload() // show them as unread again
        throw error
      }
    },
    [reload, mutate],
  )

  // Being on a project's page counts as reading about it.
  const openProject = pathname.match(/^\/projects\/([0-9a-f-]{36})$/)?.[1]
  const unreadHere = items?.some((item) => !item.read_at && item.project_id === openProject)
  useEffect(() => {
    // Not worth interrupting anyone over: it's tried again on the next visit.
    if (unreadHere) markRead(openProject).catch(() => {})
  }, [unreadHere, openProject, markRead])

  // Only what arrives while the app is open. Older ones wait in the list.
  const newest = useRef<string>(undefined)
  useEffect(() => {
    if (!items) return
    const since = newest.current
    newest.current = items[0]?.created_at ?? ''
    if (since === undefined) return
    for (const item of items.filter((item) => item.created_at > since && !item.read_at).reverse()) {
      const here = item.project_id === openProject
      toast({
        about: item.id, // more comments update the same one
        message: here ? `${describe(item)}.` : `${describe(item)}: ${item.projects.title}`,
        action: here ? undefined : { label: 'Open', onClick: () => navigate(`/projects/${item.project_id}`) },
      })
    }
  }, [items, openProject, toast, navigate])

  return <NotificationsContext value={{ items, error, unread, reload, markRead }}>{children}</NotificationsContext>
}
