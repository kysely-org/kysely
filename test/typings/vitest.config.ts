import { createRequire } from 'node:module'
import { defineConfig } from 'vitest/config'

const { version: typescriptVersion } = createRequire(import.meta.url)(
  'typescript/package.json',
)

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
      exclude:
        Number(typescriptVersion.split('.')[0]) < 6
          ? ['test/typings/vitest/kysely-column-assignability.test-d.ts']
          : [],
      tsconfig: './test/typings/tsconfig.vitest.json',
    },
  },
})
