import { bench } from '@ark/attest'
import type { DB } from '../typings/huge-db.js'
import type { Kysely } from '../../dist/index.js'

declare const kysely: Kysely<DB>
declare const kyselyAny: Kysely<any>

console.log('updateTable.bench.ts:\n')

bench.baseline(() => {})

bench('kysely.updateTable(table)', () => {
  return kysely.updateTable('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([376, 'instantiations'])

bench('kysely.updateTable(~table)', () => {
  // @ts-expect-error
  return kysely.updateTable('my_table2')
}).types([16827, 'instantiations'])

bench('kysely.updateTable(~table).where(table.column)', () => {
  try {
    // @ts-expect-error
    return kysely.updateTable('my_table2').where('my_table.id', '=', 1)
  } catch {}
}).types([20100, 'instantiations'])

bench('kysely.updateTable(table as alias)', () => {
  return kysely.updateTable('my_table as mt')
}).types([403, 'instantiations'])

bench('kysely.updateTable(table as table)', () => {
  return kysely.updateTable(
    'my_table as table_fff4c6195261874920bc7ce92d67d2c2',
  )
}).types([403, 'instantiations'])

bench('kysely.updateTable(table as alias).where(alias.column)', () => {
  return kysely
    .updateTable('my_table as mt')
    .where('mt.col_1d726898491fbca9a8dac855d2be1be8', '=', 1)
}).types([2659, 'instantiations'])

bench('kysely.updateTable(table as table).where(table.column)', () => {
  return kysely
    .updateTable('my_table as table_fff4c6195261874920bc7ce92d67d2c2')
    .where(
      'table_fff4c6195261874920bc7ce92d67d2c2.col_1d726898491fbca9a8dac855d2be1be8',
      '=',
      1,
    )
}).types([2659, 'instantiations'])

bench('kysely.updateTable([table])', () => {
  return kysely.updateTable(['my_table'])
}).types([4097, 'instantiations'])

bench('kysely.updateTable([~table])', () => {
  // @ts-expect-error
  return kysely.updateTable(['my_table2'])
}).types([16868, 'instantiations'])

bench('kysely.updateTable([table as alias])', () => {
  return kysely.updateTable(['my_table as mt'])
}).types([4102, 'instantiations'])

bench('kysely.updateTable([table, table])', () => {
  return kysely.updateTable([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([4202, 'instantiations'])

bench('kysely.updateTable([table, ~table])', () => {
  return kysely.updateTable([
    'my_table',
    // @ts-expect-error
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([16871, 'instantiations'])

bench('kysely.updateTable([table as alias, table as alias])', () => {
  return kysely.updateTable([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([4169, 'instantiations'])

bench('kyselyAny.updateTable(table)', () => {
  return kyselyAny.updateTable('table_fff4c6195261874920bc7ce92d67d2c2')
}).types([128, 'instantiations'])

bench('kyselyAny.updateTable(~table)', () => {
  return kyselyAny.updateTable('my_table2')
}).types([128, 'instantiations'])

bench('kyselyAny.updateTable(table as alias)', () => {
  return kyselyAny.updateTable('my_table as mt')
}).types([128, 'instantiations'])

bench('kyselyAny.updateTable([table])', () => {
  return kyselyAny.updateTable(['my_table'])
}).types([447, 'instantiations'])

bench('kyselyAny.updateTable([~table])', () => {
  return kyselyAny.updateTable(['my_table2'])
}).types([447, 'instantiations'])

bench('kyselyAny.updateTable([table as alias])', () => {
  return kyselyAny.updateTable(['my_table as mt'])
}).types([447, 'instantiations'])

bench('kyselyAny.updateTable([table, table])', () => {
  return kyselyAny.updateTable([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b946',
  ])
}).types([447, 'instantiations'])

bench('kyselyAny.updateTable([table, ~table])', () => {
  return kyselyAny.updateTable([
    'my_table',
    'table_000a8a0cb7f265a624c851d3e7f8b9462',
  ])
}).types([447, 'instantiations'])

bench('kyselyAny.updateTable([table as alias, table as alias])', () => {
  return kyselyAny.updateTable([
    'my_table as mt',
    'table_000a8a0cb7f265a624c851d3e7f8b946 as t',
  ])
}).types([447, 'instantiations'])
