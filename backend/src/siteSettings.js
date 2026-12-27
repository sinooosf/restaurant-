// The restaurant's own name, logo and contact details, edited in the dashboard.
// They live in app_settings with a "site_" prefix, so the push keys stored in
// the same table can never be sent out by mistake.
import { pool } from './db.js'

export const FIELDS = {
  name: { max: 60, fallback: 'RedCat' },
  tagline: { max: 80, fallback: 'Good Food · Happy People' },
  logo: { max: 500, fallback: '/logo.png' },
  phone: { max: 40, fallback: '' },
  email: { max: 120, fallback: '' },
  address: { max: 200, fallback: '' },
  hours: { max: 120, fallback: '' },
}

export async function getSettings() {
  const { rows } = await pool.query("SELECT key, value FROM app_settings WHERE key LIKE 'site\\_%'")
  const saved = Object.fromEntries(rows.map((r) => [r.key.slice(5), r.value]))
  return Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, saved[k] ?? f.fallback]))
}

// Returns an error message, or null after saving. Only what is sent changes.
export async function saveSettings(body) {
  const changes = []
  for (const [key, { max, fallback }] of Object.entries(FIELDS)) {
    const value = body?.[key]
    if (value === undefined) continue
    if (typeof value !== 'string' || value.length > max || value.includes('\u0000')) {
      return `${key} must be text of at most ${max} characters.`
    }
    const clean = value.trim()
    if (key === 'name' && !clean) return 'The name cannot be empty.'
    if (key === 'logo' && clean && !/^\/(logo\.png|uploads\/[1-9]\d{0,8})$/.test(clean)) return 'The logo is not valid.'
    changes.push([`site_${key}`, key === 'logo' && !clean ? fallback : clean])
  }
  for (const change of changes) {
    await pool.query(
      'INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
      change,
    )
  }
  return null
}
