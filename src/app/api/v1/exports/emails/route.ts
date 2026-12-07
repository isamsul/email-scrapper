import { exportsController } from '@/modules/exports/exports.controller';
import { handle } from '@/server/http/handle';

export const GET = handle(exportsController.emails, 'user');
