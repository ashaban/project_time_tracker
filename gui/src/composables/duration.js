const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/

function toSeconds (str) {
  const [h, m, s] = str.split(':').map(Number)
  return h * 3600 + m * 60 + (s || 0)
}

// Human summary of a time range, e.g. "1.50 hours (1:30)". Returns '' until
// both times are valid. Same midnight/multi-day rules as the report: an
// explicit later endDate adds whole days; otherwise end < start wraps +24h.
export function durationSummary (start, end, date, endDate) {
  const s = String(start || '').trim()
  const e = String(end || '').trim()
  if (!TIME_RE.test(s) || !TIME_RE.test(e)) {
    return ''
  }
  let seconds = toSeconds(e) - toSeconds(s)
  if (date && endDate && endDate !== date) {
    const days = Math.round((new Date(endDate) - new Date(date)) / 86400000)
    if (days > 0) {
      seconds += days * 86400
    }
  } else if (seconds < 0) {
    seconds += 86400
  }
  const decimal = (seconds / 3600).toFixed(2)
  const h = Math.floor(seconds / 3600)
  const m = Math.round((seconds % 3600) / 60)
  return `${decimal} hours (${h}:${String(m).padStart(2, '0')})`
}
