<template>
  <div class="login">
    <section class="login__hero d-none d-md-flex">
      <div class="hero-copy">
        <div class="hero-kicker reveal" style="--i: 0">
          <span class="live-dot" /> Project time tracker
        </div>
        <h1 class="hero-title reveal" style="--i: 1">
          Every minute,<br><span>accounted for.</span>
        </h1>
        <p class="hero-sub reveal" style="--i: 2">
          Start a timer, switch between projects, and get timesheets you can hand in without rounding guesses.
        </p>
        <ul class="hero-points">
          <li v-for="(pt, i) in POINTS" :key="pt.text" class="reveal" :style="{ '--i': i + 3 }">
            <span class="hero-points__icon"><v-icon size="18">{{ pt.icon }}</v-icon></span>
            {{ pt.text }}
          </li>
        </ul>
      </div>

      <div class="orbit reveal" :style="{ '--i': 2, '--sync': clockSync }" aria-hidden="true">
        <svg viewBox="0 0 400 400" class="orbit__svg">
          <defs>
            <linearGradient id="lg-ring" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#b18cff" />
              <stop offset="100%" stop-color="#46d68c" />
            </linearGradient>
            <radialGradient id="lg-face" cx="50%" cy="40%" r="65%">
              <stop offset="0%" stop-color="#25213a" />
              <stop offset="100%" stop-color="#110f1b" />
            </radialGradient>
            <filter id="lg-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <g class="spin-slow">
            <circle cx="200" cy="200" r="190" fill="none" stroke="rgba(232,230,240,0.08)" stroke-dasharray="2 10" />
            <circle cx="200" cy="10" r="5" fill="#b18cff" filter="url(#lg-glow)" />
          </g>
          <g class="spin-rev">
            <circle cx="200" cy="200" r="168" fill="none" stroke="rgba(232,230,240,0.06)" />
            <circle cx="368" cy="200" r="4" fill="#46d68c" filter="url(#lg-glow)" />
          </g>
          <circle cx="200" cy="200" r="146" fill="url(#lg-face)" stroke="rgba(232,230,240,0.1)" />
          <g>
            <line
              v-for="t in TICKS" :key="t.i"
              :x1="t.x1" :y1="t.y1" :x2="t.x2" :y2="t.y2"
              :stroke="t.major ? 'rgba(232,230,240,0.7)' : 'rgba(232,230,240,0.22)'"
              :stroke-width="t.major ? 2.4 : 1" stroke-linecap="round"
            />
          </g>
          <circle
            cx="200" cy="200" r="132" fill="none" stroke="url(#lg-ring)" stroke-width="4"
            stroke-linecap="round" stroke-dasharray="829.4" class="sweep-arc"
            transform="rotate(-90 200 200)"
          />
          <g class="sweep-hand" filter="url(#lg-glow)">
            <line x1="200" y1="228" x2="200" y2="82" stroke="#46d68c" stroke-width="2.6" stroke-linecap="round" />
            <circle cx="200" cy="236" r="8" fill="none" stroke="#46d68c" stroke-width="2.6" />
          </g>
          <circle cx="200" cy="200" r="6" fill="#e8e6f0" />
          <text x="200" y="285" text-anchor="middle" class="digital" font-size="26" fill="#e8e6f0">{{ clock }}</text>
        </svg>
      </div>
    </section>

    <section class="login__form">
      <div class="login-card-wrap reveal" style="--i: 1">
      <div class="login-card glass" :class="{ shake }" @animationend="shake = false">
        <div class="login-card__brand">
          <BrandMark :size="44" animated />
        </div>
        <h2 class="login-card__title">Welcome back</h2>
        <p class="login-card__sub">Sign in to pick up where you left off.</p>

        <v-expand-transition>
          <div v-if="error" class="login-error">
            <v-icon size="18">mdi-alert-circle-outline</v-icon>
            <span>{{ error }}</span>
          </div>
        </v-expand-transition>

        <v-form @submit.prevent="submit">
          <v-text-field
            v-model="username"
            label="Username"
            prepend-inner-icon="mdi-account-outline"
            autocomplete="username"
            autofocus
            class="mb-2"
          />
          <v-text-field
            v-model="password"
            label="Password"
            prepend-inner-icon="mdi-lock-outline"
            :type="showPassword ? 'text' : 'password'"
            :append-inner-icon="showPassword ? 'mdi-eye-off-outline' : 'mdi-eye-outline'"
            autocomplete="current-password"
            :hint="capsLock ? 'Caps Lock is on' : ''"
            :persistent-hint="capsLock"
            @click:append-inner="showPassword = !showPassword"
            @keydown="checkCaps"
            @keyup="checkCaps"
          />
          <v-btn
            type="submit"
            block
            size="x-large"
            class="btn-glow mt-5"
            :loading="busy"
            :disabled="!username || !password"
          >
            Sign in
            <v-icon end>mdi-arrow-right</v-icon>
          </v-btn>
        </v-form>

        <div class="login-card__foot">
          <v-icon size="15">mdi-shield-lock-outline</v-icon>
          Timers keep counting even while you're signed out.
        </div>
      </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import BrandMark from '@/components/BrandMark.vue'

