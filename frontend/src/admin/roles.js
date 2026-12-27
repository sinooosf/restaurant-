// Who may see what. The server enforces the same rules (backend/src/staff.js).
export const ROLES = ['owner', 'manager', 'cook', 'waiter', 'cashier', 'delivery']

// Roles shared by several people choose their name first.
export const PEOPLE = {
  delivery: [['yassin', 'Yassin'], ['ahmed', 'Ahmed']],
  waiter: [['lamin', 'Lamin'], ['lamis', 'Lamis'], ['yousef', 'Yousef']],
}

// First entry = the page a person lands on. null = every page.
const PAGES = {
  owner: null,
  manager: null,
  cook: ['/admin/orders'],
  delivery: ['/admin/orders'],
  waiter: ['/admin/orders', '/admin/new-order', '/admin/tables'],
  cashier: ['/admin', '/admin/orders', '/admin/new-order', '/admin/reports'],
}

export const homeOf = (role) => PAGES[role]?.[0] || '/admin'

export function canOpen(role, path) {
  const clean = path.replace(/\/+$/, '').toLowerCase()
  if (role === 'manager') return clean !== '/admin/settings'
  return !PAGES[role] || PAGES[role].includes(clean)
}

const STATUSES = {
  cook: ['preparing', 'almost', 'ready'],
  cashier: ['completed', 'cancelled'],
  delivery: ['completed'],
}
export const canSetStatus = (role, status) => !STATUSES[role] || STATUSES[role].includes(status)
export const isBoss = (role) => role === 'owner' || role === 'manager'
