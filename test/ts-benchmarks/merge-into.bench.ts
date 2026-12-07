import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('mergeInto.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.mergeInto(table)', () => {
  return kysely.mergeInto('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([292, 'instantiations'])

bench('kysely.mergeInto(~table)', () => {
  // @ts-expect-error
  return kysely.mergeInto('my_table2')
}).types([281, 'instantiations'])

bench('kysely.mergeInto(table as alias)', () => {
  return kysely.mergeInto('my_table as mt')
}).types([347, 'instantiations'])

bench('kysely.mergeInto(table as table)', () => {
  return kysely.mergeInto('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
}).types([347, 'instantiations'])

bench('kysely.mergeInto(table as alias).using(table)', () => {
  return kysely
    .mergeInto('my_table as mt')
    .using(
      'my_table',
      'my_table.col_1d726898491fbca9a8dac855d2be1be8',
      'mt.col_1d726898491fbca9a8dac855d2be1be8',
    )
}).types([5022, 'instantiations'])

bench('kysely.mergeInto(table as table).using(table)', () => {
  return kysely
    .mergeInto('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
    .using(
      'my_table',
      'my_table.col_1d726898491fbca9a8dac855d2be1be8',
      'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
    )
}).types([5008, 'instantiations'])

bench(
  'kysely.mergeInto(table as alias).using(table as alias).whenMatchedAnd(alias.column)',
  () => {
    return kysely
      .mergeInto('my_table as mt')
      .using(
        'my_table as mt2',
        'mt2.col_1d726898491fbca9a8dac855d2be1be8',
        'mt.col_1d726898491fbca9a8dac855d2be1be8',
      )
      .whenMatchedAnd('mt2.col_1d726898491fbca9a8dac855d2be1be8', '=', 1)
  },
).types([8311, 'instantiations'])

bench(
  'kysely.mergeInto(table as alias).using(table as table).whenMatchedAnd(table.column)',
  () => {
    return kysely
      .mergeInto('my_table as mt')
      .using(
        'my_table as table_fff4c6195261874920bc7ce92d67d2c2',
        'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
        'mt.col_1d726898491fbca9a8dac855d2be1be8',
      )
      .whenMatchedAnd(
        'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
        '=',
        1,
      )
  },
).types([8311, 'instantiations'])

bench('kysely.$pickTables<tables>.mergeInto(table)', () => {
  return kysely
    .$pickTables<'table_fff4c6195261874920bc7ce92d67d2c2'>()
    .mergeInto('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([310, 'instantiations'])

bench('kysely.$pickTables<tables>.mergeInto(~table)', () => {
  return (
    kysely
      .$pickTables<'my_table'>()
      // @ts-expect-error
      .mergeInto('my_table2')
  )
}).types([305, 'instantiations'])

bench('kyselyAny.mergeInto(table)', () => {
  return kyselyAny.mergeInto('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([290, 'instantiations'])

bench('kyselyAny.mergeInto(~table)', () => {
  return kyselyAny.mergeInto('my_table2')
}).types([290, 'instantiations'])

bench('kyselyAny.mergeInto(table as alias)', () => {
  return kyselyAny.mergeInto('my_table as mt')
}).types([320, 'instantiations'])
