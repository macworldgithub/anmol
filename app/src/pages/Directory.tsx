import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFilter, faEnvelope, faBuilding, faStar } from '@fortawesome/free-solid-svg-icons'
import { Avatar, Button } from '../components/ui'
import { Chip, NavTabs, ViewDropdown } from '../components/kit'
import { ACCOUNTS, CONTACTS, accountById, contactById, initials } from '../data/seed'

export default function Directory({ tab }: { tab: 'contacts' | 'accounts' }) {
  const nav = useNavigate()
  const [view, setView] = useState('recent')
  const [q, setQ] = useState('')
  const [applied, setApplied] = useState('')
  const isC = tab === 'contacts'
  const noun = isC ? 'Contacts' : 'Accounts'

  const contacts = CONTACTS.filter(c => `${c.first} ${c.last} ${c.email}`.toLowerCase().includes(applied.toLowerCase()))
  const accounts = ACCOUNTS.filter(a => a.name.toLowerCase().includes(applied.toLowerCase()))

  return (
    <div className="px-[15px] pb-[30px]">
      <nav className="px-[15px] pt-[10px] text-[14px]"><Link to="/settings" className="text-body">Settings</Link><span className="mx-[8px] text-[#ccc]">/</span><span className="text-body">Directory</span></nav>
      <h1 className="pt-[22px] pb-[30px] text-[30px] leading-[33px]">Directory</h1>
      <NavTabs tabs={[{ key: 'accounts', label: 'Accounts' }, { key: 'contacts', label: 'Contacts' }]} value={tab} onChange={k => nav(`/${k}`)} />
      <div className="border border-t-0 border-line bg-white p-[20px]">
        <ViewDropdown value={view} onChange={setView} options={[{ value: 'recent', label: `Recent ${noun}` }, { value: 'mine', label: `My ${noun}` }, { value: 'all', label: `All ${noun}` }]} />
        <form className="mt-[30px]" onSubmit={e => { e.preventDefault(); setApplied(q) }}>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${noun}...`} className="h-[34px] w-[520px] border border-[#e5e6e7] px-3 text-[14px] outline-none focus:border-primary" />
          <div className="mt-[10px] flex gap-[4px]">
            <Button type="submit">Search</Button>
            <Button type="button" variant="white" className="border-line"><FontAwesomeIcon icon={faFilter} className="text-[12px]" />Filters</Button>
            <Button type="button" variant="white" className="border-line" onClick={() => { setQ(''); setApplied('') }}>Clear All</Button>
          </div>
        </form>

        <div className="mt-[20px] flex justify-end border-y border-line py-[5px] pr-[15px]">
          <Button onClick={() => nav(isC ? '/contacts/new' : '/accounts/new')}>{isC ? <FontAwesomeIcon icon={faEnvelope} /> : <FontAwesomeIcon icon={faBuilding} />}Create New {isC ? 'Contact' : 'Account'}</Button>
        </div>

        {isC ? (
          <div className="grid grid-cols-3 gap-[30px] px-[20px] pt-[20px]">
            {contacts.map(c => {
              const acc = accountById(c.accountId)
              return (
                <div key={c.id} className="flex h-[170px] gap-[20px] border border-line p-[20px_20px_20px_70px]">
                  <Avatar initials={initials(`${c.first} ${c.last}`)} size={50} fontSize={20} />
                  <div className="space-y-[4px] pl-[48px]">
                    <Link to={`/contacts/${c.id}`} className="block text-[16px] leading-[17.6px] font-semibold text-heading">{c.first} {c.last}{c.star && <FontAwesomeIcon icon={faStar} className="ml-[4px] text-[14px]" />}</Link>
                    <Link to={`/accounts/${acc?.id}`} className="block pt-[8px] text-[14px] font-bold">{acc?.name}</Link>
                    <div className="text-[14px]">{c.email}</div>
                    <div className="text-[14px]">{c.phone}<Chip tone="mint">Main</Chip></div>
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <table className="mt-[20px] w-full border-collapse">
            <thead>
              <tr className="text-left text-[14px] font-bold text-heading">
                <th className="w-[49%] border-b border-line px-[18px] py-[10px]">Name</th>
                <th className="w-[20%] border-b border-line py-[10px]">Contact</th>
                <th className="border-b border-line py-[10px]">Website</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a, i) => (
                <tr key={a.id} className={i % 2 === 0 ? 'bg-[#f9f9f9]' : ''}>
                  <td className="px-[18px] py-[8px] text-[14px]"><Link to={`/accounts/${a.id}`} className="text-body">{a.name}</Link>{contactById(a.contactIds[0])?.phone && i % 3 !== 2 && <div className="text-[12px] text-muted">{contactById(a.contactIds[0])?.phone}</div>}</td>
                  <td className="py-[8px] text-[14px]">{a.contactIds.length} contact{a.contactIds.length > 1 && 's'}</td>
                  <td className="py-[8px] text-[14px]">{a.website && <a href="#">{a.website}</a>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
