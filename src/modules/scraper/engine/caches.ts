import { clearHostState } from './http';
import { clearMxCache } from './mx';
import { clearAddrCache } from './netguard';
import { clearRobotsCache } from './robots';

/**
 * The engine's run-scoped memory: robots.txt rules, per-server pacing, resolved addresses, MX answers. In the CLI
 * the process ended after one run; the worker lives for weeks, so it calls this whenever no job is running. That
 * keeps memory flat and makes a one-off network failure (cached as "no robots.txt" or "server error") heal itself.
 * Inside a run nothing changes.
 */
export function clearRunCaches(): void {
  clearRobotsCache();
  clearHostState();
  clearAddrCache();
  clearMxCache();
}
