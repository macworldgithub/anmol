// Session start-up: who is signed in, then load the venue data.
import { BRAND } from '../brand'
import { ApiError, api, setCsrf } from './client'
import { refresh, setMe, type Me } from './store'

function adopt(m: Me) {
  setCsrf(m.csrf_token)
  setMe(m)
  Object.assign(BRAND.user, { first: m.first_name, last: m.last_name, initials: m.initials })
}

/** Returns true when signed in (and data is loaded), false when the login page is needed. */
export async function boot(): Promise<boolean> {
  try {
    adopt(await api<Me>('/session'))
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return false
    throw e
  }
  await refresh()
  return true
}

export async function login(email: string, password: string) {
  adopt(await api<Me>('/session', { method: 'POST', body: { email, password } }))
  await refresh()
}

export async function logout() {
  try { await api('/session', { method: 'DELETE' }) } finally { window.location.assign('/') }
}
