require('dotenv').config()
const { Pool } = require('pg')

const pool = new Pool({
  user:     process.env.DB_USER     || 'postgres',
  host:     process.env.DB_HOST     || 'localhost',
  database: process.env.DB_NAME     || 'foodloop',
  password: process.env.DB_PASSWORD || '',
  port:     parseInt(process.env.DB_PORT || '5432', 10),
})

pool.on('connect', () => {
  console.log('✅  PostgreSQL connected')
})

pool.on('error', (err) => {
  console.error('❌  PostgreSQL connection error:', err.message)
})

module.exports = pool
