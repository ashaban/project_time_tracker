<template>
  <transition name="dock">
    <aside
      v-if="visible && primary"
      class="dock glass"
      :class="primary.data.running ? 'dock--running' : 'dock--paused'"
      aria-live="polite"
    >
      <v-expand-transition>
        <div v-if="expanded && others.length" class="dock__list">
          <div class="section-label px-1 mb-1">Also active</div>
          <div
            v-for="s in others"
            :key="s.data.project"
            class="dock__row"
            role="button"
            tabindex="0"
            @click="focus(s)"
            @keydown.enter="focus(s)"
          >
            <span class="dock__dot" :class="s.data.running ? 'dock__dot--run' : 'dock__dot--pause'" />
            <span class="dock__row-name">{{ nameOf(s.data.project) }}</span>
            <span class="dock__row-time digital">{{ hms(s) }}</span>
            <v-btn
              :icon="s.data.running ? 'mdi-pause' : 'mdi-play'"
              size="x-small"
              variant="tonal"
              :color="s.data.running ? 'warning' : 'success'"
              :aria-label="s.data.running ? 'Pause' : 'Resume'"
              @click.stop="toggle(s)"
            />
          </div>
        </div>
      </v-expand-transition>

      <div class="dock__main">
        <button
          class="ring"
          :aria-label="primary.data.running ? 'Pause timer' : 'Resume timer'"
          :title="primary.data.running ? 'Pause' : 'Resume'"
          @click="toggle(primary)"
        >
          <svg viewBox="0 0 56 56" class="ring__svg">
            <circle cx="28" cy="28" r="24" class="ring__track" />
            <!-- the sweep is a CSS animation; JS only sets where it starts -->
            <g transform="rotate(-90 28 28)">
              <circle
                :key="sweepKey"
                cx="28" cy="28" r="24" class="ring__arc"
                :class="{ 'ring--stopped': !primary.data.running }"
                :style="sweepStyle"
              />
            </g>
            <g :key="sweepKey" class="ring__tipg" :class="{ 'ring--stopped': !primary.data.running }" :style="sweepStyle">
              <circle v-if="primary.data.running" cx="28" cy="4" r="3" class="ring__tip" />
            </g>
          </svg>
          <v-icon class="ring__icon" size="22">{{ primary.data.running ? 'mdi-pause' : 'mdi-play' }}</v-icon>
        </button>

        <router-link :to="{ name: 'TrackTime' }" class="dock__body" title="Open the timer">
          <div class="dock__label">
            <span class="dock__dot" :class="primary.data.running ? 'dock__dot--run' : 'dock__dot--pause'" />
            <span class="dock__state">{{ primary.data.running ? 'Tracking' : 'Paused' }}</span>
            <span class="dock__name">{{ nameOf(primary.data.project) }}</span>
          </div>
          <div class="dock__time digital">
            <span>{{ parts.h }}</span><span class="colon">:</span><span>{{ parts.m }}</span><span class="colon">:</span>
            <span class="sec-wrap">
              <transition name="digit">
                <span :key="parts.s" class="sec">{{ parts.s }}</span>
              </transition>
            </span>
          </div>
        </router-link>

        <button
          v-if="others.length"
          class="dock__more"
          :class="{ 'dock__more--open': expanded }"
          :aria-expanded="expanded"
          :title="expanded ? 'Hide other timers' : 'Show other timers'"
          @click="expanded = !expanded"
        >
          +{{ others.length }}
          <v-icon size="16">mdi-chevron-up</v-icon>
        </button>

        <router-link :to="{ name: 'TrackTime' }" class="dock__open" title="Open the timer" aria-label="Open the timer">
          <v-icon size="20">mdi-arrow-top-right</v-icon>
        </router-link>
      </div>
    </aside>
  </transition>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { useSessions } from '@/composables/useSessions'
import { useProjects } from '@/composables/useProjects'

// Floating mini-timer shown on every page except Track while any session is
// running or paused. Pause/resume here drives the same shared sessions.

const route = useRoute()
const { auth } = useAuth()
const { sessions, focused, focusedProject, ensureLoaded, pause, resume } = useSessions()
const { projects, getProjects } = useProjects()

const expanded = ref(false)

const visible = computed(() =>
  !!auth.user && route.name !== 'TrackTime' && !route.meta.public && sessions.value.length > 0
)

// The focused session leads; otherwise the first running one
const primary = computed(() =>
  focused.value || sessions.value.find((s) => s.data.running) || sessions.value[0] || null
)
const others = computed(() => sessions.value.filter((s) => s !== primary.value))

