import { usersController } from '@/modules/users/users.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(usersController.me, 'user');
export const PATCH = handle(usersController.updateMe, 'user');
