import { build } from 'esbuild';

const config = {
  bundle: true,
  entryPoints: ['src/index.ts'],
  // minify: true,
  platform: 'browser',
  target: 'es2020'
};

await Promise.all([
  // ESM Build
  build({
    ...config,
    format: 'esm',
    outfile: 'dist/index.js'
  }),
  // CommonJS Build
  build({
    ...config,
    format: 'cjs',
    outfile: 'dist/index.cjs'
  })
]);
