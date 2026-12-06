import { createRequire } from 'node:module'
import { defineConfig } from 'vitest/config'

const { version: typescriptVersion } = createRequire(import.meta.url)(
  'typescript/package.json',
)
const isTypeScript5 = Number(typescriptVersion.split('.')[0]) < 6

export default defineConfig({
  test: {
    passWithNoTests: true,
    typecheck: {
      checker: './node_modules/typescript/bin/tsc',
      enabled: true,
      only: true,
      // Avoid Vitest's shared incremental cache and honor the tsconfig setting.
      build: true,
      include: ['test/typings/vitest/**/*.test-d.ts'],
      // TODO: remove once TypeScript 5 accepts these assignments, e.g. when the
      // schema markers from `next` land.
      exclude: isTypeScript5
        ? ['test/typings/vitest/kysely-column-assignability.test-d.ts']
        : [],
      tsconfig: isTypeScript5
        ? './test/typings/tsconfig.vitest-ts5.json'
        : './test/typings/tsconfig.vitest.json',
    },
  },
})
