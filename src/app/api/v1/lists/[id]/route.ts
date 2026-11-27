import { listsController } from '@/modules/lists/lists.controller';
import { handle } from '@/server/http/handle';

export const GET = handle<{ id: string }>(listsController.get, 'user');
export const DELETE = handle<{ id: string }>(listsController.remove, 'admin');
