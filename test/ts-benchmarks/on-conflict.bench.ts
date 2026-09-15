import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('onConflict.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.insertInto(table).onConflict(doNothing)', () => {
  return kysely
    .insertInto('my_table')
    .onConflict((oc) =>
      oc.column('col_1d726898491fbca9a8dac855d2be1be8').doNothing(),
    )
}).types([83, 'instantiations'])

bench('kysely.insertInto(table).onConflict(doUpdateSet(object))', () => {
  return kysely.insertInto('my_table').onConflict((oc) =>
    oc.column('col_1d726898491fbca9a8dac855d2be1be8').doUpdateSet({
      col_2e66a5c7e24d1d066230f368ce8b094e: 'foo',
    }),
  )
}).types([867, 'instantiations'])

bench('kysely.insertInto(table).onConflict(doUpdateSet(:excluded))', () => {
  return kysely.insertInto('my_table').onConflict((oc) =>
    oc.column('col_1d726898491fbca9a8dac855d2be1be8').doUpdateSet((eb) => ({
      col_2e66a5c7e24d1d066230f368ce8b094e: eb.ref(
        'excluded.col_2e66a5c7e24d1d066230f368ce8b094e',
      ),
    })),
  )
}).types([1997, 'instantiations'])

bench('kysely.insertInto(table).onConflict(doUpdateSet(~column))', () => {
  return kysely.insertInto('my_table').onConflict((oc) =>
    oc.column('col_1d726898491fbca9a8dac855d2be1be8').doUpdateSet({
      // @ts-expect-error
      col_2e66a5c7e24d1d066230f368ce8b094e2: 'foo',
    }),
  )
}).types([765, 'instantiations'])

bench(
  'kysely.insertInto(table).onConflict(doUpdateSet(object).where(:excluded))',
  () => {
    return kysely
      .insertInto('my_table')
      .onConflict((oc) =>
        oc
          .column('col_1d726898491fbca9a8dac855d2be1be8')
          .doUpdateSet({ col_2e66a5c7e24d1d066230f368ce8b094e: 'foo' })
          .where('excluded.col_4d742b2f247bec99b41a60acbebc149a', '>', 1),
      )
  },
).types([3960, 'instantiations'])

bench('kyselyAny.insertInto(table).onConflict(doUpdateSet(:excluded))', () => {
  return kyselyAny.insertInto('my_table').onConflict((oc) =>
    oc.column('col_1d726898491fbca9a8dac855d2be1be8').doUpdateSet((eb) => ({
      col_2e66a5c7e24d1d066230f368ce8b094e: eb.ref(
        'excluded.col_2e66a5c7e24d1d066230f368ce8b094e',
      ),
    })),
  )
}).types([759, 'instantiations'])
