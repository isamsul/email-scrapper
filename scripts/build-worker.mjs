/**
 * Bundles the worker (src/worker/main.ts) into one ESM file, dist/worker.mjs. Packages stay external (the
 * production image installs them); the `react-server` condition makes `server-only` a no-op outside Next.js.
 */
import { build } from 'esbuild';

await build({
  entryPoints: ['src/worker/main.ts'],
  outfile: 'dist/worker.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  packages: 'external',
  conditions: ['react-server'],
  sourcemap: true,
  tsconfig: 'tsconfig.json',
  // CommonJS packages bundled into ESM may call require(); the alias avoids clashing with the engine's own import.
  banner: {
    js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);",
  },
  logLevel: 'info',
});
