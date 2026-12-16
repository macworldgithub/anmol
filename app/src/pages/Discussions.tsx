import { Fragment, useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMagnifyingGlass, faEllipsisVertical, faRotate, faBackwardStep, faForwardStep, faCaretLeft, faCaretRight, faStar as faStarSolid } from '@fortawesome/free-solid-svg-icons'
import { faStar } from '@fortawesome/free-regular-svg-icons'
import { PageHeader } from '../components/ui'
import { cx } from '../components/kit'
import { fmtStamp, toDiscussionRow, useApi, type ApiDiscussion, type ApiMessage, type DiscussionRow } from '../api/related'
import { post } from '../api/client'
import { me } from '../api/store'

/** Messages of one discussion with a reply box; opened by clicking a row. */
function Thread({ id, onChanged }: { id: number; onChanged?: () => void }) {
  const [d, reload] = useApi<ApiDiscussion & { messages: ApiMessage[] }>(`/discussions/${id}`)
  const [body, setBody] = useState('')
  const [err, setErr] = useState('')
  const send = async () => {
    if (!body.trim()) return
    try { await post(`/discussions/${id}/messages`, { body }); setBody(''); reload(); onChanged?.() } catch (e) { setErr(e instanceof Error ? e.message : String(e)) }
  }
  return (
    <div className="border-b border-line bg-[#fafafa] px-[45px] py-[10px] text-[14px]" data-thread={id}>
      {d?.messages.map(m => (
        <div key={m.id} className="border-b border-[#ececec] py-[8px]"><strong className="text-heading">{m.author_name}</strong> <small className="ml-[6px] text-muted">{fmtStamp(m.created_at)}</small><p className="mt-[3px] whitespace-pre-line">{m.body}</p></div>
      ))}
      {err && <p role="alert" className="mt-[6px] text-[13px] text-[#a94442]">{err}</p>}
      <div className="mt-[8px] flex gap-[6px]">
        <textarea aria-label="Reply" value={body} onChange={e => setBody(e.target.value)} rows={2} placeholder="Write a reply" className="flex-1 rounded-[1px] border border-[#e5e6e7] bg-white px-[10px] py-[5px] outline-none focus:border-primary" />
        <button type="button" onClick={() => void send()} className="h-[34px] cursor-pointer self-end rounded-[3px] border border-primary bg-primary px-[12px] text-white">Reply</button>
      </div>
    </div>
  )
}

const FOLDERS = ['Inbox', 'Priority', 'Drafts', 'Sent', 'Archived', 'Pending']

