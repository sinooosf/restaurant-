import express, { Router } from 'express'
import { pool } from '../db.js'
import { requireAdmin, checkAdminPassword, sendAuthError } from '../middleware/auth.js'
import { DELIVERY_TABLE_ID, HOME_TABLE_ID } from '../links.js'
import { TZ, dayStartSql, TABLE_ORDER_SQL } from '../time.js'
import { daysBetween, resolveRange } from '../reportRange.js'
import { placeOrder } from '../placeOrder.js'
import { getVapid } from '../push.js'
import { roleGuard, hashPassword, HIRABLE, RESERVED_EMAILS } from '../staff.js'
import { getSettings, saveSettings } from '../siteSettings.js'
import { MAX_DISH_NOTE, checkDish, cleanNote, isInt, isText, normalizeTableId, numericId, safeTextId } from '../validate.js'
import {
  serializeCategory,
  serializeMenuItem,
  serializeTable,
  serializeFaq,
  serializeOrder,
} from '../serialize.js'

const router = Router()

// POST /api/admin/login — not itself the security boundary (every other
// admin route re-checks the password on every request via requireAdmin).
// This endpoint just lets the dashboard show "wrong password" immediately
// at login time, instead of only failing later on the first real request.
router.post('/login', async (req, res, next) => {
  try {
    const { password } = req.body || {}
    const problem = await checkAdminPassword(req, password)
    if (problem) return sendAuthError(res, problem)
    res.json({ ok: true, ...req.staff })
  } catch (err) {
    next(err)
  }
})

// Names only, for the "Who are you?" buttons on the login page.
router.get('/staff-names', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name FROM staff_accounts WHERE role = $1 AND NOT (demo AND $2) ORDER BY id',
      [String(req.query.role), process.env.DEMO_STAFF === 'off'],
    )
    res.json(result.rows)
  } catch (err) {
    next(err)
  }
})

router.use(requireAdmin)
router.use(roleGuard(pool))

// Every :id in a URL is checked for NUL bytes / absurd length first.
router.param('id', safeTextId)

// ---------------------------------------------------------------------
// Categories (read-only list, used to populate the "category" dropdown
// when adding/editing a menu item in the dashboard)
// ---------------------------------------------------------------------
router.get('/categories', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM categories ORDER BY sort_order ASC')
    res.json(result.rows.map(serializeCategory))
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------
// Pictures uploaded from the dashboard
//
// The browser sends the raw picture bytes (Content-Type: image/jpeg, ...).
// We check the real file signature (not just the label), limit the size, and
// store it in the database. The dish then points to it as "/uploads/<id>".
// SVG is refused on purpose: an SVG can carry scripts.
// ---------------------------------------------------------------------
const PICTURE_TYPES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  'image/webp': (b) => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  'image/gif': (b) => b.toString('ascii', 0, 4) === 'GIF8',
}

router.post(
  '/uploads',
  express.raw({ type: Object.keys(PICTURE_TYPES), limit: '4mb' }),
  async (req, res, next) => {
    try {
      const mime = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
      const body = req.body

      if (!PICTURE_TYPES[mime] || !Buffer.isBuffer(body) || body.length < 12) {
        return res.status(400).json({ error: 'Send a JPG, PNG, WebP or GIF picture.' })
      }
      if (!PICTURE_TYPES[mime](body)) {
        return res.status(400).json({ error: 'That file is not a real picture of the type it claims.' })
      }

      const result = await pool.query(
        'INSERT INTO uploads (mime, data, size) VALUES ($1, $2, $3) RETURNING id',
        [mime, body, body.length],
      )
      res.status(201).json({ image: `/uploads/${result.rows[0].id}` })
    } catch (err) {
      next(err)
    }
  },
)

// Deletes an uploaded picture once no dish or category uses it any more.
async function dropUnusedUpload(imagePath) {
  const match = /^\/uploads\/([1-9]\d{0,8})$/.exec(imagePath || '')
  if (!match) return
  await pool.query(
    `DELETE FROM uploads WHERE id = $1
       AND NOT EXISTS (SELECT 1 FROM menu_items WHERE image = $2)
       AND NOT EXISTS (SELECT 1 FROM categories WHERE image = $2)
       AND NOT EXISTS (SELECT 1 FROM app_settings WHERE key = 'site_logo' AND value = $2)`,
    [match[1], imagePath],
  )
}

// Where a category sits in the customer's menu: 'first' | 'last', or one step
// 'up' | 'down'. Rewrites sort_order 0..n-1 so there are never ties.
const CATEGORY_POSITIONS = ['first', 'last', 'up', 'down']

async function writeCategoryOrder(db, ids) {
  await db.query(
    `UPDATE categories c SET sort_order = x.n - 1
       FROM unnest($1::text[]) WITH ORDINALITY AS x(id, n)
      WHERE c.id = x.id`,
    [ids],
  )
}

async function categoryIdsInOrder(db) {
  const { rows } = await db.query('SELECT id FROM categories ORDER BY sort_order ASC, id ASC')
  return rows.map((r) => r.id)
}

async function moveCategory(db, id, position) {
  const ids = await categoryIdsInOrder(db)
  const from = ids.indexOf(id)
  if (from === -1) return false

  let to = from
  if (position === 'first') to = 0
  else if (position === 'last') to = ids.length - 1
  else if (position === 'up') to = Math.max(0, from - 1)
  else if (position === 'down') to = Math.min(ids.length - 1, from + 1)

  ids.splice(from, 1)
  ids.splice(to, 0, id)
  await writeCategoryOrder(db, ids)
  return true
}

