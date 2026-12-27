import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxy = {
  '/api': {
    target: process.env.API_PROXY || 'http://localhost:4000',
    changeOrigin: true,
  },
};

export default defineConfig({
  plugins: [react()],
  server: { host: '0.0.0.0', allowedHosts: true, proxy },
  preview: { host: '0.0.0.0', allowedHosts: true, proxy },
});