watch(() => auth.user, (user) => {
  if (user) {
    ensureLoaded().catch(() => {})
  }
}, { immediate: true })

// Project names, fetched once sessions exist
watch(() => sessions.value.length, (n) => {
  if (n && !projects.value.length) {
    getProjects('').catch(() => {})
  }
}, { immediate: true })

watch(() => others.value.length, (n) => {
  if (!n) {
    expanded.value = false
  }
})

function nameOf (projectId) {
  const p = projects.value.find((x) => x._id === projectId)
  return p ? p.name : 'Project'
}

function hms (s) {
  return (s.data.worked || '00:00:00.000').split('.')[0]
}

const parts = computed(() => {
  const [h = '00', m = '00', sec = '00'] = hms(primary.value).split(':')
  return { h, m, s: sec }
})

// The ring is a 60s CSS animation started part-way through (negative delay).
// It is (re)started only when the timer's state changes, from the exact
// elapsed time, so it needs no per-tick updates and never drifts.
const sweepKey = computed(() => {
  const p = primary.value
  return p ? [p.data.project, p.data.running, p.stoppedDuration, +p.timeBeganD, +(p.timeStoppedD || 0)].join('|') : ''
})
const sweepDelay = ref('0s')
watch(sweepKey, () => {
  const p = primary.value
  if (!p) {
    return
  }
  const until = p.data.running ? Date.now() : (p.timeStoppedD ? +p.timeStoppedD : Date.now())
  const ms = Math.max(0, until - p.timeBeganD - p.stoppedDuration)
  sweepDelay.value = `-${((ms / 1000) % 60).toFixed(3)}s`
}, { immediate: true })
const sweepStyle = computed(() => ({ animationDelay: sweepDelay.value }))

function toggle (s) {
  if (s.data.running) {
    pause(s)
  } else {
    resume(s)
  }
}

function focus (s) {
  focusedProject.value = s.data.project
  expanded.value = false
}
</script>

<style scoped>
.dock {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1006;
  width: 410px;
  max-width: calc(100vw - 24px);
  border-radius: 22px;
  padding: 10px;
  overflow: hidden;
  transition: border-color 0.5s ease, box-shadow 0.5s ease;
}

.dock::before {
  /* state-tinted wash behind the content */
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(120% 140% at 0% 100%, rgba(70, 214, 140, 0.16), transparent 60%);
  transition: opacity 0.5s ease;
}

.dock--paused::before {
  background: radial-gradient(120% 140% at 0% 100%, rgba(255, 194, 71, 0.13), transparent 60%);
}

.dock > * {
  position: relative;
}

.dock--running {
  border-color: rgba(70, 214, 140, 0.35);
  animation: dock-breathe 3.2s ease-in-out infinite;
}

.dock--paused {
  border-color: rgba(255, 194, 71, 0.35);
}

@keyframes dock-breathe {
  0%, 100% {
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45), 0 0 0 0 rgba(70, 214, 140, 0);
  }
  50% {
    box-shadow: 0 18px 50px rgba(0, 0, 0, 0.45), 0 0 26px 2px rgba(70, 214, 140, 0.22);
  }
}

.dock__main {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* ---- ring / play-pause ---- */

.ring {
  position: relative;
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--ptt-text);
  background: rgba(13, 12, 21, 0.55);
  cursor: pointer;
  transition: transform 0.25s var(--ptt-ease), background 0.25s ease;
}

.ring:hover {
  transform: scale(1.07);
  background: rgba(13, 12, 21, 0.8);
}

.ring:active {
  transform: scale(0.95);
}

.ring__svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.ring__track {
  fill: none;
  stroke: rgba(232, 230, 240, 0.1);
  stroke-width: 3;
}

.ring__arc {
  stroke-dasharray: 150.8;
  animation: ring-sweep 60s linear infinite;
  fill: none;
  stroke: var(--ptt-green);
  stroke-width: 3;
  stroke-linecap: round;
  filter: drop-shadow(0 0 4px rgba(70, 214, 140, 0.7));
}

.dock--paused .ring__arc {
  stroke: var(--ptt-amber);
  filter: drop-shadow(0 0 4px rgba(255, 194, 71, 0.6));
}

.ring__tipg {
  transform-origin: 28px 28px;
  animation: ring-spin 60s linear infinite;
}

.ring--stopped {
  animation-play-state: paused;
}

