import 'server-only';
import { auditService } from '@/modules/audit';
import { CHANNELS, notify } from '@/modules/scraper/queue/channels';
import { AppError } from '@/server/errors';
import type { SessionUser } from '@/modules/users/users.types';
import { configRepository } from './config.repository';
import type { UpdateConfigInput } from './config.schema';
import type { ScraperConfigDto } from './config.types';

type ConfigRow = Awaited<ReturnType<typeof configRepository.get>>;

export function toConfigDto(c: ConfigRow): ScraperConfigDto {
  const { id: _id, updatedAt, ...rest } = c;
  return { ...rest, updatedAt: updatedAt.toISOString() };
}

export const configService = {
  async get(): Promise<ScraperConfigDto> {
    return toConfigDto(await configRepository.get());
  },

  async update(input: UpdateConfigInput, actor: SessionUser, ip: string): Promise<ScraperConfigDto> {
    const { version, ...settings } = input;
    const saved = await configRepository.update(settings, version, actor.id);
    if (!saved)
      throw AppError.conflict('Someone else changed the configuration. Reload the page and try again.');
    await auditService.record({ actorId: actor.id, action: 'config.update', meta: settings, ip });
    await notify(CHANNELS.config, { version: saved.version });
    return toConfigDto(saved);
  },
};
