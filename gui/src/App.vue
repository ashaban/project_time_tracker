<template>
  <v-app>
    <div class="aurora" :class="{ 'aurora--still': auroraStill }" aria-hidden="true"><span /><span /><span /></div>

    <v-app-bar v-if="auth.user" flat height="68" class="topbar">
      <div class="topbar__inner">
        <v-app-bar-nav-icon class="d-md-none" @click="drawer = true" />
        <router-link :to="{ name: 'TrackTime' }" class="brand">
          <BrandMark :size="32" />
          <span class="brand__text">Time<span>Tracker</span></span>
        </router-link>

        <nav class="nav d-none d-md-flex">
          <router-link
            v-for="item in NAV"
            :key="item.name"
            :to="{ name: item.name }"
            class="nav__link"
            active-class="nav__link--active"
          >
            <v-icon size="18">{{ item.icon }}</v-icon>
            <span>{{ item.title }}</span>
            <span
              v-if="item.name === 'TrackTime' && sessions.length"
              class="nav__live"
              :class="runningCount ? 'ping' : 'nav__live--paused'"
              :title="runningCount ? `${runningCount} timer${runningCount > 1 ? 's' : ''} running` : 'Timer paused'"
            />
          </router-link>
        </nav>

        <v-menu location="bottom end" offset="10" transition="slide-y-transition">
          <template #activator="{ props: menuProps }">
            <button class="user-chip" v-bind="menuProps" :aria-label="`Account: ${auth.user.username}`">
              <span class="user-chip__avatar">{{ initial }}</span>
              <span class="user-chip__name d-none d-sm-inline">{{ auth.user.username }}</span>
              <v-icon size="16" class="d-none d-sm-inline">mdi-chevron-down</v-icon>
            </button>
          </template>
          <v-card class="glass" min-width="220" rounded="lg">
            <v-card-text class="pb-2">
              <div class="section-label">Signed in as</div>
              <div class="text-body-1 font-weight-medium mt-1">{{ auth.user.username }}</div>
            </v-card-text>
            <v-divider />
            <v-list density="compact" bg-color="transparent">
              <v-list-item prepend-icon="mdi-logout" title="Sign out" @click="signOut" />
            </v-list>
          </v-card>
        </v-menu>
      </div>
    </v-app-bar>

    <v-navigation-drawer v-if="auth.user" v-model="drawer" temporary class="glass drawer">
      <div class="drawer__brand">
        <BrandMark :size="30" />
        <span class="brand__text">Time<span>Tracker</span></span>
      </div>
      <v-list nav bg-color="transparent">
        <v-list-item
          v-for="item in NAV"
          :key="item.name"
          :to="{ name: item.name }"
          :prepend-icon="item.icon"
          :title="item.title"
          color="primary"
          rounded="lg"
          @click="drawer = false"
        />
      </v-list>
    </v-navigation-drawer>

    <v-main class="main">
      <v-dialog v-model="ui.dynamicProgress" persistent width="320">
        <v-card class="glass busy-card">
          <div class="busy-card__spinner">
            <v-progress-circular indeterminate color="primary" size="44" width="4" />
          </div>
          <div class="busy-card__text">{{ ui.progressTitle }}…</div>
        </v-card>
      </v-dialog>

      <v-dialog v-model="ui.dialogError" persistent max-width="460px">
        <v-card class="glass">
          <v-card-text class="pt-6 text-center">
            <div class="error-icon"><v-icon size="30">mdi-wifi-alert</v-icon></div>
            <div class="text-h6 mt-4">{{ ui.errorTitle }}</div>
            <div class="text-body-2 text-medium-emphasis mt-2">{{ ui.errorDescription }}</div>
          </v-card-text>
          <v-card-actions class="justify-center pb-5">
            <v-btn class="btn-glow px-6" @click="ui.dialogError = false">Got it</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>

      <router-view v-slot="{ Component, route }">
        <transition name="page" mode="out-in">
          <component :is="Component" :key="route.name" />
        </transition>
      </router-view>
    </v-main>

    <LiveTimer />
  </v-app>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useUi } from '@/composables/useUi'
import { useAuth } from '@/composables/useAuth'
import { useSessions } from '@/composables/useSessions'
import BrandMark from '@/components/BrandMark.vue'
import LiveTimer from '@/components/LiveTimer.vue'

