'use client';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { applyActionResult, useZodForm } from '@/hooks/use-zod-form';
import { useToast } from '@/providers/toast-provider';
import { updateProfileAction } from '../users.actions';
import { updateProfileSchema } from '../users.schema';

const FIELDS = [
  { name: 'name', label: 'Name', type: 'text', auto: 'name' },
  { name: 'email', label: 'Email', type: 'email', auto: 'email' },
] as const;

/** The signed-in user's own name and email. */
export function ProfileForm({ name, email }: { name: string; email: string }) {
  const form = useZodForm(updateProfileSchema, { defaultValues: { name, email } });
  const toast = useToast();
  const { errors, isSubmitting, isDirty } = form.formState;
  const onSubmit = form.handleSubmit(async (values) => {
    const res = await updateProfileAction(values);
    if (applyActionResult(form, res)) {
      form.reset(values);
      toast.success(res.message ?? 'Profile updated.');
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-md gap-4">
      {errors.root?.server && <Alert tone="danger" title={errors.root.server.message} />}
      {FIELDS.map((f) => (
        <FormField
          key={f.name}
          id={`profile-${f.name}`}
          label={f.label}
          error={errors[f.name]?.message}
          required
        >
          <Input
            id={`profile-${f.name}`}
            type={f.type}
            autoComplete={f.auto}
            aria-invalid={!!errors[f.name]}
            aria-describedby={describedBy(`profile-${f.name}`, undefined, errors[f.name])}
            {...form.register(f.name)}
          />
        </FormField>
      ))}
      <div>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
