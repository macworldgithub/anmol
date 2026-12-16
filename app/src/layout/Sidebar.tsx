import { Link, NavLink } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core'
import type { ReactNode } from 'react'
import { faUsers, faBinoculars, faBoxArchive } from '@fortawesome/free-solid-svg-icons'
import { faBookmark, faSquareCheck, faBuilding, faChartBar, faStar, faLightbulb } from '@fortawesome/free-regular-svg-icons'
import { IcBubbleLines, IcCalendar, IcGauge, IcMegaphone, IcNotebook, IcPin } from './navIcons'
import { BRAND } from '../brand'
import { RECENTLY_VIEWED } from '../data/seed'

const ic = 'h-[18px] w-[20px] shrink-0'
const fa = (i: IconDefinition) => <FontAwesomeIcon icon={i} className="w-4 shrink-0 text-[16px]" />

const PRIMARY: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/', label: 'Dashboard', icon: <IcGauge className={ic} /> },
  { to: '/calendar', label: 'Calendar', icon: <IcCalendar className={ic} /> },
  { to: '/discussion_center', label: 'Discussions', icon: <IcBubbleLines className={ic} /> },
  { to: '/leads', label: 'Leads', icon: <IcMegaphone className={ic} /> },
  { to: '/bookings', label: 'Bookings', icon: fa(faBookmark) },
  { to: '/events', label: 'Events', icon: <IcNotebook className={ic} /> },
  { to: '/tasks', label: 'Tasks', icon: fa(faSquareCheck) },
  { to: '/contacts', label: 'Contacts', icon: fa(faUsers) },
  { to: '/accounts', label: 'Accounts', icon: fa(faBuilding) },
  { to: '/reports', label: 'Reports', icon: fa(faChartBar) },
]

const SECONDARY: { label: string; icon: IconDefinition }[] = [
  { label: 'Marketplace', icon: faBoxArchive },
  { label: 'Success Center', icon: faBinoculars },
  { label: 'Partnerships', icon: faStar },
  { label: 'Productivity +', icon: faLightbulb },
]

const row = 'relative box-border flex items-center pr-[10px] pl-[14px] py-[6px] no-underline hover:no-underline'

/** Left navigation. `drawer` (phones and tablets) slides it in over the page while `open`, with a backdrop that
 *  closes it; otherwise it is docked, full width or `collapsed` to icons (names show as tooltips). */
export function Sidebar({ collapsed, drawer = false, open = false, onClose }: { collapsed: boolean; drawer?: boolean; open?: boolean; onClose?: () => void }) {
  return (
    <>
    {drawer && open && <div className="fixed inset-0 z-[2000] bg-black/40" onClick={onClose} aria-hidden="true" />}
    <nav
      aria-label="Main"
      inert={drawer && !open}
      className={`fixed inset-y-0 left-0 z-[2001] flex flex-col overflow-y-auto bg-nav font-medium text-nav-text-active [scrollbar-width:none] ${drawer ? 'transition-transform duration-200 ease-out' : ''} ${drawer && !open ? '-translate-x-full' : ''} ${drawer && open ? 'shadow-[4px_0_16px_rgba(0,0,0,0.3)]' : ''}`}
      style={{ width: collapsed ? 46 : 210 }}
    >
      {/* Logo: our own wordmark, 22px tall like the reference */}
      <div className="flex items-center p-4">
        <span className="text-[19px] leading-[22px] font-semibold tracking-[-0.2px] text-white">
          {collapsed ? BRAND.name[0].toLowerCase() : BRAND.name.toLowerCase()}
          <span className="text-avatar">•</span>
        </span>
      </div>

      <a className={`${row} h-[42px] gap-2 text-white hover:bg-nav-active`} href="#" title={collapsed ? BRAND.location : undefined}>
        <IcPin className="h-[18px] w-[16px] shrink-0" />
        {!collapsed && <span className="truncate text-[14px] leading-[19.88px]">{BRAND.location}</span>}
      </a>

      <ul className="m-0 list-none p-0">
        {PRIMARY.map(item => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/'}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `${row} h-[46px] gap-[10px] ${isActive ? 'nav-swoop bg-nav-active text-nav-text-active' : 'text-nav-text hover:bg-nav-active hover:text-nav-text-active'}`
              }
            >
              {item.icon}
              {!collapsed && <span className="truncate text-[14px] leading-[19.88px]">{item.label}</span>}
            </NavLink>
          </li>
        ))}
      </ul>

      <hr className="my-2 h-px shrink-0 border-0 bg-[rgba(250,251,247,0.2)]" />

      {!collapsed && (
        <>
          <h3 className="m-0 px-[10px] py-1 text-[14px] leading-[1.42] font-bold text-white">Recently Viewed</h3>
          <ul className="m-0 list-none p-0">
            {RECENTLY_VIEWED.map(rv => (
              <li key={rv.to}>
                <Link to={rv.to} className={`${row} h-[28px] gap-[10px] text-nav-text hover:bg-nav-active hover:no-underline`}>
                  <span className="box-border inline-flex min-h-4 min-w-4 items-center justify-center rounded-[4px] border border-rv-chip bg-rv-chip p-[2px] text-[10px] leading-[10px] font-bold text-rv-chip-text">
                    {rv.type}
                  </span>
                  <span className="truncate text-[12px] leading-[18px] font-medium text-nav-text">{rv.name}</span>
                </Link>
              </li>
            ))}
          </ul>
          <hr className="my-2 h-px shrink-0 border-0 bg-[rgba(250,251,247,0.2)]" />
        </>
      )}

      <ul className="m-0 list-none p-0">
        {SECONDARY.map(item => (
          <li key={item.label}>
            <a href="#" title={collapsed ? item.label : undefined} className={`${row} h-[42px] gap-[10px] text-nav-text hover:bg-nav-active hover:text-nav-text-active`}>
              <FontAwesomeIcon icon={item.icon} className="w-4 shrink-0 text-[16px]" />
              {!collapsed && <span className="truncate text-[14px] leading-[19.88px]">{item.label}</span>}
            </a>
          </li>
        ))}
      </ul>
    </nav>
    </>
  )
}
