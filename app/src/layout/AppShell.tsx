import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { PHONE_TABLET, SMALL_LAPTOP, useMedia } from './useMedia'

/** Sidebar widths: full, and icons only. */
const FULL = 210, ICONS = 46

export function AppShell() {
  const location = useLocation()
  const flash = (location.state as { flash?: string } | null)?.flash
  // Phones and tablets get a slide-out menu; small laptops start with the icon-only sidebar; wider screens with
  // the full one. The user's own toggle holds until the window crosses one of those sizes.
  const phone = useMedia(PHONE_TABLET)
  const small = useMedia(SMALL_LAPTOP)
  const [choice, setChoice] = useState<{ collapsed: boolean; at: string } | null>(null)
  const size = phone ? 'phone' : small ? 'small' : 'wide'
  const collapsed = choice?.at === size ? choice.collapsed : size === 'small'
  // The slide-out menu stays open only on the page it was opened on, so following a link closes it.
  const [menuOpenOn, setMenuOpenOn] = useState<string | null>(null)
  const menuOpen = phone && menuOpenOn === location.pathname
  const left = phone ? 0 : collapsed ? ICONS : FULL

  return (
    <div className="min-h-full bg-page">
      <Sidebar collapsed={!phone && collapsed} drawer={phone} open={menuOpen} onClose={() => setMenuOpenOn(null)} />
      <TopBar left={left} collapsed={phone ? !menuOpen : collapsed} phone={phone}
        onToggle={() => phone ? setMenuOpenOn(menuOpen ? null : location.pathname) : setChoice({ collapsed: !collapsed, at: size })} />
      <main className="pt-[54px]" style={{ marginLeft: left, ['--shell-left' as string]: `${left}px` }}>
        {/* Flash bar, e.g. after a refused edit (research/screenshots/63-account-edit.png) */}
        {flash && <div className="mx-[15px] mt-[5px] -mb-[1px] flex min-h-[37px] items-center bg-rv-chip px-[8px] py-[6px] text-[15px] font-semibold text-body sm:mr-[21px]">{flash}</div>}
        <Outlet />
      </main>
    </div>
  )
}
