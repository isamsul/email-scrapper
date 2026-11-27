import { cn } from 'cn';
import Image from 'next/image';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE = { sm: 28, md: 36, lg: 48 } as const;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('') || '?';

/** A user picture, or their initials on a tinted circle. */
export function Avatar({ name, src, size = 'md', className }: AvatarProps) {
  const px = SIZE[size];
  return (
    <span
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-info-soft font-semibold text-primary',
        className,
      )}
      style={{ width: px, height: px, fontSize: px * 0.38 }}
    >
      {src ? (
        <Image src={src} alt={name} width={px} height={px} className="size-full object-cover" />
      ) : (
        <span aria-hidden>{initials(name)}</span>
      )}
      {!src && <span className="sr-only">{name}</span>}
    </span>
  );
}
