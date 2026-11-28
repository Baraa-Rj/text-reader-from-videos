// Builds the extension into dist/. Flags: --debug (unminified, debug helpers on), --watch.
import { rm } from 'node:fs/promises';
import { build, type InlineConfig } from 'vite';

const OUT_DIR = 'dist';
const debug = process.argv.includes('--debug');
const watch = process.argv.includes('--watch');

const shared = {
  configFile: false,
  define: { __DEBUG__: JSON.stringify(debug) },
} satisfies InlineConfig;

const sharedBuild = {
  outDir: OUT_DIR,
  // Each build writes into the same folder, which is emptied once below instead.
  emptyOutDir: false,
  target: 'chrome120',
  minify: !debug,
  watch: watch ? {} : null,
} satisfies InlineConfig['build'];

await rm(OUT_DIR, { recursive: true, force: true });

// Service worker (and, later, extension pages): ES modules. Also copies public/ (manifest.json).
await build({
  ...shared,
  build: {
    ...sharedBuild,
    rolldownOptions: {
      input: { background: 'src/background/index.ts' },
      output: { entryFileNames: '[name].js' },
    },
  },
});

// Content scripts are injected as classic scripts, so this entry is a self-contained IIFE.
await build({
  ...shared,
  publicDir: false,
  build: {
    ...sharedBuild,
    lib: {
      entry: 'src/content/index.ts',
      formats: ['iife'],
      name: 'ytTextLayerContent',
      fileName: () => 'content.js',
    },
  },
});
