require('dotenv').config()
const express = require('express')
const cors = require('cors')
const pool = require('./db')
const { verifyPassword, createSessionToken, hashSessionToken } = require('./auth')

const app = express()
const PORT = process.env.PORT || 4000
const statuses = ['Pending', 'Matched', 'Picked Up', 'Delivered']
const donationSelect = `SELECT d.*, donor.name AS donor_name, rider.name AS assigned_rider_name,
  ngo.name AS assigned_ngo_name FROM donations d
  LEFT JOIN users donor ON donor.id = d.donor_id
  LEFT JOIN users rider ON rider.id = d.assigned_rider
  LEFT JOIN users ngo ON ngo.id = d.assigned_ngo`

const allowedOrigins = (process.env.CLIENT_ORIGINS || process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',').map(origin => origin.trim()).filter(Boolean)
app.use(cors({
  origin(origin, callback) {
    // Requests without an Origin header include local scripts and health checks.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
    return callback(null, false)
  },
}))
app.use(express.json())
app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', database: 'connected' }) }
  catch { res.status(503).json({ status: 'error', database: 'unavailable' }) }
})

async function actor(req) {
  const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '')
  if (!match) return null
  const { rows } = await pool.query(`SELECT u.id, u.name, u.email, u.role FROM sessions s
    JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP`,
  [hashSessionToken(match[1])])
  return rows[0] || null
}

app.post('/api/auth/login', async (req, res, next) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  if (!email || !password) return res.status(400).json({ error: 'Enter your email and password.' })
  try {
    const { rows } = await pool.query('SELECT id, name, email, role, password_hash FROM users WHERE lower(email) = $1', [email])
    if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash)))
      return res.status(401).json({ error: 'Email or password is incorrect.' })
    const token = createSessionToken()
    await pool.query('DELETE FROM sessions WHERE expires_at <= CURRENT_TIMESTAMP')
    await pool.query(`INSERT INTO sessions (user_id, token_hash, expires_at)
      VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '7 days')`, [rows[0].id, hashSessionToken(token)])
    const { password_hash, ...user } = rows[0]
    res.json({ token, user })
  } catch (err) { next(err) }
})

app.get('/api/auth/session', async (req, res, next) => {
  try {
    const user = await actor(req)
    if (!user) return res.status(401).json({ error: 'Your session has expired. Sign in again.' })
    res.json({ user })
  } catch (err) { next(err) }
})

app.post('/api/auth/logout', async (req, res, next) => {
  try {
    const match = /^Bearer\s+(.+)$/i.exec(req.get('authorization') || '')
    if (match) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [hashSessionToken(match[1])])
    res.status(204).end()
  } catch (err) { next(err) }
})

app.get('/api/users', async (req, res, next) => {
  try {
    const user = await actor(req)
    if (!user) return res.status(401).json({ error: 'Sign in to continue.' })
    if (user.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' })
    res.json((await pool.query('SELECT id, name, email, role, created_at FROM users ORDER BY id')).rows)
  }
  catch (err) { next(err) }
})

app.get('/api/impact', async (req, res, next) => {
  try {
    const user = await actor(req)
    if (!user) return res.status(401).json({ error: 'Sign in to continue.' })
    const { rows } = await pool.query(`SELECT
      COUNT(*) FILTER (WHERE status = 'Delivered')::int AS completed_deliveries,
      COALESCE(SUM(quantity) FILTER (WHERE status = 'Delivered'), 0)::int AS portions_delivered,
      COUNT(DISTINCT donor_id)::int AS active_donors,
      COUNT(DISTINCT assigned_ngo)::int AS partner_ngos,
      COUNT(DISTINCT assigned_rider)::int AS active_riders
      FROM donations`)
    res.json(rows[0])
  } catch (err) { next(err) }
})

app.get('/api/donations', async (req, res, next) => {
  try {
    const user = await actor(req)
    if (!user) return res.status(401).json({ error: 'Choose a workspace to continue.' })
    const values = []
    let scope = ''
    if (user.role === 'donor') {
      values.push(user.id); scope = `WHERE d.donor_id = $${values.length}`
    } else if (user.role === 'ngo') {
      values.push(user.id); scope = `WHERE (d.assigned_ngo = $${values.length} OR (d.status = 'Pending' AND d.assigned_ngo IS NULL))`
    } else if (user.role === 'rider') {
      values.push(user.id); scope = `WHERE d.assigned_rider = $${values.length}`
    }
    res.json((await pool.query(`${donationSelect} ${scope} ORDER BY d.created_at DESC`, values)).rows)
  } catch (err) { next(err) }
})

app.get('/api/donations/:id', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`${donationSelect} WHERE d.id = $1`, [req.params.id])
    if (!rows[0]) return res.status(404).json({ error: 'Donation not found' })
    const user = await actor(req)
    const donation = rows[0]
    const canView = user && (user.role === 'admin' ||
      (user.role === 'donor' && donation.donor_id === user.id) ||
      (user.role === 'ngo' && (donation.assigned_ngo === user.id || (donation.status === 'Pending' && !donation.assigned_ngo))) ||
      (user.role === 'rider' && donation.assigned_rider === user.id))
    if (!canView) return res.status(403).json({ error: 'This offer is outside your workspace.' })
    res.json(rows[0])
  } catch (err) { next(err) }
})

