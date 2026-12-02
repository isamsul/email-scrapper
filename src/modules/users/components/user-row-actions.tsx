'use client';

import { KeyRound } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useToast } from '@/providers/toast-provider';
import { resetPasswordAction, updateUserAction } from '../users.actions';
import type { Role, UserDto } from '../users.types';
import { EditUserDialog } from './edit-user-dialog';

const ROLES = [
  { value: 'USER' as const, label: 'User' },
  { value: 'ADMIN' as const, label: 'Admin' },
];

/** Edit, role, active switch and password reset for one user row. */
export function UserRowActions({ user, self }: { user: UserDto; self: boolean }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  const reset = useDisclosure();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const run = (fn: () => ReturnType<typeof updateUserAction>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) toast.success(res.message ?? 'Saved.');
      else toast.error(res.error.message);
    });
  const submitReset = () =>
    start(async () => {
      const res = await resetPasswordAction({ id: user.id, password });
      if (!res.ok) return setError(res.error.fieldErrors?.password?.[0] ?? res.error.message);
      toast.success(res.message ?? 'Password reset.');
      setPassword('');
      setError(undefined);
      reset.onClose();
    });

  return (
    <div className="flex items-center justify-end gap-3">
      <Select<Role>
        aria-label={`Role of ${user.name}`}
        value={user.role}
        options={ROLES}
        disabled={pending || self}
        onValueChange={(role) => run(() => updateUserAction(user.id, { role }))}
        className="w-28"
      />
      <Switch
        aria-label={`${user.name} can sign in`}
        checked={user.active}
        disabled={pending || self}
        onCheckedChange={(active) => run(() => updateUserAction(user.id, { active }))}
      />
      <EditUserDialog user={user} />
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={`Reset the password of ${user.name}`}
        onClick={reset.onOpen}
      >
        <KeyRound aria-hidden />
      </Button>
      <Modal
        open={reset.open}
        onClose={reset.onClose}
        size="sm"
        title={`Reset password: ${user.name}`}
        description="They are signed out everywhere and sign in with the new password."
        footer={
          <Button loading={pending} onClick={submitReset}>
            Reset password
          </Button>
        }
      >
        {error && <Alert tone="danger" title={error} className="mb-3" />}
        <FormField
          id={`reset-${user.id}`}
          label="New password"
          hint="At least 10 characters with upper and lower case letters and a number."
        >
          <Input
            id={`reset-${user.id}`}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </FormField>
      </Modal>
    </div>
  );
}
