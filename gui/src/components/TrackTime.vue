<template>
  <div class="page page--narrow track">
    <AppToast :alert="alert" />
    <header class="page-head reveal" style="--i: 0">
      <div class="page-head__icon"><v-icon>mdi-timer-play-outline</v-icon></div>
      <div>
        <div class="page-head__title">{{ greeting }}</div>
        <div class="page-head__sub">{{ todayLabel }} · pick a project and press Start</div>
      </div>
    </header>

    <div class="reveal" style="--i: 1">
      <v-row align="center" dense>
        <v-col cols="12" sm="8">
          <v-autocomplete
            v-model="project"
            autocomplete="off"
            :items="projects"
            :rules="[required('Project is required')]"
            item-title="name"
            item-value="_id"
            clearable
            variant="outlined"
            density="comfortable"
            prepend-inner-icon="mdi-briefcase-outline"
            hide-details="auto"
            label="Project*"
          />
        </v-col>
        <v-col cols="12" sm="4" class="d-flex justify-sm-end">
          <v-chip :color="statusMeta[status].color" variant="tonal" size="large" class="status-chip">
            <span v-if="status === 'running'" class="pulse-dot mr-2" />
            <v-icon v-else start size="small">
              {{ status === 'paused' ? 'mdi-pause' : 'mdi-timer-outline' }}
            </v-icon>
            {{ statusLabel }}
          </v-chip>
        </v-col>
      </v-row>
      <p v-if="status === 'idle'" class="text-caption text-medium-emphasis mt-2 mb-0">
        Select a project, then press Start to begin working. You can start more projects while others keep running.
      </p>
    </div>

      <div class="hero reveal" :class="`hero--${status}`" style="--i: 2">
        <div class="session-line">
          <template v-if="focused">
            {{ focusedName }}
            · Started
            <input
              v-if="editingStart"
              ref="startInputEl"
              v-model="startInput"
              type="time"
              step="1"
              class="start-edit"
              @blur="commitStartEdit"
              @keyup.enter="commitStartEdit"
              @keyup.esc="editingStart = false"
              @click.stop
            >
            <span
              v-else
              class="start-edit-trigger"
              role="button"
              tabindex="0"
              title="Click to correct start time"
              @click="beginStartEdit"
              @keydown.enter="beginStartEdit"
            >{{ startedAt }}</span>
            · {{ pauseCount }} {{ pauseCount === 1 ? 'pause' : 'pauses' }}
            · {{ focused.data.time.length }} {{ focused.data.time.length === 1 ? 'lap' : 'laps' }}
          </template>
          <template v-else>Ready when you are</template>
        </div>
        <div class="dial-wrap">
          <svg class="dial" viewBox="0 0 320 320" aria-label="stopwatch dial">
            <defs>
              <radialGradient id="faceGrad" cx="50%" cy="42%" r="65%">
                <stop offset="0%" stop-color="#221f33" />
                <stop offset="100%" stop-color="#131120" />
              </radialGradient>
              <filter id="lumeGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="2.2" result="b" />
                <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>

            <circle cx="160" cy="160" r="156" fill="none" stroke="rgba(232,230,240,0.10)" stroke-width="3" />
            <circle
              cx="160" cy="160" r="156" fill="none" stroke="#46d68c" stroke-width="3"
              stroke-linecap="round" :stroke-dasharray="RING_LEN" :stroke-dashoffset="ringOffset"
              transform="rotate(-90 160 160)" opacity="0.85"
            />

            <circle cx="160" cy="160" r="148" fill="url(#faceGrad)" stroke="rgba(232,230,240,0.08)" />

            <g v-for="(tick, ti) in DIAL_TICKS" :key="ti">
              <line
                :x1="tick.x1" :y1="tick.y1" :x2="tick.x2" :y2="tick.y2"
                :stroke="tick.major ? 'rgba(232,230,240,0.75)' : 'rgba(232,230,240,0.28)'"
                :stroke-width="tick.major ? 2.4 : 1" stroke-linecap="round"
              />
              <text
                v-if="tick.major"
                :x="tick.nx" :y="tick.ny" text-anchor="middle" font-size="12"
                fill="rgba(232,230,240,0.55)" class="digital"
              >{{ tick.n }}</text>
            </g>

            <g>
              <circle cx="160" cy="96" r="34" fill="rgba(0,0,0,0.25)" stroke="rgba(232,230,240,0.14)" />
              <line
                v-for="(sub, si) in SUB_TICKS" :key="'s' + si"
                :x1="sub.x1" :y1="sub.y1" :x2="sub.x2" :y2="sub.y2"
                stroke="rgba(232,230,240,0.35)" stroke-width="1.4"
              />
              <text x="160" y="120" text-anchor="middle" font-size="8" fill="rgba(232,230,240,0.4)" style="letter-spacing: 0.12em">MIN</text>
              <line x1="160" y1="104" x2="160" y2="72" stroke="#e8e6f0" stroke-width="2" stroke-linecap="round" :transform="`rotate(${minAngle} 160 96)`" />
              <circle cx="160" cy="96" r="2.6" fill="#e8e6f0" />
            </g>

            <text class="time digital" x="160" y="230" text-anchor="middle" font-size="30" fill="#e8e6f0" font-weight="500">
              <tspan x="160">{{ clockMain }}</tspan><tspan x="160" dy="22" font-size="13" fill="rgba(232,230,240,0.4)">.{{ clockMs }}</tspan>
            </text>

            <g filter="url(#lumeGlow)" :transform="`rotate(${secAngle} 160 160)`">
              <line x1="160" y1="188" x2="160" y2="42" stroke="#46d68c" stroke-width="2.4" stroke-linecap="round" />
              <path d="M160 26 L166 44 L154 44 Z" fill="#46d68c" />
              <circle cx="160" cy="196" r="7" fill="none" stroke="#46d68c" stroke-width="2.4" />
            </g>
            <circle cx="160" cy="160" r="5.5" fill="#e8e6f0" />
            <circle cx="160" cy="160" r="2.2" fill="#14131d" />
          </svg>
        </div>
        <v-fade-transition group>
          <div v-if="project || focused" key="controls" class="btn-container">
            <v-btn
              v-if="project && !selectedSession"
              color="green"
              class="text-white px-8"
              size="large"
              rounded="pill"
              @click="startSelected"
            >
              <v-icon start>mdi-play</v-icon>Start
            </v-btn>
            <v-btn
              v-else-if="selectedSession && !selectedSession.data.running"
              color="green"
              class="text-white px-8"
              size="large"
              rounded="pill"
              @click="resume(selectedSession)"
            >
              <v-icon start>mdi-play</v-icon>Resume
            </v-btn>
            <v-btn
              v-if="selectedSession && selectedSession.data.running"
              color="amber"
              class="px-8"
              size="large"
              rounded="pill"
              @click="pause(selectedSession)"
            >
              <v-icon start>mdi-pause</v-icon>Pause
            </v-btn>
            <v-btn
              v-if="selectedSession"
              color="deep-purple-accent-2"
              class="text-white px-8"
              size="large"
              rounded="pill"
              @click="saveTime"
            >
              <v-icon start>mdi-check-bold</v-icon>Finish
            </v-btn>
            <v-btn
              v-if="selectedSession"
              color="red-lighten-2"
              variant="text"
              size="large"
              rounded="pill"
              @click="resetSelected"
            >
              <v-icon start>mdi-restart</v-icon>Reset
            </v-btn>
          </div>
        </v-fade-transition>

        <div v-if="otherSessions.length" class="strip">
          <div class="strip-title">Also active</div>
          <div
            v-for="s in otherSessions"
            :key="s.data.project"
            class="strip-row"
            role="button"
            tabindex="0"
            @click="focusSession(s)"
            @keydown.enter="focusSession(s)"
          >
            <span class="strip-dot" :class="s.data.running ? 'strip-dot--running' : 'strip-dot--paused'" />
            <span class="strip-name">{{ nameOf(s.data.project) }}</span>
            <span class="strip-time digital">{{ (s.data.worked || '00:00:00.000').split('.')[0] }}</span>
            <v-btn
              :icon="s.data.running ? 'mdi-pause' : 'mdi-play'"
              size="x-small"
              variant="tonal"
              :color="s.data.running ? 'amber' : 'green'"
              @click.stop="s.data.running ? pause(s) : resume(s)"
            />
          </div>
        </div>
      </div>

      <div class="notes glass reveal" style="--i: 3">
      <v-textarea
        v-model="taskModel"
        autocomplete="off"
        label="What are you working on"
        variant="outlined"
        prepend-inner-icon="mdi-text"
        hint="Tasks"
        rows="3"
        auto-grow
        hide-details
      />

      <div v-if="focused && focused.data.time.length" class="laps">
        <div class="section-label mb-2">Time laps</div>
        <div class="laps-list">
          <div v-for="(tm, index) in focused.data.time" :key="index">
            <v-divider v-if="index" />
            <div class="lap-row">
              <span class="lap-date">
                <template v-if="index === 0 || tm.date !== focused.data.time[index - 1].date">
                  {{ tm.date }}
                </template>
              </span>
              <span class="lap-range">{{ tm.start }} – {{ tm.end || '…' }}</span>
              <v-spacer />
              <v-chip v-if="tm.end" size="small" variant="tonal" color="secondary">
                {{ lapDuration(tm) }}
              </v-chip>
              <v-chip v-else size="small" variant="tonal" color="green" class="lap-running">
                running
              </v-chip>
            </div>
          </div>
        </div>
      </div>
      </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import { useProjects } from '@/composables/useProjects'
