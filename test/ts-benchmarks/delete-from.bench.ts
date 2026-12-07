import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('deleteFrom.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.deleteFrom(table)', () => {
  return kysely.deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([317, 'instantiations'])

bench('kysely.deleteFrom(~table)', () => {
  // @ts-expect-error
  return kysely.deleteFrom('my_table2')
}).types([132016, 'instantiations'])

bench('kysely.deleteFrom(table as alias)', () => {
  return kysely.deleteFrom('my_table as mt')
}).types([381, 'instantiations'])

bench('kysely.deleteFrom(table as table)', () => {
  return kysely.deleteFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
}).types([381, 'instantiations'])

bench('kysely.deleteFrom(table as alias).where(alias.column)', () => {
  return kysely
    .deleteFrom('my_table as mt')
    .where('mt.col_1d726898491fbca9a8dac855d2be1be8', '=', 1)
}).types([2636, 'instantiations'])

bench('kysely.deleteFrom(table as table).where(table.column)', () => {
  return kysely
    .deleteFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
    .where(
      'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
      '=',
      1,
    )
}).types([2636, 'instantiations'])

bench('kysely.deleteFrom([table])', () => {
  return kysely.deleteFrom(['my_table'])
}).types([6411, 'instantiations'])

bench('kysely.deleteFrom([~table])', () => {
  // @ts-expect-error
  return kysely.deleteFrom(['my_table2'])
}).types([134393, 'instantiations'])

bench('kysely.deleteFrom([table as alias])', () => {
  return kysely.deleteFrom(['my_table as mt'])
}).types([6439, 'instantiations'])

bench('kysely.deleteFrom([table, table])', () => {
  return kysely.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([6516, 'instantiations'])

bench('kysely.deleteFrom([table, ~table])', () => {
  return kysely.deleteFrom([
    'my_table',
    // @ts-expect-error
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([134396, 'instantiations'])

bench('kysely.deleteFrom([table as alias, table as alias])', () => {
  return kysely.deleteFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([6511, 'instantiations'])

bench('kysely.deleteFrom(kysely.selectFrom(table).as(t))', () => {
  return kysely.deleteFrom(kysely.selectFrom('my_table').as('t'))
}).types([4474, 'instantiations'])

bench('kysely.$pickTables<tables>.deleteFrom(table)', () => {
  return kysely
    .$pickTables<'table_fff4c6195261874920bc7ce92d67d2c2'>()
    .deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([335, 'instantiations'])

bench('kysely.$pickTables<tables>.deleteFrom(~table)', () => {
  return (
    kysely
      .$pickTables<'my_table'>()
      // @ts-expect-error
      .deleteFrom('my_table2')
  )
}).types([1298, 'instantiations'])

bench('kyselyAny.deleteFrom(table)', () => {
  return kyselyAny.deleteFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([314, 'instantiations'])

bench('kyselyAny.deleteFrom(~table)', () => {
  return kyselyAny.deleteFrom('my_table2')
}).types([314, 'instantiations'])

bench('kyselyAny.deleteFrom(table as alias)', () => {
  return kyselyAny.deleteFrom('my_table as mt')
}).types([344, 'instantiations'])

bench('kyselyAny.deleteFrom([table])', () => {
  return kyselyAny.deleteFrom(['my_table'])
}).types([756, 'instantiations'])

bench('kyselyAny.deleteFrom([~table])', () => {
  return kyselyAny.deleteFrom(['my_table2'])
}).types([756, 'instantiations'])

bench('kyselyAny.deleteFrom([table as alias])', () => {
  return kyselyAny.deleteFrom(['my_table as mt'])
}).types([772, 'instantiations'])

bench('kyselyAny.deleteFrom([table, table])', () => {
  return kyselyAny.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([770, 'instantiations'])

bench('kyselyAny.deleteFrom([table, ~table])', () => {
  return kyselyAny.deleteFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([770, 'instantiations'])

bench('kyselyAny.deleteFrom([table as alias, table as alias])', () => {
  return kyselyAny.deleteFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([784, 'instantiations'])
