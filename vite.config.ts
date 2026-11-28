import { defineConfig } from 'vite';

// Content scripts are injected as classic scripts, so the entry is bundled as a
// self-contained IIFE. Files in public/ (including manifest.json) are copied to dist/.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'chrome120',
    lib: {
      entry: 'src/content/index.ts',
      formats: ['iife'],
      name: 'ytTextLayerContent',
      fileName: () => 'content.js',
    },
  },
});
