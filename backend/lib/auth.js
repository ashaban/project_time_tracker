const crypto = require('crypto')
const express = require('express')
const config = require('./config')
const db = require('./db')

const COOKIE = 'ptt_session'
const MAX_FAILURES = 10
const FAILURE_WINDOW_MS = 15 * 60 * 1000

// ---- password hashing (scrypt, no extra dependencies) ----

function hashPassword (password) {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(password, salt, 64)
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

function verifyPassword (password, stored) {
  const [scheme, saltHex, hashHex] = String(stored || '').split('$')
  if (scheme !== 'scrypt' || !saltHex || !hashHex) {
    return false
  }
  const expected = Buffer.from(hashHex, 'hex')
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return crypto.timingSafeEqual(actual, expected)
}

// ---- signed, stateless session token ----
// payload = { u: username, v: password fingerprint, exp }. The fingerprint
// ties the token to the current password hash, so changing the password
// signs out every existing session.

function sign (data) {
  return crypto.createHmac('sha256', config.auth.secret).update(data).digest('base64url')
}

function fingerprint (passwordHash) {
  return sign('pw:' + passwordHash).slice(0, 16)
}

function issueToken (user) {
  const payload = Buffer.from(JSON.stringify({
    u: user.username,
    v: fingerprint(user.password_hash),
    exp: Date.now() + config.auth.tokenDays * 86400000
  })).toString('base64url')
  return `${payload}.${sign(payload)}`
}

function readToken (token) {
  const [payload, mac] = String(token || '').split('.')
  if (!payload || !mac) {
    return null
  }
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(mac)
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
    return null
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return data.exp > Date.now() ? data : null
  } catch {
    return null
  }
}

function getCookie (req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i > -1 && part.slice(0, i).trim() === name) {
      return decodeURIComponent(part.slice(i + 1).trim())
    }
  }
  return null
}

function setSessionCookie (res, value, maxAgeSeconds) {
  const attrs = [
    `${COOKIE}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAgeSeconds}`
  ]
  if (config.auth.secureCookie) {
    attrs.push('Secure')
  }
  res.setHeader('Set-Cookie', attrs.join('; '))
}

async function findUser (username) {
  const { rows } = await db.query('SELECT username, password_hash FROM users WHERE username = $1', [username])
  return rows[0] || null
}

// ---- brute-force protection: per-IP failure counter ----

const failures = new Map()

function tooManyFailures (ip) {
  const f = failures.get(ip)
  if (!f) return false
  if (Date.now() - f.first > FAILURE_WINDOW_MS) {
    failures.delete(ip)
    return false
  }
  return f.count >= MAX_FAILURES
}

function recordFailure (ip) {
  const f = failures.get(ip)
  if (!f || Date.now() - f.first > FAILURE_WINDOW_MS) {
    failures.set(ip, { count: 1, first: Date.now() })
  } else {
    f.count++
  }
}

// ---- middleware + routes ----

async function requireAuth (req, res, next) {
  const data = readToken(getCookie(req, COOKIE))
  if (data) {
    const user = await findUser(data.u)
    if (user && fingerprint(user.password_hash) === data.v) {
      req.user = { username: user.username }
      return next()
    }
  }
  res.status(401).json({ error: 'Not signed in' })
}

const router = express.Router()

router.post('/login', async (req, res) => {
  const ip = req.ip
  if (tooManyFailures(ip)) {
    return res.status(429).json({ error: 'Too many failed attempts, try again in 15 minutes' })
  }
  const { username, password } = req.body || {}
  const user = username && password ? await findUser(String(username).trim()) : null
  if (!user || !verifyPassword(String(password), user.password_hash)) {
    recordFailure(ip)
    return res.status(401).json({ error: 'Wrong username or password' })
  }
  failures.delete(ip)
  setSessionCookie(res, issueToken(user), config.auth.tokenDays * 86400)
  res.json({ username: user.username })
})

router.post('/logout', (req, res) => {
  setSessionCookie(res, '', 0)
  res.status(200).send()
})

router.get('/me', requireAuth, (req, res) => {
  res.json(req.user)
})

module.exports = {
  router,
  requireAuth,
  hashPassword
}
