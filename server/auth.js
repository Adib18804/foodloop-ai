const crypto = require('node:crypto')
const { promisify } = require('node:util')

const scrypt = promisify(crypto.scrypt)
const TOKEN_BYTES = 32

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const key = await scrypt(password, salt, 64)
  return `scrypt$${salt}$${key.toString('hex')}`
}

async function verifyPassword(password, stored) {
  if (typeof stored !== 'string') return false
  const [scheme, salt, hash] = stored.split('$')
  if (scheme !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'hex')
  const actual = await scrypt(password, salt, expected.length)
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
}

function createSessionToken() { return crypto.randomBytes(TOKEN_BYTES).toString('base64url') }
function hashSessionToken(token) { return crypto.createHash('sha256').update(token).digest('hex') }

module.exports = { hashPassword, verifyPassword, createSessionToken, hashSessionToken }
