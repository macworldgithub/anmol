// Draft recovery: everything typed into a form is saved to /draft_recovery (debounced, per user and page)
// and put back when the page is opened again, until the form is saved or cancelled.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { del, get, put } from './client'
import { fmtStamp } from './store'

type Field = [name: string, value: string | boolean]
interface DraftDoc { data: { fields: Field[] }; updated_at: string }

const DELAY = 700
const draftKey = () => window.location.pathname

/** Named, editable controls of a form, in document order. */
const controls = (f: HTMLFormElement) =>
  Array.from(f.elements).filter((el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
    (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)
    && !!el.name && !['submit', 'button', 'file', 'hidden', 'password'].includes((el as HTMLInputElement).type))

const read = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement): string | boolean =>
  el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio') ? el.checked
    : el instanceof HTMLSelectElement && el.multiple ? Array.from(el.selectedOptions).map(o => o.value).join('\u0001')
    : el.value

export const snapshot = (f: HTMLFormElement): Field[] => controls(f).map(el => [el.name, read(el)])

/** Puts saved values back. Fields are matched by position and name, so a changed form layout is skipped safely.
 *  Each change is announced like a person's edit (click for tick boxes, input/change otherwise), so the page follows
 *  it: the date's "Events for" panel, the linked end time, the Lost Reason row, and so on. */
export function restore(f: HTMLFormElement, fields: Field[]): number {
  let n = 0
  controls(f).forEach((el, i) => {
    const s = fields[i]
    if (!s || s[0] !== el.name) return
    const cur = read(el)
    if (cur === s[1]) return
    if (typeof s[1] === 'boolean' && el instanceof HTMLInputElement) {
      if (el.type === 'radio' && !s[1]) return   // another option of the group is restored instead
      el.click()
      if (el.checked !== s[1]) el.checked = s[1]
      n++
      return
    }
    if (el instanceof HTMLSelectElement && el.multiple) { const v = String(s[1]).split('\u0001'); Array.from(el.options).forEach(o => { o.selected = v.includes(o.value) }) }
    // a choice the list no longer has (e.g. a renamed owner) keeps the form's own default instead of a blank box
    else if (el instanceof HTMLSelectElement && !Array.from(el.options).some(o => o.value === String(s[1]))) return
    else el.value = String(s[1])
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new Event('change', { bubbles: true }))
    n++
  })
  return n
}

export function useDraft(ref: RefObject<HTMLFormElement | null>, enabled: boolean) {
  const [restored, setRestored] = useState<string | true | false>(false)
  const timer = useRef<number | undefined>(undefined)
  const baseline = useRef<string>('')
  const key = useRef(draftKey())
  const pending = useRef<Field[] | null>(null)

  const save = useCallback(() => {
    timer.current = undefined
    const fields = pending.current
    if (!fields) return
    pending.current = null
    const s = JSON.stringify(fields)
    if (s === baseline.current) { void del(`/draft_recovery?key=${encodeURIComponent(key.current)}`).catch(() => {}); return }
    void put('/draft_recovery', { key: key.current, data: { fields } }).catch(() => {})
  }, [])

  useEffect(() => {
    const f = ref.current
    if (!enabled || !f) return
    baseline.current = JSON.stringify(snapshot(f))
    let live = true
    get<DraftDoc | null>(`/draft_recovery?key=${encodeURIComponent(key.current)}`).then(d => {
      if (!live || !d?.data?.fields || !ref.current) return
      if (restore(ref.current, d.data.fields) > 0) setRestored(d.updated_at ? fmtStamp(d.updated_at) : true)
    }).catch(() => {})
    return () => { live = false }
  }, [enabled, ref])

  return useMemo(() => ({
    restored,
    touch: () => {
      if (!enabled || !ref.current) return
      pending.current = snapshot(ref.current)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(save, DELAY)
    },
    flush: () => { if (timer.current !== undefined) { window.clearTimeout(timer.current); save() } },
    discard: async () => {
      window.clearTimeout(timer.current); timer.current = undefined; pending.current = null
      await del(`/draft_recovery?key=${encodeURIComponent(key.current)}`).catch(() => {})
    },
  }), [restored, enabled, save, ref])
}
