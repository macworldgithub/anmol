import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

export function AppShell() {
  const [collapsed, setCollapsed] = useState(false)
  const flash = (useLocation().state as { flash?: string } | null)?.flash
  return (
    <div className="min-h-full bg-page">
      <Sidebar collapsed={collapsed} />
      <TopBar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
      <main className="pt-[54px]" style={{ marginLeft: collapsed ? 46 : 210, ['--shell-left' as string]: `${collapsed ? 46 : 210}px` }}>
        {/* Flash bar, e.g. after a refused edit (research/screenshots/63-account-edit.png) */}
        {flash && <div className="ml-[15px] mr-[21px] mt-[5px] -mb-[1px] flex h-[37px] items-center bg-rv-chip px-[8px] text-[15px] font-semibold text-body">{flash}</div>}
        <Outlet />
      </main>
    </div>
  )
}
