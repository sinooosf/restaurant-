import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { adminLogin } from '../services/api'

const AdminAuthContext = createContext(null)
const STORAGE_KEY = 'mtc-admin-password'
const STAFF_KEY = 'mtc-admin-staff'
const OWNER = { role: 'owner', name: 'Owner' }

function savedStaff() {
  try {
    return JSON.parse(localStorage.getItem(STAFF_KEY)) || OWNER
  } catch {
    return OWNER
  }
}

// Deliberately simple: the "session" is just the password itself, kept in
// localStorage and resent with every admin request (see services/api.js).
// There's no token to expire or fall out of sync — if the password is
// wrong or has been changed on the server, every request just fails with
// a normal "Incorrect password" error that each page already handles.
export function AdminAuthProvider({ children }) {
  const [password, setPassword] = useState(() => localStorage.getItem(STORAGE_KEY) || '')

  const [staff, setStaff] = useState(savedStaff)

  const login = useCallback(async (candidate) => {
    const result = await adminLogin(candidate) // throws if wrong — let the caller catch it
    const who = { role: result?.role || 'owner', name: result?.name || 'Owner' }
    localStorage.setItem(STAFF_KEY, JSON.stringify(who))
    setStaff(who)
    localStorage.setItem(STORAGE_KEY, candidate)
    setPassword(candidate)
    return who
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(STAFF_KEY)
    setPassword('')
  }, [])

  // Password changed on the server -> every request answers 401 -> log out
  // (instead of leaving a dashboard full of error messages).
  useEffect(() => {
    window.addEventListener('mtc-admin-unauthorized', logout)
    return () => window.removeEventListener('mtc-admin-unauthorized', logout)
  }, [logout])

  return (
    <AdminAuthContext.Provider value={{ password, staff, isAuthed: Boolean(password), login, logout }}>
      {children}
    </AdminAuthContext.Provider>
  )
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) throw new Error('useAdminAuth must be used within an AdminAuthProvider')
  return ctx
}
