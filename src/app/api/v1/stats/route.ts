import { dashboardController } from '@/modules/dashboard/dashboard.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(dashboardController.stats, 'user');