import { useSessions } from '@/composables/useSessions'
import { useAuth } from '@/composables/useAuth'
import AppToast from './AppToast.vue'

const ui = useUi()
const { alert, showSuccess, showFail } = useAlerts()
const { projects, getProjects } = useProjects()
const {
  sessions,
  focusedProject,
  focused,
  runningCount,
  sessionFor,
  ensureLoaded,
  useFastTicks,
  startSession,
  setStartTime,
  resume,
  pause,
  reset,
  finish,
  scheduleSave
} = useSessions()

const project = ref('')
const pendingTask = ref('')

const { auth } = useAuth()
const greeting = computed(() => {
  const h = new Date().getHours()
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
  return auth.user ? `${part}, ${auth.user.username}` : part
})
const todayLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

const required = (msg) => (v) => !!v || msg

const selectedSession = computed(() => (project.value ? sessionFor(project.value) : null))
const otherSessions = computed(() => sessions.value.filter((s) => s !== focused.value))

// Selecting a project that already has a session focuses it; focusing a
// session (strip click, finish/reset fallthrough) syncs the selector back.
watch(project, (value) => {
  if (value && sessionFor(value)) {
    focusedProject.value = value
  }
})
watch(focusedProject, (value) => {
  if (value && project.value !== value) {
    project.value = value
  }
})

