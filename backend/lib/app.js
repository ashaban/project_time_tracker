const path = require('path')
const express = require('express')

const config = require('./config')
const db = require('./db')
const routes = require('./routes')

const app = express()
app.use(express.json())
app.use('/api', routes)
app.use(express.static(path.join(__dirname, '../gui')))

app.use((err, req, res, next) => {
  console.error(err)
  res.status(500).json({ error: 'Unexpected error occurred, please retry' })
})

async function start () {
  await db.init()
  console.log('DB connection established')
  app.listen(config.port, () => {
    console.log(`Server is running and listening on port ${config.port}`)
  })
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
