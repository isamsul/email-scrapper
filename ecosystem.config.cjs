/**
 * pm2, for running without Docker:  npm run build && npm run build:worker && pm2 start ecosystem.config.cjs
 * (inside Docker each service is its own container; pm2 is not used there).
 */
module.exports = {
  apps: [
    {
      name: 'scraper-web',
      script: 'node_modules/next/dist/bin/next',
      args: 'start -p 3000',
      env: { NODE_ENV: 'production', SERVICE_NAME: 'web' },
      node_args: '--max-old-space-size=320',
      max_memory_restart: '448M',
      instances: 1,
      autorestart: true,
      kill_timeout: 10000,
    },
    {
      name: 'scraper-worker',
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