const checkCategoryText = (body) => {
  const { name, image, description, position } = body
  if (name !== undefined && !isText(name, 80)) return 'The name must be 1–80 characters.'
  if (image !== undefined && !isText(image, 500)) return 'The picture is not valid.'
  if (description !== undefined && (typeof description !== 'string' || description.length > 200 || description.includes('\u0000'))) {
    return 'The description must be text of at most 200 characters.'
  }
  if (position !== undefined && !CATEGORY_POSITIONS.includes(position)) return 'position must be first, last, up or down.'
  return null
}

router.post('/categories', async (req, res, next) => {
  const client = await pool.connect()
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const { id, name, image, description, position } = body
    if (!isText(name, 80) || (id !== undefined && !isText(id, 80))) {
      return res.status(400).json({ error: 'A category needs a name (up to 80 characters).' })
    }
    const problem = checkCategoryText(body)
    if (problem) return res.status(400).json({ error: problem })

    let slug = String(id || name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
    if (!slug) {
      // A name with no latin letters (e.g. Arabic): give it a generated id.
      if (!/[\p{L}\p{N}]/u.test(String(name))) return res.status(400).json({ error: 'A category needs a name.' })
      slug = `category-${Math.random().toString(16).slice(2, 8)}`
    }

    await client.query('BEGIN')
    const next_sort = await client.query('SELECT COALESCE(MAX(sort_order), -1) + 1 AS n FROM categories')
    const result = await client.query(
      `INSERT INTO categories (id, name, image, description, sort_order)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [slug, name.trim(), image || '/logo.png', description?.trim() || '', next_sort.rows[0].n],
    )
    if (position === 'first') await moveCategory(client, slug, 'first')
    const fresh = await client.query('SELECT * FROM categories WHERE id = $1', [slug])
    await client.query('COMMIT')
    res.status(201).json(serializeCategory(fresh.rows[0]))
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (err.code === '23505') return res.status(409).json({ error: 'That category already exists.' })
    next(err)
  } finally {
    client.release()
  }
})

// Edit a category: any of name, image, description, and its position in the
// menu ('first' | 'last' | 'up' | 'down'). Only what is sent changes.
router.put('/categories/:id', async (req, res, next) => {
  const client = await pool.connect()
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const problem = checkCategoryText(body)
    if (problem) return res.status(400).json({ error: problem })
    const { name, image, description, position } = body

    await client.query('BEGIN')
    const before = await client.query('SELECT * FROM categories WHERE id = $1 FOR UPDATE', [req.params.id])
    if (before.rows.length === 0) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(404).json({ error: 'Category not found.' })
    }

    await client.query(
      `UPDATE categories SET
         name        = COALESCE($1, name),
         image       = COALESCE($2, image),
         description = COALESCE($3, description)
       WHERE id = $4`,
      [name === undefined ? null : name.trim(), image ?? null, description === undefined ? null : description.trim(), req.params.id],
    )
    if (position !== undefined) await moveCategory(client, req.params.id, position)

    const fresh = await client.query('SELECT * FROM categories WHERE id = $1', [req.params.id])
    await client.query('COMMIT')

    // The old uploaded picture (if any) is no longer used: free the space.
    if (image !== undefined && before.rows[0].image !== fresh.rows[0].image) {
      await dropUnusedUpload(before.rows[0].image).catch(() => {})
    }
    res.json(serializeCategory(fresh.rows[0]))
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

// A category that still has dishes is only deleted when the dashboard asks
// for it explicitly with ?withDishes=true — the dishes are removed with it.
// Past orders are not affected (order lines keep their own name and price).
router.delete('/categories/:id', async (req, res, next) => {
  const withDishes = req.query.withDishes === 'true'
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const dishes = await client.query('SELECT image FROM menu_items WHERE category_id = $1', [req.params.id])
    if (dishes.rows.length > 0 && !withDishes) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'This category still has dishes. Confirm to delete it together with its dishes.' })
    }

    // The menu_items rows go with the category (ON DELETE CASCADE).
    const result = await client.query('DELETE FROM categories WHERE id = $1 RETURNING id, image', [req.params.id])
    if (result.rows.length === 0) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(404).json({ error: 'Category not found.' })
    }
    // Close the gap in the order (0..n-1).
    await writeCategoryOrder(client, await categoryIdsInOrder(client))
    await client.query('COMMIT')

    // Free the space of the uploaded pictures (category + its dishes) now unused.
    for (const image of [result.rows[0].image, ...dishes.rows.map((d) => d.image)]) {
      await dropUnusedUpload(image).catch(() => {})
    }
    res.json({ ok: true, removedDishes: dishes.rows.length })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

// ---------------------------------------------------------------------
// Menu items
// ---------------------------------------------------------------------
router.get('/menu-items', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM menu_items ORDER BY category_id, sort_order ASC')
    res.json(result.rows.map(serializeMenuItem))
  } catch (err) {
    next(err)
  }
})

router.post('/menu-items', async (req, res, next) => {
  try {
    const { id, categoryId, name, price, image, available, discountPercent, isBest, description } = req.body || {}
    if (id !== undefined && id !== null && !isText(id, 80)) {
      return res.status(400).json({ error: 'The id must be text (or leave it out).' })
    }
    const problem = checkDish(req.body)
    if (problem) return res.status(400).json({ error: problem })

    // No id given (the dashboard form never sends one): make it from the name,
    // e.g. "Spicy Burger" -> "spicy-burger-4f2a". A random tail keeps it unique.
    const slug = String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'dish'
    const newId = id || `${slug}-${Math.random().toString(16).slice(2, 6)}`

    const result = await pool.query(
      `INSERT INTO menu_items (id, category_id, name, price, image, available, discount_percent, is_best, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [newId, categoryId, name, price, image, available ?? true, discountPercent ?? 0, isBest ?? false, cleanNote(description, MAX_DISH_NOTE).value],
    )
    res.status(201).json(serializeMenuItem(result.rows[0]))
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: `An item with id "${String(req.body?.id).slice(0, 60)}" already exists.` })
    if (err.code === '23503') return res.status(400).json({ error: 'That category does not exist.' })
    next(err)
  }
})