const POINTS = [
  { icon: 'mdi-timer-play-outline', text: 'Run several project timers side by side' },
  { icon: 'mdi-chart-box-outline', text: 'Monthly totals against required working days' },
  { icon: 'mdi-pencil-outline', text: 'Fix a forgotten start time in one click' }
]

const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = (i * 6 * Math.PI) / 180
  const major = i % 5 === 0
  const r1 = major ? 120 : 127
  return {
    i,
    major,
    x1: 200 + r1 * Math.sin(a),
    y1: 200 - r1 * Math.cos(a),
    x2: 200 + 136 * Math.sin(a),
    y2: 200 - 136 * Math.cos(a)
  }
})

const route = useRoute()
const router = useRouter()
const { login } = useAuth()

const username = ref('')
const password = ref('')
const showPassword = ref(false)
const capsLock = ref(false)
const busy = ref(false)
const error = ref('')
const shake = ref(false)

const clock = ref('')
let clockTimer = null
function updateClock () {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  clock.value = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  // re-arm on the next whole second so the digits change with the hand
  clockTimer = setTimeout(updateClock, 1000 - d.getMilliseconds())
}

// The hand and arc are CSS animations; a negative delay starts them at the
// current second instead of at 12, so they match the digital time.
const now = new Date()
const clockSync = `-${(now.getSeconds() + now.getMilliseconds() / 1000).toFixed(3)}s`

onMounted(updateClock)
onUnmounted(() => clearTimeout(clockTimer))

function checkCaps (e) {
  if (e.getModifierState) {
    capsLock.value = e.getModifierState('CapsLock')
  }
}

async function submit () {
  busy.value = true
  error.value = ''
  try {
    await login(username.value.trim(), password.value)
    const target = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/'
    router.replace(target)
  } catch (err) {
    error.value = (err.response && err.response.data && err.response.data.error) || 'Could not reach the server. Check your connection and try again.'
    password.value = ''
    shake.value = true
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.login {
  position: relative;
  z-index: 1;
  min-height: 100vh;
  overflow: hidden;
  display: grid;
  grid-template-columns: 1fr;
}

@media (min-width: 960px) {
  .login {
    grid-template-columns: 1.15fr 1fr;
  }
}

/* ---- hero ---- */

.login__hero {
  position: relative;
  flex-direction: column;
  justify-content: center;
  padding: 56px 56px 56px 8vw;
}

.hero-copy {
  position: relative;
  z-index: 2;
  max-width: 460px;
}

.hero-kicker {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ptt-muted);
  border: 1px solid var(--ptt-line);
  background: rgba(232, 230, 240, 0.04);
}

.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ptt-green);
  animation: live 1.8s ease-out infinite;
}

