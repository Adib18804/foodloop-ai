require('dotenv').config()
const { Pool } = require('pg')

const pool = new Pool({
  ...(process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        user:     process.env.DB_USER     || 'postgres',
        host:     process.env.DB_HOST     || 'localhost',
        database: process.env.DB_NAME     || 'foodloop',
        password: process.env.DB_PASSWORD || '',
        port:     parseInt(process.env.DB_PORT || '5432', 10),
      }),
  // Keep each serverless instance's connection footprint small.
  max: Number(process.env.PG_POOL_MAX || 5),
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
})

pool.on('connect', () => {
  console.log('✅  PostgreSQL connected')
})

pool.on('error', (err) => {
  console.error('❌  PostgreSQL connection error:', err.message)
})

module.exports = pool
