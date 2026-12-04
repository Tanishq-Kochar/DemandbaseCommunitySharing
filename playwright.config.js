const { defineConfig } = require('@playwright/test');

const apiPort = process.env.CAMPUSSHARE_TEST_API_PORT || '5000';
const webPort = Number(process.env.CAMPUSSHARE_TEST_WEB_PORT || '5173');
const apiUrl = `http://localhost:${apiPort}/api`;
const baseURL = `http://localhost:${webPort}`;

module.exports = defineConfig({
  testDir: './tests-e2e',
  outputDir: './tmp/playwright-results',
  use: { baseURL, browserName: 'chromium' },
  webServer: [
    {
      command: 'node backend/server.js',
      url: `${apiUrl}/health`,
      env: {
        PORT: apiPort,
        CAMPUSSHARE_DB_PATH: ':memory:',
        CAMPUSSHARE_FRONTEND_ORIGIN: baseURL,
      },
    },
    {
      command: `node node_modules/vite/bin/vite.js --port ${webPort} --strictPort`,
      cwd: './frontend',
      url: baseURL,
      env: { VITE_API_URL: apiUrl },
    },
  ],
});
