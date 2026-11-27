import axios from 'axios'

// Relative to the page, so the app works at the site root or under a
// sub-path such as /timetracker/ behind a reverse proxy. Same-origin in
// production (served by the backend); proxied by Vite in dev.
export default axios.create({
  baseURL: 'api'
})
