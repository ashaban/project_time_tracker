import { computed, reactive, ref } from 'vue'
import api from '@/plugins/api'
import { useUi } from '@/composables/useUi'

// Concurrent stopwatch sessions, at most one per project. Each session's
// `data` blob is exactly the timeData contract persisted to the backend
// (project, tasks, worked, timeBegan, currentTimeBegan, timeStopped,
// stoppedDuration, running, time[{date,start,end,endDate}]); runtime Date
// mirrors live beside it and are never sent.

function zeroPrefix (num, digit) {
  return String(num).padStart(digit, '0')
}

function formatClockTime (date) {
  return `${zeroPrefix(date.getHours(), 2)}:${zeroPrefix(date.getMinutes(), 2)}:${zeroPrefix(date.getSeconds(), 2)}`
}

function formatDate (date) {
  return `${zeroPrefix(date.getDate(), 2)}-${zeroPrefix(date.getMonth() + 1, 2)}-${date.getFullYear()}`
}

function formatElapsed (ms) {
  const t = new Date(ms)
  return (
    zeroPrefix(t.getUTCHours(), 2) +
    ':' +
    zeroPrefix(t.getUTCMinutes(), 2) +
    ':' +
    zeroPrefix(t.getUTCSeconds(), 2) +
    '.' +
    zeroPrefix(t.getUTCMilliseconds(), 3)
  )
}

// Local Date for a lap's end, from its "DD-MM-YYYY" endDate (or start date)
// and "HH:MM:SS" end.
function lapEndInstant (lap) {
  const [d, mo, y] = String(lap.endDate || lap.date).split('-').map(Number)
  const [h, m, sec] = String(lap.end).split(':').map(Number)
  const t = new Date(y, mo - 1, d, h, m, sec || 0)
  return isNaN(t) ? null : t
}

const DEFAULT_TITLE = 'Project Time Tracker'

// One shared store for the whole app, so the Track page and the floating
// mini-timer on other pages drive the same live sessions and ticker.
let store = null

export function useSessions () {
  if (!store) {
    store = createStore()
  }
  return store
}

