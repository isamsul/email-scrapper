import { jobsController } from '@/modules/jobs/jobs.controller';
import { handle } from '@/server/http/handle';

export const POST = handle<{ id: string }>(jobsController.requeue, 'user');
