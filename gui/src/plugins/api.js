import axios from 'axios'

// Same-origin in production (served by the backend); proxied by Vite in dev.
export default axios.create({
  baseURL: '/api'
})
