import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely, SelectQueryBuilder } from '../../dist/esm/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

let query: SelectQueryBuilder<DB, 'my_table', {}>
let queryAny: SelectQueryBuilder<any, 'my_table', {}>

console.log('select.bench.ts:\n')

bench.baseline(() => {
  query = kysely.selectFrom('my_table')
  queryAny = kyselyAny.selectFrom('my_table')
})

bench('kysely..select(column)', () =>
  query.select('col_164b7896ec8e770207febe0812c5f052'),
).types([800, 'instantiations'])

bench('kysely..select(~column)', () =>
  // @ts-expect-error
  query.select('col_164b7896ec8e770207febe0812c5f052_'),
).types([8755, 'instantiations'])

bench('kysely..select(table.column)', () =>
  query.select('my_table.col_164b7896ec8e770207febe0812c5f052'),
).types([770, 'instantiations'])

bench('kysely..select(~table.column)', () =>
  // @ts-expect-error
  query.select('my_table_.col_164b7896ec8e770207febe0812c5f052'),
).types([8755, 'instantiations'])

bench('kysely..select(table.column as alias)', () =>
  query.select('my_table.col_164b7896ec8e770207febe0812c5f052 as foo'),
).types([725, 'instantiations'])

bench('kysely..select(column as alias)', () =>
  query.select('col_164b7896ec8e770207febe0812c5f052 as foo'),
).types([767, 'instantiations'])

bench('kysely..selectAll()', () => query.selectAll()).types([
  595,
  'instantiations',
])

bench('kysely..selectAll(table)', () => query.selectAll('my_table')).types([
  601,
  'instantiations',
])

bench('kysely..selectAll(~table)', () =>
  // @ts-expect-error
  query.selectAll('NO_SUCH_TABLE'),
).types([643, 'instantiations'])

bench('kyselyAny..select(column)', () =>
  queryAny.select('col_164b7896ec8e770207febe0812c5f052'),
).types([703, 'instantiations'])

bench('kyselyAny..select(table.column)', () =>
  queryAny.select('my_table.col_164b7896ec8e770207febe0812c5f052'),
).types([673, 'instantiations'])

bench('kyselyAny..select(table.column as alias)', () =>
  queryAny.select('my_table.col_164b7896ec8e770207febe0812c5f052 as foo'),
).types([628, 'instantiations'])

bench('kyselyAny..selectAll()', () => queryAny.selectAll()).types([
  75,
  'instantiations',
])

bench('kyselyAny..selectAll(table)', () =>
  queryAny.selectAll('my_table'),
).types([72, 'instantiations'])

bench('kyselyAny..selectAll(~table)', () =>
  // @ts-expect-error
  queryAny.selectAll('NO_SUCH_TABLE'),
).types([123, 'instantiations'])
