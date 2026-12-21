// Thin fetch wrapper for the EventDesk API (/api/v1). Sends the session cookie and the CSRF token,
// and turns error responses into ApiError with the server's field messages.

export class ApiError extends Error {
  status: number
  code: string
  fields: Record<string, string>
  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.code = code
    this.fields = fields
  }
}

let csrf = ''
export const setCsrf = (t: string) => { csrf = t }

/** The page is being closed or left (set before any page's own pagehide handler runs: this module loads first). */
let leaving = false
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { leaving = true })
  window.addEventListener('pageshow', () => { leaving = false })
}

/** Changes on their way to the server (every non-GET request), so a Save button can wait for them. */
const inFlight = new Set<Promise<unknown>>()
/** Resolves once every change sent so far has been answered (ok or not), including ones sent meanwhile. */
export async function writesSettled(): Promise<void> {
  while (inFlight.size) await Promise.allSettled([...inFlight])
}

export function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const method = opts.method ?? (opts.body !== undefined || opts.form ? 'POST' : 'GET')
  const p = send<T>(path, method, opts)
  if (method !== 'GET') {
    inFlight.add(p)
    const done = () => { inFlight.delete(p) }
    p.then(done, done)
  }
  return p
}

async function send<T>(path: string, method: string, opts: { body?: unknown; form?: FormData }): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET') headers['X-CSRF-Token'] = csrf
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(opts.body) }
  let res: Response
  try {
    // keepalive while the page closes, so a change sent then still reaches the server (only then: the browser
    // limits keepalive requests to 64 KB in all)
    const keepalive = leaving && method !== 'GET' && !opts.form && (typeof body !== 'string' || body.length < 60_000)
    res = await fetch(`/api/v1${path}`, { method, headers, body, credentials: 'same-origin', keepalive })
  } catch {
    throw new ApiError(0, 'network', 'Could not reach the server. Check your connection and try again.')
  }
  if (res.status === 204) return undefined as T
  const text = await res.text()
  let data
  try { data = text ? JSON.parse(text) : undefined } catch {
    // Not JSON: the server refused the request body itself (e.g. letters in a number field) or a proxy answered.
    if (!res.ok) throw plainError(res.status, text)
    throw new ApiError(res.status, 'bad_response', 'The server sent an unexpected answer. Please try again.')
  }
  if (!res.ok) {
    const e = data?.error ?? {}
    throw new ApiError(res.status, e.code ?? 'error', e.message ?? res.statusText, e.fields ?? {})
  }
  return data as T
}

/** "Failed to deserialize the JSON body into the target type: guest_count: invalid type: string "abc", expected i64 at line 1"
 *  becomes the field message "guest count is not a number", like the server's own validation messages. */
function plainError(status: number, text: string): ApiError {
  const m = /target type: ([A-Za-z_][\w.[\]]*): (.*?)(?: at line \d+ column \d+)?$/.exec(text.trim())
  if (m) {
    const field = m[1].replace(/\[\d+\]/g, '').split('.').pop() ?? m[1]
    const msg = /expected (i\d+|u\d+|f\d+|an integer|a number)/.test(m[2]) ? 'is not a number' : /expected a (date|time)|invalid (date|time)/i.test(m[2]) ? 'is not valid' : 'is not valid'
    return new ApiError(status, 'invalid', 'Please check the following issue(s)', { [field]: msg })
  }
  return new ApiError(status, 'error', status >= 500 ? 'Something went wrong on the server. Please try again.' : text.slice(0, 200) || `Request failed (${status})`)
}

export const get = <T,>(p: string) => api<T>(p)
export const post = <T,>(p: string, body?: unknown) => api<T>(p, { method: 'POST', body: body ?? {} })
export const put = <T,>(p: string, body: unknown) => api<T>(p, { method: 'PUT', body })
export const del = <T,>(p: string) => api<T>(p, { method: 'DELETE' })
