import { expectTypeOf, test } from 'vitest'
import type {
  ControlledTransaction,
  Kysely,
  Transaction,
} from '../../../dist/index.js'
import type { DatabaseAB, DatabaseB } from './assignability.fixtures.js'

test('preserves any schemas through table helpers', () => {
  const db = null! as Kysely<any>
  const tx = null! as Transaction<any>
  const controlled = null! as ControlledTransaction<any, ['s']>
  expectTypeOf(db.$pickTables<'a'>()).toEqualTypeOf<Kysely<any>>()
  expectTypeOf(db.$omitTables<'a'>()).toEqualTypeOf<Kysely<any>>()
  expectTypeOf(tx.$pickTables<'a'>()).toEqualTypeOf<Transaction<any>>()
  expectTypeOf(tx.$omitTables<'a'>()).toEqualTypeOf<Transaction<any>>()
  expectTypeOf(controlled.$pickTables<'a'>()).toEqualTypeOf<
    ControlledTransaction<any, ['s']>
  >()
  expectTypeOf(controlled.$omitTables<'a'>()).toEqualTypeOf<
    ControlledTransaction<any, ['s']>
  >()
  expectTypeOf<ReturnType<typeof db.$pickTables<'a'>>>().toEqualTypeOf<
    Kysely<any>
  >()
  expectTypeOf<ReturnType<typeof db.$omitTables<'a'>>>().toEqualTypeOf<
    Kysely<any>
  >()
  db.$pickTables<'a'>().selectFrom('other').selectAll()
  tx.$pickTables<'a'>().selectFrom('other').selectAll()
  controlled.$pickTables<'a'>().selectFrom('other').selectAll()
})

test('keeps transaction types through table helpers', () => {
  const tx = null! as Transaction<DatabaseAB>
  const controlled = null! as ControlledTransaction<DatabaseAB, ['s']>
  const omittedTx = tx.$omitTables<'a'>()
  const pickedTx = tx.$pickTables<'b'>()
  const omitted = controlled.$omitTables<'a'>()
  const picked = controlled.$pickTables<'b'>()
  expectTypeOf(omittedTx).toEqualTypeOf<Transaction<DatabaseB>>()
  expectTypeOf(pickedTx).toEqualTypeOf<Transaction<DatabaseB>>()
  expectTypeOf(omitted).toEqualTypeOf<ControlledTransaction<DatabaseB, ['s']>>()
  expectTypeOf(picked).toEqualTypeOf<ControlledTransaction<DatabaseB, ['s']>>()
  // @ts-expect-error
  omittedTx.selectFrom('a')
  // @ts-expect-error
  pickedTx.selectFrom('a')
  // @ts-expect-error
  omitted.selectFrom('a')
  // @ts-expect-error
  picked.selectFrom('a')
  omitted.rollbackToSavepoint('s')
  picked.rollbackToSavepoint('s')
  omitted.commit()
  picked.commit()
})
