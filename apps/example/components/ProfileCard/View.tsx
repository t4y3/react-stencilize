import { type VariantProps, tv } from 'tailwind-variants'

const profileCard = tv({
  slots: {
    base: 'overflow-hidden rounded-[3px] border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#120f11]',
    avatar: 'object-cover ss-object',
    name: 'font-bold text-neutral-950 dark:text-neutral-100 ss-text-[10]',
    role: 'text-sm text-neutral-500 dark:text-neutral-400 ss-text-[8]',
    bio: 'text-sm text-neutral-600 dark:text-neutral-300',
    links: 'flex gap-2',
    link: 'rounded-[2px] border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:border-neutral-950 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300 ss-text-[5]',
  },
  variants: {
    variant: {
      default: {
        base: 'p-6',
        avatar: 'mx-auto mb-4 size-24 rounded-[3px]',
        name: 'text-center text-lg',
        role: 'text-center',
        bio: 'mt-3 text-center ss-text-[24/14]',
        links: 'mt-4 justify-center',
      },
      compact: {
        base: 'flex items-center gap-4 p-4',
        avatar: 'size-14 shrink-0 rounded-[2px]',
        name: 'text-base',
        role: '',
        bio: 'mt-1 ss-text-[17/11]',
        links: 'mt-2',
      },
    },
  },
  defaultVariants: {
    variant: 'default',
  },
})

export type ProfileCardData = {
  image: string
  name: string
  role: string
  bio: string
  socials: { label: string }[]
}

type ProfileCardVariant = VariantProps<typeof profileCard>

export const ProfileCardView = ({
  profile,
  variant,
}: {
  profile: ProfileCardData
  variant?: ProfileCardVariant['variant']
}) => {
  const styles = profileCard({ variant })

  return (
    <div className={styles.base()}>
      <img src={profile.image} alt={profile.name} className={styles.avatar()} />
      <div>
        <h3 className={styles.name()}>{profile.name}</h3>
        <p className={styles.role()}>{profile.role}</p>
        <p className={styles.bio()}>{profile.bio}</p>
        <div className={styles.links()}>
          {profile.socials.map((social) => (
            <span key={social.label} className={styles.link()}>
              {social.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
