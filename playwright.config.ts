import { defineConfig } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60000,
  use: {
    baseURL: 'http://127.0.0.1:3398',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: 'npm run build && npm start',
    port: 3398,
    env: {
      ELEVENLABS_KEY: '',
      OPENAI_KEY: 'test-key',
      OPENAI_API_KEY: '',
      DATA_DIR: join(tmpdir(), randomUUID()),
      ADMIN_PASSWORD: 'testes-da-mesa',
      PORT: '3398',
    },
  },
});
