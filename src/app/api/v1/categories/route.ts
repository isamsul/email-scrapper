import { categoriesController } from '@/modules/categories/categories.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(categoriesController.list, 'user');
export const POST = handle(categoriesController.create, 'user');
