import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { ExpressionBuilder } from '../../dist/index.js'

declare const eb: ExpressionBuilder<DB, 'my_table'>
declare const ebAny: ExpressionBuilder<any, any>

console.log('function-module.bench.ts:\n')

bench.baseline(() => {})

bench('eb.fn.nullif(column, column)', () =>
  eb.fn.nullif(
    'col_2e66a5c7e24d1d066230f368ce8b094e',
    'col_4f84013a8b5e4c2b7529058c8fafcaa8',
  ),
).types([487, 'instantiations'])

bench('eb.fn.nullif(column, eb.val(value))', () =>
  eb.fn.nullif('col_2e66a5c7e24d1d066230f368ce8b094e', eb.val('')),
).types([2224, 'instantiations'])

bench('eb.fn.nullif(column, eb.lit(value))', () =>
  eb.fn.nullif('col_1d726898491fbca9a8dac855d2be1be8', eb.lit(0)),
).types([2175, 'instantiations'])

bench('eb.fn.nullif(column, ~column)', () =>
  eb.fn.nullif(
    'col_1d726898491fbca9a8dac855d2be1be8',
    // @ts-expect-error
    'col_2e66a5c7e24d1d066230f368ce8b094e',
  ),
).types([495, 'instantiations'])

bench('ebAny.fn.nullif(column, column)', () =>
  ebAny.fn.nullif('col_a', 'col_b'),
).types([488, 'instantiations'])