const NAV = [
  { name: 'TrackTime', title: 'Track', icon: 'mdi-timer-play-outline' },
  { name: 'AddTime', title: 'Log time', icon: 'mdi-clock-plus-outline' },
  { name: 'TimeReport', title: 'Reports', icon: 'mdi-chart-box-outline' },
  { name: 'ProjectsReport', title: 'Projects', icon: 'mdi-briefcase-outline' },
  { name: 'AddProject', title: 'New project', icon: 'mdi-folder-plus-outline' }
]

const ui = useUi()
const router = useRouter()
const { auth, logout } = useAuth()
const { sessions, runningCount, clearAll } = useSessions()

// The drifting background freezes while a timer runs (the tab may stay open
// for hours) or while the laptop is on battery.
const onBattery = ref(false)
const auroraStill = computed(() => runningCount.value > 0 || onBattery.value)
if (navigator.getBattery) {
  navigator.getBattery().then((battery) => {
    const update = () => { onBattery.value = !battery.charging }
    update()
    battery.addEventListener('chargingchange', update)
  }).catch(() => {})
}

const drawer = ref(false)

// Tab icon gets a green dot while any timer runs
watch(runningCount, (n) => {
  const link = document.getElementById('favicon')
  if (link) {
    link.href = `${import.meta.env.BASE_URL}${n ? 'favicon-live.svg' : 'favicon.svg'}`
  }
}, { immediate: true })
const initial = computed(() => (auth.user ? auth.user.username.charAt(0).toUpperCase() : ''))

async function signOut () {
  // Save timers while the session cookie is still valid, then sign out.
  // They keep counting on the server and reappear at the next sign-in.
  await router.push({ name: 'Login' })
  await clearAll()
  await logout()
}
</script>

<style scoped>
.topbar {
  background: rgba(13, 12, 21, 0.62) !important;
  backdrop-filter: blur(16px) saturate(150%);
  -webkit-backdrop-filter: blur(16px) saturate(150%);
  border-bottom: 1px solid var(--ptt-line);
}

.topbar__inner {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 16px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  text-decoration: none;
  color: var(--ptt-text);
  margin-right: auto;
}

.brand__text {
  font-weight: 800;
  font-size: 1.12rem;
  letter-spacing: -0.02em;
  color: var(--ptt-text);
}

.brand__text span {
  background: linear-gradient(90deg, #b18cff, #46d68c);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.nav {
  gap: 4px;
  padding: 5px;
  border-radius: 14px;
  background: rgba(232, 230, 240, 0.04);
  border: 1px solid var(--ptt-line);
  margin-right: auto;
}

.nav__link {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 0.88rem;
  font-weight: 500;
  color: var(--ptt-muted);
  text-decoration: none;
  transition: color 0.25s ease, background 0.35s var(--ptt-ease), box-shadow 0.35s ease;
}

.nav__link:hover {
  color: var(--ptt-text);
  background: rgba(232, 230, 240, 0.06);
}

.nav__link--active {
  color: #fff;
  background: linear-gradient(135deg, rgba(154, 125, 255, 0.9), rgba(106, 72, 255, 0.9));
  box-shadow: 0 6px 18px rgba(122, 92, 255, 0.4);
}

.nav__live {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-left: 2px;
  background: var(--ptt-green);
}

.nav__live--paused {
  background: var(--ptt-amber);
}


.nav__link--active:hover {
  color: #fff;
  background: linear-gradient(135deg, rgba(154, 125, 255, 1), rgba(106, 72, 255, 1));
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 10px 4px 4px;
  border-radius: 999px;
  border: 1px solid var(--ptt-line);
  background: rgba(232, 230, 240, 0.04);
  color: var(--ptt-text);
  cursor: pointer;
  transition: background 0.2s ease, border-color 0.2s ease;
}

.user-chip:hover {
  background: rgba(232, 230, 240, 0.08);
  border-color: rgba(139, 108, 255, 0.4);
}

.user-chip__avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-weight: 700;
  font-size: 0.9rem;
  color: #fff;
  background: linear-gradient(135deg, #9a7dff, #46d68c);
}

.user-chip__name {
  font-size: 0.88rem;
  font-weight: 500;
}

.drawer__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 18px 10px;
}

.main {
  position: relative;
  z-index: 1;
}

.busy-card {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 22px 24px;
}

.busy-card__text {
  font-weight: 500;
}

.error-icon {
  width: 64px;
  height: 64px;
  margin: 0 auto;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--ptt-amber);
  background: rgba(255, 194, 71, 0.12);
  box-shadow: 0 0 0 8px rgba(255, 194, 71, 0.05);
}
</style>
