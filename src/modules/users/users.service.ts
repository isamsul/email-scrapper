import 'server-only';
import { auditService } from '@/modules/audit';
import { AppError } from '@/server/errors';
import type { PageMeta, Paginated } from '@/server/http/contract';
import { hashPassword, verifyPassword } from '@/server/security/password';
import { usersRepository } from './users.repository';
import type {
  ChangePasswordInput,
  CreateUserInput,
  UpdateProfileInput,
  UpdateUserInput,
  UserListQuery,
} from './users.schema';
import type { SessionUser, UserDto } from './users.types';

type Row = NonNullable<Awaited<ReturnType<typeof usersRepository.findById>>>;

const toDto = (u: Row): UserDto => ({
  id: u.id,
  email: u.email,
  name: u.name,
  role: u.role,
  active: u.active,
  lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
  createdAt: u.createdAt.toISOString(),
});

export const usersService = {
  async list(q: UserListQuery): Promise<Paginated<UserDto>> {
    const { data, meta } = await usersRepository.list(q);
    return { items: data.map(toDto), meta: meta as PageMeta };
  },

  async get(id: string): Promise<UserDto> {
    const u = await usersRepository.findById(id);
    if (!u) throw AppError.notFound('User');
    return toDto(u);
  },

  async create(input: CreateUserInput, actor: SessionUser, ip: string): Promise<UserDto> {
    const user = await usersRepository.create({
      email: input.email,
      name: input.name,
      role: input.role,
      passwordHash: await hashPassword(input.password),
    });
    await auditService.record({
      actorId: actor.id,
      action: 'user.create',
      target: `user:${user.id}`,
      meta: { role: input.role },
      ip,
    });
    return toDto(user);
  },

  /** An admin can't demote or deactivate themself, and the last active admin always stays. */
  async update(id: string, input: UpdateUserInput, actor: SessionUser, ip: string): Promise<UserDto> {
    const current = await this.get(id);
    const losesAdmin = current.role === 'ADMIN' && (input.role === 'USER' || input.active === false);
    if (losesAdmin && id === actor.id) throw AppError.conflict('You cannot remove your own admin access.');
    if (losesAdmin && current.active && (await usersRepository.countActiveAdmins()) <= 1)
      throw AppError.conflict('At least one active admin must remain.');
    const user = await usersRepository.update(id, input);
    if (input.active === false || input.role) await usersRepository.bumpSessionVersion(id); // takes effect at once
    await auditService.record({
      actorId: actor.id,
      action: 'user.update',
      target: `user:${id}`,
      meta: { ...input },
      ip,
    });
    return toDto(user);
  },

  async updateProfile(input: UpdateProfileInput, actor: SessionUser, ip: string): Promise<UserDto> {
    const user = await usersRepository.update(actor.id, input);
    await auditService.record({
      actorId: actor.id,
      action: 'user.update_profile',
      target: `user:${actor.id}`,
      meta: { ...input },
      ip,
    });
    return toDto(user);
  },

  async resetPassword(id: string, password: string, actor: SessionUser, ip: string): Promise<void> {
    await this.get(id);
    await usersRepository.setPassword(id, await hashPassword(password));
    await auditService.record({ actorId: actor.id, action: 'user.reset_password', target: `user:${id}`, ip });
  },

  async changeOwnPassword(input: ChangePasswordInput, actor: SessionUser, ip: string): Promise<void> {
    const row = await usersRepository.findHashById(actor.id);
    if (!row || !(await verifyPassword(row.passwordHash, input.currentPassword))) {
      throw AppError.validation({ currentPassword: ['The current password is not correct.'] });
    }
    await usersRepository.setPassword(actor.id, await hashPassword(input.newPassword));
    await auditService.record({ actorId: actor.id, action: 'user.change_password', ip });
  },

  async signOutEverywhere(id: string, actor: SessionUser, ip: string): Promise<void> {
    if (id !== actor.id && actor.role !== 'ADMIN') throw AppError.forbidden();
    await usersRepository.bumpSessionVersion(id);
    await auditService.record({
      actorId: actor.id,
      action: 'user.sign_out_everywhere',
      target: `user:${id}`,
      ip,
    });
  },
};
