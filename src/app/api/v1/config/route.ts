import { configController } from '@/modules/config/config.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(configController.get, 'user');
export const PUT = handle(configController.update, 'admin');
