import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    cors: false,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8712',
        changeOrigin: true,
        bypass(req) {
          const { host, origin } = req.headers;
          const validHost = host === '127.0.0.1:5173' || host === 'localhost:5173';
          if (!validHost || (origin !== undefined && origin !== 'http://' + host)
              || req.headers['sec-fetch-site'] === 'cross-site') {
            return false;
          }
          if (origin) req.headers.origin = 'http://127.0.0.1:8712';
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
