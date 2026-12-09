import { defineConfig } from 'tsdown'

export default defineConfig({
  dts: true,
  entry: {
    index: './src/index.ts',
    'helpers/mssql': './src/helpers/mssql.ts',
    'helpers/mysql': './src/helpers/mysql.ts',
    'helpers/postgres': './src/helpers/postgres.ts',
    'helpers/sqlite': './src/helpers/sqlite.ts',
    'migration/index': './src/migration/index.ts',
    'readonly/index': './src/readonly/index.ts',
  },
  format: 'esm',
  outDir: 'dist',
  outputOptions: {
    comments: { annotation: true, jsdoc: false, legal: true },
  },
  platform: 'neutral',
})
