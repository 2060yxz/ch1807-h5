import { defineConfig } from '@playwright/test';

// BASE_URL 由 CI 传入（http://127.0.0.1:8787），本地默认同端口。
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: process.env.BASE_URL || 'http://127.0.0.1:8787' },
});
