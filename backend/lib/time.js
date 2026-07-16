function pad (n) {
  return String(n).padStart(2, '0')
}

// Minutes since midnight from the first "H:mm" found in the string. Seconds are
// ignored — stored ranges mix "HH:mm" and "HH:mm:ss" and the hours column has
// always been computed from hours and minutes only.
function parseHM (str) {
  const m = String(str).match(/(\d{1,2}):(\d{1,2})/)
  if (!m) return NaN
  return parseInt(m[1]) * 60 + parseInt(m[2])
}

// Seconds since midnight, including the seconds part when present.
function parseHMS (str) {
  const m = String(str).match(/(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/)
  if (!m) return NaN
  return (parseInt(m[1]) * 60 + parseInt(m[2])) * 60 + (m[3] ? parseInt(m[3]) : 0)
}

// Date -> "DD-MM-YYYY" in local time
function dateToDMY (date) {
  const d = new Date(date)
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`
}

// "DD-MM-YYYY" -> "YYYY-MM-DD"; pads day/month so the result is a valid ISO
// date (old clients sent unpadded days).
function dmyToYmd (dmy) {
  const [day, month, year] = String(dmy).split('-')
  return `${year}-${pad(month)}-${pad(day)}`
}

module.exports = {
  pad,
  parseHM,
  parseHMS,
  dateToDMY,
  dmyToYmd
}
