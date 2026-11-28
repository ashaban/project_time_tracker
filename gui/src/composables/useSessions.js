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

  // Sync bookkeeping. Each session carries the server `version` it was last
  // in step with; writes send it as baseVersion and the server refuses stale
  // ones (409). Writes per project are queued so versions stay in order.
  const queues = new Map()
  let inflight = 0
  let localSeq = 0
  let refreshing = false
  let conflicts = 0
  let poller = null
  let polling = false
  // Re-read the server often while a timer exists (it may be paused or
  // resumed from elsewhere), rarely when there is nothing to track.
  const POLL_ACTIVE_MS = 10000
  const POLL_IDLE_MS = 60000

  // 20 ticks/s only while the Track page shows hundredths on its dial;
  // once a second everywhere else (saves battery).
  const FAST_TICK_MS = 50
  const SLOW_TICK_MS = 1000
  let fastTicks = 0
  let tickMs = 0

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
      setTitle('● ' + f.data.worked.split('.')[0])
    }
  }

  // Only touch the tab title when its text actually changes
  function setTitle (text) {
    if (document.title !== text) {
      document.title = text
    }
  }

  function ensureTicker () {
    const want = fastTicks > 0 ? FAST_TICK_MS : SLOW_TICK_MS
    if (ticker && tickMs === want) {
      return
    }
    clearInterval(ticker)
    tickMs = want
    tick()
    ticker = setInterval(tick, want)
  }

  // The Track page calls useFastTicks(true) on mount and (false) on unmount
  function useFastTicks (on) {
    fastTicks = Math.max(0, fastTicks + (on ? 1 : -1))
    if (ticker) {
      ensureTicker()
    }
  }

  function stopTickerIfIdle () {
    if (!sessions.value.some((s) => s.data.running)) {
      if (ticker) {
        clearInterval(ticker)
        ticker = null
      }
      const f = focused.value
      setTitle(f ? '❚❚ ' + f.data.worked.split('.')[0] : DEFAULT_TITLE)
    }
  }

  // Progress syncing retries a few times, then surfaces the error dialog —
  // never an unbounded retry loop.
  async function requestWithRetry (fn) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        return await fn()
      } catch (err) {
        // Client errors (signed out, stale copy, bad request) cannot succeed
        // on retry; the 401 interceptor and the 409 handler deal with them.
        if (err.response && err.response.status < 500) {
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

  // Runs `job` after any earlier write for the same project has finished
  function enqueue (projectId, job) {
    localSeq++
    inflight++
    const next = (queues.get(projectId) || Promise.resolve()).then(job).catch(() => {})
    queues.set(projectId, next)
    next.finally(() => {
      inflight--
      if (queues.get(projectId) === next) {
        queues.delete(projectId)
      }
    })
    return next
  }

  function updateProgress (s) {
    return enqueue(s.data.project, async () => {
      if (sessionFor(s.data.project) !== s) {
        return // finished or reset meanwhile
      }
      try {
        const res = await requestWithRetry(() =>
          api.post('/UpdateProgress', { timeData: s.data, baseVersion: s.version })
        )
        s.version = res.data.version
      } catch (err) {
        if (err.response && err.response.status === 409) {
          // Changed elsewhere (another tab, the desktop indicator): take the
          // server's copy instead of overwriting it.
          conflicts++
          await refresh(true)
          return
        }
        throw err
      }
    })
  }

  function deleteProgress (projectId) {
    return enqueue(projectId, () =>
      requestWithRetry(() => api.delete('/deleteProgress', { params: { project: projectId } }))
    )
  }

  // Task/project edits made mid-session are persisted after a short pause in
  // typing, so they survive a reload without waiting for pause/finish.
  function scheduleSave (s) {
    clearTimeout(saveTimers.get(s.data.project))
    saveTimers.set(
      s.data.project,
      setTimeout(() => {
        saveTimers.delete(s.data.project)
        if (sessionFor(s.data.project)) {
          updateProgress(s)
        }
      }, 1000)
    )
  }

  function hydrate (d) {
    const { _version, ...data } = d
    const s = {
      data: { ...data, time: data.time || [] },
      timeBeganD: new Date(data.timeBegan),
      timeStoppedD: data.timeStopped ? new Date(data.timeStopped) : null,
      stoppedDuration: Number(data.stoppedDuration) || 0,
      version: _version || 0
    }
    if (!s.data.running && s.timeStoppedD) {
      // frozen elapsed time for display
      s.data.worked = formatElapsed(s.timeStoppedD - s.timeBeganD - s.stoppedDuration)
    }
    return reactive(s)
  }

  function afterSync () {
    if (!focusedProject.value || !sessionFor(focusedProject.value)) {
      const first = sessions.value.find((s) => s.data.running) || sessions.value[0]
      focusedProject.value = first ? first.data.project : ''
    }
    if (sessions.value.some((s) => s.data.running)) {
      ensureTicker()
    } else {
      stopTickerIfIdle()
    }
  }

  async function loadSessions () {
    const response = await api.get('/getProgress')
    const list = Array.isArray(response.data) ? response.data : []
    sessions.value = list.filter((d) => d.timeBegan).map(hydrate)
    focusedProject.value = ''
    afterSync()
    loaded = true
    startPolling()
  }

  // Brings in changes made elsewhere. Skipped while local writes or typed
  // edits are pending (they win and are sent first), unless `force` — used
  // after a 409, when the server's copy must be taken.
  async function refresh (force = false) {
    if (!loaded || refreshing) {
      return
    }
    if (!force && (inflight > 0 || saveTimers.size > 0)) {
      return
    }
    refreshing = true
    const seq = localSeq
    try {
      const response = await api.get('/getProgress')
      if (!force && (seq !== localSeq || inflight > 0 || saveTimers.size > 0)) {
        return // something changed locally meanwhile; try next time
      }
      merge(Array.isArray(response.data) ? response.data : [])
    } catch {
      // offline: keep the local copy, retry on the next poll
    } finally {
      refreshing = false
    }
  }

  function merge (list) {
    const server = list.filter((d) => d.timeBegan)
    const byProject = new Map(server.map((d) => [d.project, d]))
    for (const s of [...sessions.value]) {
      if (!byProject.has(s.data.project) && s.version > 0) {
        remove(s) // finished or reset elsewhere
      }
    }
    for (const d of server) {
      const local = sessionFor(d.project)
      if (!local) {
        sessions.value.push(hydrate(d))
        continue
      }
      if (local.version === (d._version || 0)) {
        continue
      }
      const fresh = hydrate(d)
      const typing = saveTimers.has(d.project) ? local.data.tasks : null
      Object.assign(local.data, fresh.data)
      if (typing !== null) {
        local.data.tasks = typing
      }
      local.timeBeganD = fresh.timeBeganD
      local.timeStoppedD = fresh.timeStoppedD
      local.stoppedDuration = fresh.stoppedDuration
      local.version = fresh.version
    }
    afterSync()
  }

  function onVisible () {
    if (!document.hidden) {
      refresh()
    }
  }

  function scheduleNextPoll () {
    clearTimeout(poller)
    poller = setTimeout(async () => {
      if (!document.hidden) {
        await refresh()
      }
      if (polling) {
        scheduleNextPoll()
      }
    }, sessions.value.length ? POLL_ACTIVE_MS : POLL_IDLE_MS)
  }

  function startPolling () {
    if (polling) {
      return
    }
    polling = true
    scheduleNextPoll()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
  }

  function stopPolling () {
    polling = false
    clearTimeout(poller)
    poller = null
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('focus', onVisible)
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
      stoppedDuration: 0,
      version: 0
    })
    sessions.value.push(s)
    focusedProject.value = projectId
    ensureTicker()
    if (polling) {
      scheduleNextPoll() // switch to the active polling rate now
    }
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
  // part of /addAutoTime. Throws on failure, leaving the session intact. If
  // the timer changed elsewhere since this page last synced, the server
  // refuses (409); the fresh copy is loaded and err.stale is set.
  async function finish (s) {
    const conflictsBefore = conflicts
    pause(s)
    clearTimeout(saveTimers.get(s.data.project))
    saveTimers.delete(s.data.project)
    await updateProgress(s) // pause + latest task text, in order
    if (conflicts !== conflictsBefore || sessionFor(s.data.project) !== s || s.data.running) {
      const err = new Error('stale')
      err.stale = true
      throw err
    }
    try {
      await api.post('/addAutoTime', {
        workData: {
          project: s.data.project,
          time: s.data.time,
          task: s.data.tasks
        },
        baseVersion: s.version
      })
    } catch (err) {
      if (err.response && err.response.status === 409) {
        await refresh(true)
        err.stale = true
      }
      throw err
    }
    remove(s)
  }

  // Saves typed edits that are still pending, then forgets every session
  // (used on sign-out, while the session cookie is still valid).
  async function clearAll () {
    stopPolling()
    if (ticker) {
      clearInterval(ticker)
      ticker = null
    }
    const pending = [...saveTimers.keys()]
    for (const timer of saveTimers.values()) {
      clearTimeout(timer)
    }
    saveTimers.clear()
    for (const project of pending) {
      const s = sessionFor(project)
      if (s) {
        updateProgress(s)
      }
    }
    await Promise.allSettled([...queues.values()])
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
    refresh,
    useFastTicks,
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
