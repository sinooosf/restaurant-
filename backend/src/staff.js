// Staff sign-in. Two kinds of account:
//  - DEMO owner, manager, cook and cashier: "<name>@redcat.com" / "<name>123".
//  - Waiters and delivery people: rows in staff_accounts, added and removed by
//    the owner or manager. A few demo ones are seeded to start with.
// Anyone who knows the demo pattern can sign in, so set DEMO_STAFF=off before a
// real restaurant uses this (accounts hired from the dashboard keep working).
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { DELIVERY_TABLE_ID } from './links.js'

export const HIRABLE = ['waiter', 'delivery']
export const RESERVED_EMAILS = ['owner', 'manager', 'cook', 'cashier'].map((id) => `${id}@redcat.com`)
export const DEMO_HIRES = [
  ['yassin', 'delivery', 'Yassin'],
  ['ahmed', 'delivery', 'Ahmed'],
  ['lamin', 'waiter', 'Lamin'],
  ['lamis', 'waiter', 'Lamis'],
  ['yousef', 'waiter', 'Yousef'],
]
const demoOff = () => process.env.DEMO_STAFF === 'off'

function split(credential) {
  if (typeof credential !== 'string' || credential.includes('\u0000')) return null
  const at = credential.indexOf(':')
  if (at < 0) return null
  return [credential.slice(0, at).trim().toLowerCase(), credential.slice(at + 1)]
}

export function findStaff(credential) {
  const [email, password] = split(credential) || []
  if (demoOff() || !email) return null
  const id = RESERVED_EMAILS.includes(email) && email.split('@')[0]
  return id && password === `${id}123` ? { role: id, name: id[0].toUpperCase() + id.slice(1) } : null
}

const derive = promisify(scrypt)

export async function hashPassword(password) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await derive(password, salt, 32)).toString('hex')}`
}

// Every admin request re-checks the password, so remember the ones already
// verified instead of running the slow hash every few seconds.
const verified = new Map()

async function samePasswordHash(password, stored) {
  const quick = createHash('sha256').update(password).digest('hex')
  if (verified.get(stored) === quick) return true
  const [salt, hash] = stored.split(':')
  const ok = timingSafeEqual(await derive(password, Buffer.from(salt, 'hex'), 32), Buffer.from(hash, 'hex'))
  if (ok) {
    if (verified.size > 500) verified.clear()
    verified.set(stored, quick)
  }
  return ok
}

export async function findHired(pool, credential) {
  const [email, password] = split(credential) || []
  if (!email || email.length > 120 || !password || password.length > 100) return null
  const { rows } = await pool.query('SELECT * FROM staff_accounts WHERE email = $1', [email])
  const row = rows[0]
  if (!row || (row.demo && demoOff()) || !(await samePasswordHash(password, row.password_hash))) return null
  return { role: row.role, name: row.name, email: row.email }
}

// What each role may call under /api/admin. The owner may do everything, the
// manager everything except change the settings, the others only what is listed.
const ORDERS = ['GET /orders', 'GET /orders/:id', 'PATCH /orders/:id/status']
const TAKE_ORDERS = ['POST /orders', 'GET /menu-items', 'GET /categories', 'GET /tables']
const ALLOWED = {
  cook: ORDERS,
  delivery: ORDERS,
  waiter: [...ORDERS, ...TAKE_ORDERS, 'PATCH /orders/:id/move', 'POST /orders/merge', 'PATCH /tables/:id',
    'GET /waiter-calls', 'PATCH /waiter-calls/:id/resolve'],
  cashier: [...ORDERS, ...TAKE_ORDERS, 'GET /overview', 'GET /reports'],
}
const STATUSES = {
  cook: ['preparing', 'almost', 'ready'],
  cashier: ['completed', 'cancelled'],
  delivery: ['completed'],
}

const shape = (path) => path.toLowerCase().replace(/\/+$/, '')
  .replace(/^\/(orders|tables|waiter-calls)\/(?!merge$)[^/]+/, '/$1/:id')

export function roleGuard(pool) {
  return async (req, res, next) => {
    const { role } = req.staff
    if (role === 'owner') return next()
    const path = shape(req.path)
    const call = `${req.method} ${path}`
    const common = path === '/summary' || path.startsWith('/push/')
    const ok = role === 'manager' ? call !== 'PUT /settings' : common || ALLOWED[role]?.includes(call)
    const statusOk = call !== 'PATCH /orders/:id/status' || !STATUSES[role] || STATUSES[role].includes(req.body?.status)
    const deny = () => res.status(403).json({ error: 'Your role cannot do this.' })
    if (!ok || !statusOk) return deny()
    // A delivery person only ever touches delivery orders.
    const id = /^\/orders\/([1-9]\d{0,8})(\/|$)/i.exec(req.path)?.[1]
    if (role === 'delivery' && path.startsWith('/orders/:id')) {
      try {
        const found = id && await pool.query('SELECT 1 FROM orders WHERE id = $1 AND table_id = $2', [id, DELIVERY_TABLE_ID])
        if (!found?.rows.length) return deny()
      } catch (err) {
        return next(err)
      }
    }
    next()
  }
}
