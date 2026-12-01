'use server';

import { refresh } from 'next/cache';
import { z } from 'zod';
import { api } from '@/server/api-client';
import type { ActionResult } from '@/server/actions/result';
import { actionUser } from '@/server/actions/guard';
import { runAction } from '@/server/actions/run-action';
import {
  changePasswordSchema,
  createUserSchema,
  resetPasswordSchema,
  updateProfileSchema,
  updateUserSchema,
  userIdParamsSchema,
} from './users.schema';
import type { UserDto } from './users.types';

export async function createUserAction(input: unknown): Promise<ActionResult<UserDto>> {
  return runAction(createUserSchema, input, async (body) => {
    await actionUser(true);
    const { data } = await api<UserDto>('/users', { method: 'POST', body });
    refresh();
    return { data, message: `${data.name} can now sign in.` };
  });
}

export async function updateProfileAction(input: unknown): Promise<ActionResult<UserDto>> {
  return runAction(updateProfileSchema, input, async (body) => {
    await actionUser();
    const { data } = await api<UserDto>('/users/me', { method: 'PATCH', body });
    refresh();
    return { data, message: 'Profile updated.' };
  });
}

const updateSchema = z.object({ id: userIdParamsSchema.shape.id, patch: updateUserSchema });

export async function updateUserAction(
  id: string,
  patch: z.input<typeof updateUserSchema>,
): Promise<ActionResult<UserDto>> {
  return runAction(updateSchema, { id, patch }, async (v) => {
    await actionUser(true);
    const { data } = await api<UserDto>(`/users/${encodeURIComponent(v.id)}`, {
      method: 'PATCH',
      body: v.patch,
    });
    refresh();
    return { data, message: 'User updated.' };
  });
}

const resetSchema = resetPasswordSchema.extend({ id: userIdParamsSchema.shape.id });

export async function resetPasswordAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(resetSchema, input, async ({ id, password }) => {
    await actionUser(true);
    await api(`/users/${encodeURIComponent(id)}/password`, { method: 'PUT', body: { password } });
    return { data: null, message: 'Password reset; the user was signed out everywhere.' };
  });
}

export async function changeOwnPasswordAction(input: unknown): Promise<ActionResult<null>> {
  return runAction(changePasswordSchema, input, async (body) => {
    await actionUser();
    await api('/users/me/password', { method: 'PUT', body });
    return {
      data: null,
      message:
        'Password changed. Every device, this one included, will ask you to sign in again within a few minutes.',
    };
  });
}

export async function signOutEverywhereAction(id: string): Promise<ActionResult<null>> {
  return runAction(userIdParamsSchema, { id }, async ({ id: userId }) => {
    await actionUser();
    await api(`/users/${encodeURIComponent(userId)}/sessions`, { method: 'DELETE' });
    return { data: null, message: 'Signed out on every device.' };
  });
}
