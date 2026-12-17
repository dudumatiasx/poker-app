import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createApi } from './server/api';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'poker-api',
      configureServer(server) {
        server.middlewares.use(createApi(true));
      },
      configurePreviewServer(server) {
        server.middlewares.use(createApi(true));
      },
    },
  ],
});
