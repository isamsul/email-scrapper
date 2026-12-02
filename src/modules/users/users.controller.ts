import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { parseBody, parseParams, parseQuery } from '@/server/http/parse';
import { created, noContent, ok } from '@/server/http/response';
import {
  changePasswordSchema,
  createUserSchema,
  resetPasswordSchema,
  updateProfileSchema,
  updateUserSchema,
  userIdParamsSchema,
  userListQuerySchema,
} from './users.schema';
import { usersService } from './users.service';

type IdArgs = AuthedArgs<{ id: string }>;
const idOf = async (params: IdArgs['params']) => (await parseParams(params, userIdParamsSchema)).id;

export const usersController = {
  list: async ({ req }: AuthedArgs<unknown>) => {
    const { items, meta } = await usersService.list(parseQuery(req, userListQuerySchema));
    return ok(items, { meta });
  },
  get: async ({ params }: IdArgs) => ok(await usersService.get(await idOf(params))),
  me: async ({ user }: AuthedArgs<unknown>) => ok(await usersService.get(user.id)),
  updateMe: async ({ req, user, ip }: AuthedArgs<unknown>) =>
    ok(await usersService.updateProfile(await parseBody(req, updateProfileSchema), user, ip)),
  create: async ({ req, user, ip }: AuthedArgs<unknown>) =>
    created(await usersService.create(await parseBody(req, createUserSchema), user, ip)),
  update: async ({ req, params, user, ip }: IdArgs) =>
    ok(await usersService.update(await idOf(params), await parseBody(req, updateUserSchema), user, ip)),
  resetPassword: async ({ req, params, user, ip }: IdArgs) => {
    await usersService.resetPassword(
      await idOf(params),
      (await parseBody(req, resetPasswordSchema)).password,
      user,
      ip,
    );
    return noContent();
  },
  changeOwnPassword: async ({ req, user, ip }: AuthedArgs<unknown>) => {
    await usersService.changeOwnPassword(await parseBody(req, changePasswordSchema), user, ip);
    return noContent();
  },
  signOutEverywhere: async ({ params, user, ip }: IdArgs) => {
    await usersService.signOutEverywhere(await idOf(params), user, ip);
    return noContent();
  },
};
