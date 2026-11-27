'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { describedBy, FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { applyActionResult, useZodForm } from '@/hooks/use-zod-form';
import { loginAction } from '../auth.actions';
import { loginSchema } from '../auth.schema';

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const form = useZodForm(loginSchema, {
    defaultValues: { email: '', password: '', callbackUrl: params.get('callbackUrl') ?? undefined },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    startTransition(async () => {
      const res = await loginAction(values);
      if (applyActionResult(form, res)) {
        router.replace(res.data.redirectTo as '/dashboard');
        router.refresh();
      }
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4" aria-busy={pending}>
      {errors.root?.server && <Alert tone="danger" title={errors.root.server.message} />}
      <FormField id="email" label="Email" error={errors.email?.message} required>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoFocus
          aria-invalid={!!errors.email}
          aria-describedby={describedBy('email', undefined, errors.email)}
          {...form.register('email')}
        />
      </FormField>
      <FormField id="password" label="Password" error={errors.password?.message} required>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={!!errors.password}
          aria-describedby={describedBy('password', undefined, errors.password)}
          {...form.register('password')}
        />
      </FormField>
      <Button type="submit" loading={pending} className="mt-2 w-full">
        Sign in
      </Button>
    </form>
  );
}
