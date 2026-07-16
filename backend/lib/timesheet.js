const { pad, parseHM, parseHMS, dateToDMY } = require('./time')

// Adds two "H:MM" strings. Ported verbatim from the original implementation so
// existing report totals stay identical.
function sumHours (hour1, hour2) {
  const hour1Arr = hour1.split(':')
  const hour2Arr = hour2.split(':')
  let totalHours = parseInt(hour1Arr[0]) + parseInt(hour2Arr[0])
  let totalMins = parseInt(hour1Arr[1]) + parseInt(hour2Arr[1])
  if (totalMins > 59) {
    const hoursInMinsArr = (totalMins / 60).toString().split('.')
    totalHours += parseInt(hoursInMinsArr[0])
    totalMins = totalMins - hoursInMinsArr[0] * 60
  }
  if (totalMins.toString().length === 1) {
    totalMins = '0' + totalMins.toString()
  }
  return totalHours + ':' + totalMins
}

// Builds the /getTime response from populated, lean Hours docs. The two
// duration computations intentionally differ, matching the original behavior:
// the "hours" column reads only H:mm from each end of the range, while the
// duration columns include seconds when present.
function buildTimeSheet (hoursDocs) {
  const timeSheet = {
    rows: [],
    totalHours: '0:00',
    totalDurationHours: 0,
    totalDurationMinutes: 0,
    totalDurationSeconds: 0
  }
  for (const timeData of hoursDocs) {
    const [start, end] = String(timeData.time).split('-')
    let minutes = parseHM(end) - parseHM(start)
    let seconds = parseHMS(end) - parseHMS(start)
    // Unparseable ranges (legacy manual-entry typos) count as zero instead of
    // poisoning every total with NaN; the raw string stays visible in the row.
    if (isNaN(minutes)) {
      minutes = 0
    }
    if (isNaN(seconds)) {
      seconds = 0
    }
    // When the entry recorded which day it ended, use it — this is the only
    // way to represent spans of 24h or more. Otherwise, an end time earlier
    // than the start means the range crossed midnight.
    const dayDiff = timeData.endDate
      ? Math.round((new Date(timeData.endDate) - new Date(timeData.date)) / 86400000)
      : 0
    if (dayDiff > 0) {
      minutes += dayDiff * 24 * 60
      seconds += dayDiff * 24 * 3600
    } else {
      if (minutes < 0) {
        minutes += 24 * 60
      }
      if (seconds < 0) {
        seconds += 24 * 3600
      }
    }
    const hours = Math.floor(minutes / 60) + ':' + pad(((minutes % 60) + 60) % 60)
    timeSheet.totalHours = sumHours(timeSheet.totalHours, hours)
    timeSheet.totalDurationHours += seconds / 3600
    timeSheet.totalDurationMinutes += seconds / 60
    timeSheet.totalDurationSeconds += seconds
    timeSheet.rows.push({
      _id: timeData._id,
      project: timeData.project && timeData.project.name,
      project_id: timeData.project && timeData.project._id,
      task: timeData.task,
      hours: hours,
      durationHours: (seconds / 3600).toFixed(2),
      durationMinutes: (seconds / 60).toFixed(2),
      durationSeconds: seconds,
      timeRange: timeData.time,
      date: dateToDMY(timeData.date),
      endDate: timeData.endDate ? dateToDMY(timeData.endDate) : undefined
    })
  }
  timeSheet.totalDurationHours = timeSheet.totalDurationHours.toFixed(2)
  timeSheet.totalDurationMinutes = timeSheet.totalDurationMinutes.toFixed(2)
  return timeSheet
}

module.exports = {
  buildTimeSheet,
  sumHours
}
