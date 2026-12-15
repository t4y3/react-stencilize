export type UserData = {
  image: string
  name: string
  role: string
  description: string
}

export const UserView = ({ user }: { user: UserData }) => {
  return (
    <div className="flex items-center gap-4 rounded-[3px] border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-[#120f11]">
      <img
        src={user.image}
        alt={user.name}
        className="size-14 shrink-0 rounded-[2px] object-cover ss-object"
      />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <h4 className="truncate text-base font-semibold text-neutral-950 dark:text-neutral-100 ss-text-[7]">
            {user.name}
          </h4>
          <span className="inline-flex rounded-[2px] bg-[#ffebf5] px-1.5 py-0.5 text-[11px] font-medium text-[#d60066] dark:bg-[#ff2e97]/15 dark:text-[#ff5cad] ss-text-[4]">
            {user.role}
          </span>
        </div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 ss-text-[20/12]">
          {user.description}
        </p>
      </div>
    </div>
  )
}
