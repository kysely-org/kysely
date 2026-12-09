import { defineConfig } from 'tsdown'

export default defineConfig({
  dts: true,
  entry: ['./src/**/*.ts'],
  format: 'esm',
  outDir: 'dist',
  outputOptions: {
    comments: { annotation: true, jsdoc: false, legal: true },
  },
  platform: 'neutral',
  unbundle: true,
})
