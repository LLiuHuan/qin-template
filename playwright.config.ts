import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

import { defineConfig, devices } from '@playwright/test';

// 生成出来的项目可能同时开多个（不同 UI 库各一个），端口允许用 PLAYWRIGHT_PORT 覆盖，
// 否则本地 `reuseExistingServer` 会连到另一个项目的 dev server 上，测出来的是别人的页面。
const port = Number(process.env.PLAYWRIGHT_PORT ?? 5455);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  expect: { timeout: 5_000 },
  forbidOnly: Boolean(process.env.CI),
  fullyParallel: true,
  // 测试过程会持续写 trace；放到 Vite 根目录外，避免开发服务器误判为源码变化并刷新页面。
  outputDir: resolve(tmpdir(), 'qin-admin-template-playwright'),
  reporter: process.env.CI ? 'github' : 'list',
  retries: process.env.CI ? 2 : 0,
  testDir: './e2e',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `pnpm exec vite --host 127.0.0.1 --port ${port} --strictPort`,
    reuseExistingServer: !process.env.CI,
    stderr: 'pipe',
    stdout: 'pipe',
    timeout: 120_000,
    url: `${baseURL}/auth/login`,
  },
  workers: process.env.CI ? 1 : undefined,
});
