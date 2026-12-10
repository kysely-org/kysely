import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('deleteFrom.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.deleteFrom(table)', () => {
  return kysely.deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([371, 'instantiations'])

bench('kysely.deleteFrom(~table)', () => {
  // @ts-expect-error
  return kysely.deleteFrom('my_table2')
}).types([16823, 'instantiations'])

bench('kysely.deleteFrom(table as alias)', () => {
  return kysely.deleteFrom('my_table as mt')
}).types([402, 'instantiations'])

bench('kysely.deleteFrom(table as table)', () => {
  return kysely.deleteFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
}).types([402, 'instantiations'])

bench('kysely.deleteFrom(table as alias).where(alias.column)', () => {
  return kysely
    .deleteFrom('my_table as mt')
    .where('mt.col_1d726898491fbca9a8dac855d2be1be8', '=', 1)
}).types([2657, 'instantiations'])

bench('kysely.deleteFrom(table as table).where(table.column)', () => {
  return kysely
    .deleteFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
    .where(
      'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
      '=',
      1,
    )
}).types([2657, 'instantiations'])

bench('kysely.deleteFrom(~table).where(table.column)', () => {
  try {
    // @ts-expect-error
    return kysely.deleteFrom('my_table2').where('my_table.id', '=', 1)
  } catch {}
}).types([20095, 'instantiations'])

bench('kysely.deleteFrom([table])', () => {
  return kysely.deleteFrom(['my_table'])
}).types([4093, 'instantiations'])

bench('kysely.deleteFrom([~table])', () => {
  // @ts-expect-error
  return kysely.deleteFrom(['my_table2'])
}).types([16864, 'instantiations'])

bench('kysely.deleteFrom([table as alias])', () => {
  return kysely.deleteFrom(['my_table as mt'])
}).types([4098, 'instantiations'])

bench('kysely.deleteFrom([table, table])', () => {
  return kysely.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([4198, 'instantiations'])

bench('kysely.deleteFrom([table, ~table])', () => {
  return kysely.deleteFrom([
    'my_table',
    // @ts-expect-error
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([16867, 'instantiations'])

bench('kysely.deleteFrom([table as alias, table as alias])', () => {
  return kysely.deleteFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([4165, 'instantiations'])

bench('kysely.deleteFrom(kysely.selectFrom(table).as(t))', () => {
  return kysely.deleteFrom(kysely.selectFrom('my_table').as('t'))
}).types([5091, 'instantiations'])

bench('kysely.$pickTables<tables>.deleteFrom(table)', () => {
  return kysely
    .$pickTables<'table_fff4c6195261874920bc7ce92d67d2c2'>()
    .deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([144, 'instantiations'])

bench('kysely.$pickTables<tables>.deleteFrom(~table)', () => {
  return (
    kysely
      .$pickTables<'my_table'>()
      // @ts-expect-error
      .deleteFrom('my_table2')
  )
}).types([681, 'instantiations'])

bench('kyselyAny.deleteFrom(table)', () => {
  return kyselyAny.deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([123, 'instantiations'])

bench('kyselyAny.deleteFrom(~table)', () => {
  return kyselyAny.deleteFrom('my_table2')
}).types([123, 'instantiations'])

bench('kyselyAny.deleteFrom(table as alias)', () => {
  return kyselyAny.deleteFrom('my_table as mt')
}).types([123, 'instantiations'])

bench('kyselyAny.deleteFrom([table])', () => {
  return kyselyAny.deleteFrom(['my_table'])
}).types([443, 'instantiations'])

bench('kyselyAny.deleteFrom([~table])', () => {
  return kyselyAny.deleteFrom(['my_table2'])
}).types([443, 'instantiations'])

bench('kyselyAny.deleteFrom([table as alias])', () => {
  return kyselyAny.deleteFrom(['my_table as mt'])
}).types([443, 'instantiations'])

bench('kyselyAny.deleteFrom([table, table])', () => {
  return kyselyAny.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([443, 'instantiations'])

bench('kyselyAny.deleteFrom([table, ~table])', () => {
  return kyselyAny.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([443, 'instantiations'])

bench('kyselyAny.deleteFrom([table as alias, table as alias])', () => {
  return kyselyAny.deleteFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([443, 'instantiations'])
