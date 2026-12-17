import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { InsertQueryBuilder, Kysely } from '../../dist/esm/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

let insertQuery: InsertQueryBuilder<DB, 'my_table', {}>
let insertQueryAny: InsertQueryBuilder<any, 'my_table', {}>

console.log('insert-returning.bench.ts:\n')

bench.baseline(() => {
  insertQuery = kysely.insertInto('my_table')
  insertQueryAny = kyselyAny.insertInto('my_table')
})

bench('kysely.insertInto(table).returning(column)', () =>
  insertQuery.returning('col_164b7896ec8e770207febe0812c5f052'),
).types([827, 'instantiations'])

bench('kysely.insertInto(table)..returning(~column)', () =>
  // @ts-expect-error
  insertQuery.returning('col_164b7896ec8e770207febe0812c5f052_'),
).types([8784, 'instantiations'])

bench('kysely.insertInto(table)..returning(table.column)', () =>
  insertQuery.returning('my_table.col_164b7896ec8e770207febe0812c5f052'),
).types([797, 'instantiations'])

bench('kysely.insertInto(table)..returning(~table.column)', () =>
  // @ts-expect-error
  insertQuery.returning('my_table_.col_164b7896ec8e770207febe0812c5f052'),
).types([8784, 'instantiations'])

bench('kysely.insertInto(table)..returning(table.column as alias)', () =>
  insertQuery.returning('my_table.col_164b7896ec8e770207febe0812c5f052 as foo'),
).types([752, 'instantiations'])

bench('kysely.insertInto(table)..returning(column as alias)', () =>
  insertQuery.returning('col_164b7896ec8e770207febe0812c5f052 as foo'),
).types([794, 'instantiations'])

bench('kysely.insertInto(table)..returningAll()', () =>
  insertQuery.returningAll(),
).types([640, 'instantiations'])

bench('kyselyAny.insertInto(table)..returning(column)', () =>
  insertQueryAny.returning('col_164b7896ec8e770207febe0812c5f052'),
).types([730, 'instantiations'])

bench('kyselyAny.insertInto(table)..returning(table.column)', () =>
  insertQueryAny.returning('my_table.col_164b7896ec8e770207febe0812c5f052'),
).types([700, 'instantiations'])

bench('kyselyAny.insertInto(table)..returning(table.column as alias)', () =>
  insertQueryAny.returning(
    'my_table.col_164b7896ec8e770207febe0812c5f052 as foo',
  ),
).types([655, 'instantiations'])

bench('kyselyAny.insertInto(table)..returningAll()', () =>
  insertQueryAny.returningAll(),
).types([120, 'instantiations'])
