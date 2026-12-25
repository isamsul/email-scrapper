import { listsController } from '@/modules/lists/lists.controller';
import { handle } from '@/server/http/handle';

export const POST = handle(listsController.bulkCategory, 'user');
