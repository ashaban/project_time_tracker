const express = require('express')
const db = require('./db')
const { pad, dateToDMY } = require('./time')

// Live tracking sessions (one per project). Every write bumps `version`, and
// writers may send the `baseVersion` they started from: a write based on an
// out-of-date copy is refused with 409 instead of silently overwriting a
// change made elsewhere (another tab, the desktop indicator).

const router = express.Router()

const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`

function elapsed (ms) {
  const s = Math.max(0, Math.floor(ms / 1000))
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}.000`
}

// The shape clients read: the stored blob plus its version
const withVersion = (row) => ({ ...row.time_data, _version: row.version })

router.get('/getProgress', async (req, res) => {
  const { rows } = await db.query(
    "SELECT time_data, version FROM sessions ORDER BY time_data->>'timeBegan'"
  )
  res.status(200).json(rows.map(withVersion))
})

router.post('/UpdateProgress', async (req, res) => {
  const { timeData, baseVersion } = req.body
  if (!timeData || !timeData.project) {
    return res.status(400).json({ error: 'timeData with a project is required' })
  }
  const { _version, ...data } = timeData
  const project = data.project
  const json = JSON.stringify(data)
  let rows

  if (baseVersion === undefined || baseVersion === null) {
    // Legacy clients: last write wins
    ({ rows } = await db.query(
      `INSERT INTO sessions (project_id, time_data, version) VALUES ($1, $2, 1)
       ON CONFLICT (project_id) DO UPDATE SET time_data = EXCLUDED.time_data, version = sessions.version + 1
       RETURNING version`,
      [project, json]
    ))
  } else if (Number(baseVersion) === 0) {
    // A brand-new session: only if nobody else created one meanwhile
    ({ rows } = await db.query(
      `INSERT INTO sessions (project_id, time_data, version) VALUES ($1, $2, 1)
       ON CONFLICT (project_id) DO NOTHING
       RETURNING version`,
      [project, json]
    ))
  } else {
    // An existing session: only if it is still the version this copy came from
    ({ rows } = await db.query(
      `UPDATE sessions SET time_data = $2, version = version + 1
       WHERE project_id = $1 AND version = $3
       RETURNING version`,
      [project, json, Number(baseVersion)]
    ))
  }

  if (!rows.length) {
    const current = await db.query('SELECT time_data, version FROM sessions WHERE project_id = $1', [project])
    return res.status(409).json({
      error: 'This timer was changed elsewhere',
      current: current.rows[0] ? withVersion(current.rows[0]) : null
    })
  }
  res.status(200).json({ version: rows[0].version })
})

router.delete('/deleteProgress', async (req, res) => {
  const { project } = req.query
  if (!project) {
    return res.status(400).json({ error: 'project is required' })
  }
  await db.query('DELETE FROM sessions WHERE project_id = $1', [project])
  res.status(200).send()
})

// Pause / resume done on the server in one locked step, so a client never
// needs a fresh copy of the session to do it. Used by the desktop indicator.
// Lap times are written in the server's local time (set TZ in .env).
async function mutate (project, change) {
  const client = await db.pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      'SELECT time_data, version FROM sessions WHERE project_id = $1 FOR UPDATE',
      [project]
    )
    if (!rows.length) {
      await client.query('ROLLBACK')
      return null
    }
    const data = rows[0].time_data
    data.time = Array.isArray(data.time) ? data.time : []
    change(data, new Date())
    const updated = await client.query(
      'UPDATE sessions SET time_data = $2, version = version + 1 WHERE project_id = $1 RETURNING time_data, version',
      [project, JSON.stringify(data)]
    )
    await client.query('COMMIT')
    return withVersion(updated.rows[0])
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

function pause (data, now) {
  if (!data.running) return
  data.running = false
  data.timeStopped = now
  const last = data.time[data.time.length - 1]
  if (last && !last.end) {
    last.end = clock(now)
    last.endDate = dateToDMY(now)
  }
  data.worked = elapsed(now - new Date(data.timeBegan) - (Number(data.stoppedDuration) || 0))
}

function resume (data, now) {
  if (data.running) return
  if (data.timeStopped) {
    data.stoppedDuration = (Number(data.stoppedDuration) || 0) + (now - new Date(data.timeStopped))
  }
  data.currentTimeBegan = now
  data.time.push({ date: dateToDMY(now), start: clock(now), end: '' })
  data.running = true
}

for (const [path, fn] of [['/pauseSession', pause], ['/resumeSession', resume]]) {
  router.post(path, async (req, res) => {
    const { project } = req.body || {}
    if (!project) {
      return res.status(400).json({ error: 'project is required' })
    }
    const session = await mutate(project, fn)
    if (!session) {
      return res.status(404).json({ error: 'No active timer for this project' })
    }
    res.status(200).json(session)
  })
}

module.exports = router
