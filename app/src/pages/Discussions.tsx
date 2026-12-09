import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faMagnifyingGlass, faEllipsisVertical, faRotate, faBackwardStep, faForwardStep, faCaretLeft, faCaretRight, faStar as faStarSolid } from '@fortawesome/free-solid-svg-icons'
import { faStar } from '@fortawesome/free-regular-svg-icons'
import { PageHeader } from '../components/ui'
import { cx } from '../components/kit'
import { DISCUSSIONS } from '../data/seed'

const FOLDERS = ['Inbox', 'Priority', 'Drafts', 'Sent', 'Archived', 'Pending']

/** Kendo-style discussion grid (also used on the event Discussion tab). */
export function DiscussionGrid({ rows, toolbarExtra }: { rows: typeof DISCUSSIONS; toolbarExtra?: React.ReactNode }) {
  const [q, setQ] = useState('')
  const list = rows.filter(r => r.subject.toLowerCase().includes(q.toLowerCase()) || r.preview.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="border border-line bg-white">
      <div className="flex items-center gap-[6px] border-b border-line bg-[#f3f3f4] px-[10px] py-[5px]">
        <input type="checkbox" className="mx-[4px] h-[16px] w-[16px]" aria-label="Select all" />
        <button className="flex h-[26px] w-[26px] items-center justify-center rounded-[3px] border border-line bg-white text-[12px] text-body"><FontAwesomeIcon icon={faEllipsisVertical} /></button>
        <label className="flex h-[26px] w-[250px] items-center gap-[6px] border border-line bg-white px-[6px]">
          <FontAwesomeIcon icon={faMagnifyingGlass} className="text-[13px] text-heading" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search discussions" className="w-full text-[14px] outline-none placeholder:text-body" />
        </label>
        {toolbarExtra}
        <button className="ml-auto flex h-[26px] w-[26px] items-center justify-center rounded-[3px] border border-line bg-white text-[12px] text-heading" aria-label="Refresh"><FontAwesomeIcon icon={faRotate} /></button>
      </div>
      {list.length === 0
        ? <p className="border-b border-line py-[18px] text-center text-[14px]">There are no discussions in this folder</p>
        : list.map((r, i) => (
          <div key={i} className="flex items-center gap-[10px] border-b border-line px-[10px] py-[8px] hover:bg-[#f9f9f9]">
            <input type="checkbox" className="mx-[4px] h-[16px] w-[16px]" />
            <FontAwesomeIcon icon={i === 0 ? faStarSolid : faStar} className={cx('text-[13px]', i === 0 ? 'text-[#f8ac59]' : 'text-[#aaa]')} />
            <span className={cx('w-[56px] rounded-[2px] text-center text-[10px] leading-[16px] font-bold text-white', r.auto ? 'bg-[#888]' : 'bg-teal')}>{r.auto ? 'AUTO' : 'GUEST'}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[14px] font-semibold text-heading">{r.subject}</div>
              <div className="truncate text-[12px] text-muted">{r.preview}</div>
            </div>
            {r.count > 0 && <span className="rounded-full bg-primary px-[7px] text-[11px] leading-[18px] font-bold text-white">{r.count}</span>}
            <span className="w-[200px] truncate text-[12px]">{r.who}</span>
            <span className="w-[60px] text-right text-[12px]">{r.date}</span>
          </div>
        ))}
      <div className="flex items-center gap-[14px] bg-[#f3f3f4] px-[12px] py-[10px] text-[11px] text-body">
        <FontAwesomeIcon icon={faBackwardStep} /><FontAwesomeIcon icon={faCaretLeft} /><FontAwesomeIcon icon={faCaretRight} /><FontAwesomeIcon icon={faForwardStep} />
        <span className="ml-auto text-[14px]">{list.length ? `1 - ${list.length} of ${list.length} items` : '0 - 0 of 0 items'}</span>
      </div>
    </div>
  )
}

export default function Discussions() {
  const [folder, setFolder] = useState('Inbox')
  return (
    <div className="pb-[30px]">
      <PageHeader title="Discussion Center" />
      <div className="px-[15px] pt-[10px]">
        <div className="flex border-b border-line">
          {FOLDERS.map(f => (
            <button key={f} onClick={() => setFolder(f)} className={cx('mb-[-1px] cursor-pointer border px-[8px] py-[5px] text-[14px] leading-[20px] text-heading', f === folder ? 'border-line border-b-white bg-white' : 'border-transparent')}>{f}</button>
          ))}
        </div>
        <div className="border border-t-0 border-line bg-white p-[10px]">
          <DiscussionGrid rows={folder === 'Sent' ? DISCUSSIONS : []} />
        </div>
      </div>
    </div>
  )
}
