const fs = require('fs')
const path = require('path')
const { Pool } = require('pg')
const config = require('./config')

const pool = new Pool({
  host: config.pg.host,
  port: config.pg.port,
  database: config.pg.db,
  user: config.pg.user,
  password: config.pg.password
})

async function init () {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8')
  await pool.query(schema)
}

module.exports = {
  pool,
  init,
  query: (text, params) => pool.query(text, params)
}