router.put('/menu-items/:id', async (req, res, next) => {
  try {
    const { categoryId, name, price, image, available, discountPercent, isBest, description } = req.body || {}
    const problem = checkDish(req.body, { partial: true })
    if (problem) return res.status(400).json({ error: problem })
    const before = await pool.query('SELECT image FROM menu_items WHERE id = $1', [req.params.id])
    const result = await pool.query(
      `UPDATE menu_items SET
         category_id = COALESCE($1, category_id),
         name = COALESCE($2, name),
         price = COALESCE($3, price),
         image = COALESCE($4, image),
         available = COALESCE($5, available),
         discount_percent = COALESCE($6, discount_percent),
         is_best = COALESCE($7, is_best),
         description = COALESCE($9, description)
       WHERE id = $8
       RETURNING *`,
      [categoryId, name, price, image, available, discountPercent, isBest, req.params.id,
        description === undefined || description === null ? null : cleanNote(description, MAX_DISH_NOTE).value],
    )
    if (result.rows.length === 0) return res.status(404).json({ error: 'Menu item not found.' })
    // The old uploaded picture (if any) is no longer used: free the space.
    if (before.rows[0] && before.rows[0].image !== result.rows[0].image) {
      await dropUnusedUpload(before.rows[0].image).catch(() => {})
    }
    res.json(serializeMenuItem(result.rows[0]))
  } catch (err) {
    if (err.code === '23503') return res.status(400).json({ error: 'That category does not exist.' })
    next(err)
  }
})

router.delete('/menu-items/:id', async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM menu_items WHERE id = $1 RETURNING id, image', [req.params.id])
    if (result.rows.length === 0) return res.status(404).json({ error: 'Menu item not found.' })
    await dropUnusedUpload(result.rows[0].image).catch(() => {})
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------
// Tables
//
// A table is "occupied" while it has an order that is preparing, almost
// done or ready (i.e. not yet completed/cancelled by the staff). The staff
// can additionally mark a free table as "cleaning" or "out of service".
// ---------------------------------------------------------------------
const OPEN_STATUSES = ['preparing', 'almost', 'ready']

function tableState(row, hasOrder) {
  if (row.kind !== 'table') return row.kind // 'home' | 'delivery' links
  if (row.status === 'out_of_service') return 'out_of_service'
  if (hasOrder) return 'occupied'
  if (row.status === 'cleaning') return 'cleaning'
  return 'available'
}

router.get('/tables', async (req, res, next) => {
  try {
    const tablesResult = await pool.query(
      `SELECT t.* FROM restaurant_tables t ORDER BY ${TABLE_ORDER_SQL}`,
    )

    // Every order that is still open, newest first (one per table is shown).
    const openResult = await pool.query(
      `SELECT * FROM orders
        WHERE status = ANY($1)
          AND created_at > now() - interval '6 hours'
        ORDER BY created_at DESC`,
      [OPEN_STATUSES],
    )

    const ids = openResult.rows.map((o) => o.id)
    const itemsResult = ids.length
      ? await pool.query('SELECT * FROM order_items WHERE order_id = ANY($1)', [ids])
      : { rows: [] }
    const itemsByOrder = {}
    for (const row of itemsResult.rows) (itemsByOrder[row.order_id] ||= []).push(row)

    const latestByTable = {}
    const openCountByTable = {}
    for (const o of openResult.rows) {
      openCountByTable[o.table_id] = (openCountByTable[o.table_id] || 0) + 1
      if (!latestByTable[o.table_id]) latestByTable[o.table_id] = o
    }

    res.json(
      tablesResult.rows.map((row) => {
        const open = latestByTable[row.id]
        return {
          ...serializeTable(row),
          override: row.status,
          state: tableState(row, Boolean(open)),
          openOrders: openCountByTable[row.id] || 0,
          order: open ? serializeOrder(open, itemsByOrder[open.id] || []) : null,
        }
      }),
    )
  } catch (err) {
    next(err)
  }
})

router.post('/tables', async (req, res, next) => {
  try {
    const { id, label, seats } = req.body || {}
    if ((typeof id !== 'string' && typeof id !== 'number') || (label !== undefined && label !== null && !isText(label, 60))) {
      return res.status(400).json({ error: 'id is required, e.g. "6".' })
    }
    const cleanId = String(id ?? '').trim()
    if (cleanId.length > 40) return res.status(400).json({ error: 'The table ID can be at most 40 characters.' })

    if (!cleanId) return res.status(400).json({ error: 'id is required, e.g. "6".' })
    if (!/^[A-Za-z0-9_-]+$/.test(cleanId)) {
      return res.status(400).json({ error: 'The table ID can only use letters, numbers, - and _.' })
    }
    if (cleanId.toLowerCase() === HOME_TABLE_ID) {
      return res.status(400).json({ error: '"home" is reserved for the ToHomeOrder link.' })
    }
    if (cleanId.toLowerCase() === DELIVERY_TABLE_ID) {
      return res.status(400).json({ error: '"delivery" is reserved for the delivery link.' })
    }

    const seatCount = Math.min(Math.max(Math.trunc(Number(seats)) || 4, 1), 20)

    const result = await pool.query(
      'INSERT INTO restaurant_tables (id, label, seats) VALUES ($1, $2, $3) RETURNING *',
      [cleanId, String(label || '').trim() || `Table ${cleanId}`, seatCount],
    )
    res.status(201).json(serializeTable(result.rows[0]))
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: `Table "${req.body.id}" already exists.` })
    next(err)
  }
})

