const path = require('path')
const express = require('express')

const config = require('./config')
const db = require('./db')
const auth = require('./auth')
const routes = require('./routes')
const sessions = require('./sessions')

if (!config.auth.secret || config.auth.secret.length < 32) {
  console.error('AUTH_SECRET is missing or shorter than 32 characters. Set it in config/local.json (auth.secret) or the AUTH_SECRET environment variable.')
  process.exit(1)
}

const app = express()
// Behind Apache on the same host: take the client IP from X-Forwarded-For
// (used by the login rate limiter) only when the request came from loopback.
app.set('trust proxy', 'loopback')
app.disable('x-powered-by')
app.use(express.json())
app.use('/api/auth', auth.router)
app.use('/api', auth.requireAuth, sessions, routes)
app.use(express.static(path.join(__dirname, '../gui')))

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Unexpected error occurred, please retry' })
})

async function start () {
  await db.init()
  console.log('DB connection established')
  app.listen(config.port, config.host, () => {
    console.log(`Server is running and listening on ${config.host}:${config.port}`)
  })
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
