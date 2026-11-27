// Syncs the employer time tracker's MongoDB (TIMESHEET, used by the old app
// at /home/ally/project_time_tracker) into this app's PostgreSQL database.
// Upsert semantics — safe to rerun anytime to pick up entries added or edited
// in the old app since the last sync. Existing side-job data is not touched.
//
// Usage: npm install mongodb --no-save && node scripts/sync-employer-mongo.js
// Env overrides: EMPLOYER_MONGO_URI (default mongodb://localhost:27017/TIMESHEET)

const { MongoClient } = require('mongodb')
const db = require('../lib/db')

const MONGO_URI = process.env.EMPLOYER_MONGO_URI || 'mongodb://localhost:27017/TIMESHEET'

async function main () {
  const client = await MongoClient.connect(MONGO_URI)
  const mongo = client.db()
  await db.init()

  let stats = { projectsNew: 0, projectsUpdated: 0, hoursNew: 0, hoursUpdated: 0 }

  const projects = await mongo.collection('projects').find({}).toArray()
  for (const p of projects) {
    const { rows } = await db.query(
      `INSERT INTO projects (id, name, date, code, status, category)
       VALUES ($1, $2, $3, $4, $5, 'employer')
       ON CONFLICT (id) DO UPDATE SET name = $2, date = $3, code = $4, status = $5
       RETURNING (xmax = 0) AS inserted`,
      [p._id.toString(), p.name, p.date, p.code, p.status || null]
    )
    rows[0].inserted ? stats.projectsNew++ : stats.projectsUpdated++
  }

  const hours = await mongo.collection('hours').find({}).toArray() // natural order
  for (const h of hours) {
    const { rows } = await db.query(
      `INSERT INTO hours (id, project_id, task, time, date, end_date)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET project_id = $2, task = $3, time = $4, date = $5, end_date = $6
       RETURNING (xmax = 0) AS inserted`,
      [
        h._id.toString(),
        h.project.toString(),
        h.task === undefined ? null : h.task,
        h.time,
        h.date,
        h.endDate || null
      ]
    )
    rows[0].inserted ? stats.hoursNew++ : stats.hoursUpdated++
  }

  console.log(`projects: ${stats.projectsNew} new, ${stats.projectsUpdated} updated`)
  console.log(`hours:    ${stats.hoursNew} new, ${stats.hoursUpdated} updated`)

  const counts = await Promise.all(['projects', 'hours'].map(async (t) => {
    const { rows } = await db.query(`SELECT count(*)::int AS n FROM ${t}`)
    return `${t}=${rows[0].n}`
  }))
  console.log(`totals in PostgreSQL: ${counts.join(' ')}`)

  await client.close()
  await db.pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
