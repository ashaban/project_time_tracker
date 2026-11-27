// One-time migration: copies projects, hours, and onprogresses from MongoDB
// into PostgreSQL, preserving ids, dates, and insertion order. Idempotent —
// truncates the target tables first, so it can be rerun safely.
//
// Usage: node scripts/migrate-mongo-to-pg.js
// Mongo connection comes from config.db (DB_* env overrides), PostgreSQL from
// config.pg (PG_* env overrides).
//
// mongoose is no longer a dependency of the app; to rerun this script,
// install it temporarily first: npm install mongoose --no-save

const mongoose = require('mongoose')
const config = require('../lib/config')
const db = require('../lib/db')

const PROGRESS_USER = 'c5d2889c-eb46-476b-8b6a-b33f9191bf74'

async function main () {
  const { host, port, name, user, password } = config.db
  const mongoURI = user && password
    ? `mongodb://${user}:${password}@${host}:${port}/${name}`
    : `mongodb://${host}:${port}/${name}`
  await mongoose.connect(mongoURI)
  const mongo = mongoose.connection.db
  await db.init()

  await db.query('TRUNCATE hours, progress; DELETE FROM projects;')

  const projects = await mongo.collection('projects').find({}).toArray()
  for (const p of projects) {
    await db.query(
      'INSERT INTO projects (id, name, date, code, status) VALUES ($1, $2, $3, $4, $5)',
      [p._id.toString(), p.name, p.date, p.code, p.status || null]
    )
  }

  const hours = await mongo.collection('hours').find({}).toArray() // natural order
  for (const h of hours) {
    await db.query(
      'INSERT INTO hours (id, project_id, task, time, date, end_date) VALUES ($1, $2, $3, $4, $5, $6)',
      [
        h._id.toString(),
        h.project.toString(),
        h.task === undefined ? null : h.task,
        h.time,
        h.date,
        h.endDate || null
      ]
    )
  }

  const progresses = await mongo.collection('onprogresses').find({}).toArray()
  for (const pr of progresses) {
    await db.query(
      `INSERT INTO progress (user_id, time_data) VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET time_data = EXCLUDED.time_data`,
      [pr.user || PROGRESS_USER, JSON.stringify(pr.timeData)]
    )
  }

  const counts = await Promise.all(['projects', 'hours', 'progress'].map(async (t) => {
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM ${t}`)
    return `${t}=${rows[0].n}`
  }))
  console.log(`migrated from Mongo: projects=${projects.length} hours=${hours.length} onprogresses=${progresses.length}`)
  console.log(`now in PostgreSQL:  ${counts.join(' ')}`)

  await mongoose.disconnect()
  await db.pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
