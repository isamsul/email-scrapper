import { usersController } from '@/modules/users/users.controller';
import { handle } from '@/server/http/handle';

export const PUT = handle<{ id: string }>(usersController.resetPassword, 'admin');
