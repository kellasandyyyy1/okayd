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
