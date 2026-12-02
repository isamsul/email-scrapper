import { LogOut, UserRound } from 'lucide-react';
import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Disclosure } from '@/components/ui/disclosure';
import { logoutAction } from '@/modules/auth/auth.actions';
import { getSessionUser } from '@/modules/auth/session';

/** The signed-in user and their menu (a <details> disclosure: works without JavaScript). */
export async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;
  return (
    <Disclosure
      className="group relative"
      summaryLabel={`Account menu: ${user.name}`}
      summaryClassName="flex cursor-pointer list-none items-center rounded-full p-0.5 transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
      summary={<Avatar name={user.name} size="sm" />}
    >
      <div className="absolute right-0 z-40 mt-2 w-60 rounded-lg border bg-surface-raised p-1 shadow-md motion-safe:animate-scale-in">
        <div className="border-b px-3 py-2">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          <Badge tone={user.role === 'ADMIN' ? 'primary' : 'neutral'} className="mt-2">
            {user.role === 'ADMIN' ? 'Admin' : 'User'}
          </Badge>
        </div>
        <Link
          href="/dashboard/account"
          className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
        >
          <UserRound aria-hidden className="size-4" /> Account
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive hover:bg-destructive-soft focus-visible:outline-2 focus-visible:outline-ring"
          >
            <LogOut aria-hidden className="size-4" /> Sign out
          </button>
        </form>
      </div>
    </Disclosure>
  );
}