const taskModel = computed({
  get () {
    const s = selectedSession.value || (project.value ? null : focused.value)
    return s ? s.data.tasks : pendingTask.value
  },
  set (value) {
    const s = selectedSession.value || (project.value ? null : focused.value)
    if (s) {
      s.data.tasks = value
      scheduleSave(s)
    } else {
      pendingTask.value = value
    }
  }
})

const status = computed(() =>
  focused.value ? (focused.value.data.running ? 'running' : 'paused') : 'idle'
)
const statusMeta = {
  running: { label: 'Tracking', color: 'green' },
  paused: { label: 'Paused', color: 'amber' },
  idle: { label: 'Idle', color: 'grey' }
}
const statusLabel = computed(() => {
  if (runningCount.value > 1) {
    return `Tracking ${runningCount.value}`
  }
  if (runningCount.value === 1) {
    return 'Tracking'
  }
  return sessions.value.length ? 'Paused' : 'Idle'
})

function nameOf (projectId) {
  const p = projects.value.find((x) => x._id === projectId)
  return p ? p.name : projectId
}
const focusedName = computed(() => (focused.value ? nameOf(focused.value.data.project) : ''))
const startedAt = computed(() =>
  focused.value && focused.value.data.time.length ? focused.value.data.time[0].start : ''
)

const editingStart = ref(false)
const startInput = ref('')
const startInputEl = ref(null)

function beginStartEdit () {
  if (!focused.value) {
    return
  }
  startInput.value = startedAt.value
  editingStart.value = true
  nextTick(() => startInputEl.value?.focus())
}

function commitStartEdit () {
  if (editingStart.value && focused.value && startInput.value !== startedAt.value) {
    if (!setStartTime(focused.value, startInput.value)) {
      showFail('Start time not changed: it must be earlier than the end of the first lap (or now, if that lap is still running)')
    }
  }
  editingStart.value = false
}
const pauseCount = computed(() =>
  focused.value ? focused.value.data.time.filter((tm) => tm.end).length : 0
)

