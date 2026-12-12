import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type {
  ExpressionBuilder,
  Kysely,
  SelectQueryBuilder,
  UpdateQueryBuilder,
  UpdateResult,
} from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const eb: ExpressionBuilder<DB, 'my_table'>

let query: SelectQueryBuilder<DB, 'my_table', object>
let update: UpdateQueryBuilder<DB, 'my_table', 'my_table', UpdateResult>

console.log('reference-value.bench.ts:\n')

bench.baseline(() => {
  query = kysely.selectFrom('my_table')
  update = kysely.updateTable('my_table')
})

bench('eb(column, op, value)', () =>
  eb('col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([2168, 'instantiations'])

bench('eb(~column, op, value)', () =>
  // @ts-expect-error
  eb('col_1d726898491fbca9a8dac855d2be1be8_', '=', 123),
).types([3584, 'instantiations'])

bench('eb(column, op, value).or(column, op, value)', () =>
  eb('col_1d726898491fbca9a8dac855d2be1be8', '=', 123).or(
    'col_1d726898491fbca9a8dac855d2be1be8',
    '=',
    456,
  ),
).types([2496, 'instantiations'])

bench('eb.between(column, value, value)', () =>
  eb.between('col_1d726898491fbca9a8dac855d2be1be8', 123, 456),
).types([2157, 'instantiations'])

bench('eb.case().when(column, op, value)', () =>
  eb
    .case()
    .when('col_1d726898491fbca9a8dac855d2be1be8', '=', 123)
    .then('foo')
    .end(),
).types([2218, 'instantiations'])

bench('eb.fn.countAll().filterWhere(column, op, value)', () =>
  eb.fn
    .countAll()
    .filterWhere('col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([2168, 'instantiations'])

bench('kysely..innerJoin(table, join => join.on(column, op, value))', () =>
  query.innerJoin('table_000a8a0cb7f265a624c851d3e7f8b946', (join) =>
    join.on('my_table.col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
  ),
).types([3826, 'instantiations'])

bench('kysely..updateTable(table).set(column, value)', () =>
  update.set('col_1d726898491fbca9a8dac855d2be1be8', 123),
).types([2082, 'instantiations'])

bench('kysely..updateTable(table).where(column, op, value)', () =>
  update.where('col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([2155, 'instantiations'])
