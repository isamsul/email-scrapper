import Link from 'next/link';
import { Suspense } from 'react';
import { getSessionUser } from '@/modules/auth/session';
import { Logo } from './logo';
import { NAV } from './nav-items';
import { NavLink } from './nav-link';

async function AdminLinks() {
  const user = await getSessionUser();
  if (user?.role !== 'ADMIN') return null;
  return NAV.filter((n) => n.admin).map((n) => (
    <li key={n.href}>
      <NavLink href={n.href} label={n.label} icon={<n.icon aria-hidden className="size-4" />} />
    </li>
  ));
}

/** The navigation: the same list in the desktop sidebar and the mobile menu. Admin links stream in. */
export function NavList() {
  return (
    <ul className="grid gap-1">
      {NAV.filter((n) => !n.admin).map((n) => (
        <li key={n.href}>
          <NavLink href={n.href} label={n.label} icon={<n.icon aria-hidden className="size-4" />} />
        </li>
      ))}
      <Suspense fallback={null}>
        <AdminLinks />
      </Suspense>
    </ul>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-surface lg:flex">
      <div className="flex h-14 items-center border-b px-5">
        <Link
          href="/dashboard"
          aria-label="Dashboard"
          className="rounded-md focus-visible:outline-2 focus-visible:outline-ring"
        >
          <Logo />
        </Link>
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto p-3">
        <NavList />
      </nav>
    </aside>
  );
}