app.post('/api/donations', async (req, res, next) => {
  const { food_name, quantity, prepared_time } = req.body
  if (typeof food_name !== 'string' || !food_name.trim() || !Number.isInteger(Number(quantity)) || Number(quantity) < 1 || !prepared_time)
    return res.status(400).json({ error: 'Food name, positive quantity, and prepared time are required.' })
  try {
    const user = await actor(req)
    if (!user || !['donor', 'admin'].includes(user.role)) return res.status(403).json({ error: 'A donor account is required to post food.' })
    const { rows } = await pool.query(`INSERT INTO donations (donor_id, food_name, quantity, prepared_time)
      VALUES ($1, $2, $3, $4) RETURNING *`,
    [user.role === 'donor' ? user.id : Number(req.body.donor_id) || null, food_name.trim(), Number(quantity), prepared_time])
    res.status(201).json(rows[0])
  } catch (err) { next(err) }
})

app.put('/api/donations/:id', async (req, res, next) => {
  const { food_name, quantity, prepared_time, status, assigned_rider, assigned_ngo } = req.body
  if (status && !statuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' })
  if (quantity != null && (!Number.isInteger(Number(quantity)) || Number(quantity) < 1)) return res.status(400).json({ error: 'Quantity must be a positive whole number.' })
  try {
    const user = await actor(req)
    const current = (await pool.query('SELECT * FROM donations WHERE id = $1', [req.params.id])).rows[0]
    if (!current) return res.status(404).json({ error: 'Donation not found.' })
    if (!user || !(user.role === 'admin' || (user.role === 'donor' && current.donor_id === user.id)))
      return res.status(403).json({ error: 'You can only edit your own donations.' })
    const nextStatus = user.role === 'admin' ? (status || current.status) : current.status
    const nextRider = user.role === 'admin' ? (assigned_rider || null) : current.assigned_rider
    const nextNgo = user.role === 'admin' ? (assigned_ngo || null) : current.assigned_ngo
    const { rows } = await pool.query(`UPDATE donations SET
      food_name = COALESCE($1, food_name), quantity = COALESCE($2, quantity),
      prepared_time = COALESCE($3, prepared_time), status = COALESCE($4, status),
      assigned_rider = $5, assigned_ngo = $6
      WHERE id = $7 RETURNING *`,
    [food_name?.trim() || null, quantity == null ? null : Number(quantity), prepared_time || null,
      nextStatus, nextRider, nextNgo, req.params.id])
    res.json(rows[0])
  } catch (err) { next(err) }
})

app.patch('/api/donations/:id/status', async (req, res, next) => {
  const { status, assigned_ngo, assigned_rider } = req.body
  if (!statuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' })
  try {
    const user = await actor(req)
    const current = (await pool.query('SELECT * FROM donations WHERE id = $1', [req.params.id])).rows[0]
    if (!current) return res.status(404).json({ error: 'Donation not found.' })
    let update = false
    if (user?.role === 'admin') update = true
    if (user?.role === 'ngo' && status === 'Matched' && current.status === 'Pending' && !current.assigned_ngo) {
      req.body.assigned_ngo = user.id; update = true
    }
    if (user?.role === 'rider' && current.assigned_rider === user.id &&
      ((current.status === 'Matched' && status === 'Picked Up') || (current.status === 'Picked Up' && status === 'Delivered'))) update = true
    if (!update) return res.status(403).json({ error: 'This account cannot make that delivery update.' })
    const riderId = assigned_rider == null ? current.assigned_rider : Number(assigned_rider)
    const ngoId = req.body.assigned_ngo == null ? current.assigned_ngo : Number(req.body.assigned_ngo)
    if (riderId && !(await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'rider'", [riderId])).rows[0])
      return res.status(400).json({ error: 'Choose a valid rider account.' })
    if (ngoId && !(await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'ngo'", [ngoId])).rows[0])
      return res.status(400).json({ error: 'Choose a valid NGO account.' })
    const { rows } = await pool.query(`UPDATE donations SET status = $1, assigned_ngo = $2,
      assigned_rider = $3 WHERE id = $4 RETURNING *`, [status, ngoId, riderId, req.params.id])
    res.json(rows[0])
  } catch (err) { next(err) }
})

app.delete('/api/donations/:id', async (req, res, next) => {
  try {
    const user = await actor(req)
    const { rows } = await pool.query('SELECT donor_id FROM donations WHERE id = $1', [req.params.id])
    if (!rows[0]) return res.status(404).json({ error: 'Donation not found.' })
    if (!user || !(user.role === 'admin' || (user.role === 'donor' && rows[0].donor_id === user.id)))
      return res.status(403).json({ error: 'You can only delete your own donations.' })
    await pool.query('DELETE FROM donations WHERE id = $1', [req.params.id])
    res.json({ message: 'Donation deleted', id: Number(req.params.id) })
  } catch (err) { next(err) }
})

app.use((err, _req, res, _next) => {
  console.error(err)
  if (err.code === 'ECONNREFUSED') return res.status(503).json({ error: 'Database unavailable. Start the Foodloop PostgreSQL service and try again.' })
  res.status(['23503', '23514', '22P02'].includes(err.code) ? 400 : 500)
    .json({ error: err.code === '23503' ? 'Referenced user does not exist.' : 'Request failed.' })
})

if (require.main === module) app.listen(PORT, () => console.log(`Foodloop API running at http://localhost:${PORT}`))
module.exports = app
