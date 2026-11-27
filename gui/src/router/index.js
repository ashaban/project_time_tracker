import { createRouter, createWebHashHistory } from 'vue-router'
import api from '@/plugins/api'
import { useAuth } from '@/composables/useAuth'
import Login from '@/components/Login.vue'
import AddProject from '@/components/AddProject.vue'
import TrackTime from '@/components/TrackTime.vue'
import AddTime from '@/components/AddTime.vue'
import TimeReport from '@/components/TimeReport.vue'
import ProjectsReport from '@/components/ProjectsReport.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: { name: 'TrackTime' } },
    { path: '/login', name: 'Login', component: Login, meta: { public: true } },
    { path: '/AddProject', name: 'AddProject', component: AddProject },
    { path: '/TrackTime', name: 'TrackTime', component: TrackTime },
    { path: '/AddTime', name: 'AddTime', component: AddTime },
    { path: '/TimeReport', name: 'TimeReport', component: TimeReport },
    { path: '/ProjectsReport', name: 'ProjectsReport', component: ProjectsReport }
  ]
})

const { auth, check } = useAuth()

router.beforeEach(async (to) => {
  if (!auth.checked) {
    await check()
  }
  if (to.meta.public) {
    return auth.user && to.name === 'Login' ? '/' : true
  }
  if (!auth.user) {
    return { name: 'Login', query: { redirect: to.fullPath } }
  }
  return true
})

// Session expired or password changed elsewhere: send the user back to sign in.
api.interceptors.response.use(undefined, (err) => {
  const url = (err.config && err.config.url) || ''
  if (err.response && err.response.status === 401 && !url.startsWith('/auth/')) {
    auth.user = null
    const current = router.currentRoute.value
    if (!current.meta.public) {
      router.replace({ name: 'Login', query: { redirect: current.fullPath } })
    }
  }
  return Promise.reject(err)
})

export default router
