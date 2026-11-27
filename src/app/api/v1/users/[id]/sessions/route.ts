import { usersController } from '@/modules/users/users.controller';
import { handle } from '@/server/http/handle';

/** Signs the user out on every device. */
export const DELETE = handle<{ id: string }>(usersController.signOutEverywhere, 'user');
