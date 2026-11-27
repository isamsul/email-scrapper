import { usersController } from '@/modules/users/users.controller';
import { handle } from '@/server/http/handle';

export const GET = handle<{ id: string }>(usersController.get, 'admin');
export const PATCH = handle<{ id: string }>(usersController.update, 'admin');
