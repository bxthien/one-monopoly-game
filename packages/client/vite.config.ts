import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { harborOffline } from './harborOffline';

export default defineConfig({
  envDir: '../..',
  plugins: [react(), harborOffline()],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3000',
        ws: true,
      },
      '/health': {
        target: 'http://localhost:3000',
      },
      '/api': {
        target: 'http://localhost:3000',
      },
    },
  },
});
