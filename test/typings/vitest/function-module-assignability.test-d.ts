import { test } from 'vitest'
import type { FunctionModule } from '../../../dist/esm/index.js'
import { accept, type DatabaseAB } from './assignability.fixtures.js'

type Functions<DB, TB extends keyof DB = keyof DB> = {
  readonly fn: FunctionModule<DB, TB>
}

test('accepts function modules with tables in scope as an empty scope', () => {
  const source = null! as Functions<DatabaseAB, 'a' | 'b'>
  accept<FunctionModule<DatabaseAB, never>>(source.fn)
  accept<Functions<DatabaseAB, never>>(source)
})
