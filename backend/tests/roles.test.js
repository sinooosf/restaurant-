import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findStaff, roleGuard } from '../src/staff.js'
import { resetDatabase, startServer } from './helpers.js'

const run = async (role, method, path, body, rows = [{}]) => {
  let allowed = false
  const res = { status: () => ({ json: () => {} }) }
  await roleGuard({ query: async () => ({ rows }) })({ staff: { role }, method, path, body }, res, () => { allowed = true })
  return allowed
}

test('demo accounts sign in with their own email and password only', () => {
  assert.deepEqual(findStaff('Cook@redcat.com:cook123'), { role: 'cook', name: 'Cook' })
  assert.equal(findStaff('owner@redcat.com:cook123'), null)
  assert.equal(findStaff('owner123'), null)
})

test('each role is limited to its own work', async () => {
  assert.equal(await run('owner', 'PUT', '/settings'), true)
  assert.equal(await run('manager', 'PUT', '/Settings/'), false)
  assert.equal(await run('manager', 'POST', '/menu-items'), true)
  assert.equal(await run('cook', 'GET', '/orders'), true)
  assert.equal(await run('cook', 'GET', '/overview'), false)
  assert.equal(await run('cook', 'PATCH', '/orders/5/status', { status: 'ready' }), true)
  assert.equal(await run('cook', 'PATCH', '/orders/5/status', { status: 'cancelled' }), false)
  assert.equal(await run('waiter', 'POST', '/orders'), true)
  assert.equal(await run('waiter', 'DELETE', '/tables/2'), false)
  assert.equal(await run('cashier', 'GET', '/reports'), true)
  assert.equal(await run('delivery', 'PATCH', '/orders/5/status', { status: 'completed' }), true)
  assert.equal(await run('delivery', 'GET', '/orders/5', undefined, []), false)
})

test('a manager hires and removes waiters; others cannot', async (t) => {
  if (!process.env.TEST_DATABASE_URL) return t.skip('no test database')
  await resetDatabase()
  const app = await startServer()
  t.after(() => app.stop())
  const as = (credential, method, path, body) => fetch(`${app.base}/admin${path}`, {
    method,
    headers: { 'x-admin-password': credential, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  const boss = 'manager@redcat.com:manager123'
  const hire = { name: 'Sam', email: 'sam@redcat.com', role: 'waiter', password: 'sam123' }

  assert.equal((await as(boss, 'POST', '/staff', { ...hire, role: 'manager' })).status, 400)
  assert.equal((await as('cook@redcat.com:cook123', 'POST', '/staff', hire)).status, 403)
  const made = await as(boss, 'POST', '/staff', hire)
  assert.equal(made.status, 201)
  const { id } = await made.json()
  assert.equal((await as(boss, 'POST', '/staff', hire)).status, 409)
  assert.equal((await as('sam@redcat.com:sam123', 'GET', '/orders')).status, 200)
  assert.equal((await as('sam@redcat.com:sam123', 'GET', '/staff')).status, 403)
  assert.equal((await as('lamin@redcat.com:lamin123', 'GET', '/orders')).status, 200)
  const names = await (await fetch(`${app.base}/admin/staff-names?role=waiter`)).json()
  assert.ok(names.some((n) => n.name === 'Sam' && !n.email))
  assert.equal((await as(boss, 'DELETE', `/staff/${id}`)).status, 200)
  assert.equal((await as('sam@redcat.com:sam123', 'GET', '/orders')).status, 401)
})
