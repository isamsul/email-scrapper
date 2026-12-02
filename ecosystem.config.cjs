/**
 * pm2, for running without Docker (README, "Without Docker (pm2)"):
 *   npm run build && npm run build:worker && pm2 start ecosystem.config.cjs
 * Inside Docker each service is its own container; pm2 is not used there. `cwd` is the project folder, so .env and
 * the word lists resolve the same wherever `pm2 start` is run. max_memory_restart counts the Node process only,
 * not Chromium's own processes: leave headroom for them.
 */
try {
  process.loadEnvFile(`${__dirname}/.env`); // PORT and the other settings come from .env (Node 24)
} catch {
  /* no .env: the defaults apply */
}
const port = process.env.PORT || '3000';

module.exports = {
  apps: [
    {
      name: 'scraper-web',
      cwd: __dirname,
      script: 'node_modules/next/dist/bin/next',
      args: `start -p ${port} -H 127.0.0.1`, // only the reverse proxy reaches it
      env: { NODE_ENV: 'production', SERVICE_NAME: 'web', PORT: port },
      node_args: '--max-old-space-size=320',
      max_memory_restart: '448M',
      instances: 1,
      autorestart: true,
      kill_timeout: 10000,
    },
    {
      name: 'scraper-worker',
      cwd: __dirname,
      script: 'dist/worker.mjs',
      node_args: '--conditions=react-server --max-old-space-size=512 --enable-source-maps',
      env: { NODE_ENV: 'production', SERVICE_NAME: 'worker', UV_THREADPOOL_SIZE: '16' },
      max_memory_restart: '1150M',
      instances: 1,
      autorestart: true,
      kill_timeout: 60000, // graceful stop: running jobs go back to the queue
      exp_backoff_restart_delay: 2000,
    },
  ],
};
