'use client';

import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useToast } from '@/providers/toast-provider';
import { updateUserAction } from '../users.actions';
import { updateProfileSchema } from '../users.schema';
import type { UserDto } from '../users.types';

type Errors = Partial<Record<'name' | 'email', string>>;

/** An admin edits the name and email of any user. */
export function EditUserDialog({ user }: { user: UserDto }) {
  const { open, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const [values, setValues] = useState({ name: user.name, email: user.email });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  const close = () => {
    setValues({ name: user.name, email: user.email });
    setErrors({});
    setFormError(undefined);
    onClose();
  };

  const submit = async () => {
    const parsed = updateProfileSchema.safeParse(values);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      return setErrors({ name: flat.name?.[0], email: flat.email?.[0] });
    }
    setPending(true);
    let res: Awaited<ReturnType<typeof updateUserAction>>;
    try {
      res = await updateUserAction(user.id, parsed.data);
    } catch {
      setFormError('The request failed. Check your connection and try again.');
      return;
    } finally {
      setPending(false);
    }
    if (res.ok) {
      toast.success(res.message ?? 'User updated.');
      return onClose();
    }
    const fe = res.error.fieldErrors;
    setErrors({ name: fe?.name?.[0], email: fe?.email?.[0] });
    setFormError(fe?.name || fe?.email ? undefined : res.error.message);
  };

  const field = (name: 'name' | 'email', label: string, type: string) => (
    <FormField id={`edit-${user.id}-${name}`} label={label} error={errors[name]} required>
      <Input
        id={`edit-${user.id}-${name}`}
        type={type}
        value={values[name]}
        aria-invalid={!!errors[name]}
        onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))}
      />
    </FormField>
  );

  return (
    <>
      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${user.name}`} onClick={onOpen}>
        <Pencil aria-hidden />
      </Button>
      <Modal
        open={open}
        onClose={close}
        size="sm"
        title={`Edit user: ${user.name}`}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button loading={pending} onClick={submit}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="grid gap-4">
          {formError && <Alert tone="danger" title={formError} />}
          {field('name', 'Name', 'text')}
          {field('email', 'Email', 'email')}
        </div>
      </Modal>
    </>
  );
}
