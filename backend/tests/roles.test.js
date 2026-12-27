import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findStaff, roleGuard } from '../src/staff.js'

const run = async (role, method, path, body, rows = [{}]) => {
  let allowed = false
  const res = { status: () => ({ json: () => {} }) }
  await roleGuard({ query: async () => ({ rows }) })({ staff: { role }, method, path, body }, res, () => { allowed = true })
  return allowed
}

test('demo accounts sign in with their own email and password only', () => {
  assert.deepEqual(findStaff('Yassin@redcat.com:yassin123'), { role: 'delivery', name: 'Yassin' })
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
