'use client';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { applyActionResult, useZodForm } from '@/hooks/use-zod-form';
import { useToast } from '@/providers/toast-provider';
import { changeOwnPasswordAction } from '../users.actions';
import { changePasswordSchema } from '../users.schema';

const FIELDS = [
  { name: 'currentPassword', label: 'Current password', auto: 'current-password' },
  {
    name: 'newPassword',
    label: 'New password',
    auto: 'new-password',
    hint: 'At least 10 characters with upper and lower case letters and a number.',
  },
  { name: 'confirmPassword', label: 'Repeat the new password', auto: 'new-password' },
] as const;

export function ChangePasswordForm() {
  const form = useZodForm(changePasswordSchema, {
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });
  const toast = useToast();
  const { errors, isSubmitting } = form.formState;
  const onSubmit = form.handleSubmit(async (values) => {
    const res = await changeOwnPasswordAction(values);
    if (applyActionResult(form, res)) {
      form.reset();
      toast.success(res.message ?? 'Password changed.');
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-md gap-4">
      {errors.root?.server && <Alert tone="danger" title={errors.root.server.message} />}
      {FIELDS.map((f) => {
        const hint = 'hint' in f ? f.hint : undefined;
        return (
          <FormField
            key={f.name}
            id={f.name}
            label={f.label}
            hint={hint}
            error={errors[f.name]?.message}
            required
          >
            <Input
              id={f.name}
              type="password"
              autoComplete={f.auto}
              aria-invalid={!!errors[f.name]}
              aria-describedby={describedBy(f.name, hint, errors[f.name])}
              {...form.register(f.name)}
            />
          </FormField>
        );
      })}
      <div>
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
      </div>
    </form>
  );
}
