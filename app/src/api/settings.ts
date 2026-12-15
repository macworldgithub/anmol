// Settings API helpers: catalog records (/settings/records/{section}) and config documents (/settings/config/{key}).
import { useCallback, useEffect, useState } from 'react'
import { ApiError, del, get, post, put } from './client'

/** A row of `settings_records`: menus, items, automations, templates, folders, billing details, … */
export interface SRecord<D = Record<string, unknown>> { id: number; section: string; name: string; position: number; active: boolean; data: D; created_at: string; updated_at: string }

/** Turns any thrown error into the line shown under an action ("You don't have permission…", "name can't be blank"). */
export const errText = (x: unknown) =>
  x instanceof ApiError && Object.keys(x.fields).length ? Object.entries(x.fields).map(([k, m]) => `${k.replace(/_/g, ' ')} ${m}`).join('; ')
    : x instanceof Error ? x.message : String(x)

/** Food picklists (the service styles) carry the "(X - Servers)" way of counting in their names; Linens,
 *  Beverages and the like don't. Serviceware is matched to a menu item through its style. Tripleseat's
 *  serviceware, guestware and table-setting picklists also count with "(X)"; they are not styles. */
export const isFoodStyle = (name: string) =>
  /\(\s*x\b/i.test(name) && !/ware\b|disposable|table setting|flat\s*\/\s*glass|beverages|snacks/i.test(name)

/** GET a list and keep it; `null` while loading. `reload` fetches again. */
export function useList<T>(path: string | null) {
  const [data, setData] = useState<T[] | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!path) return
    let live = true
    get<T[]>(path).then(d => { if (live) setData(d) }).catch(() => { if (live) setData([]) })
    return () => { live = false }
  }, [path, tick])
  const reload = useCallback(() => setTick(t => t + 1), [])
  return [data, reload] as const
}

/** Records of one section plus create/update/remove/order helpers that reload the list afterwards. */
export function useRecords<D = Record<string, unknown>>(section: string, opts: { inactive?: boolean; query?: string } = {}) {
  const qs = new URLSearchParams()
  if (opts.inactive) qs.set('include_inactive', 'true')
  if (opts.query) for (const [k, v] of new URLSearchParams(opts.query)) qs.set(k, v)
  const base = `/settings/records/${section}`
  const [rows, reload] = useList<SRecord<D>>(`${base}${qs.toString() ? `?${qs}` : ''}`)
  const create = (name: string, data: Partial<D> = {}, active = true) => post<SRecord<D>>(base, { name, data, active }).then(r => { reload(); return r })
  const update = (r: SRecord<D>, patch: { name?: string; data?: Partial<D>; active?: boolean }) =>
    put<SRecord<D>>(`${base}/${r.id}`, { name: patch.name ?? r.name, active: patch.active ?? r.active, data: { ...r.data, ...patch.data } }).then(x => { reload(); return x })
  const remove = (r: SRecord<D>) => del(`${base}/${r.id}`).then(reload)
  const order = (ids: number[]) => post(`${base}/order`, { ids }).then(reload)
  return { rows, reload, create, update, remove, order }
}

/** A config document (`venue_settings`); `save` replaces it whole. */
export function useConfig<T extends object>(key: string) {
  const [data, setData] = useState<(T & { _id?: string }) | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    let live = true
    get<T>(`/settings/config/${key}`).then(d => { if (live) setData(d) }).catch(() => { if (live) setData({} as T) })
    return () => { live = false }
  }, [key, tick])
  const save = (v: T) => put<T>(`/settings/config/${key}`, v).then(d => { setData(d); return d })
  return { data, save, reload: () => setTick(t => t + 1) }
}

/** Swap an item with its neighbour; returns the new id order (for the `/order` endpoints). */
export const moved = <T extends { id: number }>(list: T[], i: number, dir: -1 | 1) => {
  const ids = list.map(x => x.id)
  const j = i + dir
  if (j < 0 || j >= ids.length) return ids
  ;[ids[i], ids[j]] = [ids[j], ids[i]]
  return ids
}
