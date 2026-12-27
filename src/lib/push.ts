import { useCallback, useEffect, useRef, useState } from 'react'
import { addPushDevice, getPushKey, hasPushDevice, removeOtherPushDevices, removePushDevice } from './api'

/** The editor who turned it on in this browser. */
const KEY = 'okayd-push'

/** install: iPhone and iPad only allow it from the Home Screen. blocked: only the browser's own settings can undo that. */
export type PushState = 'on' | 'off' | 'blocked' | 'install' | 'unsupported'

function owner() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function setOwner(user: string | null) {
  try {
    if (user) localStorage.setItem(KEY, user)
    else localStorage.removeItem(KEY)
  } catch {
    // Storage is blocked. Those browsers don't offer push either.
  }
}

export function readPush(user: string): PushState {
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    const apple = /iPhone|iPad/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
    return apple && !matchMedia('(display-mode: standalone)').matches ? 'install' : 'unsupported'
  }
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && owner() === user ? 'on' : 'off'
}

async function subscribe() {
  await navigator.serviceWorker.register('/sw.js') // fails when it can't load, where waiting for ready would hang
  const worker = await navigator.serviceWorker.ready
  await (await worker.pushManager.getSubscription())?.unsubscribe() // it may be tied to another account or key
  const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: await getPushKey() })
  await addPushDevice(subscription)
}

/** Stops messages to this browser, also without a connection. The server drops the address on its next try. */
export async function forgetThisDevice() {
  if (!owner()) return
  setOwner(null)
  const worker = await navigator.serviceWorker?.getRegistration()
  const subscription = await worker?.pushManager?.getSubscription()
  await subscription?.unsubscribe()
  return subscription?.endpoint
}

/** Before signing out or after a password change, while the server still knows who this is. Never holds that up. */
export async function forgetOnServer(which: 'this' | 'others') {
  try {
    const worker = await navigator.serviceWorker?.getRegistration()
    const endpoint = owner() ? (await worker?.pushManager?.getSubscription())?.endpoint : undefined
    if (which === 'others') await removeOtherPushDevices(endpoint)
    else if (endpoint) await removePushDevice(endpoint)
  } catch {
    // Offline, or no push here. The address stops working anyway once this browser unsubscribes.
  }
}

/** On every visit: registers the worker and repairs what browsers sometimes drop. Never asks for anything. */
export async function startPush(user: string) {
  if (!('serviceWorker' in navigator)) return
  const worker = await navigator.serviceWorker.register('/sw.js')
  if (owner() !== user) await forgetThisDevice() // someone else used this browser
  if (readPush(user) !== 'on') return
  const subscription = await worker.pushManager.getSubscription()
  if (!subscription || !(await hasPushDevice(subscription.endpoint))) await subscribe()
}

/** Only straight from a tap: this is what shows the browser's question. False when they said no or closed it. */
export async function turnOnPush(user: string) {
  if ((await Notification.requestPermission()) !== 'granted') return false
  await subscribe()
  setOwner(user)
  return true
}

export async function turnOffPush() {
  const endpoint = await forgetThisDevice()
  // It can't receive anything anymore, so a leftover row is harmless.
  if (endpoint) await removePushDevice(endpoint).catch(() => {})
}

export function usePush(user: string) {
  const [state, setState] = useState(() => readPush(user))
  const refresh = useCallback(() => setState(readPush(user)), [user])

  // Allowed again in the browser's settings: blocking it had dropped the subscription.
  const before = useRef(state)
  useEffect(() => {
    if (before.current === 'blocked' && state === 'on') void startPush(user).catch(() => {})
    before.current = state
  }, [state, user])

  // Coming back from the browser's settings, or changed in another tab.
  useEffect(() => {
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [refresh])

  const turnOn = () => turnOnPush(user).finally(refresh)
  const turnOff = () => turnOffPush().finally(refresh)

  return { state, turnOn, turnOff }
}
