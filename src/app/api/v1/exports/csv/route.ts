import { exportsController } from '@/modules/exports/exports.controller';
import { downloadRoute } from '@/modules/exports/exports.download';
import { handle } from '@/server/http/handle';

export const GET = downloadRoute(handle(exportsController.csv, 'user'));
