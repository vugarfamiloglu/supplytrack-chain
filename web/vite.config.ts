import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:7300',
      '/events': { target: 'http://localhost:7300', ws: false },
    },
  },
  build: { outDir: 'dist', emptyOutDir: true },
});
