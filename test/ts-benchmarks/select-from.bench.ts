import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('selectFrom.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.selectFrom(table)', () => {
  return kysely.selectFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([341, 'instantiations'])

bench('kysely.selectFrom(~table)', () => {
  // @ts-expect-error
  return kysely.selectFrom('my_table2')
}).types([132216, 'instantiations'])

bench('kysely.selectFrom(table as alias)', () => {
  return kysely.selectFrom('my_table as mt')
}).types([405, 'instantiations'])

bench('kysely.selectFrom(table as table)', () => {
  return kysely.selectFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
}).types([405, 'instantiations'])

bench('kysely.selectFrom(table as table).selectAll(table)', () => {
  return kysely
    .selectFrom('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
    .selectAll('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([1168, 'instantiations'])

bench('kysely.selectFrom(table as alias).selectAll(alias)', () => {
  return kysely.selectFrom('my_table as mt').selectAll('mt')
}).types([1168, 'instantiations'])

bench('kysely.selectFrom([table])', () => {
  return kysely.selectFrom(['my_table'])
}).types([6443, 'instantiations'])

bench('kysely.selectFrom([~table])', () => {
  // @ts-expect-error
  return kysely.selectFrom(['my_table2'])
}).types([134593, 'instantiations'])

bench('kysely.selectFrom([table as alias])', () => {
  return kysely.selectFrom(['my_table as mt'])
}).types([6471, 'instantiations'])

bench('kysely.selectFrom([table, table])', () => {
  return kysely.selectFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([6548, 'instantiations'])

bench('kysely.selectFrom([table, ~table])', () => {
  return kysely.selectFrom([
    'my_table',
    // @ts-expect-error
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([134596, 'instantiations'])

bench('kysely.selectFrom([table as alias, table as alias])', () => {
  return kysely.selectFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([6543, 'instantiations'])

bench('kysely.selectFrom(kysely.selectFrom(table).as(t))', () => {
  return kysely.selectFrom(kysely.selectFrom('my_table').as('t'))
}).types([4368, 'instantiations'])

bench('kysely.$pickTables<tables>.selectFrom(table)', () => {
  return kysely
    .$pickTables<'table_fff4c6195261874920bc7ce92d67d2c2'>()
    .selectFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([359, 'instantiations'])

bench('kysely.$pickTables<tables>.selectFrom(~table)', () => {
  return (
    kysely
      .$pickTables<'my_table'>()
      // @ts-expect-error
      .selectFrom('my_table2')
  )
}).types([1343, 'instantiations'])

bench('kyselyAny.selectFrom(table)', () => {
  return kyselyAny.selectFrom('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([338, 'instantiations'])

bench('kyselyAny.selectFrom(~table)', () => {
  return kyselyAny.selectFrom('my_table2')
}).types([338, 'instantiations'])

bench('kyselyAny.selectFrom(table as alias)', () => {
  return kyselyAny.selectFrom('my_table as mt')
}).types([368, 'instantiations'])

bench('kyselyAny.selectFrom([table])', () => {
  return kyselyAny.selectFrom(['my_table'])
}).types([760, 'instantiations'])

bench('kyselyAny.selectFrom([~table])', () => {
  return kyselyAny.selectFrom(['my_table2'])
}).types([760, 'instantiations'])

bench('kyselyAny.selectFrom([table as alias])', () => {
  return kyselyAny.selectFrom(['my_table as mt'])
}).types([776, 'instantiations'])

bench('kyselyAny.selectFrom([table, table])', () => {
  return kyselyAny.selectFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([774, 'instantiations'])

bench('kyselyAny.selectFrom([table, ~table])', () => {
  return kyselyAny.selectFrom([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([774, 'instantiations'])

bench('kyselyAny.selectFrom([table as alias, table as alias])', () => {
  return kyselyAny.selectFrom([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([788, 'instantiations'])
