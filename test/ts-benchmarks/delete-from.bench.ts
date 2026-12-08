import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('deleteFrom.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.deleteFrom(table)', () => {
  return kysely.deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([268, 'instantiations'])

bench('kysely.deleteFrom(~table)', () => {
  // @ts-expect-error
  return kysely.deleteFrom('my_table2')
}).types([131967, 'instantiations'])

bench('kysely.deleteFrom(table as alias)', () => {
  return kysely.deleteFrom('my_table as mt')
}).types([328, 'instantiations'])

bench('kysely.deleteFrom(table as table)', () => {
  return kysely.deleteFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
}).types([328, 'instantiations'])

bench('kysely.deleteFrom(table as alias).where(alias.column)', () => {
  return kysely
    .deleteFrom('my_table as mt')
    .where('mt.col_1d726898491fbca9a8dac855d2be1be8', '=', 1)
}).types([2583, 'instantiations'])

bench('kysely.deleteFrom(table as table).where(table.column)', () => {
  return kysely
    .deleteFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
    .where(
      'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
      '=',
      1,
    )
}).types([2583, 'instantiations'])

bench('kysely.deleteFrom([table])', () => {
  return kysely.deleteFrom(['my_table'])
}).types([6390, 'instantiations'])

bench('kysely.deleteFrom([~table])', () => {
  // @ts-expect-error
  return kysely.deleteFrom(['my_table2'])
}).types([134370, 'instantiations'])

bench('kysely.deleteFrom([table as alias])', () => {
  return kysely.deleteFrom(['my_table as mt'])
}).types([6404, 'instantiations'])

bench('kysely.deleteFrom([table, table])', () => {
  return kysely.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([6501, 'instantiations'])

bench('kysely.deleteFrom([table, ~table])', () => {
  return kysely.deleteFrom([
    'my_table',
    // @ts-expect-error
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([134373, 'instantiations'])

bench('kysely.deleteFrom([table as alias, table as alias])', () => {
  return kysely.deleteFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([6485, 'instantiations'])

bench('kysely.deleteFrom(kysely.selectFrom(table).as(t))', () => {
  return kysely.deleteFrom(kysely.selectFrom('my_table').as('t'))
}).types([4406, 'instantiations'])

bench('kysely.$pickTables<tables>.deleteFrom(table)', () => {
  return kysely
    .$pickTables<'table_fff4c6195261874920bc7ce92d67d2c2'>()
    .deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([286, 'instantiations'])

bench('kysely.$pickTables<tables>.deleteFrom(~table)', () => {
  return (
    kysely
      .$pickTables<'my_table'>()
      // @ts-expect-error
      .deleteFrom('my_table2')
  )
}).types([1249, 'instantiations'])

bench('kyselyAny.deleteFrom(table)', () => {
  return kyselyAny.deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([265, 'instantiations'])

bench('kyselyAny.deleteFrom(~table)', () => {
  return kyselyAny.deleteFrom('my_table2')
}).types([265, 'instantiations'])

bench('kyselyAny.deleteFrom(table as alias)', () => {
  return kyselyAny.deleteFrom('my_table as mt')
}).types([291, 'instantiations'])

bench('kyselyAny.deleteFrom([table])', () => {
  return kyselyAny.deleteFrom(['my_table'])
}).types([769, 'instantiations'])

bench('kyselyAny.deleteFrom([~table])', () => {
  return kyselyAny.deleteFrom(['my_table2'])
}).types([769, 'instantiations'])

bench('kyselyAny.deleteFrom([table as alias])', () => {
  return kyselyAny.deleteFrom(['my_table as mt'])
}).types([769, 'instantiations'])

bench('kyselyAny.deleteFrom([table, table])', () => {
  return kyselyAny.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([769, 'instantiations'])

bench('kyselyAny.deleteFrom([table, ~table])', () => {
  return kyselyAny.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([769, 'instantiations'])

bench('kyselyAny.deleteFrom([table as alias, table as alias])', () => {
  return kyselyAny.deleteFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([769, 'instantiations'])
