import { connect } from '@tidbcloud/serverless'

try {
  const connection = connect({ url: process.env.DATABASE_URL })

  await connection.execute(`
    CREATE TABLE IF NOT EXISTS email_sign_in_links (
      token_hash VARCHAR(64) PRIMARY KEY,
      email VARCHAR(254) NOT NULL,
      expires DATETIME NOT NULL,
      KEY email_sign_in_links_expires (expires)
    )
  `)

  await connection.execute(`
    CREATE TABLE IF NOT EXISTS email_sign_in_limits (
      bucket VARCHAR(64) PRIMARY KEY,
      requests INT NOT NULL,
      expires DATETIME NOT NULL,
      KEY email_sign_in_limits_expires (expires)
    )
  `)

  console.log('Email sign-in tables are ready.')
} catch {
  console.error('Email sign-in migration failed. Check the database connection and CREATE TABLE permissions.')
  process.exitCode = 1
}
