import { UserRound } from 'lucide-react';

type AvatarProps = {
  name: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
};

const SIZES = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-24 text-2xl',
};

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar({ name, photoUrl, size = 'md' }: AvatarProps) {
  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${SIZES[size]} shrink-0 rounded-full border border-line object-cover`}
      />
    );
  }

  const label = initials(name);

  return (
    <span
      className={`${SIZES[size]} grid shrink-0 place-items-center rounded-full bg-accent-soft font-bold text-accent-strong`}
      aria-hidden={label ? undefined : true}
    >
      {label || <UserRound size={size === 'lg' ? 40 : 18} />}
    </span>
  );
}
