// Name, logo and contact details from the dashboard's Settings page.
import { useSyncExternalStore } from 'react'
import { fetchSettings } from '../services/api'

const DEFAULTS = {
  name: 'RedCat',
  tagline: 'Good Food · Happy People',
  logo: '/logo.png',
  phone: '',
  email: '',
  address: '',
  hours: '',
}

let current = DEFAULTS
const listeners = new Set()

export const getSettings = () => current

export function setSettings(next) {
  current = { ...DEFAULTS, ...next }
  if (typeof document !== 'undefined') {
    document.title = current.name
    document.querySelector('link[rel="icon"]')?.setAttribute('href', current.logo)
  }
  listeners.forEach((listener) => listener())
}

// If the server cannot be reached, the defaults stay.
export const loadSettings = () => fetchSettings().then(setSettings).catch(() => {})

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSettings = () => useSyncExternalStore(subscribe, getSettings)
