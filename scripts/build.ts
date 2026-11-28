// Builds the extension into dist/. Flags: --debug (unminified, debug helpers on), --watch.
import { cp, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build, type InlineConfig } from 'vite';

const OUT_DIR = 'dist';
// Tesseract.js runtime files, served from the extension package (MV3 forbids remotely hosted code).
// Only the LSTM-only core builds are needed; Tesseract picks one by the CPU's WASM SIMD support.
// Keep the destination folders in sync with the paths in src/offscreen/index.ts.
const TESSERACT_ASSETS: readonly (readonly [from: string, to: string])[] = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'tesseract/worker.min.js'],
  ['node_modules/tesseract.js/LICENSE.md', 'tesseract/LICENSE-tesseract.js.md'],
  ...['', 'simd-', 'relaxedsimd-'].map(
    (variant) =>
      [
        `node_modules/tesseract.js-core/tesseract-core-${variant}lstm.wasm.js`,
        `tesseract/core/tesseract-core-${variant}lstm.wasm.js`,
      ] as const,
  ),
  ['node_modules/tesseract.js-core/LICENSE', 'tesseract/LICENSE-tesseract.js-core'],
  [
    'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
    'tesseract/lang/eng.traineddata.gz',
  ],
];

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
await Promise.all(TESSERACT_ASSETS.map(([from, to]) => cp(from, `${OUT_DIR}/${to}`)));

// Service worker and extension pages: ES modules. Rooted at src/ so pages keep their folder
// (src/popup/popup.html → dist/popup/popup.html). Also copies public/.
await build({
  ...shared,
  root: 'src',
  publicDir: resolve('public'),
  build: {
    ...sharedBuild,
    outDir: resolve(OUT_DIR),
    // The preload link is ignored in extension pages ("cross-world resource mismatch").
    modulePreload: false,
    rolldownOptions: {
      input: {
        background: resolve('src/background/index.ts'),
        offscreen: resolve('src/offscreen/offscreen.html'),
        popup: resolve('src/popup/popup.html'),
      },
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
