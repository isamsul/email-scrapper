import 'server-only';
import type { AuthedArgs } from '@/server/http/handle';
import { parseBody } from '@/server/http/parse';
import { ok } from '@/server/http/response';
import { updateConfigSchema } from './config.schema';
import { configService } from './config.service';

/** HTTP only: parse, call the service, answer. */
export const configController = {
  get: async () => ok(await configService.get()),
  update: async ({ req, user, ip }: AuthedArgs<unknown>) =>
    ok(await configService.update(await parseBody(req, updateConfigSchema), user, ip)),
};
