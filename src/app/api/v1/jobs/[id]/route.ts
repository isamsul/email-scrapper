import { jobsController } from '@/modules/jobs/jobs.controller';
import { handle } from '@/server/http/handle';

export const GET = handle<{ id: string }>(jobsController.get, 'user');
export const PATCH = handle<{ id: string }>(jobsController.update, 'user');
export const DELETE = handle<{ id: string }>(jobsController.remove, 'admin');
