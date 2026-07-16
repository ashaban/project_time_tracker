const fs = require('fs')
const path = require('path')

const conf = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/default.json'), 'utf8'))

module.exports = {
  port: process.env.PORT || conf.server.port,
  // Legacy MongoDB connection details, still used by scripts/migrate-mongo-to-pg.js
  db: {
    host: process.env.DB_HOST || conf.mongo.host,
    port: process.env.DB_PORT || conf.mongo.port,
    name: process.env.DB_NAME || conf.mongo.db,
    user: process.env.DB_USER || conf.mongo.user,
    password: process.env.DB_PASSWORD || conf.mongo.password
  },
  pg: {
    host: process.env.PG_HOST || conf.postgres.host,
    port: process.env.PG_PORT || conf.postgres.port,
    db: process.env.PG_DB || conf.postgres.db,
    user: process.env.PG_USER || conf.postgres.user,
    password: process.env.PG_PASSWORD || conf.postgres.password
  }
}
