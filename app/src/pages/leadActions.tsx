// The lead windows shared by the Leads list and the lead page: Turn Down (with a reason) and Convert this Lead
// (to a contact, or to a booking with its event). Both call the API, reload the lists and report errors in place.
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faXmark } from '@fortawesome/free-solid-svg-icons'
import { Button } from '../components/ui'
import { ApiError, post } from '../api/client'
import { refresh } from '../api/store'
import type { Lead } from '../data/seed'

export type LeadDialog = 'turn_down' | 'convert'

const errText = (x: unknown) =>
  x instanceof ApiError && Object.keys(x.fields).length ? Object.entries(x.fields).map(([k, m]) => `${k.replace(/_/g, ' ')} ${m}`).join('; ')
    : x instanceof Error ? x.message : String(x)

function Modal({ title, busy, onClose, onSubmit, submit, danger, children }: {
  title: string; busy: boolean; onClose: () => void; onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => void; submit: string; danger?: boolean; children: ReactNode
}) {
  return (
    <div className="fixed inset-0 z-[1100] flex items-start justify-center overflow-y-auto bg-black/30 px-[12px] pt-[min(120px,12vh)] pb-[20px]" onClick={() => !busy && onClose()}>
      <form role="dialog" aria-label={title} onSubmit={onSubmit} onClick={x => x.stopPropagation()} className="w-[500px] max-w-full rounded-[3px] bg-white shadow-[0_4px_20px_rgba(0,0,0,0.25)]">
        <header className="flex items-center justify-between border-b border-line px-[15px] py-[12px]">
          <h2 className="text-[18px] leading-[22px]">{title}</h2>
          <button type="button" aria-label="Close" disabled={busy} onClick={onClose} className="cursor-pointer text-[16px] text-icon"><FontAwesomeIcon icon={faXmark} /></button>
        </header>
        <div className="space-y-[10px] px-[15px] py-[14px] text-[14px]">{children}</div>
        <footer className="flex justify-end gap-[8px] border-t border-line p-[12px]">
          <Button type="button" variant="white" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy} className={danger ? 'border-[#d43f3a] bg-[#d9534f]' : undefined}>{busy ? 'Working…' : submit}</Button>
        </footer>
      </form>
    </div>
  )
}

export function LeadActionDialog({ lead, what, onClose }: { lead: Lead; what: LeadDialog; onClose: () => void }) {
  const nav = useNavigate()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [to, setTo] = useState<'booking' | 'contact'>(lead.eventDate ? 'booking' : 'contact')
  const name = `${lead.first} ${lead.last}`.trim()
  const submit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    setBusy(true); setErr('')
    try {
      if (what === 'turn_down') {
        await post(`/leads/${lead.id}/turn_down`, { reason: String(fd.get('reason') ?? '') })
        await refresh(); onClose()
        return
      }
      const r = await post<{ contact_id: number; event_id: number | null }>(`/leads/${lead.id}/convert`, { to, event_name: String(fd.get('event_name') ?? '').trim() || undefined })
      await refresh()
      nav(r.event_id ? `/events/${r.event_id}` : `/contacts/${r.contact_id}`)
    } catch (x) {
      setErr(errText(x)); setBusy(false)
    }
  }
  if (what === 'turn_down') return (
    <Modal title="Turn Down Lead" busy={busy} onClose={onClose} onSubmit={submit} submit="Turn Down" danger>
      <p>Turn down <b>{name}</b>? The lead moves to the Turned Down list, where it can be restored.</p>
      <label className="block font-bold text-heading">Reason <span className="font-normal text-muted">(optional)</span>
        <textarea name="reason" rows={3} maxLength={2000} autoFocus className="mt-[4px] block w-full rounded-[1px] border border-[#e5e6e7] px-[10px] py-[6px] font-normal outline-none focus:border-primary" />
      </label>
      {err && <p role="alert" className="text-[#a94442]">{err}</p>}
    </Modal>
  )
  return (
    <Modal title="Convert this Lead" busy={busy} onClose={onClose} onSubmit={submit} submit="Convert">
      <p>Convert <b>{name}</b> to:</p>
      <label className="flex cursor-pointer items-start gap-[8px]"><input type="radio" name="to" checked={to === 'booking'} disabled={!lead.eventDate} onChange={() => setTo('booking')} className="mt-[4px] accent-primary" />
        <span><b>A booking and event</b><span className="block text-muted">{lead.eventDate ? 'Also makes the contact and account. The event gets the lead\'s date, times, guests, style and owner, and starts as Prospect.' : 'This lead has no event date, so it can only be converted to a contact.'}</span></span></label>
      {to === 'booking' && <label className="ml-[22px] block font-bold text-heading">Event Name
        <input name="event_name" defaultValue={lead.nature ? `${name} - ${lead.nature}` : name} maxLength={200} className="mt-[4px] block h-[34px] w-full rounded-[1px] border border-[#e5e6e7] px-[10px] font-normal outline-none focus:border-primary" />
      </label>}
      <label className="flex cursor-pointer items-start gap-[8px]"><input type="radio" name="to" checked={to === 'contact'} onChange={() => setTo('contact')} className="mt-[4px] accent-primary" />
        <span><b>A contact only</b><span className="block text-muted">Makes the contact (and an account named after the company or the person).</span></span></label>
      {err && <p role="alert" className="text-[#a94442]">{err}</p>}
    </Modal>
  )
}