// Clock string for the dial and readout, always the focused session's
const timeStr = computed(() => (focused.value ? focused.value.data.worked : '00:00:00.000'))
const clockMain = computed(() => timeStr.value.split('.')[0])
const clockMs = computed(() => (timeStr.value.split('.')[1] || '000').slice(0, 2))

// Chronograph dial geometry (static) and hands
const RING_LEN = 980.2
const DIAL_TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = (i * 6 * Math.PI) / 180
  const major = i % 5 === 0
  const r1 = major ? 132 : 138
  return {
    major,
    n: i === 0 ? 60 : i,
    x1: 160 + r1 * Math.sin(a),
    y1: 160 - r1 * Math.cos(a),
    x2: 160 + 146 * Math.sin(a),
    y2: 160 - 146 * Math.cos(a),
    nx: 160 + 118 * Math.sin(a),
    ny: 160 - 118 * Math.cos(a) + 4
  }
})
const SUB_TICKS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180
  return {
    x1: 160 + 28 * Math.sin(a),
    y1: 96 - 28 * Math.cos(a),
    x2: 160 + 32 * Math.sin(a),
    y2: 96 - 32 * Math.cos(a)
  }
})

const elapsedSeconds = computed(() => {
  const [hms, ms] = timeStr.value.split('.')
  const [h, m, s] = hms.split(':').map(Number)
  return (h || 0) * 3600 + (m || 0) * 60 + (s || 0) + (Number(ms) || 0) / 1000
})
const secAngle = computed(() => (elapsedSeconds.value % 60) * 6)
const minAngle = computed(() => ((elapsedSeconds.value / 60) % 60) * 6)
const ringOffset = computed(() => RING_LEN * (1 - (elapsedSeconds.value % 60) / 60))

function lapSeconds (str) {
  const [h, m, s] = String(str).split(':').map(Number)
  return (h || 0) * 3600 + (m || 0) * 60 + (s || 0)
}

function dmyToDate (dmy) {
  const [d, m, y] = String(dmy).split('-')
  return new Date(`${y}-${m}-${d}`)
}

function lapDuration (lap) {
  let s = lapSeconds(lap.end) - lapSeconds(lap.start)
  if (lap.endDate && lap.endDate !== lap.date) {
    s += Math.round((dmyToDate(lap.endDate) - dmyToDate(lap.date)) / 86400000) * 86400
  } else if (s < 0) {
    s += 86400
  }
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h) {
    return `${h}h ${String(m).padStart(2, '0')}m`
  }
  if (m) {
    return `${m}m ${String(sec).padStart(2, '0')}s`
  }
  return `${sec}s`
}

function startSelected () {
  if (!project.value) {
    return
  }
  startSession(project.value, pendingTask.value)
  pendingTask.value = ''
}

function focusSession (s) {
  focusedProject.value = s.data.project
}

function resetSelected () {
  const s = selectedSession.value
  if (!s) {
    return
  }
  reset(s)
  if (!focused.value) {
    project.value = ''
  }
}

async function saveTime () {
  const s = selectedSession.value
  if (!s) {
    return
  }
  ui.dynamicProgress = true
  ui.progressTitle = 'Saving Time'
  try {
    await finish(s)
    if (!focused.value) {
      project.value = ''
    }
    showSuccess('Time added successfully')
  } catch (err) {
    showFail(err && err.stale
      ? 'This timer was changed in another window or from the top bar. It has been refreshed; check it and press Finish again.'
      : 'This Time was not added, something went wrong')
  } finally {
    ui.dynamicProgress = false
  }
}

// The dial shows hundredths: tick fast only while this page is open
useFastTicks(true)
onUnmounted(() => useFastTicks(false))

onMounted(async () => {
  getProjects('active')
  await ensureLoaded()
  if (focusedProject.value) {
    project.value = focusedProject.value
  }
})

</script>

<style scoped>
.hero {
  position: relative;
  overflow: hidden;
  background: linear-gradient(160deg, rgba(36, 32, 56, 0.92) 0%, rgba(18, 16, 28, 0.94) 100%);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid var(--ptt-line);
  border-radius: 28px;
  padding: 36px 32px 32px;
  text-align: center;
  color: #e8e6f0;
  margin: 20px 0 24px;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.4);
  transition: box-shadow 0.5s ease, border-color 0.5s ease;
}

/* soft spotlight behind the dial, tinted by state */
.hero::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 46%;
  width: 420px;
  height: 420px;
  margin: -210px 0 0 -210px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(139, 108, 255, 0.22), transparent 65%);
  transition: background 0.6s ease;
  pointer-events: none;
}

