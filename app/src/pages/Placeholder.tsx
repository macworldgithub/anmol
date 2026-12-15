import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui'

/** The page for an address EventDesk doesn't have. */
export default function Placeholder({ title }: { title: string }) {
  return (
    <div>
      <PageHeader title={title} />
      <div className="mx-[15px] border-t border-line bg-white p-[10px] text-[14px]">
        There is no page at this address. It may have been moved, or the link may be mistyped. <Link to="/">Go to the Dashboard</Link>
      </div>
    </div>
  )
}
