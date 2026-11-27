'use client';

import { UserPlus } from 'lucide-react';
import { Controller } from 'react-hook-form';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { useDisclosure } from '@/hooks/use-disclosure';
import { applyActionResult, useZodForm } from '@/hooks/use-zod-form';
import { useToast } from '@/providers/toast-provider';
import { createUserAction } from '../users.actions';
import { createUserSchema } from '../users.schema';

const ROLES = [
  { value: 'USER' as const, label: 'User: lists, jobs, exports' },
  { value: 'ADMIN' as const, label: 'Admin: also users and configuration' },
];

export function CreateUserDialog() {
  const { open, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const form = useZodForm(createUserSchema, {
    defaultValues: { name: '', email: '', role: 'USER', password: '' },
  });
  const { errors, isSubmitting } = form.formState;
  const close = () => {
    form.reset();
    onClose();
  };
  const onSubmit = form.handleSubmit(async (values) => {
    const res = await createUserAction(values);
    if (applyActionResult(form, res)) {
      toast.success(res.message ?? 'User created.');
      close();
    }
  });
  const field = (
    name: 'name' | 'email' | 'password',
    label: string,
    type: string,
    auto: string,
    hint?: string,
  ) => (
    <FormField id={`new-${name}`} label={label} error={errors[name]?.message} hint={hint} required>
      <Input
        id={`new-${name}`}
        type={type}
        autoComplete={auto}
        aria-invalid={!!errors[name]}
        aria-describedby={describedBy(`new-${name}`, hint, errors[name])}
        {...form.register(name)}
      />
    </FormField>
  );

  return (
    <>
      <Button onClick={onOpen}>
        <UserPlus aria-hidden /> Add user
      </Button>
      <Modal
        open={open}
        onClose={close}
        title="Add a user"
        description="They sign in with this email and password; ask them to change the password afterwards."
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form="create-user" loading={isSubmitting}>
              Create user
            </Button>
          </>
        }
      >
        <form id="create-user" onSubmit={onSubmit} noValidate className="grid gap-4">
          {errors.root?.server && <Alert tone="danger" title={errors.root.server.message} />}
          {field('name', 'Name', 'text', 'name')}
          {field('email', 'Email', 'email', 'off')}
          <FormField id="new-role" label="Role" error={errors.role?.message}>
            <Controller
              control={form.control}
              name="role"
              render={({ field: f }) => (
                <Select id="new-role" value={f.value} onValueChange={f.onChange} options={ROLES} />
              )}
            />
          </FormField>
          {field(
            'password',
            'Password',
            'password',
            'new-password',
            'At least 10 characters with upper and lower case letters and a number.',
          )}
        </form>
      </Modal>
    </>
  );
}
