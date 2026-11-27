import { categoriesController } from '@/modules/categories/categories.controller';
import { handle } from '@/server/http/handle';

export const DELETE = handle<{ id: string }>(categoriesController.remove, 'admin');
