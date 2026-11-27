import 'server-only';
import { ok } from '@/server/http/response';
import { dashboardService } from './dashboard.service';

export const dashboardController = {
  stats: async () => ok(await dashboardService.stats()),
};
