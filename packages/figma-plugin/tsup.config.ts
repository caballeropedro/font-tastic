import { defineConfig } from 'tsup';

// Figma runs the plugin's main code as one plain script, so bundle everything into a single IIFE.
export default defineConfig({
  entry: { code: 'src/code.ts' },
  format: ['iife'],
  target: 'es2017',
  outDir: 'dist',
  clean: true,
  sourcemap: false,
  dts: false,
  outExtension: () => ({ js: '.js' })
});
