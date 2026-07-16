<template>
  <v-container>
    <div class="track-wrap mx-auto">
      <v-alert
        v-model="alert.success"
        style="width: 500px"
        type="success"
        closable
        transition="scale-transition"
      >
        {{ alert.msg }}
      </v-alert>
      <v-alert
        v-model="alert.fail"
        style="width: 500px"
        type="error"
        closable
        transition="scale-transition"
      >
        {{ alert.msg }}
      </v-alert>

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
          <v-chip :color="statusMeta[status].color" variant="tonal" size="large">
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

      <div class="hero" :class="`hero--${status}`">
        <div class="session-line">
          <template v-if="focused">
            {{ focusedName }}
            · Started {{ startedAt }}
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

      <v-textarea
        v-model="taskModel"
        autocomplete="off"
        label="What are you working on"
        variant="outlined"
        prepend-inner-icon="mdi-text"
        hint="Tasks"
        rows="3"
        auto-grow
      />

      <div v-if="focused && focused.data.time.length" class="laps">
        <div class="text-overline text-medium-emphasis">Time Laps</div>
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
  </v-container>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useUi } from '@/composables/useUi'
import { useAlerts } from '@/composables/useAlerts'
import { useProjects } from '@/composables/useProjects'
import { useSessions } from '@/composables/useSessions'

const ui = useUi()
const { alert, showSuccess, showFail } = useAlerts()
const { projects, getProjects } = useProjects()
const {
  sessions,
  focusedProject,
  focused,
  runningCount,
  sessionFor,
  loadSessions,
  startSession,
  resume,
  pause,
  reset,
  finish,
  scheduleSave,
  dispose
} = useSessions()

const project = ref('')
const pendingTask = ref('')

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
  } catch {
    showFail('This Time was not added, something went wrong')
  } finally {
    ui.dynamicProgress = false
  }
}

onMounted(async () => {
  getProjects('active')
  await loadSessions()
  if (focusedProject.value) {
    project.value = focusedProject.value
  }
})

onUnmounted(dispose)
</script>

<style scoped>
.track-wrap {
  max-width: 860px;
}

.hero {
  background: linear-gradient(160deg, #201d31 0%, #14131d 100%);
  border-radius: 24px;
  padding: 36px 32px 32px;
  text-align: center;
  color: #e8e6f0;
  margin: 20px 0 24px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25);
  transition: box-shadow 0.3s ease;
}

.hero--running {
  box-shadow: 0 0 0 1px rgba(76, 175, 80, 0.45), 0 8px 44px rgba(76, 175, 80, 0.35);
}

.hero--paused {
  box-shadow: 0 0 0 1px rgba(255, 193, 7, 0.45), 0 8px 44px rgba(255, 193, 7, 0.28);
}

.session-line {
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(232, 230, 240, 0.55);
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
  font-family: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, monospace;
  font-variant-numeric: tabular-nums;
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
  margin-top: 4px;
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

.lap-row:hover {
  background: rgba(0, 0, 0, 0.03);
}

.lap-date {
  width: 110px;
  flex-shrink: 0;
  font-size: 0.75rem;
  color: rgba(0, 0, 0, 0.5);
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
