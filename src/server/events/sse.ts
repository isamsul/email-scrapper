import 'server-only';
import { liveEvents } from './live-events';

const KEEPALIVE_MS = 25_000;

/**
 * A Server-Sent Events stream of "something changed" pings (no data beyond ids). The browser reacts by
 * re-rendering its Server Components (router.refresh()), so every value still comes from the server.
 */
export async function sseResponse(signal: AbortSignal): Promise<Response> {
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (chunk: string) => {
        try {
          c.enqueue(enc.encode(chunk));
        } catch {
          cleanup();
        }
      };
      send('retry: 5000\n\n');
      const unsubscribe = await liveEvents.subscribe((payload) =>
        send(`event: change\ndata: ${payload}\n\n`),
      );
      const ping = setInterval(() => send(': keepalive\n\n'), KEEPALIVE_MS);
      cleanup = () => {
        clearInterval(ping);
        unsubscribe();
        try {
          c.close();
        } catch {
          /* already closed */
        }
      };
      signal.addEventListener('abort', () => cleanup(), { once: true });
    },
    cancel: () => cleanup(),
  });
  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}
