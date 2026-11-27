import { usersController } from '@/modules/users/users.controller';
import { handle } from '@/server/http/handle';

export const PUT = handle(usersController.changeOwnPassword, 'user');
