// Creates a login, or changes its password (which signs out its sessions).
//
// Usage: node scripts/set-password.js <username>
// The password is prompted for (not echoed), or read from PTT_PASSWORD.

const readline = require('readline')
const db = require('../lib/db')
const { hashPassword } = require('../lib/auth')

function prompt (question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    rl._writeToOutput = (s) => {
      if (s.startsWith(question)) rl.output.write(s)
    }
    rl.question(question, (answer) => {
      rl.close()
      process.stdout.write('\n')
      resolve(answer)
    })
  })
}

async function main () {
  const username = (process.argv[2] || '').trim()
  if (!username) {
    console.error('Usage: node scripts/set-password.js <username>')
    process.exit(1)
  }
  let password = process.env.PTT_PASSWORD
  if (!password) {
    password = await prompt('New password: ')
    if (password !== await prompt('Repeat password: ')) {
      console.error('Passwords do not match')
      process.exit(1)
    }
  }
  if (password.length < 8) {
    console.error('Use at least 8 characters')
    process.exit(1)
  }
  await db.init()
  await db.query(
    `INSERT INTO users (username, password_hash) VALUES ($1, $2)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [username, hashPassword(password)]
  )
  console.log(`Password set for ${username}`)
  await db.pool.end()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
