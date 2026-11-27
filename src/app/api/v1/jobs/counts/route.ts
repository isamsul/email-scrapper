import { jobsController } from '@/modules/jobs/jobs.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(jobsController.counts, 'user');
