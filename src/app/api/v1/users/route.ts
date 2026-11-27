import { usersController } from '@/modules/users/users.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(usersController.list, 'admin');
export const POST = handle(usersController.create, 'admin');
