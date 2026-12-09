import { useState } from 'react'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import {
  faPlus, faCircleQuestion, faArrowsUpDownLeftRight, faGear, faUsers, faChevronLeft, faChevronRight, faSliders, faArrowTrendDown,
  faBackwardStep, faForwardStep, faCaretLeft, faCaretRight, faUtensils,
} from '@fortawesome/free-solid-svg-icons'
import { faFileLines } from '@fortawesome/free-regular-svg-icons'
import { BRAND } from '../../brand'
import { OWNERS, money } from '../../data/seed'
import { cx } from '../../components/kit'
import { Box, Checkbox, Crumb, Notice, PBtn, SettingsGear, SettingsPage, TrashSq, WBtn } from './common'

/* ---------------- Documents (template_documents) ---------------- */
const LAYOUTS: [string, boolean][] = [['Banquet Event Order', false], ['Contract', false], ['Invoice', false], ['Kitchen Sheet', true], ['Menu', false], ['Pack List', true], ['Proposal', false]]
export function TemplateDocuments() {
  const caps = 'h-[34px] cursor-pointer rounded-[3px] border border-line bg-white px-[12px] text-[13px] tracking-[0.3px] text-heading uppercase hover:bg-[#f4f4f4]'
  const Template = ({ name, layouts }: { name: string; layouts: [string, boolean][] }) => (
    <>
      <div className="flex h-[52px] items-center border-t border-line px-[15px]">
        <b className="text-[17px] font-semibold text-heading">{name}</b>
        <Checkbox label="Enable QR Code" className="ml-[20px]" /><FontAwesomeIcon icon={faCircleQuestion} className="ml-[6px] text-[16px] text-heading" />
        <button className={cx(caps, 'ml-auto')}>Edit Template Content</button>
      </div>
      {layouts.map(([l, internal]) => (
        <div key={l} className="flex h-[51px] items-center border-t border-line pr-[15px] pl-[38px] text-[18px] text-heading">
          <FontAwesomeIcon icon={faFileLines} className="mr-[12px] text-[15px]" />{l}
          {internal && <span className="ml-[14px] rounded-full bg-rv-chip px-[10px] py-[1px] text-[10px] font-semibold text-rv-chip-text">Internal</span>}
          <button className={cx(caps, 'ml-auto')}>Edit Layout</button>
        </div>
      ))}
      <div className="flex h-[49px] items-center border-t border-line pl-[38px] text-[18px] text-heading"><FontAwesomeIcon icon={faPlus} className="mr-[12px] text-[16px]" />Add Layout</div>
    </>
  )
  return (
    <SettingsPage title="Documents">
      <div className="mb-[25px] bg-white px-[15px] py-[12px]"><Checkbox label="Show deleted fields" /></div>
      <Box className="px-[10px] pt-[10px] pb-[20px]">
        <div className="flex items-center border-b border-line px-[5px] pb-[10px]"><h2 className="text-[20px] font-bold">Events</h2><PBtn className="ml-auto"><FontAwesomeIcon icon={faPlus} />New Template</PBtn></div>
        <div className="mt-[14px]">
          <Template name="Catering Contract & Event Order" layouts={LAYOUTS} />
          <Template name="Proposal" layouts={[]} />
        </div>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Content Template Folders ---------------- */
export function TemplateCategories() {
  const rows = ['Terms & Conditions', 'Dietary Restriction', 'Standard Buffet', 'Banquet halls rental', 'Kitchen Notes', 'Banquet Event Orders (BEOs)']
  return (
    <SettingsPage title="Content Template Folders">
      <Box className="pb-[30px]">
        <div className="-mx-[10px] -mt-[10px] mb-[10px] flex min-h-[46px] items-center justify-between border-b-2 border-[#f3f3f4] px-[15px] py-[6px]">
          <Checkbox label="Show deleted template folders" /><PBtn><FontAwesomeIcon icon={faPlus} />New Template Folder</PBtn>
        </div>
        <div className="mx-[10px] grid grid-cols-[185px_1fr] border-b border-line px-[10px] py-[8px] text-[14px] font-bold text-heading"><span /><span>Template Folder</span></div>
        {rows.map((r, i) => (
          <div key={r} className={cx('mx-[10px] grid grid-cols-[185px_1fr_auto] items-start border-b border-line px-[10px] py-[8px] text-[14px]', i % 2 === 0 && 'bg-[#f9f9f9]')}>
            <FontAwesomeIcon icon={faArrowsUpDownLeftRight} className="mt-[3px] cursor-move text-heading" /><span>{r}</span>
            <div className="flex gap-[6px]"><PBtn className="h-[30px] px-[10px] text-[12px]">Edit</PBtn><TrashSq /></div>
          </div>
        ))}
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Sales Goals and Performance ---------------- */
const MONTHS = [['Jul', 'Jul 1 - Jul 31'], ['Aug', 'Aug 1 - Aug 31'], ['Sep', 'Sep 1 - Sep 30'], ['Oct', 'Oct 1 - Oct 31'], ['Nov', 'Nov 1 - Nov 30'], ['Dec', 'Dec 1 - Dec 31']]
const GOAL_ROWS: [string, [number, number][]][] = [
  [OWNERS[0], [[58176, 0], [76086, 40000], [38346.8, 0], [22703, 0], [24024, 0], [0, 0]]],
  [OWNERS[1], [[136280.3, 192556.84], [200348.95, 192578.28], [322037.8, 230201.68], [140842.38, 119453.6], [72110, 107439.64], [9857, 89789.56]]],
  [OWNERS[2], [[0, 0], [0, 0], [0, 0], [0, 0], [4395, 0], [11233.9, 0]]],
  [OWNERS[3], [[0, 0], [0, 0], [0, 0], [0, 0], [2105, 0], [0, 0]]],
  [OWNERS[4], [[36881, 116909.51], [76261.3, 134779.67], [42621.5, 79051.02], [201778.88, 179181], [118344.3, 65231.21], [3438, 54514.09]]],
  [OWNERS[5], [[230986.8, 206310.9], [480741.9, 184905.3], [173231.3, 139501.8], [117768.95, 127986], [54820.44, 211042.15], [64381, 176373.35]]],
]
function GoalBar({ actual, goal }: { actual: number; goal: number }) {
  const pct = goal === 0 ? (actual > 0 ? 1 : 0) : Math.min(actual / goal, 1)
  const color = goal === 0 ? (actual > 0 ? '#2f5f58' : 'var(--color-teal)') : pct >= 1 ? '#2f5f58' : pct < 0.15 ? '#c0392b' : '#f5a54a'
  return (
    <div className="mt-[3px] h-[5px] w-full bg-teal">
      <div className="h-full" style={{ width: `${goal === 0 && actual === 0 ? 0 : Math.max(pct, 0.08) * 100}%`, background: color }} />
    </div>
  )
}
export function SalesGoals() {
  const [tab, setTab] = useState('Goals')
  return (
    <div className="px-[15px] pb-[40px]">
      <SettingsGear />
      <Crumb>Sales Goals and Performance</Crumb>
      <div className="flex items-center pb-[18px]">
        <h1 className="text-[30px] leading-[33px]">Sales Goals and Performance</h1>
        <div className="mr-[20px] ml-auto flex gap-[4px]"><WBtn className="text-heading"><FontAwesomeIcon icon={faGear} />Configure</WBtn><WBtn className="text-heading"><FontAwesomeIcon icon={faUsers} />Users</WBtn></div>
      </div>
      <div className="flex">
        {['Goals', 'Progress Report'].map(t => <button key={t} onClick={() => setTab(t)} className={cx('-mb-px cursor-pointer border px-[8px] py-[6px] text-[14px] text-heading', t === tab ? 'rounded-t-[3px] border-line border-b-white bg-white' : 'border-transparent')}>{t}</button>)}
      </div>
      <div className="border border-line bg-white px-[10px] pt-[10px] pb-[25px]">
        <div className="flex items-center">
          <h2 className="text-[20px] leading-[22px]">{tab === 'Goals' ? 'Overall User Goals' : 'Progress Report'}</h2>
          <div className="ml-auto flex items-center gap-[8px] text-[14px] text-heading">
            <WBtn sm className="w-[26px] justify-center px-0 text-heading"><FontAwesomeIcon icon={faChevronLeft} /></WBtn><b className="font-semibold">Jul - Dec</b><WBtn sm className="w-[26px] justify-center px-0 text-heading"><FontAwesomeIcon icon={faChevronRight} /></WBtn>
            <select className="h-[26px] w-[95px] rounded-[2px] border border-line px-[4px] text-[14px]"><option>2026</option><option>2025</option></select>
            <WBtn sm className="text-[14px] text-heading"><FontAwesomeIcon icon={faSliders} />Filters</WBtn>
          </div>
        </div>
        <div className="mt-[10px] grid grid-cols-3 gap-[20px]">
          <div className="h-[110px] border border-line p-[10px]">
            <div className="text-[16px] text-heading">Overall</div>
            <div className="mt-[14px] flex items-end gap-[16px]"><span className="text-[26px] leading-[30px] text-heading">28%</span>
              <div className="pb-[4px]"><div className="flex gap-[6px] text-[9px]"><span className="text-heading">$88,909.90</span><span className="text-muted">$320,677.00</span></div><div className="mt-[1px] flex h-[6px] w-[125px] rounded-full bg-teal"><div className="w-[28%] rounded-l-full bg-[#f5a54a]" /></div></div>
            </div>
            <div className="mt-[6px] text-[9px] text-heading"><FontAwesomeIcon icon={faArrowTrendDown} className="mr-[4px] text-[#c0392b]" />-61% vs last month</div>
          </div>
          <div className="h-[110px] border border-line p-[10px]">
            <div className="text-[16px] text-heading">Users Hit Target</div>
            <div className="mt-[14px] text-[26px] leading-[30px] text-heading">0%</div>
            <div className="mt-[6px] text-[9px] text-heading"><FontAwesomeIcon icon={faArrowTrendDown} className="mr-[4px] text-[#c0392b]" />-∞% vs last month</div>
          </div>
          <div className="h-[110px] border border-line p-[10px]">
            <div className="text-[16px] text-heading">Top User</div>
            <div className="mt-[14px] text-[26px] leading-[30px] text-heading">{OWNERS[5]}</div>
            <div className="mt-[6px] text-[9px] text-heading"><FontAwesomeIcon icon={faArrowTrendDown} className="mr-[4px] text-[#c0392b]" />37% of target</div>
          </div>
        </div>
        <table className="mt-[10px] w-full border-collapse text-[14px]">
          <thead><tr className="border-b border-line">
            <th className="w-[235px] border-r border-line px-[8px] py-[8px] text-left font-bold text-heading">User</th>
            <th className="w-[160px] border-r-2 border-line px-[8px] text-left font-bold text-heading">Locations</th>
            {MONTHS.map(([m, r]) => <th key={m} className="border-r border-line px-[8px] py-[8px] text-left text-heading"><div className="font-bold">{m}</div><div className="text-[10px] font-semibold">{r}</div></th>)}
          </tr></thead>
          <tbody>{GOAL_ROWS.map(([u, ms], i) => (
            <tr key={u} className={cx('border-b border-line', i % 2 === 1 && 'bg-[#f9f9f9]', i === GOAL_ROWS.length - 1 && 'border-b-2 border-heading')}>
              <td className="border-r border-line px-[8px] py-[10px] text-heading">{u}</td>
              <td className="border-r-2 border-line px-[8px] text-heading">1</td>
              {ms.map(([a, g], j) => (
                <td key={j} className="border-r border-line px-[6px] py-[4px] text-right">
                  <div className="text-heading">{money(a)}</div><div className="text-[10px] leading-[12px] text-muted">Goal: {money(g)}</div><GoalBar actual={a} goal={g} />
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
        <div className="flex items-center gap-[10px] bg-[#fafafa] px-[10px] py-[8px] text-[14px] text-[#999]">
          <FontAwesomeIcon icon={faBackwardStep} className="text-[11px]" /><FontAwesomeIcon icon={faCaretLeft} />
          <span className="rounded-[3px] bg-[#dfe3e2] px-[8px] py-[3px] text-heading">1</span>
          <FontAwesomeIcon icon={faCaretRight} /><FontAwesomeIcon icon={faForwardStep} className="text-[11px]" />
          <span className="ml-auto text-heading">1 - 6 of 6 items</span>
        </div>
        <div className="mt-[10px] flex justify-end"><button disabled className="h-[34px] rounded-[3px] bg-[#7ea39d] px-[12px] text-[14px] text-white">Save Changes</button></div>
      </div>
    </div>
  )
}

/* ---------------- Venue Marketplace ---------------- */
export function PublicListings() {
  const [on, setOn] = useState(false)
  return (
    <SettingsPage title="Venue Marketplace">
      <Box className="pt-[16px] pb-[35px]">
        <Notice className="py-[12px]">Manage all of your location's public listings below. If this is your first time updating your listing(s), be sure to have some photos ready to upload.</Notice>
        <div className="mt-[20px] flex border border-line px-[15px] py-[20px]">
          <div className="flex h-[56px] w-[90px] items-center justify-center bg-gradient-to-br from-[#8a5a3c] to-[#d9a066] text-white"><FontAwesomeIcon icon={faUtensils} className="text-[22px]" /></div>
          <div className="ml-[20px]">
            <div className="text-[16px] text-heading">{BRAND.location}</div>
            <div className="mt-[6px] inline-block rounded-[2px] bg-[#f2dede] px-[10px] py-[5px] text-[14px] text-[#a94442]">This listing not yet created or viewable.</div>
            <div className="mt-[14px] flex gap-[4px]"><PBtn>View Venue Marketplace</PBtn><PBtn>Edit</PBtn></div>
          </div>
          <button onClick={() => setOn(o => !o)} className="mt-[26px] mr-[30px] ml-auto flex h-[20px] w-[54px] cursor-pointer items-center border border-heading bg-white text-[9px] text-heading">
            <span className={cx('h-full w-[18px] border-heading', on ? 'order-2 border-l bg-primary' : 'border-r')} /><span className="flex-1 text-center">{on ? 'ON' : 'OFF'}</span>
          </button>
        </div>
        <Notice className="mt-[20px] w-[810px] py-[12px]">Need to add a location? Please <a href="#">submit a ticket.</a></Notice>
      </Box>
    </SettingsPage>
  )
}

/* ---------------- Notification Center ---------------- */
export function NotificationCenter() {
  return (
    <div className="px-[15px] pb-[40px]">
      <h1 className="pt-[13px] text-[30px] leading-[33px]">Notification Center</h1>
      <div className="mt-[22px] flex justify-end gap-[4px]"><PBtn sm className="h-[30px] px-[12px]">Mark this Page as Read</PBtn><PBtn sm className="h-[30px] px-[12px]">Mark All as Read</PBtn></div>
      <div className="mt-[2px] border-b-2 border-line"><span className="inline-block rounded-t-[3px] bg-primary px-[10px] py-[6px] text-[14px] font-semibold text-white">Notifications</span></div>
      <div className="bg-white px-[10px] py-[16px] text-[14px]">There are no notices in this folder.</div>
    </div>
  )
}