@keyframes live {
  0% { box-shadow: 0 0 0 0 rgba(70, 214, 140, 0.6); }
  70% { box-shadow: 0 0 0 9px rgba(70, 214, 140, 0); }
  100% { box-shadow: 0 0 0 0 rgba(70, 214, 140, 0); }
}

.hero-title {
  margin: 22px 0 16px;
  font-size: clamp(2.4rem, 4.2vw, 3.6rem);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.035em;
  color: var(--ptt-text);
}

.hero-title span {
  background: linear-gradient(90deg, #b18cff 0%, #8b6cff 40%, #46d68c 100%);
  background-size: 200% auto;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: shimmer 6s ease-in-out infinite alternate;
}

@keyframes shimmer {
  to { background-position: 100% center; }
}

.hero-sub {
  font-size: 1.05rem;
  line-height: 1.6;
  color: var(--ptt-muted);
  max-width: 440px;
}

.hero-points {
  list-style: none;
  padding: 0;
  margin: 28px 0 0;
  display: grid;
  gap: 12px;
}

.hero-points li {
  display: flex;
  align-items: center;
  gap: 12px;
  color: var(--ptt-text);
  font-size: 0.95rem;
}

.hero-points__icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  color: var(--ptt-violet-2);
  background: rgba(139, 108, 255, 0.12);
  border: 1px solid rgba(139, 108, 255, 0.22);
}

/* dial sits on the seam between the columns; the glass card blurs it */
.orbit {
  position: absolute;
  right: -260px;
  top: 50%;
  width: 520px;
  height: 520px;
  margin-top: -260px;
  opacity: 0.6;
  z-index: 0;
}

.orbit__svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.spin-slow {
  transform-origin: 200px 200px;
  animation: spin 40s linear infinite;
}

.spin-rev {
  transform-origin: 200px 200px;
  animation: spin 28s linear infinite reverse;
}

.sweep-hand {
  transform-origin: 200px 200px;
  animation: spin 60s steps(60) infinite;
  animation-delay: var(--sync, 0s);
}

.sweep-arc {
  animation: arc 60s linear infinite;
  animation-delay: var(--sync, 0s);
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes arc {
  from { stroke-dashoffset: 829.4; }
  to { stroke-dashoffset: 0; }
}

/* ---- form ---- */

.login__form {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 32px 20px;
}

.login-card-wrap {
  width: 100%;
  max-width: 420px;
}

.login-card {
  width: 100%;
  max-width: 420px;
  padding: 40px 36px 28px;
  border-radius: 28px;
}

.login-card__brand {
  width: 72px;
  height: 72px;
  border-radius: 22px;
  display: grid;
  place-items: center;
  background: rgba(139, 108, 255, 0.1);
  border: 1px solid rgba(139, 108, 255, 0.25);
  box-shadow: 0 0 40px rgba(139, 108, 255, 0.25);
  margin-bottom: 22px;
}

.login-card__title {
  font-size: 1.75rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--ptt-text);
}

.login-card__sub {
  color: var(--ptt-muted);
  margin: 4px 0 26px;
}

.login-error {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  margin-bottom: 18px;
  border-radius: 12px;
  font-size: 0.9rem;
  color: #ffb3c0;
  background: rgba(255, 107, 129, 0.1);
  border: 1px solid rgba(255, 107, 129, 0.3);
}

.login-card__foot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 26px;
  font-size: 0.8rem;
  color: var(--ptt-faint);
}

.shake {
  animation: shake 0.45s cubic-bezier(0.36, 0.07, 0.19, 0.97) both !important;
}

@keyframes shake {
  10%, 90% { transform: translateX(-2px); }
  20%, 80% { transform: translateX(4px); }
  30%, 50%, 70% { transform: translateX(-8px); }
  40%, 60% { transform: translateX(8px); }
}

@media (max-width: 600px) {
  .login-card {
    padding: 32px 22px 22px;
    border-radius: 22px;
  }
}
</style>