// Floor-plan position in % (0-100), or null when not sent.
const pct = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, 0), 100) : null)

// Change seats / label, or set the manual status (auto | cleaning | out_of_service).
router.patch('/tables/:id', async (req, res, next) => {
  try {
    const { seats, label, status, posX, posY } = req.body || {}
    if (label !== undefined && label !== null && !isText(label, 60)) {
      return res.status(400).json({ error: 'The label must be 1–60 characters.' })
    }
    if (seats !== undefined && seats !== null && !Number.isFinite(Number(seats))) {
      return res.status(400).json({ error: 'seats must be a number.' })
    }

    if (status !== undefined && !['auto', 'cleaning', 'out_of_service'].includes(status)) {
      return res.status(400).json({ error: 'status must be auto, cleaning or out_of_service.' })
    }

    const seatCount = seats === undefined || seats === null ? null : Math.min(Math.max(Math.trunc(Number(seats)) || 1, 1), 20)

    const result = await pool.query(
      `UPDATE restaurant_tables SET
         seats  = COALESCE($1, seats),
         label  = COALESCE($2, label),
         status = COALESCE($3, status),
         pos_x  = COALESCE($5, pos_x),
         pos_y  = COALESCE($6, pos_y)
       WHERE id = $4 AND kind = 'table'
       RETURNING *`,
      [seatCount, (typeof label === 'string' ? label.trim() : '') || null, status ?? null, req.params.id, pct(posX), pct(posY)],
    )
    if (result.rows.length === 0) return res.status(404).json({ error: 'Table not found.' })
    res.json(serializeTable(result.rows[0]))
  } catch (err) {
    next(err)
  }
})

