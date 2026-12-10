// Records that hang off a lead/booking/event/contact/account: notes, tasks, log, payments, documents, discussions.
import { useCallback, useEffect, useState } from 'react'
import { get } from './client'
import { fmtStamp } from './store'

export type Subject = 'leads' | 'bookings' | 'events' | 'contacts' | 'accounts'
type Stamp = { created_at: string }
export interface ApiNote extends Stamp { id: number; body: string; author?: { id: number; name: string } | null }
export interface ApiActivity extends Stamp { id: number; action: string; summary: string; actor_name: string }
export interface ApiTaskRow { id: number; body: string; due_date: string | null; priority: string; completed_at: string | null; assignee: { name: string } | null; overdue: boolean }
export interface ApiPayment { id: number; amount: number; payment_method: string; reference: string; paid_on: string | null; description: string; status: string; deleted_at: string | null }
export interface ApiPayments { payments: ApiPayment[]; grand_total: number; paid: number; total_outstanding: number }
export interface ApiDocument { id: number; name: string; signed: boolean; versions: number; shared: boolean }
export interface ApiDiscussion extends Stamp {
  id: number; subject: string; audience: string; participants: string[]; automated: boolean; message_count: number
  last_preview: string; last_message_at: string; starred_by: number[]; state: string
}
export interface ApiMessage { id: number; author_name: string; body: string; created_at: string }

const TZ = 'America/Chicago'
/** ISO -> 'Dec 3' */
export const fmtMonthDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' })
/** '2026-12-03' -> '12/3/2026' */
export const fmtSlash = (d?: string | null) => { if (!d) return ''; const [y, m, dd] = d.split('-').map(Number); return `${m}/${dd}/${y}` }
export { fmtStamp }

/** Row shape the discussion grids draw. Replies are counted (the first message is the discussion itself). */
export interface DiscussionRow { id?: number; subject: string; preview: string; count: number; who: string; date: string; auto?: boolean; starred?: boolean }
export const toDiscussionRow = (d: ApiDiscussion, me?: number): DiscussionRow => ({
  id: d.id, subject: d.subject, preview: d.last_preview, count: d.message_count > 1 ? d.message_count : 0,
  who: d.participants.join(', '), date: fmtMonthDay(d.last_message_at), auto: d.automated || undefined,
  starred: me !== undefined && d.starred_by.includes(me),
})

/** GET a path and keep the result; `reload` fetches it again. `null` while loading. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    get<T>(path).then(d => { if (live) setData(d) }).catch(() => { if (live) setData(null) })
    return () => { live = false }
  }, [path, tick])
  const reload = useCallback(() => setTick(t => t + 1), [])
  return [data, reload] as const
}
