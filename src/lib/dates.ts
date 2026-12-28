const DAY = 24 * 60 * 60 * 1000
const long = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })

/** Reads YYYY-MM-DD as a local date. new Date() alone would read it as UTC. */
function localDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

export function formatDate(value: string) {
  return long.format(value.length === 10 ? localDate(value) : new Date(value))
}

const withTime = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function formatDateTime(value: string) {
  return withTime.format(new Date(value))
}

/** "Now", "5 min", "3 hr", then the date. */
export function formatAgo(value: string) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) return 'Now'
  if (minutes < 60) return `${minutes} min`
  return minutes < 24 * 60 ? `${Math.floor(minutes / 60)} hr` : formatDate(value)
}

const clock = new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit' })
const weekday = new Intl.DateTimeFormat('en-PH', { weekday: 'short' })
const short = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })

/** Whole days since then, counted by midnights here. */
function daysSince(value: string) {
  const then = new Date(value)
  const now = new Date()
  return Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - new Date(then.getFullYear(), then.getMonth(), then.getDate()).getTime()) / DAY)
}

/** The heading something falls under in a list by day. */
export function dayGroup(value: string) {
  const days = daysSince(value)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return days < 7 ? 'This week' : 'Earlier'
}

/** Under those headings: "3 hr", "4:30 PM", "Thu", then "Dec 2". */
export function formatWithin(value: string) {
  const days = daysSince(value)
  if (days <= 0) return formatAgo(value)
  if (days === 1) return clock.format(new Date(value))
  if (days < 7) return weekday.format(new Date(value))
  return new Date(value).getFullYear() === new Date().getFullYear() ? short.format(new Date(value)) : formatDate(value)
}

export function daysUntil(date: string) {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((localDate(date).getTime() - today.getTime()) / DAY)
}

export function describeDeadline(date: string) {
  const days = daysUntil(date)
  if (days < -1) return `${-days} days late`
  if (days === -1) return '1 day late'
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  return days <= 14 ? `Due in ${days} days` : `Due ${formatDate(date)}`
}

export function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** YYYY-MM-DD, that many days from today here. */
export function dateIn(days: number) {
  const now = new Date()
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
