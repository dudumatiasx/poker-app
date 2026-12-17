import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createApi } from './server/api';

function localApi(mode: string) {
  const env = loadEnv(mode, process.cwd(), ['ELEVENLABS_', 'OPENAI_']);
  return createApi(
    true,
    env.ELEVENLABS_KEY,
    env.ELEVENLABS_VOICE_ID,
    env.OPENAI_KEY || env.OPENAI_API_KEY,
  );
}
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'poker-api',
      configureServer(server) {
        server.middlewares.use(localApi(server.config.mode));
      },
      configurePreviewServer(server) {
        server.middlewares.use(localApi(server.config.mode));
      },
    },
  ],
});
