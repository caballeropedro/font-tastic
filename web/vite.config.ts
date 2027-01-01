import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@font-tastic/core': path.resolve(import.meta.dirname, '../packages/core/src/index.ts'),
      '@font-tastic/ui': path.resolve(import.meta.dirname, '../packages/ui/src/index.tsx'),
      '@font-tastic/devtool': path.resolve(import.meta.dirname, '../packages/devtool/src/index.tsx')
    }
  },
  server: {
    port: 3000
  }
});
