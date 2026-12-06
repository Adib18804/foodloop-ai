require('dotenv').config()
const pool = require('./db')
const { hashPassword } = require('./auth')

const demoPassword = 'foodloop-demo'
const accounts = [
  ['Event Hall A', 'eventa@foodloop.com', 'donor'],
  ['Prochesta Foundation', 'prochesta@foodloop.com', 'ngo'],
  ['Karim Hossain', 'karim@foodloop.com', 'rider'],
  ['Admin User', 'admin@foodloop.com', 'admin'],
]

async function seed() {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT')
    await client.query(`CREATE TABLE IF NOT EXISTS sessions (
      id SERIAL PRIMARY KEY,
      user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash CHAR(64) NOT NULL UNIQUE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`)
    await client.query('CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions(expires_at)')
    const hashes = await Promise.all(accounts.map(() => hashPassword(demoPassword)))
    for (let i = 0; i < accounts.length; i += 1) {
      const [name, email, role] = accounts[i]
      await client.query(`INSERT INTO users (name, email, role, password_hash) VALUES ($1, $2, $3, $4)
        ON CONFLICT (email) DO UPDATE SET password_hash = COALESCE(users.password_hash, EXCLUDED.password_hash)`,
      [name, email, role, hashes[i]])
    }
    const existing = await client.query('SELECT COUNT(*)::int AS count FROM donations')
    if (existing.rows[0].count === 0) {
      await client.query(`INSERT INTO donations (donor_id, food_name, quantity, prepared_time, status, assigned_rider, assigned_ngo)
        SELECT donor.id, sample.food_name, sample.quantity, sample.prepared_time, sample.status,
          CASE WHEN sample.status = 'Pending' THEN NULL ELSE rider.id END,
          CASE WHEN sample.status = 'Pending' THEN NULL ELSE ngo.id END
        FROM (VALUES
          ('Chicken Biryani', 80, NOW() - INTERVAL '3 hours', 'Delivered'),
          ('Mixed Sandwiches', 40, NOW() - INTERVAL '1 hour', 'Picked Up'),
          ('Rice & Dal', 60, NOW(), 'Pending')
        ) AS sample(food_name, quantity, prepared_time, status)
        CROSS JOIN users donor CROSS JOIN users rider CROSS JOIN users ngo
        WHERE donor.email = 'eventa@foodloop.com' AND rider.email = 'karim@foodloop.com'
          AND ngo.email = 'prochesta@foodloop.com'
        ORDER BY sample.food_name`)
    }
    await client.query('COMMIT')
    console.log('Foodloop accounts and schema are ready. Existing donations were preserved.')
    console.log(`Demo sign-in password for the four seeded accounts: ${demoPassword}`)
  } catch (err) {
    await client.query('ROLLBACK')
    console.error('Seed failed:', err.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
}

seed()