@keyframes ring-sweep {
  from { stroke-dashoffset: 150.8; }
  to { stroke-dashoffset: 0; }
}

@keyframes ring-spin {
  to { transform: rotate(360deg); }
}

.ring__tip {
  fill: #fff;
  filter: drop-shadow(0 0 5px rgba(70, 214, 140, 0.95));
}

.ring__icon {
  position: relative;
}

/* ---- text ---- */

.dock__body {
  flex: 1;
  min-width: 0;
  text-decoration: none;
  color: inherit;
}

.dock__label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.74rem;
  color: var(--ptt-muted);
  min-width: 0;
}

.dock__state {
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  font-size: 0.66rem;
}

.dock--running .dock__state {
  color: var(--ptt-green);
}

.dock--paused .dock__state {
  color: var(--ptt-amber);
}

.dock__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dock__name::before {
  content: '·';
  margin-right: 6px;
  color: var(--ptt-faint);
}

.dock__time {
  display: flex;
  align-items: center;
  height: 1.25em;
  font-size: 1.6rem;
  font-weight: 500;
  line-height: 1.25em;
  color: var(--ptt-text);
  letter-spacing: 0.01em;
}

.dock--paused .dock__time {
  animation: dock-blink 2.4s ease-in-out infinite;
}

@keyframes dock-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
}

.colon {
  opacity: 0.5;
  margin: 0 1px;
}

.dock--running .colon {
  animation: colon 1s steps(1) infinite;
}

@keyframes colon {
  50% { opacity: 0.2; }
}

.sec-wrap {
  position: relative;
  display: inline-block;
  width: 2ch;
  height: 1.25em;
  overflow: hidden;
}

.sec {
  position: absolute;
  left: 0;
  top: 0;
  line-height: 1.25em;
  color: var(--ptt-green);
}

.dock--paused .sec {
  color: var(--ptt-amber);
}

.digit-enter-active,
.digit-leave-active {
  transition: transform 0.35s var(--ptt-ease), opacity 0.35s ease;
}

.digit-enter-from {
  transform: translateY(70%);
  opacity: 0;
}

.digit-leave-to {
  transform: translateY(-70%);
  opacity: 0;
}

/* ---- side buttons ---- */

.dock__more {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--ptt-text);
  background: rgba(139, 108, 255, 0.18);
  border: 1px solid rgba(139, 108, 255, 0.35);
  cursor: pointer;
}

.dock__more .v-icon {
  transition: transform 0.3s var(--ptt-ease);
}

.dock__more--open .v-icon {
  transform: rotate(180deg);
}

.dock__open {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: var(--ptt-muted);
  transition: background 0.2s ease, color 0.2s ease, transform 0.25s var(--ptt-ease);
}

.dock__open:hover {
  color: #fff;
  background: rgba(232, 230, 240, 0.08);
  transform: translate(1px, -1px);
}

/* ---- other sessions ---- */

.dock__list {
  padding: 4px 4px 10px;
  margin-bottom: 8px;
  border-bottom: 1px solid var(--ptt-line);
}

.dock__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 8px;
  border-radius: 12px;
  cursor: pointer;
  font-size: 0.88rem;
  transition: background 0.2s ease;
}

.dock__row:hover,
.dock__row:focus-visible {
  outline: none;
  background: rgba(232, 230, 240, 0.06);
}

.dock__row-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dock__row-time {
  color: var(--ptt-muted);
}

.dock__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}

.dock__dot--run {
  background: var(--ptt-green);
  animation: dock-pulse 1.6s ease-out infinite;
}

.dock__dot--pause {
  background: var(--ptt-amber);
}

@keyframes dock-pulse {
  0% { box-shadow: 0 0 0 0 rgba(70, 214, 140, 0.6); }
  70% { box-shadow: 0 0 0 7px rgba(70, 214, 140, 0); }
  100% { box-shadow: 0 0 0 0 rgba(70, 214, 140, 0); }
}

/* ---- enter / leave ---- */

.dock-enter-active {
  transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.35s ease;
}

.dock-leave-active {
  transition: transform 0.25s ease, opacity 0.2s ease;
}

.dock-enter-from,
.dock-leave-to {
  opacity: 0;
  transform: translateY(30px) scale(0.92);
}

@media (max-width: 600px) {
  .dock {
    left: 12px;
    right: 12px;
    bottom: 12px;
    width: auto;
    max-width: none;
  }

  .dock__time {
    font-size: 1.35rem;
  }
}
</style>
