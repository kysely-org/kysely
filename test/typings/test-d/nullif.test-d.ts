import { expectError, expectType } from 'tsd'
import { type Kysely, sql } from '../index.js'
import type { Database } from '../shared.js'

async function testNullIf(db: Kysely<Database>) {
  const { nullif } = db.fn

  const [r0] = await db
    .selectFrom('person')
    .select((eb) => [
      nullif('first_name', 'last_name').as('ColumnReference'),
      nullif('age', eb.lit(0)).as('Literal'),
      nullif('first_name', eb.val('')).as('Value'),
      nullif('age', sql.lit(0)).as('RawBuilder'),
      nullif(eb.fn.max('age'), eb.lit(0)).as('AggregateFunction'),
      nullif(sql<string>`'foo'`, 'first_name').as('TypedRawBuilder'),
    ])
    .groupBy(['first_name', 'last_name', 'age'])
    .execute()
  expectType<{
    ColumnReference: string | null
    Literal: number | null
    Value: string | null
    RawBuilder: number | null
    AggregateFunction: number | null
    TypedRawBuilder: string | null
  }>(r0)

  const [r1] = await db
    .selectFrom('person')
    .select(nullif(db.dynamic.ref('age'), 'first_name').as('DynamicReference'))
    .execute()
  expectType<{ DynamicReference: unknown }>(r1)

  expectError(
    db.selectFrom('person').select(nullif('no_such_column', 'age').as('x')),
  )

  expectError(
    db.selectFrom('person').select(nullif('age', 'no_such_column').as('x')),
  )

  expectError(
    db.selectFrom('person').select(nullif('first_name', 'age').as('x')),
  )

  expectError(
    db.selectFrom('person').select((eb) => nullif('age', eb.val('0')).as('x')),
  )

  expectError(db.selectFrom('person').select(nullif('age', sql`0`).as('x')))
}
