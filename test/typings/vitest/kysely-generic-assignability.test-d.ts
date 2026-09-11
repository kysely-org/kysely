import { expectTypeOf, test } from 'vitest'
import type {
  ControlledTransaction,
  Kysely,
  Transaction,
} from '../../../dist/index.js'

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
  expectTypeOf<ReturnType<typeof tx.$pickTables<'a'>>>().toEqualTypeOf<
    Transaction<any>
  >()
  expectTypeOf<ReturnType<typeof tx.$omitTables<'a'>>>().toEqualTypeOf<
    Transaction<any>
  >()
  expectTypeOf<ReturnType<typeof controlled.$pickTables<'a'>>>().toEqualTypeOf<
    ControlledTransaction<any, ['s']>
  >()
  expectTypeOf<ReturnType<typeof controlled.$omitTables<'a'>>>().toEqualTypeOf<
    ControlledTransaction<any, ['s']>
  >()
  db.$pickTables<'a'>().selectFrom('other').selectAll()
  tx.$pickTables<'a'>().selectFrom('other').selectAll()
  controlled.$pickTables<'a'>().selectFrom('other').selectAll()
})
