const express = require('express')
const db = require('./db')
const { dmyToYmd } = require('./time')
const { buildTimeSheet } = require('./timesheet')

const router = express.Router()

// Mongoose cast filter strings like "2026-07-01" to UTC-midnight dates; do the
// same in JS so report boundaries stay identical.
const toDate = (v) => (v instanceof Date ? v : new Date(v))

const STATUSES = ['active', 'inactive']
const CATEGORIES = ['side', 'employer']

function projectRow (r) {
  return { _id: r.id, name: r.name, date: r.date, code: r.code, status: r.status, category: r.category }
}

router.post('/addProject', async (req, res) => {
  const { name, date, code, category } = req.body
  if (!name || !date || !code) {
    return res.status(400).json({ error: 'name, date and code are required' })
  }
  if (category !== undefined && !CATEGORIES.includes(category)) {
    return res.status(400).json({ error: `category must be ${CATEGORIES.join(' or ')}` })
  }
  console.log('Adding a project')
  await db.query(
    'INSERT INTO projects (name, date, code, status, category) VALUES ($1, $2, $3, $4, $5)',
    [name, toDate(date), code, 'active', category || 'side']
  )
  console.log('Project added successfully')
  res.status(200).send()
})

router.get('/getProjects', async (req, res) => {
  const { id, status, category } = req.query
  const where = []
  const params = []
  if (id) {
    params.push(id)
    where.push(`id = $${params.length}`)
  }
  if (status) {
    params.push(status)
    where.push(`status = $${params.length}`)
  }
  if (category) {
    params.push(category)
    where.push(`category = $${params.length}`)
  }
  const sql = `SELECT * FROM projects ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY seq`
  const { rows } = await db.query(sql, params)
  res.status(200).json(rows.map(projectRow))
})

router.post('/changeProjectStatus', async (req, res) => {
  const { id, status } = req.body
  if (!id || !STATUSES.includes(status)) {
    return res.status(400).json({ error: `id and a status of ${STATUSES.join(' or ')} are required` })
  }
  await db.query('UPDATE projects SET status = $1 WHERE id = $2', [status, id])
  console.log('Project updated successfully')
  res.status(200).send()
})

router.post('/addTime', async (req, res) => {
  const { project, time, date, endDate, task } = req.body
  if (!project || !time || !date) {
    return res.status(400).json({ error: 'project, time and date are required' })
  }
  console.log('Adding time worked')
  await db.query(
    'INSERT INTO hours (project_id, time, date, end_date, task) VALUES ($1, $2, $3, $4, $5)',
    [project, time, toDate(date), endDate ? toDate(endDate) : null, task || null]
  )
  console.log('Time added successfully')
  res.status(200).send()
})

router.post('/addAutoTime', async (req, res) => {
  const workData = req.body.workData
  if (!workData || !workData.project || !Array.isArray(workData.time)) {
    return res.status(400).json({ error: 'workData with project and time laps is required' })
  }
  console.log('Adding time worked')
  for (const lap of workData.time) {
    await db.query(
      'INSERT INTO hours (project_id, task, time, date, end_date) VALUES ($1, $2, $3, $4, $5)',
      [
        workData.project,
        workData.task || null,
        `${lap.start}-${lap.end}`,
        toDate(dmyToYmd(lap.date)),
        lap.endDate && lap.endDate !== lap.date ? toDate(dmyToYmd(lap.endDate)) : null
      ]
    )
  }
  await db.query('DELETE FROM sessions WHERE project_id = $1', [workData.project])
  console.log('Time added successfully')
  res.status(200).send()
})

router.post('/updateTime', async (req, res) => {
  const { _id, project, time, date, task, endDate } = req.body
  if (!_id) {
    return res.status(400).json({ error: '_id is required' })
  }
  await db.query(
    'UPDATE hours SET project_id = $1, time = $2, date = $3, task = $4, end_date = $5 WHERE id = $6',
    [project, time, toDate(date), task, endDate ? toDate(endDate) : null, _id]
  )
  console.log('Time updated successfully')
  res.status(200).send()
})

router.delete('/deleteTime', async (req, res) => {
  const { id } = req.query
  if (!id) {
    return res.status(400).json({ error: 'id is required' })
  }
  await db.query('DELETE FROM hours WHERE id = $1', [id])
  console.log('Time deleted successfully')
  res.status(200).send()
})

router.get('/getTime', async (req, res) => {
  const { startDate, endDate, project, category } = req.query
  console.log('Getting time worked')
  const where = []
  const params = []
  if (startDate && endDate) {
    params.push(toDate(startDate))
    where.push(`h.date >= $${params.length}`)
    params.push(toDate(endDate))
    where.push(`h.date <= $${params.length}`)
  }
  if (project && project !== 'undefined') {
    params.push(project)
    where.push(`h.project_id = $${params.length}`)
  }
  if (category) {
    params.push(category)
    where.push(`p.category = $${params.length}`)
  }
  const sql = `
    SELECT h.id, h.task, h.time, h.date, h.end_date, p.id AS project_id, p.name AS project_name
    FROM hours h
    JOIN projects p ON p.id = h.project_id
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY h.seq`
  const { rows } = await db.query(sql, params)
  const shaped = rows.map((r) => ({
    _id: r.id,
    time: r.time,
    task: r.task === null ? undefined : r.task,
    date: r.date,
    endDate: r.end_date === null ? undefined : r.end_date,
    project: { _id: r.project_id, name: r.project_name }
  }))
  res.status(200).json(buildTimeSheet(shaped))
})

router.post('/UpdateProgress', async (req, res) => {
  const timeData = req.body.timeData
  if (!timeData || !timeData.project) {
    return res.status(400).json({ error: 'timeData with a project is required' })
  }
  await db.query(
    `INSERT INTO sessions (project_id, time_data) VALUES ($1, $2)
     ON CONFLICT (project_id) DO UPDATE SET time_data = EXCLUDED.time_data`,
    [timeData.project, JSON.stringify(timeData)]
  )
  res.status(200).send()
})

router.get('/getProgress', async (req, res) => {
  const { rows } = await db.query(
    "SELECT time_data FROM sessions ORDER BY time_data->>'timeBegan'"
  )
  res.status(200).json(rows.map((r) => r.time_data))
})

router.delete('/deleteProgress', async (req, res) => {
  const { project } = req.query
  if (!project) {
    return res.status(400).json({ error: 'project is required' })
  }
  await db.query('DELETE FROM sessions WHERE project_id = $1', [project])
  res.status(200).send()
})

module.exports = router
