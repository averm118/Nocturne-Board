import type { Member } from '../lib/types'
import { cx, initials } from '../lib/utils'

interface Props {
  member: Member
  size?: 'sm' | 'md' | 'lg'
  /** Border colour, so stacked avatars read as separate discs. */
  ring?: string
  title?: string
}

export function Avatar({ member, size = 'md', ring, title }: Props) {
  return (
    <span
      className={cx('avatar', size === 'lg' && 'avatar--lg', size === 'sm' && 'avatar--sm')}
      style={{ '--tint': member.color, ...(ring ? { '--ring': ring } : {}) } as React.CSSProperties}
      title={title ?? (member.role ? `${member.name} · ${member.role}` : member.name)}
    >
      {initials(member.name)}
    </span>
  )
}

/** Overlapping run of avatars, capped with a +N disc. */
export function AvatarStack({
  members,
  max = 3,
  size = 'sm',
  ring,
}: {
  members: Member[]
  max?: number
  size?: 'sm' | 'md' | 'lg'
  ring?: string
}) {
  if (members.length === 0) return null
  const shown = members.slice(0, max)
  const rest = members.length - shown.length

  return (
    <>
      {shown.map((m) => (
        <Avatar key={m.id} member={m} size={size} ring={ring} />
      ))}
      {rest > 0 && (
        <span className="stack__more" title={members.slice(max).map((m) => m.name).join(', ')}>
          +{rest}
        </span>
      )}
    </>
  )
}
