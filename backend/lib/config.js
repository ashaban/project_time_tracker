const fs = require('fs')
const path = require('path')

// Non-secret defaults live in config/default.json (committed). Secrets go in
// config/local.json (git-ignored, deep-merged on top) or in environment
// variables, which win over both.
function readJson (file) {
  const p = path.join(__dirname, '../config', file)
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {}
}

function merge (base, extra) {
  const out = { ...base }
  for (const [k, v] of Object.entries(extra)) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(base[k] || {}, v) : v
  }
  return out
}

const conf = merge(readJson('default.json'), readJson('local.json'))
const env = process.env

module.exports = {
  host: env.HOST || conf.server.hostname || '127.0.0.1',
  port: env.PORT || conf.server.port,
  // Legacy MongoDB connection details, still used by scripts/migrate-mongo-to-pg.js
  db: {
    host: env.DB_HOST || conf.mongo.host,
    port: env.DB_PORT || conf.mongo.port,
    name: env.DB_NAME || conf.mongo.db,
    user: env.DB_USER || conf.mongo.user,
    password: env.DB_PASSWORD || conf.mongo.password
  },
  pg: {
    host: env.PG_HOST || conf.postgres.host,
    port: env.PG_PORT || conf.postgres.port,
    db: env.PG_DB || conf.postgres.db,
    user: env.PG_USER || conf.postgres.user,
    password: env.PG_PASSWORD || conf.postgres.password
  },
  auth: {
    secret: env.AUTH_SECRET || conf.auth.secret,
    tokenDays: Number(env.AUTH_TOKEN_DAYS || conf.auth.tokenDays || 30),
    // Set to true once the site is served over HTTPS
    secureCookie: (env.COOKIE_SECURE || String(conf.auth.secureCookie)) === 'true'
  }
}