router.delete('/tables/:id', async (req, res, next) => {
  try {
    if (req.params.id === HOME_TABLE_ID) {
      return res.status(400).json({ error: 'The ToHomeOrder link is built in and cannot be removed.' })
    }
    if (req.params.id === DELIVERY_TABLE_ID) {
      return res.status(400).json({ error: 'The delivery link is built in and cannot be removed.' })
    }

    const busy = await pool.query(
      `SELECT 1 FROM orders WHERE table_id = $1 AND status = ANY($2) AND created_at > now() - interval '6 hours' LIMIT 1`,
      [req.params.id, OPEN_STATUSES],
    )
    if (busy.rows.length > 0) {
      return res.status(409).json({ error: 'This table has an order in progress. Finish or cancel it first.' })
    }

    const result = await pool.query('DELETE FROM restaurant_tables WHERE id = $1 RETURNING id', [req.params.id])
    if (result.rows.length === 0) return res.status(404).json({ error: 'Table not found.' })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------
// Chatbot FAQs
// ---------------------------------------------------------------------
router.get('/chatbot-faqs', async (req, res, next) => {
  try {
    const result = await pool.query('SELECT * FROM chatbot_faqs ORDER BY created_at ASC')
    res.json(result.rows.map(serializeFaq))
  } catch (err) {
    next(err)
  }
})

router.post('/chatbot-faqs', async (req, res, next) => {
  try {
    const { keyword, answer } = req.body || {}
    if (!isText(keyword, 200) || !isText(answer, 2000)) return res.status(400).json({ error: 'keyword and answer are both required.' })
    const result = await pool.query(
      'INSERT INTO chatbot_faqs (keyword, answer) VALUES ($1, $2) RETURNING *',
      [keyword, answer],
    )
    res.status(201).json(serializeFaq(result.rows[0]))
  } catch (err) {
    next(err)
  }
})

router.put('/chatbot-faqs/:id', numericId, async (req, res, next) => {
  try {
    const { keyword, answer } = req.body || {}
    if ((keyword != null && !isText(keyword, 200)) || (answer != null && !isText(answer, 2000))) {
      return res.status(400).json({ error: 'keyword and answer must be text.' })
    }
    const result = await pool.query(
      `UPDATE chatbot_faqs SET keyword = COALESCE($1, keyword), answer = COALESCE($2, answer)
       WHERE id = $3 RETURNING *`,
      [keyword, answer, req.params.id],
    )
    if (result.rows.length === 0) return res.status(404).json({ error: 'FAQ not found.' })
    res.json(serializeFaq(result.rows[0]))
  } catch (err) {
    next(err)
  }
})

router.delete('/chatbot-faqs/:id', numericId, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM chatbot_faqs WHERE id = $1 RETURNING id', [req.params.id])
    if (result.rows.length === 0) return res.status(404).json({ error: 'FAQ not found.' })
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------
// Orders — list, one order, status changes, move and merge
// ---------------------------------------------------------------------
const VALID_STATUSES = ['preparing', 'almost', 'ready', 'completed', 'cancelled']

// range: 'today' | 'yesterday' | 'all'  →  [from, to) as SQL conditions
function rangeCondition(range) {
  if (range === 'all') return { sql: 'TRUE', params: [] }
  const [a, b] = range === 'yesterday' ? [-1, 0] : [0, 1]
  return {
    sql: `created_at >= ${dayStartSql('$1', a)} AND created_at < ${dayStartSql('$1', b)}`,
    params: [TZ],
  }
}

async function attachItems(orderRows) {
  const ids = orderRows.map((o) => o.id)
  const itemsResult = ids.length
    ? await pool.query('SELECT * FROM order_items WHERE order_id = ANY($1) ORDER BY id', [ids])
    : { rows: [] }

  const itemsByOrder = {}
  for (const row of itemsResult.rows) (itemsByOrder[row.order_id] ||= []).push(row)

  return orderRows.map((o) => serializeOrder(o, itemsByOrder[o.id] || []))
}

router.get('/orders', async (req, res, next) => {
  try {
    const range = ['today', 'yesterday', 'all'].includes(req.query.range)
      ? req.query.range
      : req.query.scope === 'all' ? 'all' : 'today'
    const cond = rangeCondition(range)
    if (req.staff.role === 'delivery') {
      cond.params.push(DELIVERY_TABLE_ID)
      cond.sql = `${cond.sql} AND table_id = $${cond.params.length}`
    }

    const ordersResult = await pool.query(
      `SELECT * FROM orders WHERE ${cond.sql} ORDER BY created_at DESC LIMIT 1000`,
      cond.params,
    )

    const countsResult = await pool.query(
      `SELECT status, COUNT(*)::int AS n FROM orders WHERE ${cond.sql} GROUP BY status`,
      cond.params,
    )
    const counts = { preparing: 0, almost: 0, ready: 0, completed: 0, cancelled: 0 }
    for (const row of countsResult.rows) counts[row.status] = row.n

    res.json({ orders: await attachItems(ordersResult.rows), counts })
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------
// "Call waiter" — customers tap a button, the dashboard rings until a staff
// member marks the call as answered.
// ---------------------------------------------------------------------
export async function openWaiterCalls() {
  const result = await pool.query(
    `SELECT w.id, w.table_id, w.created_at, t.label
       FROM waiter_calls w
       LEFT JOIN restaurant_tables t ON t.id = w.table_id
      WHERE w.resolved_at IS NULL AND w.created_at > now() - interval '3 hours'
      ORDER BY w.created_at ASC`,
  )
  return result.rows.map((r) => ({
    id: r.id,
    tableId: r.table_id,
    label: r.label || `Table ${r.table_id}`,
    createdAt: r.created_at,
  }))
}

router.get('/waiter-calls', async (req, res, next) => {
  try {
    res.json(await openWaiterCalls())
  } catch (err) {
    next(err)
  }
})

router.patch('/waiter-calls/:id/resolve', numericId, async (req, res, next) => {
  try {
    const result = await pool.query(
      'UPDATE waiter_calls SET resolved_at = now() WHERE id = $1 AND resolved_at IS NULL RETURNING id',
      [req.params.id],
    )
    // Already answered (e.g. by another staff member) is fine: same end result.
    res.json({ ok: true, alreadyAnswered: result.rows.length === 0 })
  } catch (err) {
    next(err)
  }
})

// Tiny payload polled by the dashboard shell: the red badge next to
// "Orders" in the sidebar and the notification bell.
router.get('/summary', async (req, res, next) => {
  try {
    const { role } = req.staff
    // Delivery staff are only told about delivery orders.
    const only = role === 'delivery' ? [DELIVERY_TABLE_ID] : []
    const onlySql = only.length ? 'AND table_id = $1' : ''
    // The three questions are independent, so ask them at the same time.
    const [pending, count, waiterCalls] = await Promise.all([
      pool.query(
        `SELECT * FROM orders
          WHERE status IN ('preparing', 'almost')
            AND created_at > now() - interval '12 hours' ${onlySql}
          ORDER BY created_at DESC
          LIMIT 8`,
        only,
      ),
      pool.query(
        `SELECT COUNT(*)::int AS n FROM orders
          WHERE status IN ('preparing', 'almost')
            AND created_at > now() - interval '12 hours' ${onlySql}`,
        only,
      ),
      ['owner', 'manager', 'waiter'].includes(role) ? openWaiterCalls() : [],
    ])
    res.json({
      pendingCount: count.rows[0].n,
      pending: await attachItems(pending.rows),
      waiterCalls,
    })
  } catch (err) {
    next(err)
  }
})

// A waiter places an order for a guest who has no phone or no internet:
// { tableId: "3" | "home", items: [{ id, quantity }], note? }. Same rules as a
// customer's order (prices from the server, daily number, closed tables...).
router.post('/orders', async (req, res, next) => {
  try {
    const result = await placeOrder(req.body)
    if (result.error) return res.status(result.status).json({ error: result.error })
    res.status(201).json(result.order)
  } catch (err) {
    next(err)
  }
})

// ---- Settings: name, logo, contact details ----
router.put('/settings', async (req, res, next) => {
  try {
    const before = (await getSettings()).logo
    const problem = await saveSettings(req.body)
    if (problem) return res.status(400).json({ error: problem })
    const after = await getSettings()
    if (before !== after.logo) await dropUnusedUpload(before).catch(() => {})
    res.json(after)
  } catch (err) {
    next(err)
  }
})

// ---- Waiters and delivery people (owner and manager only, see roleGuard) ----
router.get('/staff', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role FROM staff_accounts WHERE NOT (demo AND $1) ORDER BY role, id',
      [process.env.DEMO_STAFF === 'off'],
    )
    res.json(result.rows)
  } catch (err) {
    next(err)
  }
})

router.post('/staff', async (req, res, next) => {
  try {
    const { name, role, password } = req.body || {}
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!isText(name, 40)) return res.status(400).json({ error: 'Enter a name.' })
    if (!HIRABLE.includes(role)) return res.status(400).json({ error: 'Only waiters and delivery people can be added.' })
    if (email.length > 120 || !/^[^\s:@\u0000]+@[^\s:@\u0000]+\.[^\s:@\u0000]+$/.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email.' })
    }
    if (!isText(password, 100) || password.length < 6) {
      return res.status(400).json({ error: 'The password needs at least 6 characters.' })
    }
    if (RESERVED_EMAILS.includes(email)) return res.status(409).json({ error: 'That email is already used.' })
    const result = await pool.query(
      `INSERT INTO staff_accounts (name, email, role, password_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role`,
      [name.trim(), email, role, await hashPassword(password)],
    )
    if (!result.rows.length) return res.status(409).json({ error: 'That email is already used.' })
    res.status(201).json(result.rows[0])
  } catch (err) {
    next(err)
  }
})

router.delete('/staff/:id', numericId, async (req, res, next) => {
  try {
    const result = await pool.query('DELETE FROM staff_accounts WHERE id = $1 RETURNING email', [req.params.id])
    if (!result.rows.length) return res.status(404).json({ error: 'Not found.' })
    // Their phone must stop getting order alerts too.
    await pool.query('DELETE FROM push_subscriptions WHERE staff_email = $1', [result.rows[0].email])
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

// ---- Alerts when the dashboard is closed (Web Push) ----
router.get('/push/key', async (req, res, next) => {
  try {
    res.json({ publicKey: (await getVapid()).publicKey })
  } catch (err) {
    next(err)
  }
})

router.post('/push/subscribe', async (req, res, next) => {
  try {
    const { endpoint, keys } = req.body || {}
    if (typeof endpoint !== 'string' || !/^https:\/\//.test(endpoint) || endpoint.length > 1000
      || typeof keys?.p256dh !== 'string' || typeof keys?.auth !== 'string'
      || keys.p256dh.length > 200 || keys.auth.length > 100) {
      return res.status(400).json({ error: 'Invalid push subscription.' })
    }
    await pool.query(
      `INSERT INTO push_subscriptions (endpoint, p256dh, auth, role, staff_email) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, role = EXCLUDED.role, staff_email = EXCLUDED.staff_email`,
      [endpoint, keys.p256dh, keys.auth, req.staff.role, req.staff.email || null],
    )
    res.status(201).json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.post('/push/unsubscribe', async (req, res, next) => {
  try {
    if (typeof req.body?.endpoint === 'string') {
      await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [req.body.endpoint])
    }
    res.json({ ok: true })
  } catch (err) {
    next(err)
  }
})

router.get('/orders/:id', numericId, async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) return res.status(404).json({ error: 'Order not found.' })
    const result = await pool.query('SELECT * FROM orders WHERE id = $1', [req.params.id])
    if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found.' })
    res.json((await attachItems(result.rows))[0])
  } catch (err) {
    next(err)
  }
})

router.patch('/orders/:id/status', numericId, async (req, res, next) => {
  try {
    const status = req.body?.status
    if (typeof status !== 'string' || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` })
    }
    const result = await pool.query(
      'UPDATE orders SET status = $1, updated_at = now() WHERE id = $2 RETURNING *',
      [status, req.params.id],
    )
    if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found.' })
    res.json((await attachItems(result.rows))[0])
  } catch (err) {
    next(err)
  }
})

// Move an order to another (free) table.
// The target table's row is locked while we check and move, so two staff
// members cannot both send an order to the same free table at the same time.
router.patch('/orders/:id/move', numericId, async (req, res, next) => {
  const tableId = normalizeTableId(req.body?.tableId)
  if (tableId === null) return res.status(404).json({ error: 'That table does not exist.' })

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const target = await client.query(
      `SELECT * FROM restaurant_tables WHERE id = $1 AND kind = 'table' FOR UPDATE`,
      [tableId],
    )
    if (target.rows.length === 0) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(404).json({ error: 'That table does not exist.' })
    }
    if (target.rows[0].status === 'out_of_service') {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'That table is out of service.' })
    }

    const orderResult = await client.query('SELECT * FROM orders WHERE id = $1 FOR UPDATE', [req.params.id])
    const order = orderResult.rows[0]
    if (!order) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(404).json({ error: 'Order not found.' })
    }
    if (order.table_id === DELIVERY_TABLE_ID) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'A delivery order cannot be moved to a table.' })
    }
    if (!OPEN_STATUSES.includes(order.status)) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'Only an order in progress can be moved.' })
    }

    const busy = await client.query(
      `SELECT 1 FROM orders WHERE table_id = $1 AND status = ANY($2)
          AND created_at > now() - interval '6 hours' AND id <> $3 LIMIT 1`,
      [tableId, OPEN_STATUSES, order.id],
    )
    if (busy.rows.length > 0) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'That table already has an order. Use "Merge Tables" instead.' })
    }

    const updated = await client.query(
      'UPDATE orders SET table_id = $1, updated_at = now() WHERE id = $2 RETURNING *',
      [tableId, order.id],
    )
    const items = await client.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [order.id])
    await client.query('COMMIT')
    res.json(serializeOrder(updated.rows[0], items.rows))
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

// Merge two open orders into one: every dish of `fromOrderId` goes into
// `intoOrderId`, and the emptied order is removed.
router.post('/orders/merge', async (req, res, next) => {
  const fromId = Number(req.body?.fromOrderId)
  const intoId = Number(req.body?.intoOrderId)

  if (!Number.isInteger(fromId) || !Number.isInteger(intoId) || fromId === intoId) {
    return res.status(400).json({ error: 'Pick two different orders to merge.' })
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    const locked = await client.query(
      'SELECT * FROM orders WHERE id = ANY($1) ORDER BY id FOR UPDATE',
      [[fromId, intoId]],
    )
    const from = locked.rows.find((o) => o.id === fromId)
    const into = locked.rows.find((o) => o.id === intoId)

    if (!from || !into) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(404).json({ error: 'Order not found.' })
    }
    if (from.table_id === DELIVERY_TABLE_ID || into.table_id === DELIVERY_TABLE_ID) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'Delivery orders cannot be merged: each one has its own address.' })
    }
    if (!OPEN_STATUSES.includes(from.status) || !OPEN_STATUSES.includes(into.status)) {
      await client.query('ROLLBACK').catch(() => {})
      return res.status(409).json({ error: 'Only orders in progress can be merged.' })
    }

    const lines = await client.query('SELECT * FROM order_items WHERE order_id = $1', [fromId])
    for (const line of lines.rows) {
      const same = await client.query(
        'SELECT id FROM order_items WHERE order_id = $1 AND item_id = $2 AND unit_price = $3',
        [intoId, line.item_id, line.unit_price],
      )
      if (same.rows.length > 0) {
        await client.query('UPDATE order_items SET quantity = quantity + $1 WHERE id = $2', [line.quantity, same.rows[0].id])
      } else {
        await client.query(
          'INSERT INTO order_items (order_id, item_id, name, quantity, unit_price) VALUES ($1,$2,$3,$4,$5)',
          [intoId, line.item_id, line.name, line.quantity, line.unit_price],
        )
      }
    }

    await client.query('DELETE FROM orders WHERE id = $1', [fromId])
    await client.query(
      `UPDATE orders
          SET total = (SELECT COALESCE(SUM(quantity * unit_price), 0) FROM order_items WHERE order_id = $1),
              updated_at = now()
        WHERE id = $1`,
      [intoId],
    )

    const merged = await client.query('SELECT * FROM orders WHERE id = $1', [intoId])
    const mergedItems = await client.query('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [intoId])
    await client.query('COMMIT')
    res.json(serializeOrder(merged.rows[0], mergedItems.rows))
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

// ---------------------------------------------------------------------
// Overview — everything the Overview page and the assistant need, in one
// request. Always computed live from the orders themselves (no counters to
// reset), in the restaurant's own time zone.
//
// range = 'today' (default) or 'yesterday'. Every number is compared with
// the day before it.
// ---------------------------------------------------------------------
function emptyHours() {
  return Array.from({ length: 24 }, (_, hour) => ({ hour, orders: 0, revenue: 0 }))
}

router.get('/overview', async (req, res, next) => {
  try {
    const range = req.query.range === 'yesterday' ? 'yesterday' : 'today'
    const offset = range === 'yesterday' ? -1 : 0

    const bounds = await pool.query(
      `SELECT ${dayStartSql('$1', offset)}     AS start,
              ${dayStartSql('$1', offset + 1)} AS "end",
              ${dayStartSql('$1', offset - 1)} AS prev_start,
              EXTRACT(HOUR FROM now() AT TIME ZONE $1)::int AS now_hour`,
      [TZ],
    )
    const { start, end, prev_start: prevStart, now_hour: nowHour } = bounds.rows[0]

    async function totals(from, to) {
      const r = await pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE status <> 'cancelled')::int                       AS orders,
           COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'), 0)::int        AS revenue,
           COUNT(*) FILTER (WHERE status IN ('preparing', 'almost'))::int           AS pending,
           COUNT(*) FILTER (WHERE status IN ('ready', 'completed'))::int            AS completed,
           COUNT(*) FILTER (WHERE status = 'cancelled')::int                        AS cancelled
         FROM orders WHERE created_at >= $1 AND created_at < $2`,
        [from, to],
      )
      const row = r.rows[0]
      return { ...row, avg: row.orders ? Math.round(row.revenue / row.orders) : 0 }
    }

    async function hourly(from, to) {
      const r = await pool.query(
        `SELECT EXTRACT(HOUR FROM created_at AT TIME ZONE $3)::int AS hour,
                COUNT(*)::int AS orders,
                COALESCE(SUM(total), 0)::int AS revenue
           FROM orders
          WHERE created_at >= $1 AND created_at < $2 AND status <> 'cancelled'
          GROUP BY hour`,
        [from, to, TZ],
      )
      const hours = emptyHours()
      for (const row of r.rows) hours[row.hour] = row
      return hours
    }

    // How many orders came from a table, from home and for delivery, and how
    // many dishes were sold.
    const mix = await pool.query(
      `SELECT COUNT(*) FILTER (WHERE table_id NOT IN ($3, $4))::int AS "table",
              COUNT(*) FILTER (WHERE table_id = $3)::int AS home,
              COUNT(*) FILTER (WHERE table_id = $4)::int AS delivery
         FROM orders WHERE created_at >= $1 AND created_at < $2 AND status <> 'cancelled'`,
      [start, end, HOME_TABLE_ID, DELIVERY_TABLE_ID],
    )
    const sold = async (from, to) => (await pool.query(
      `SELECT COALESCE(SUM(oi.quantity), 0)::int AS n FROM order_items oi JOIN orders o ON o.id = oi.order_id
        WHERE o.created_at >= $1 AND o.created_at < $2 AND o.status <> 'cancelled'`,
      [from, to],
    )).rows[0].n

    const [current, previous, hoursNow, hoursPrev] = await Promise.all([
      totals(start, end),
      totals(prevStart, start),
      hourly(start, end),
      hourly(prevStart, start),
    ])

    const top = await pool.query(
      `SELECT oi.item_id AS id,
              MAX(oi.name) AS name,
              SUM(oi.quantity)::int AS quantity,
              COUNT(DISTINCT o.id)::int AS orders
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
        WHERE o.created_at >= $1 AND o.created_at < $2 AND o.status <> 'cancelled'
        GROUP BY oi.item_id
        ORDER BY orders DESC, quantity DESC
        LIMIT 5`,
      [start, end],
    )

    const tableCounts = await pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM restaurant_tables WHERE kind = 'table') AS total_tables,
         (SELECT COUNT(DISTINCT o.table_id)::int
            FROM orders o JOIN restaurant_tables t ON t.id = o.table_id AND t.kind = 'table'
           WHERE o.status = ANY($1) AND o.created_at > now() - interval '6 hours') AS occupied_tables`,
      [OPEN_STATUSES],
    )

    const recent = await pool.query(
      `SELECT * FROM orders WHERE created_at >= $1 AND created_at < $2 ORDER BY created_at DESC LIMIT 5`,
      [start, end],
    )

    res.json({
      range,
      nowHour,
      current: { ...current, items: await sold(start, end) },
      previous: { ...previous, items: await sold(prevStart, start) },
      byType: mix.rows[0],
      popular: top.rows[0] || null,
      topItems: top.rows,
      hourly: { current: hoursNow, previous: hoursPrev },
      quick: {
        activeTables: tableCounts.rows[0].occupied_tables,
        totalTables: tableCounts.rows[0].total_tables,
        pending: current.pending,
        completed: current.completed,
        cancelled: current.cancelled,
      },
      recent: await attachItems(recent.rows),
    })
  } catch (err) {
    next(err)
  }
})

// ---------------------------------------------------------------------
// Reports — sales over any range of days: totals (compared with the period
// before), a chart series (one bar per day, or per hour for a single day),
// and the best-selling dishes.
//
//   GET /api/admin/reports?range=today|yesterday|week|last30|month|lastmonth
//   GET /api/admin/reports?range=custom&from=2026-10-01&to=2026-10-15
//
// Cancelled orders never count as sales.
// ---------------------------------------------------------------------
// created_at falls on one of the days $1..$2 (inclusive) in the restaurant's
// time zone $3.
const inDays = (column) =>
  `${column} >= ($1::date::timestamp AT TIME ZONE $3) AND ${column} < (($2::date + 1)::timestamp AT TIME ZONE $3)`

router.get('/reports', async (req, res, next) => {
  try {
    const { range, from, to } = req.query
    if ([range, from, to].some((v) => v !== undefined && typeof v !== 'string')) {
      return res.status(400).json({ error: 'Invalid report range.' })
    }

    const todayRow = await pool.query(`SELECT to_char(now() AT TIME ZONE $1, 'YYYY-MM-DD') AS d`, [TZ])
    const today = todayRow.rows[0].d

    const span = resolveRange({ range: range || 'week', from, to }, today)
    if (span.error) return res.status(400).json({ error: span.error })

    async function totals(f, t) {
      const r = await pool.query(
        `SELECT COUNT(*) FILTER (WHERE status <> 'cancelled')::int                      AS orders,
                COALESCE(SUM(total) FILTER (WHERE status <> 'cancelled'), 0)::int       AS revenue,
                COUNT(*) FILTER (WHERE status = 'cancelled')::int                       AS cancelled
           FROM orders WHERE ${inDays('created_at')}`,
        [f, t, TZ],
      )
      const row = r.rows[0]
      return { ...row, avg: row.orders ? Math.round(row.revenue / row.orders) : 0 }
    }

    const singleDay = span.from === span.to

    async function series() {
      if (singleDay) {
        const r = await pool.query(
          `SELECT EXTRACT(HOUR FROM created_at AT TIME ZONE $3)::int AS key,
                  COUNT(*)::int AS orders, COALESCE(SUM(total), 0)::int AS revenue
             FROM orders WHERE ${inDays('created_at')} AND status <> 'cancelled'
            GROUP BY key`,
          [span.from, span.to, TZ],
        )
        const byHour = new Map(r.rows.map((row) => [row.key, row]))
        return Array.from({ length: 24 }, (_, hour) => ({
          key: hour, orders: byHour.get(hour)?.orders || 0, revenue: byHour.get(hour)?.revenue || 0,
        }))
      }
      const r = await pool.query(
        `SELECT to_char(created_at AT TIME ZONE $3, 'YYYY-MM-DD') AS key,
                COUNT(*)::int AS orders, COALESCE(SUM(total), 0)::int AS revenue
           FROM orders WHERE ${inDays('created_at')} AND status <> 'cancelled'
          GROUP BY key`,
        [span.from, span.to, TZ],
      )
      const byDay = new Map(r.rows.map((row) => [row.key, row]))
      return daysBetween(span.from, span.to).map((day) => ({
        key: day, orders: byDay.get(day)?.orders || 0, revenue: byDay.get(day)?.revenue || 0,
      }))
    }

    const best = await pool.query(
      `SELECT oi.item_id AS id,
              MAX(oi.name) AS name,
              SUM(oi.quantity)::int AS quantity,
              COALESCE(SUM(oi.quantity * oi.unit_price), 0)::int AS revenue,
              COUNT(DISTINCT o.id)::int AS orders
         FROM order_items oi
         JOIN orders o ON o.id = oi.order_id
        WHERE ${inDays('o.created_at')} AND o.status <> 'cancelled'
        GROUP BY oi.item_id
        ORDER BY quantity DESC, revenue DESC, name ASC
        LIMIT 10`,
      [span.from, span.to, TZ],
    )

    const [current, previous, points] = await Promise.all([
      totals(span.from, span.to),
      totals(span.prevFrom, span.prevTo),
      series(),
    ])

    res.json({
      range: range || 'week',
      today,
      from: span.from,
      to: span.to,
      previousFrom: span.prevFrom,
      previousTo: span.prevTo,
      granularity: singleDay ? 'hour' : 'day',
      current,
      previous,
      series: points,
      bestSellers: best.rows,
    })
  } catch (err) {
    next(err)
  }
})

// Kept for older clients: today's total and order count.
router.get('/earnings/today', async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         COALESCE(SUM(total), 0)::int AS total,
         COUNT(*)::int AS order_count
       FROM orders
       WHERE created_at >= ${dayStartSql('$1', 0)}
         AND status != 'cancelled'`,
      [TZ],
    )
    res.json({ total: result.rows[0].total, orderCount: result.rows[0].order_count })
  } catch (err) {
    next(err)
  }
})

export default router
