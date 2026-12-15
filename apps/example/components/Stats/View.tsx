export type StatData = {
  label: string
  value: string
  change: string
  positive: boolean
}

export type StatsData = {
  stats: StatData[]
}

export const StatsView = ({ data }: { data: StatsData }) => {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {data.stats.map((stat) => (
        <div
          key={stat.label}
          className="rounded-[3px] border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#120f11]"
        >
          <p className="truncate text-sm text-neutral-500 dark:text-neutral-400 ss-text-[5]">
            {stat.label}
          </p>
          <p className="mt-1 truncate text-2xl font-bold tabular-nums text-neutral-950 dark:text-neutral-100 ss-text-[3]">
            {stat.value}
          </p>
          <p
            className={`mt-1 truncate text-sm font-medium tabular-nums ss-text-[3] ${
              stat.positive
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {stat.change}
          </p>
        </div>
      ))}
    </div>
  )
}
