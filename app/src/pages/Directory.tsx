import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFilter, faEnvelope, faBuilding, faStar } from '@fortawesome/free-solid-svg-icons'
import { Avatar, Button } from '../components/ui'
import { Chip, NavTabs, ViewDropdown, cx } from '../components/kit'
import { ACCOUNTS, CONTACTS, accountById, contactById, initials } from '../data/seed'

export default function Directory({ tab }: { tab: 'contacts' | 'accounts' }) {
  const nav = useNavigate()
  const [view, setView] = useState('recent')
  const [q, setQ] = useState('')
  const [applied, setApplied] = useState('')
  const isC = tab === 'contacts'
  const noun = isC ? 'Contacts' : 'Accounts'

  const recent = view === 'recent' && !applied
  // names and emails match as typed; phone numbers match on their digits ("555-0118" finds "(312) 555-0118")
  const needle = applied.trim().toLowerCase(), digits = needle.replace(/\D/g, '')
  const hit = (text: string, phones: string[] = []) => text.toLowerCase().includes(needle) || (digits.length >= 3 && phones.some(p => p.replace(/\D/g, '').includes(digits)))
  const contacts = CONTACTS.filter(c => hit(`${c.first} ${c.last} ${(c.emails?.length ? c.emails : [c.email]).join(' ')}`, c.phones?.length ? c.phones : [c.phone])).slice(0, recent ? 20 : undefined)
  const accounts = ACCOUNTS.filter(a => hit(a.name, a.phones)).slice(0, recent ? 16 : undefined)

  return (
    <div className="px-[15px] pb-[30px]">
      <nav className="px-[15px] pt-[10px] text-[14px]"><Link to="/settings" className="text-body">Settings</Link><span className="mx-[8px] text-[#ccc]">/</span><span className="text-body">Directory</span></nav>
      <h1 className="pt-[22px] pb-[30px] text-[30px] leading-[33px]">Directory</h1>
      <NavTabs tabs={[{ key: 'accounts', label: 'Accounts' }, { key: 'contacts', label: 'Contacts' }]} value={tab} onChange={k => nav(`/${k}`)} tabCls="pr-[20px] pl-[25px]" />
      <div className="border border-t-0 border-line bg-white p-[12px] sm:p-[20px]">
        <ViewDropdown value={view} onChange={setView} options={[{ value: 'recent', label: `Recent ${noun}` }, { value: 'mine', label: `My ${noun}` }, { value: 'all', label: `All ${noun}` }]} />
        <form className="mt-[30px]" onSubmit={e => { e.preventDefault(); setApplied(q) }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${noun}...`} className="h-[34px] w-[520px] max-w-full border border-[#e5e6e7] px-3 text-[14px] outline-none focus:border-primary" />
          <div className="mt-[10px] flex flex-wrap gap-[4px]">
            <Button type="submit">Search</Button>
            <Button type="button" variant="white" className="border-line"><FontAwesomeIcon icon={faFilter} className="text-[12px]" />Filters</Button>
            <Button type="button" variant="white" className="border-line" onClick={() => { setQ(''); setApplied('') }}>Clear All</Button>
          </div>
        </form>

        <div className={cx('flex justify-end', isC ? 'mt-[16px] pt-[5px]' : 'mt-[20px] border-y border-line py-[5px] pr-[15px]')}>
          <Button onClick={() => nav(isC ? '/contacts/new' : '/accounts/new')}>{isC ? <FontAwesomeIcon icon={faEnvelope} /> : <FontAwesomeIcon icon={faBuilding} />}Create New {isC ? 'Contact' : 'Account'}</Button>
        </div>

        {isC ? (
          <div className="mt-[11px] grid grid-cols-1 gap-x-[30px] gap-y-[20px] border-x border-b border-line px-[10px] pt-[20px] pb-[20px] sm:px-[20px] sm:pt-[40px] md:grid-cols-2 xl:grid-cols-3">
            {contacts.map(c => {
              const acc = accountById(c.accountId)
              return (
                <div key={c.id} className="flex min-h-[170px] min-w-0 gap-[20px] border border-line p-[20px] 2xl:pl-[70px]">
                  <Avatar initials={initials(`${c.first} ${c.last}`)} size={50} fontSize={20} />
                  <div className="min-w-0 break-words 2xl:pl-[48px]">
                    <Link to={`/contacts/${c.id}`} className="block h-[20px] text-[16px] leading-[20px] font-semibold text-heading">{c.first} {c.last}{c.star && <FontAwesomeIcon icon={faStar} className="ml-[4px] text-[14px]" />}</Link>
                    <Link to={`/accounts/${acc?.id}`} className="mt-[10px] block text-[14px] leading-[20px] font-bold">{acc?.name}</Link>
                    <div className="text-[14px] leading-[20px]">{c.email}</div>
                    <div className="mt-[5px] text-[14px] leading-[20px]">{c.phone}<Chip tone="mint">Main</Chip></div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="overflow-x-auto"><table className="mx-[10px] mt-[16px] mb-[40px] w-[calc(100%-20px)] min-w-[520px] table-fixed border-collapse">
            <thead>
              <tr className="text-left text-[14px] font-bold text-heading">
                <th className="w-[55%] border-b border-line px-[8px] py-[7px]">Name</th>
                <th className="w-[20%] border-b border-line py-[7px]">Contact</th>
                <th className="border-b border-line py-[7px]">Website</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a, i) => (
                <tr key={a.id} className={cx('border-b border-line align-top', i % 2 === 0 && 'bg-[#f9f9f9]')}>
                  <td className="px-[8px] py-[10px] text-[14px] leading-[21px]"><Link to={`/accounts/${a.id}`} className="text-body">{a.name}</Link>{contactById(a.contactIds[0])?.phone && i % 3 !== 2 && <div className="text-[14px] leading-[20px] text-body">{contactById(a.contactIds[0])?.phone}</div>}</td>
                  <td className="py-[10px] text-[14px] leading-[21px]">{a.contactIds.length} contact{a.contactIds.length > 1 && 's'}</td>
                  <td className="py-[10px] text-[14px] leading-[21px]">{a.website && <a href="#">{a.website}</a>}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </div>
    </div>
  )
}
