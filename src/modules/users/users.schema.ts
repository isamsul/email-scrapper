import { z } from 'zod';
import { listQuerySchema } from '@/server/http/contract';

/** Shared by the forms, the server actions and the API routes. */
export const roleSchema = z.enum(['ADMIN', 'USER']);

export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(128, 'Use at most 128 characters.')
  .regex(/[a-z]/, 'Add a lowercase letter.')
  .regex(/[A-Z]/, 'Add an uppercase letter.')
  .regex(/\d/, 'Add a number.');

export const emailSchema = z.email('Enter a valid email address.').trim().toLowerCase().max(254);
export const nameSchema = z.string().trim().min(2, 'Enter a name.').max(80, 'Use at most 80 characters.');

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  role: roleSchema.default('USER'),
  password: passwordSchema,
});

export const updateUserSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    role: roleSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Nothing to update.' });

/** What a user may change about themself. */
export const updateProfileSchema = z.object({ name: nameSchema, email: emailSchema });

export const resetPasswordSchema = z.object({ password: passwordSchema });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match.',
  });

export const userListQuerySchema = listQuerySchema.extend({
  role: roleSchema.optional(),
  active: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
});

export const userIdParamsSchema = z.object({ id: z.string().min(1).max(40) });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type CreateUserForm = z.input<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UserListQuery = z.infer<typeof userListQuerySchema>;
