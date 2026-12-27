// DEMO staff accounts: email "<name>@redcat.com", password "<name>123".
// Anyone who knows the pattern can sign in, so set DEMO_STAFF=off before a
// real restaurant uses this.
import { DELIVERY_TABLE_ID } from './links.js'

const PEOPLE = [
  ['owner', 'owner', 'Owner'],
  ['manager', 'manager', 'Manager'],
  ['cook', 'cook', 'Cook'],
  ['cashier', 'cashier', 'Cashier'],
  ['yassin', 'delivery', 'Yassin'],
  ['ahmed', 'delivery', 'Ahmed'],
  ['lamin', 'waiter', 'Lamin'],
  ['lamis', 'waiter', 'Lamis'],
  ['yousef', 'waiter', 'Yousef'],
]

export function findStaff(credential) {
  if (process.env.DEMO_STAFF === 'off' || typeof credential !== 'string') return null
  const at = credential.indexOf(':')
  if (at < 0) return null
  const email = credential.slice(0, at).trim().toLowerCase()
  const password = credential.slice(at + 1)
  const found = PEOPLE.find(([id]) => email === `${id}@redcat.com` && password === `${id}123`)
  return found ? { role: found[1], name: found[2] } : null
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
