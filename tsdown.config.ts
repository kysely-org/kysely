import { defineConfig } from 'tsdown'

export default defineConfig({
  attw: {
    enabled: 'ci-only',
    level: 'error',
    profile: 'esm-only',
  },
  dts: true,
  entry: ['./src/**/*.ts'],
  exports: {
    customExports(exports) {
      return {
        ...exports,
        '.': {
          'types@<5.4': './outdated-typescript.d.ts',
          default: exports['.'],
        },
      }
    },
    exclude: [/^(?!index$|helpers\/[^/]+$|migration\/index$|readonly\/index$)/],
    legacy: true,
  },
  format: 'esm',
  outDir: 'dist',
  outputOptions: {
    comments: { annotation: true, jsdoc: false, legal: true },
  },
  platform: 'neutral',
  publint: {
    enabled: 'ci-only',
    level: 'error',
    strict: true,
  },
  unbundle: true,
})
