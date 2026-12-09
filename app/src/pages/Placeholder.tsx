import { PageHeader } from '../components/ui'

/** Temporary page until the section is built (see research/BUILD_TASKS.md). */
export default function Placeholder({ title }: { title: string }) {
  return (
    <div>
      <PageHeader title={title} />
      <div className="mx-[15px] border-t border-line bg-white p-[10px] text-[14px]">
        This page is not built yet. Reference: <code>research/SPEC.md</code>.
      </div>
    </div>
  )
}