/** Kendo-style discussion grid (also used on the event Discussion tab). */
export function DiscussionGrid({ rows, toolbarExtra, compact, onChanged }: { rows: DiscussionRow[]; toolbarExtra?: React.ReactNode; compact?: boolean; onChanged?: () => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const list = rows.filter(r => r.subject.toLowerCase().includes(q.toLowerCase()) || r.preview.toLowerCase().includes(q.toLowerCase()))
  if (compact) return <CompactGrid list={list} q={q} setQ={setQ} onChanged={onChanged} />
  return (
    <div className="border border-line bg-white">
      <div className="flex items-center gap-[6px] border-b border-line bg-[#f3f3f4] px-[10px] py-[5px]">
        <input type="checkbox" className="mx-[4px] h-[16px] w-[16px] appearance-none border border-[#eee] bg-white" aria-label="Select all" />
        <button className="flex h-[26px] w-[26px] items-center justify-center rounded-[3px] border border-line bg-white text-[12px] text-body"><FontAwesomeIcon icon={faEllipsisVertical} /></button>
        <label className="flex h-[26px] w-[250px] items-center gap-[6px] border border-line bg-white px-[6px]">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-[13px] text-heading" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search discussions" className="w-full text-[14px] outline-none placeholder:text-body" />
        </label>
        {toolbarExtra}
        <button onClick={onChanged} className="ml-auto flex h-[26px] w-[26px] items-center justify-center rounded-[3px] border border-line bg-white text-[12px] text-heading" aria-label="Refresh"><FontAwesomeIcon icon={faRotate} /></button>
      </div>
      {list.length === 0
        ? <p className="border-b border-line py-[18px] text-center text-[14px]">There are no discussions in this folder</p>
        : list.map((r, i) => (
          <Fragment key={r.id ?? i}>
          <div onClick={() => r.id && setOpen(open === r.id ? null : r.id)} className="flex cursor-pointer items-center gap-[10px] border-b border-line px-[10px] py-[8px] hover:bg-[#f9f9f9]">
            <input type="checkbox" className="mx-[4px] h-[16px] w-[16px]" onClick={e => e.stopPropagation()} />
            <button aria-label={r.starred ? 'Unstar' : 'Star'} onClick={e => { e.stopPropagation(); if (r.id) void post(`/discussions/${r.id}/star`).then(onChanged) }} className="cursor-pointer"><FontAwesomeIcon icon={r.starred ? faStarSolid : faStar} className={cx('text-[13px]', r.starred ? 'text-[#f8ac59]' : 'text-[#aaa]')} /></button>
            <span className={cx('w-[56px] rounded-[2px] text-center text-[10px] leading-[16px] font-bold text-white', r.auto ? 'bg-[#888]' : 'bg-teal')}>{r.auto ? 'AUTO' : 'GUEST'}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-heading">{r.subject}</div>
              <div className="truncate text-[12px] text-muted">{r.preview}</div>
            </div>
            {r.count > 0 && <span className="rounded-full bg-primary px-[7px] text-[11px] leading-[18px] font-bold text-white">{r.count}</span>}
            <span className="w-[200px] truncate text-[12px]">{r.who}</span>
            <span className="w-[60px] text-right text-[12px]">{r.date}</span>
          </div>
          {open === r.id && r.id && <Thread id={r.id} onChanged={onChanged} />}
          </Fragment>
        ))}
      <div className="flex items-center gap-[10px] bg-[#f3f3f4] px-[12px] py-[10px] pb-[7px] text-[11px] text-[#b5b5b5]">
        <FontAwesomeIcon icon={faBackwardStep} /><FontAwesomeIcon icon={faCaretLeft} />
        <span className="flex h-[22px] min-w-[26px] items-center justify-center rounded-[3px] border border-[#d5d5d5] bg-white px-[6px] text-[13px] font-semibold text-heading">1</span>
        <FontAwesomeIcon icon={faCaretRight} /><FontAwesomeIcon icon={faForwardStep} />
        <span className="ml-auto text-[14px] text-body">{list.length ? `1 - ${list.length} of ${list.length} items` : '0 - 0 of 0 items'}</span>
      </div>
    </div>
  )
}

/** Single-line variant used inside Event and Lead records. */
function CompactGrid({ list, q, setQ, onChanged }: { list: DiscussionRow[]; q: string; setQ: (v: string) => void; onChanged?: () => void }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <div className="border border-line bg-white">
      <div className="flex h-[36px] items-center justify-between border-b border-line bg-[#f6f6f6] pr-[5px] pl-[45px]">
        <label className="flex h-[26px] w-[250px] items-center gap-[6px] border border-line bg-white px-[6px]">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-[13px] text-heading" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search guest discussions" className="w-full text-[14px] outline-none placeholder:text-body" />
        </label>
        <button onClick={onChanged} className="flex h-[26px] w-[26px] items-center justify-center rounded-[3px] border border-line bg-white text-[12px] text-heading" aria-label="Refresh"><FontAwesomeIcon icon={faRotate} /></button>
      </div>
      {list.length === 0
        ? <p className="border-b border-line py-[18px] text-center text-[14px]">There are no discussions in this folder</p>
        : list.map((r, i) => (
          <Fragment key={r.id ?? i}>
          <div onClick={() => r.id && setOpen(open === r.id ? null : r.id)} className="flex h-[40px] cursor-pointer items-stretch border-b border-[#ececec] text-[14px] hover:bg-[#fafafa]">
            <span className="flex w-[40px] shrink-0 items-center justify-center border-r border-[#ececec]"><FontAwesomeIcon icon={faStar} className="text-[15px] text-[#bbb]" /></span>
            <span className="flex w-[51px] shrink-0 items-center justify-start border-r border-[#ececec] pl-[8px]"><span className="rounded-[2px] border border-[#8a9a5b] px-[4px] text-[10px] leading-[14px] text-[#6b7a45]">Guest</span></span>
            <div className="flex min-w-0 flex-1 items-center gap-[6px] px-[8px]">
              <span className="min-w-[35%] truncate text-heading">{r.subject}</span>
              <span className="min-w-0 flex-1 truncate text-[12px] text-body">- {r.preview}</span>
              {r.count > 0 && <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#88e5d3] text-[12px] text-heading">{r.count}</span>}
              {r.auto && <span className="shrink-0 rounded-[3px] border border-primary px-[4px] text-[11px] leading-[16px] text-primary">Auto</span>}
            </div>
            <span className="flex w-[185px] max-w-[26%] shrink-0 items-center border-l border-[#ececec] px-[8px]"><span className="truncate">{r.who}</span></span>
            <span className="flex w-[89px] shrink-0 items-center justify-end border-l border-[#ececec] pr-[6px]">{r.date}</span>
          </div>
          {open === r.id && r.id && <Thread id={r.id} onChanged={onChanged} />}
          </Fragment>
        ))}
      <div className="flex h-[40px] items-center gap-[12px] bg-[#f6f6f6] px-[12px] text-[11px] text-[#777]">
        <FontAwesomeIcon icon={faBackwardStep} /><FontAwesomeIcon icon={faCaretLeft} />
        <span className="flex h-[30px] w-[27px] items-center justify-center bg-[#d0d9d7] text-[16px] text-heading">1</span>
        <FontAwesomeIcon icon={faCaretRight} /><FontAwesomeIcon icon={faForwardStep} />
        <span className="ml-auto text-[14px] text-body">{list.length ? `1 - ${list.length} of ${list.length} items` : '0 - 0 of 0 items'}</span>
      </div>
    </div>
  )
}

export default function Discussions() {
  const [folder, setFolder] = useState('Inbox')
  const [page, reload] = useApi<{ results: ApiDiscussion[] }>(`/discussions?folder=${folder.toLowerCase()}&per_page=100`)
  const rows = (page?.results ?? []).map(d => toDiscussionRow(d, me?.id))
  return (
    <div className="pb-[30px]">
      <PageHeader title="Discussion Center" />
      <div className="px-[15px] pt-[10px]">
        <div className="flex border-b border-line">
          {FOLDERS.map(f => (
            <button key={f} onClick={() => setFolder(f)} className={cx('mb-[-1px] cursor-pointer border px-[7.5px] py-[5px] text-[14px] leading-[20px] text-heading', f === folder ? 'border-line border-b-white bg-white' : 'border-transparent')}>{f}</button>
          ))}
        </div>
        <div className="border border-t-0 border-line bg-white p-[10px]">
          <DiscussionGrid rows={rows} onChanged={reload} />
        </div>
      </div>
    </div>
  )
}
