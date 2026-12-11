import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import { type SelectQueryBuilder, type Kysely, sql } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

let query: SelectQueryBuilder<DB, 'my_table', object>
let queryAny: SelectQueryBuilder<any, 'my_table', object>

console.log('having.bench.ts:\n')

bench.baseline(() => {
  query = kysely.selectFrom('my_table')
  queryAny = kyselyAny.selectFrom('my_table')
})

bench('kysely..having(column, op, value)', () =>
  query.having('col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([2233, 'instantiations'])

bench('kysely..having(~column, op, value)', () =>
  // @ts-expect-error
  query.having('col_1d726898491fbca9a8dac855d2be1be8_', '=', 123),
).types([3666, 'instantiations'])

bench('kysely..having(table.column, op, value)', () =>
  query.having('my_table.col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([2224, 'instantiations'])

bench('kysely..having(~table.column, op, value)', () =>
  // @ts-expect-error
  query.having('my_table_.col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([3666, 'instantiations'])

bench('kysely..having(column, is, null)', () =>
  query.having('col_6f5e1903664b084bf6197f2b86849d5e', 'is', null),
).types([2299, 'instantiations'])

bench('kysely..having(column, op, select)', () =>
  query.having(
    'col_1d726898491fbca9a8dac855d2be1be8',
    '=',
    kysely
      .selectFrom('my_table as t2')
      .select('t2.col_1d726898491fbca9a8dac855d2be1be8')
      .limit(1),
  ),
).types([3179, 'instantiations'])

bench('kysely..having(eb => eb(...))', () =>
  query.having((eb) => eb('col_1d726898491fbca9a8dac855d2be1be8', '=', 123)),
).types([2491, 'instantiations'])

bench('kysely..having(eb => eb.and([...]))', () =>
  query.having((eb) =>
    eb.and([
      eb('col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
      eb('col_4d742b2f247bec99b41a60acbebc149a', '=', 456),
    ]),
  ),
).types([2659, 'instantiations'])

bench('kysely..having(sql`...`)', () =>
  query.having(sql<boolean>`col = 'foo'`),
).types([45, 'instantiations'])

bench('kysely..havingRef(column, op, column)', () =>
  query.havingRef(
    'col_1d726898491fbca9a8dac855d2be1be8',
    '=',
    'col_4d742b2f247bec99b41a60acbebc149a',
  ),
).types([161, 'instantiations'])

bench('kysely..havingRef(~column, op, column)', () =>
  query.havingRef(
    // @ts-expect-error
    'col_1d726898491fbca9a8dac855d2be1be8_',
    '=',
    'col_4d742b2f247bec99b41a60acbebc149a',
  ),
).types([175, 'instantiations'])

//

bench('kyselyAny..having(column, op, value)', () =>
  queryAny.having('col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([788, 'instantiations'])

bench('kyselyAny..having(~column, op, value)', () =>
  queryAny.having('col_1d726898491fbca9a8dac855d2be1be8_', '=', 123),
).types([788, 'instantiations'])

bench('kyselyAny..having(table.column, op, value)', () =>
  queryAny.having('my_table.col_1d726898491fbca9a8dac855d2be1be8', '=', 123),
).types([779, 'instantiations'])

bench('kyselyAny..having(eb => eb(...))', () =>
  queryAny.having((eb) => eb('col_1d726898491fbca9a8dac855d2be1be8', '=', 123)),
).types([1048, 'instantiations'])

bench('kyselyAny..having(sql`...`)', () =>
  queryAny.having(sql<boolean>`col = 'foo'`),
).types([45, 'instantiations'])

bench('kyselyAny..havingRef(column, op, column)', () =>
  queryAny.havingRef(
    'col_1d726898491fbca9a8dac855d2be1be8',
    '=',
    'col_4d742b2f247bec99b41a60acbebc149a',
  ),
).types([161, 'instantiations'])