.hero > * {
  position: relative;
}

.hero--running {
  border-color: rgba(70, 214, 140, 0.4);
  animation: breathe-green 3.2s ease-in-out infinite;
}

.hero--running::before {
  background: radial-gradient(circle, rgba(70, 214, 140, 0.2), transparent 65%);
}

.hero--paused {
  border-color: rgba(255, 194, 71, 0.4);
  box-shadow: 0 0 0 1px rgba(255, 194, 71, 0.15), 0 18px 50px rgba(255, 194, 71, 0.14);
}

.hero--paused::before {
  background: radial-gradient(circle, rgba(255, 194, 71, 0.14), transparent 65%);
}

.hero--paused .dial {
  animation: paused-blink 2.4s ease-in-out infinite;
}

@keyframes breathe-green {
  0%, 100% {
    box-shadow: 0 0 0 1px rgba(70, 214, 140, 0.12), 0 18px 50px rgba(70, 214, 140, 0.14);
  }
  50% {
    box-shadow: 0 0 0 1px rgba(70, 214, 140, 0.3), 0 18px 70px rgba(70, 214, 140, 0.3);
  }
}

@keyframes paused-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.72; }
}

.status-chip {
  font-weight: 600;
}

.notes {
  border-radius: 22px;
  padding: 20px;
}

.session-line {
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(232, 230, 240, 0.55);
}

.start-edit-trigger {
  cursor: pointer;
  border-bottom: 1px dotted rgba(232, 230, 240, 0.55);
}

.start-edit-trigger:hover,
.start-edit-trigger:focus-visible {
  color: #e8e6f0;
  outline: none;
}

.start-edit {
  font: inherit;
  letter-spacing: inherit;
  color: #e8e6f0;
  background: rgba(232, 230, 240, 0.08);
  border: 1px solid rgba(232, 230, 240, 0.3);
  border-radius: 4px;
  padding: 0 4px;
  color-scheme: dark;
}


.dial-wrap {
  display: flex;
  justify-content: center;
  margin: 10px 0 4px;
}

.dial {
  width: min(340px, 78vw);
  height: auto;
  display: block;
}

.digital {
  font-family: 'JetBrains Mono', ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
  font-variant-numeric: tabular-nums;
}

.dial {
  filter: drop-shadow(0 12px 30px rgba(0, 0, 0, 0.45));
  transition: transform 0.6s var(--ptt-ease);
}

.hero--running .dial {
  transform: scale(1.02);
}

.btn-container {
  display: flex;
  gap: 12px;
  justify-content: center;
  flex-wrap: wrap;
  margin-top: 14px;
}

.pulse-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #4caf50;
  display: inline-block;
  animation: pulse 1.6s ease-out infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(76, 175, 80, 0.6);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(76, 175, 80, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(76, 175, 80, 0);
  }
}

.strip {
  margin-top: 22px;
  text-align: left;
}

.strip-title {
  font-size: 0.7rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(232, 230, 240, 0.45);
  margin-bottom: 4px;
}

.strip-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.strip-row:hover,
.strip-row:focus-visible {
  background: rgba(232, 230, 240, 0.07);
  outline: none;
}

.strip-dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
}

.strip-dot--running {
  background: #46d68c;
  animation: pulse 1.6s ease-out infinite;
}

.strip-dot--paused {
  background: #ffc247;
}

.strip-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.strip-time {
  margin-left: auto;
  color: rgba(232, 230, 240, 0.75);
}

.laps {
  margin-top: 20px;
}

.laps-list {
  max-height: 280px;
  overflow-y: auto;
}

.lap-row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 6px;
  font-variant-numeric: tabular-nums;
  transition: background 0.15s ease;
}

.lap-row {
  border-radius: 10px;
  animation: lap-in 0.45s var(--ptt-ease) both;
}

.lap-row:hover {
  background: rgba(232, 230, 240, 0.04);
}

@keyframes lap-in {
  from {
    opacity: 0;
    transform: translateX(-10px);
  }
}

.lap-date {
  width: 110px;
  flex-shrink: 0;
  font-size: 0.75rem;
  color: var(--ptt-faint);
}

.lap-running {
  animation: fade-pulse 1.6s ease-in-out infinite;
}

@keyframes fade-pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.45;
  }
}
</style>