function createStore () {
  const ui = useUi()

  const sessions = ref([])
  const focusedProject = ref('')

  const focused = computed(
    () => sessions.value.find((s) => s.data.project === focusedProject.value) || null
  )
  const runningCount = computed(() => sessions.value.filter((s) => s.data.running).length)

  let ticker = null
  const saveTimers = new Map()
  let loaded = false
  let loading = null

  function sessionFor (projectId) {
    return sessions.value.find((s) => s.data.project === projectId) || null
  }

  function tick () {
    const now = new Date()
    for (const s of sessions.value) {
      if (!s.data.running) {
        continue
      }
      s.data.worked = formatElapsed(now - s.timeBeganD - s.stoppedDuration)
    }
    const f = focused.value
    if (f && f.data.running) {
      document.title = '● ' + f.data.worked.split('.')[0]
    }
  }

  function ensureTicker () {
    if (!ticker) {
      ticker = setInterval(tick, 50)
    }
  }

  function stopTickerIfIdle () {
    if (ticker && !sessions.value.some((s) => s.data.running)) {
      clearInterval(ticker)
      ticker = null
      const f = focused.value
      document.title = f ? '❚❚ ' + f.data.worked.split('.')[0] : DEFAULT_TITLE
    }
  }

  // Progress syncing retries a few times, then surfaces the error dialog —
  // never an unbounded retry loop.
  async function requestWithRetry (fn) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await fn()
      } catch (err) {
        // Signed out: the api interceptor already sends the user to the login
        // page, and retrying cannot succeed.
        if (err.response && err.response.status === 401) {
          throw err
        }
        if (attempt === 3) {
          ui.errorTitle = 'Sync failed'
          ui.errorDescription = 'Could not sync tracking progress with the server. Check that the server is running, then pause and resume to retry.'
          ui.dialogError = true
          throw err
        }
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }
    }
  }

  function updateProgress (s) {
    requestWithRetry(() => api.post('/UpdateProgress', { timeData: s.data })).catch(() => {})
  }

  function deleteProgress (projectId) {
    requestWithRetry(() => api.delete('/deleteProgress', { params: { project: projectId } })).catch(() => {})
  }

  // Task/project edits made mid-session are persisted after a short pause in
  // typing, so they survive a reload without waiting for pause/finish.
  function scheduleSave (s) {
    clearTimeout(saveTimers.get(s.data.project))
    saveTimers.set(
      s.data.project,
      setTimeout(() => {
        if (sessionFor(s.data.project)) {
          updateProgress(s)
        }
      }, 1000)
    )
  }

  function hydrate (d) {
    return reactive({
      data: { ...d, time: d.time || [] },
      timeBeganD: new Date(d.timeBegan),
      timeStoppedD: d.timeStopped ? new Date(d.timeStopped) : null,
      stoppedDuration: d.stoppedDuration || 0
    })
  }

  async function loadSessions () {
    const response = await api.get('/getProgress')
    const list = Array.isArray(response.data) ? response.data : []
    sessions.value = list.filter((d) => d.timeBegan).map(hydrate)
    const first = sessions.value.find((s) => s.data.running) || sessions.value[0]
    focusedProject.value = first ? first.data.project : ''
    if (sessions.value.some((s) => s.data.running)) {
      ensureTicker()
    } else {
      // Paused sessions: compute the frozen elapsed time once for display
      for (const s of sessions.value) {
        if (s.timeStoppedD) {
          s.data.worked = formatElapsed(s.timeStoppedD - s.timeBeganD - s.stoppedDuration)
        }
      }
    }
    loaded = true
  }

  // Loads the server's sessions once per sign-in; later callers share the
  // in-memory state (which already holds any unsaved edits).
  function ensureLoaded () {
    if (loaded) {
      return Promise.resolve()
    }
    if (!loading) {
      loading = loadSessions().finally(() => {
        loading = null
      })
    }
    return loading
  }

  function startSession (projectId, initialTask = '') {
    const existing = sessionFor(projectId)
    if (existing) {
      focusedProject.value = projectId
      resume(existing)
      return existing
    }
    const now = new Date()
    const s = reactive({
      data: {
        project: projectId,
        tasks: initialTask,
        worked: '00:00:00.000',
        timeBegan: now,
        currentTimeBegan: now,
        timeStopped: null,
        stoppedDuration: 0,
        running: true,
        time: [{ date: formatDate(now), start: formatClockTime(now), end: '' }]
      },
      timeBeganD: now,
      timeStoppedD: null,
      stoppedDuration: 0
    })
    sessions.value.push(s)
    focusedProject.value = projectId
    ensureTicker()
    updateProgress(s)
    return s
  }

  function resume (s) {
    if (s.data.running) {
      return
    }
    const now = new Date()
    s.data.currentTimeBegan = now
    if (s.timeStoppedD !== null) {
      s.stoppedDuration += now - s.timeStoppedD
      s.data.stoppedDuration = s.stoppedDuration
    }
    s.data.time.push({ date: formatDate(now), start: formatClockTime(now), end: '' })
    s.data.running = true
    ensureTicker()
    updateProgress(s)
  }

  // Rewinds/advances the session's origin instant to match a corrected
  // "HH:MM[:SS]" clock time, keeping the same calendar day. (Browsers drop
  // the seconds from <input type="time"> when they are :00.) Rejected if it
  // would put the start after the end of the first lap, or after now while
  // that lap is still open — otherwise the first lap would go negative.
  function setStartTime (s, timeStr) {
    const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(timeStr).trim())
    if (!match) {
      return false
    }
    const h = Number(match[1])
    const m = Number(match[2])
    const sec = match[3] ? Number(match[3]) : 0
    if (h > 23 || m > 59 || sec > 59) {
      return false
    }
    const newBegan = new Date(s.timeBeganD)
    newBegan.setHours(h, m, sec, 0)
    const firstLapEnd = s.data.time[0] && s.data.time[0].end ? lapEndInstant(s.data.time[0]) : null
    const limit = firstLapEnd || new Date()
    if (newBegan >= limit) {
      return false
    }
    const reference = s.data.running ? new Date() : s.timeStoppedD || new Date()
    s.timeBeganD = newBegan
    s.data.timeBegan = newBegan
    s.data.time[0].start = formatClockTime(newBegan)
    s.data.time[0].date = formatDate(newBegan)
    s.data.worked = formatElapsed(reference - s.timeBeganD - s.stoppedDuration)
    updateProgress(s)
    return true
  }

  function pause (s) {
    if (!s.data.running) {
      return
    }
    const now = new Date()
    s.data.running = false
    s.timeStoppedD = now
    s.data.timeStopped = now
    const lastLap = s.data.time[s.data.time.length - 1]
    if (lastLap) {
      lastLap.end = formatClockTime(now)
      lastLap.endDate = formatDate(now)
    }
    stopTickerIfIdle()
    updateProgress(s)
  }

  function remove (s) {
    clearTimeout(saveTimers.get(s.data.project))
    saveTimers.delete(s.data.project)
    sessions.value = sessions.value.filter((x) => x !== s)
    if (focusedProject.value === s.data.project) {
      const next = sessions.value.find((x) => x.data.running) || sessions.value[0]
      focusedProject.value = next ? next.data.project : ''
    }
    stopTickerIfIdle()
    if (!sessions.value.length) {
      document.title = DEFAULT_TITLE
    }
  }

  function reset (s) {
    pause(s)
    remove(s)
    deleteProgress(s.data.project)
  }

  // Stops the session and saves its laps; the server drops the session row as
  // part of /addAutoTime. Throws on failure, leaving the session intact.
  async function finish (s) {
    pause(s)
    await api.post('/addAutoTime', {
      workData: {
        project: s.data.project,
        time: s.data.time,
        task: s.data.tasks
      }
    })
    remove(s)
  }

  // Saves anything pending, then forgets every session (used on sign-out,
  // while the session cookie is still valid).
  async function clearAll () {
    if (ticker) {
      clearInterval(ticker)
      ticker = null
    }
    for (const timer of saveTimers.values()) {
      clearTimeout(timer)
    }
    saveTimers.clear()
    await Promise.allSettled(sessions.value.map((s) => api.post('/UpdateProgress', { timeData: s.data })))
    sessions.value = []
    focusedProject.value = ''
    loaded = false
    document.title = DEFAULT_TITLE
  }

  return {
    sessions,
    focusedProject,
    focused,
    runningCount,
    sessionFor,
    loadSessions,
    ensureLoaded,
    startSession,
    setStartTime,
    resume,
    pause,
    reset,
    finish,
    scheduleSave,
    clearAll
  }
}
