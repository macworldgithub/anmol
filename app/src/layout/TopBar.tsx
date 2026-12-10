import { useNavigate } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faPlus, faBarsStaggered } from '@fortawesome/free-solid-svg-icons'
import { faBell, faCircleQuestion } from '@fortawesome/free-regular-svg-icons'
import { Dropdown, MenuItem } from '../components/ui'
import { BRAND } from '../brand'
import { logout } from '../api/session'
import { post } from '../api/client'
import { IcArrowToLine, IcBubbleLines } from './navIcons'

const iconBtn = 'inline-flex h-[34px] w-[34px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border border-transparent text-icon hover:bg-icon-hover'

export function TopBar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  const nav = useNavigate()
  return (
    <header
      className="fixed top-0 right-0 z-[1010] flex h-[54px] items-center gap-4 border-b border-topbar-line bg-white px-3"
      style={{ left: collapsed ? 46 : 210 }}
    >
      <div className="flex min-w-0 flex-auto items-center gap-3">
        <button className={iconBtn} onClick={onToggle} aria-label="Collapse sidebar">
          {collapsed ? <FontAwesomeIcon icon={faBarsStaggered} className="text-[16px]" /> : <IcArrowToLine className="h-[16px] w-[16px]" />}
        </button>

        <Dropdown
          trigger={() => (
            <button className="inline-flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-full bg-avatar text-[14px] text-white" aria-label="My Profile">
              {BRAND.user.initials}
            </button>
          )}
        >
          <div className="px-5 py-[6px] text-[14px] font-medium text-heading">{BRAND.user.first} {BRAND.user.last}</div>
          <MenuItem onClick={() => nav('/settings')}>Settings</MenuItem>
          <MenuItem onClick={() => nav('/profile')}>My Profile</MenuItem>
          <MenuItem onClick={() => { void logout() }}>Log Out</MenuItem>
        </Dropdown>

        <Dropdown trigger={() => <button className={iconBtn} aria-label="Notifications"><FontAwesomeIcon icon={faBell} className="text-[16px]" /></button>}>
          <MenuItem>Settings</MenuItem>
          <MenuItem>Mute</MenuItem>
          <MenuItem onClick={() => { void post('/notifications/mark_all_read') }}>Mark All as Read</MenuItem>
          <div className="my-[5px] h-px bg-[#e5e5e5]" />
          <MenuItem onClick={() => nav('/notification_center')}>View all notifications</MenuItem>
        </Dropdown>

        <Dropdown trigger={() => <button className={iconBtn} aria-label="Discussions"><IcBubbleLines className="h-[17px] w-[17px]" /></button>}>
          <div className="px-5 py-3 text-[13px] text-muted">No unread discussions</div>
          <MenuItem onClick={() => nav('/discussion_center')}>View all Discussions</MenuItem>
        </Dropdown>

        <button className={iconBtn} aria-label="Help"><FontAwesomeIcon icon={faCircleQuestion} className="text-[16px]" /></button>

        <label className="sr-only" htmlFor="search_input">Search</label>
        <input
          id="search_input"
          placeholder={`Search ${BRAND.name}`}
          className="h-[30px] w-[301px] rounded-[4px] border border-[#dddfe2] bg-white px-2 text-[14px] text-[#262624] outline-none placeholder:text-[#8a8a8a] focus:border-primary"
        />
      </div>

      <div className="flex flex-none items-center gap-3">
        <Dropdown
          align="right"
          menuClassName="mt-[4px] w-[178px] rounded-[6px] border-[#e3e3e3] py-[6px] shadow-[0_4px_14px_rgba(0,0,0,0.12)]"
          trigger={() => (
            <button className="inline-flex h-[34px] cursor-pointer items-center gap-[10px] rounded-[3px] bg-primary px-3 text-[14px] text-white hover:bg-primary-hover">
              <FontAwesomeIcon icon={faPlus} className="text-[14px]" />
              New
            </button>
          )}
        >
          <MenuItem className="py-[8px] pl-[34px]" onClick={() => nav('/leads/new')}>New lead</MenuItem>
          <MenuItem className="py-[8px] pl-[34px]" onClick={() => nav('/events/new')}>New event</MenuItem>
        </Dropdown>
      </div>
    </header>
  )
}
