'use client';

import { LogOut } from 'lucide-react';
import { ActionButton } from '@/components/shared/action-button';
import { useUser } from '@/providers/auth-provider';
import { signOutEverywhereAction } from '../users.actions';

/** Ends every session of the signed-in user (the auth context provides who that is). */
export function SignOutEverywhere() {
  const user = useUser();
  return (
    <ActionButton
      variant="outline"
      confirm="Sign out on every device, including this one (within a few minutes)?"
      confirmLabel="Sign out everywhere"
      confirmDestructive
      action={() => signOutEverywhereAction(user.id)}
    >
      <LogOut aria-hidden /> Sign out everywhere
    </ActionButton>
  );
}
