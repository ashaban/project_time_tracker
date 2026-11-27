import { reactive } from 'vue'
import api from '@/plugins/api'

// Signed-in state shared by the router guard, the app bar and the login page.
// The session itself is an HttpOnly cookie the browser sends automatically.
const auth = reactive({
  user: null,
  checked: false
})

async function check () {
  try {
    const response = await api.get('/auth/me')
    auth.user = response.data
  } catch {
    auth.user = null
  }
  auth.checked = true
  return auth.user
}

async function login (username, password) {
  const response = await api.post('/auth/login', { username, password })
  auth.user = response.data
  auth.checked = true
}

async function logout () {
  try {
    await api.post('/auth/logout')
  } finally {
    auth.user = null
  }
}

export function useAuth () {
  return { auth, check, login, logout }
}
