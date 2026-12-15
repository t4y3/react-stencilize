import { useId, useMemo, useState } from 'react'

export type ReleaseItem = {
  id: string
  version: string
  summary: string
  status: 'stable' | 'beta'
}

const StatusBadge = ({ status }: { status: 'stable' | 'beta' }) => {
  const tone =
    status === 'stable'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
      : 'bg-[#ffebf5] text-[#d60066] border-[#ff1f8f]/30 dark:bg-[#ff2e97]/15 dark:text-[#ff5cad] dark:border-[#ff2e97]/30'

  return (
    <span
      className={`inline-flex shrink-0 rounded-[2px] border px-2 py-0.5 text-[11px] font-medium ss-text-[4] ${tone}`}
    >
      {status}
    </span>
  )
}

export const ReleasePanelView = ({
  projectName,
  releases,
}: {
  projectName: string
  releases: ReleaseItem[]
}) => {
  // Real React Hooks (useState, useMemo, useId) + onClick handlers + nested <StatusBadge />
  const [expanded, setExpanded] = useState(true)
  const headingId = useId()
  const countLabel = useMemo(() => `${releases.length} releases`, [releases.length])

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-[3px] border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#120f11]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4
            id={headingId}
            className="text-sm font-semibold text-neutral-950 dark:text-neutral-100 ss-text-[9]"
          >
            {projectName}
          </h4>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 ss-text-[6]">{countLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="rounded-[2px] border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-800 hover:border-neutral-950 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-200 ss-text-[4]"
        >
          {expanded ? 'Hide' : 'Show'}
        </button>
      </div>

      {expanded && (
        <ul className="mt-3 space-y-2 border-t border-neutral-200 pt-3 dark:border-neutral-800">
          {releases.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-[2px] border border-neutral-200/80 bg-[#f6f6f6] px-3 py-2 dark:border-neutral-800 dark:bg-[#171316]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-mono font-semibold text-neutral-950 dark:text-neutral-100 ss-text-[5]">
                  {item.version}
                </p>
                <p className="truncate text-xs text-neutral-600 dark:text-neutral-400 ss-text-[14]">
                  {item.summary}
                </p>
              </div>
              <StatusBadge status={item.status} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
