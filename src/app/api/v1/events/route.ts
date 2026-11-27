import { sseResponse } from '@/server/events/sse';
import { handle } from '@/server/http/handle';

/** Live "something changed" pings for the dashboard (Server-Sent Events). */
export const GET = handle(async ({ req }) => sseResponse(req.signal), 'user');
