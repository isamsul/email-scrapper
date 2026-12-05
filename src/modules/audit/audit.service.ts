import 'server-only';
import { logger } from '@/server/logger';
import { auditRepository, type AuditEntry } from './audit.repository';

export type AuditAction =
  | 'auth.login'
  | 'auth.login_failed'
  | 'auth.logout'
  | 'user.create'
  | 'user.update'
  | 'user.update_profile'
  | 'user.reset_password'
  | 'user.change_password'
  | 'user.sign_out_everywhere'
  | 'list.import'
  | 'list.bulk'
  | 'list.delete'
  | 'job.enqueue'
  | 'job.cancel'
  | 'job.pause'
  | 'job.resume'
  | 'job.requeue'
  | 'job.update'
  | 'job.delete'
  | 'config.update'
  | 'export.csv';

/**
 * Records who did what. Never fails the action it describes: a failed write is logged and dropped.
 */
export const auditService = {
  async record(entry: Omit<AuditEntry, 'action'> & { action: AuditAction }): Promise<void> {
    try {
      await auditRepository.create(entry);
    } catch (err) {
      logger.error({ err, action: entry.action }, 'could not write the audit log');
    }
  },
};
