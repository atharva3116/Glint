import type { ReactNode } from 'react';
import { cn } from '@/components/ui/profile-card-utils/cn';
import type { IconComponent } from '@/components/ui/profile-card-utils/types';
import { Avatar } from '@/components/ui/profile-card-utils/avatar';
import { Surface } from '@/components/ui/profile-card-utils/surface';
import { Text } from '@/components/ui/profile-card-utils/text';

export interface ProfileCardStat {
  /** What is being counted — "Saved Scans". */
  label: string;
  /** The figure, already formatted — "12". */
  value: ReactNode;
}

export interface ProfileCardLink {
  /** Network or destination — "LinkedIn". The accessible name when the link shows only its icon. */
  label: string;
  href: string;
  /** Glyph for the link. With one, the link shows the icon alone. */
  icon?: IconComponent;
}

export type ProfileCardVariant = 'full' | 'compact';

export interface ProfileCardProps {
  /** Full name. Drives the avatar initials and the heading. */
  name: string;
  /** Job title, email, or handle, under the name. */
  role?: ReactNode;
  /** Portrait URL. Without one the avatar shows initials. */
  avatarSrc?: string;
  /** Banner image URL across the top of the full card. Omitted, a soft accent gradient band is drawn instead. */
  coverSrc?: string;
  /** A sentence or two about the person or account. Full variant only. */
  bio?: ReactNode;
  /** Counts in a row under the bio — scans, connected apps, priority signals. Full variant only. */
  stats?: ProfileCardStat[];
  /** Social and web links. */
  links?: ProfileCardLink[];
  /** The main action — e.g. Log out. Usually a Button. */
  primaryAction?: ReactNode;
  /** The lesser action beside it — e.g. Manage apps. */
  secondaryAction?: ReactNode;
  /** full is the standalone card with cover, bio and stats; compact is a single row for lists. */
  variant?: ProfileCardVariant;
  /** Heading level for the name, so the card fits the page outline. */
  headingLevel?: 'h2' | 'h3' | 'h4';
  /** Merged last, so it wins. */
  className?: string;
}

export function ProfileCard({
  name,
  role,
  avatarSrc,
  coverSrc,
  bio,
  stats,
  links,
  primaryAction,
  secondaryAction,
  variant = 'full',
  headingLevel: Heading = 'h3',
  className,
}: ProfileCardProps) {
  const actions = (primaryAction || secondaryAction) && (
    <div
      className={cn(
        'flex items-center gap-2',
        variant === 'full' && 'w-full [&>*]:flex-1'
      )}
    >
      {secondaryAction}
      {primaryAction}
    </div>
  );

  const linkRow = links && links.length > 0 && (
    <ul className="m-0 flex list-none flex-wrap items-center gap-1 p-0">
      {links.map((link) => {
        const Icon = link.icon;
        const isHash = link.href.startsWith('#');
        return (
          <li key={link.href}>
            <a
              href={link.href}
              target={isHash ? undefined : '_blank'}
              rel={isHash ? undefined : 'noopener noreferrer'}
              aria-label={Icon ? link.label : undefined}
              title={Icon ? link.label : undefined}
              className={cn(
                'inline-flex items-center justify-center rounded-full text-[var(--color-ink-soft)] transition-colors hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
                Icon ? 'size-8' : 'h-8 px-2.5 text-[12px] font-semibold'
              )}
            >
              {Icon ? <Icon size={16} strokeWidth={2} aria-hidden="true" /> : link.label}
            </a>
          </li>
        );
      })}
    </ul>
  );

  if (variant === 'compact') {
    return (
      <Surface
        variant="card"
        padding="md"
        className={cn('flex-row items-center gap-3 shadow-none', className)}
      >
        <Avatar name={name} src={avatarSrc} size="md" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
          <Text as={Heading} size="body" truncate>
            {name}
          </Text>
          {role && (
            <Text size="caption" tone="faint" truncate>
              {role}
            </Text>
          )}
        </div>
        {linkRow}
        {actions}
      </Surface>
    );
  }

  return (
    <Surface variant="card" className={cn('overflow-hidden', className)}>
      <div className="relative h-24 bg-gradient-to-br from-[#0e1f3d] via-[#2b4d9e] to-[#2fe0d0]">
        {coverSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={coverSrc} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
        )}
      </div>
      <div className="flex flex-col items-center gap-4 px-5 pb-5 text-center">
        <Avatar
          name={name}
          src={avatarSrc}
          size="lg"
          className="-mt-8 ring-4 ring-[var(--color-surface)] shadow-md"
        />
        <div className="flex flex-col items-center gap-1">
          <Text as={Heading} size="heading">
            {name}
          </Text>
          {role && (
            <Text size="label" tone="faint">
              {role}
            </Text>
          )}
        </div>
        {bio && (
          <Text
            size="body"
            weight="normal"
            tone="soft"
            leading="normal"
            className="max-w-[38ch]"
          >
            {bio}
          </Text>
        )}
        {stats && stats.length > 0 && (
          <dl className="m-0 grid w-full auto-cols-fr grid-flow-col divide-x divide-[var(--color-line)] rounded-[var(--radius-tile)] border border-[var(--color-line)] bg-[var(--color-surface-muted)] py-2.5">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className="flex flex-col-reverse items-center gap-1 px-2"
              >
                <dt>
                  <Text as="span" size="caption" tone="faint">
                    {stat.label}
                  </Text>
                </dt>
                <dd className="m-0">
                  <Text as="span" size="stat" tabular>
                    {stat.value}
                  </Text>
                </dd>
              </div>
            ))}
          </dl>
        )}
        {linkRow}
        {actions}
      </div>
    </Surface>
  );
}

export default ProfileCard;
