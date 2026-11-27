'use client';

import { cn } from 'cn';
import type { Route } from 'next';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';

interface NavLinkProps {
  href: string;
  label: string;
  icon: ReactNode;
}

const base =
  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring';
const idle = 'text-muted-foreground hover:bg-muted hover:text-foreground';

function PlainLink({ href, label, icon, active = false }: NavLinkProps & { active?: boolean }) {
  return (
    <Link
      href={href as Route}
      aria-current={active ? 'page' : undefined}
      className={cn(base, active ? 'bg-info-soft text-primary' : idle)}
    >
      {icon}
      {label}
    </Link>
  );
}

function ActiveLink(props: NavLinkProps) {
  const path = usePathname();
  const active =
    props.href === '/dashboard'
      ? path === props.href
      : path === props.href || path.startsWith(`${props.href}/`);
  return <PlainLink {...props} active={active} />;
}

/**
 * A sidebar link; the current section is marked (aria-current) and highlighted. The path is request data, so
 * the static shell holds the plain link and the highlight streams in (Cache Components).
 */
export function NavLink(props: NavLinkProps) {
  return (
    <Suspense fallback={<PlainLink {...props} />}>
      <ActiveLink {...props} />
    </Suspense>
  );
}
