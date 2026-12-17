import { expectTypeOf, test } from 'vitest'
import type {
  ColumnType,
  ExpressionBuilder,
  ExpressionWrapper,
  Kysely,
  OnConflictUpdateDatabase,
} from '../../../dist/index.js'

declare function valueOf<E>(
  expression: E,
): E extends ExpressionWrapper<any, any, infer T> ? T : never

test('accepts expression helpers in conflict update values', () => {
  const db = null! as Kysely<{
    target: { id: number }
    other_table: { id: number }
  }>
  const id = (eb: ExpressionBuilder<{ target: { id: number } }, 'target'>) =>
    eb.ref('target.id')

  db.insertInto('target')
    .values({ id: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet({ id }))
})

test('accepts reusable conflict update factories', () => {
  const db = null! as Kysely<{
    target: { id: number }
    other_table: { id: number }
  }>
  const update = (
    eb: ExpressionBuilder<{ excluded: { id: number } }, 'excluded'>,
  ) => ({
    id: eb.ref('excluded.id'),
  })

  db.insertInto('target')
    .values({ id: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet(update))
})

test('allows omitting columns in conflict update values', () => {
  const db = null! as Kysely<{ target: { id: number; n: number } }>

  db.insertInto('target')
    .values({ id: 1, n: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet({ n: 2 }))
})

test('allows undefined conflict update values', () => {
  const db = null! as Kysely<{ target: { id: number; n: number } }>

  db.insertInto('target')
    .values({ id: 1, n: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet({ id: 1, n: undefined }))
})

test('reads updatable conflict columns with their update type', () => {
  const db = null! as Kysely<{
    target: { id: number; date: ColumnType<Date, string, string> }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(valueOf(eb.ref('excluded.date'))).toEqualTypeOf<string>()
      return { id: 1 }
    }),
  )
})

test('keeps undefined in conflict column update types', () => {
  const db = null! as Kysely<{
    target: {
      id: number
      optional: ColumnType<string, string | undefined, string | undefined>
    }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(valueOf(eb.ref('excluded.optional'))).toEqualTypeOf<
        string | undefined
      >()
      return { id: 1 }
    }),
  )
})

test('keeps null in conflict column update types', () => {
  const db = null! as Kysely<{
    target: { id: number; nullable: number | null }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(valueOf(eb.ref('excluded.nullable'))).toEqualTypeOf<
        number | null
      >()
      return { id: 1 }
    }),
  )
})

test('rejects non-updatable columns in conflict update values', () => {
  const db = null! as Kysely<{
    target: { id: number; locked: ColumnType<number, number, never> }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet({
      // @ts-expect-error locked cannot be updated
      locked: 1,
    }),
  )
})

test('rejects unknown excluded columns', () => {
  const db = null! as Kysely<{ target: { id: number } }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      // @ts-expect-error excluded contains columns of target, not arbitrary columns
      eb.ref('excluded.missing')
      return { id: 1 }
    }),
  )
})

test('reads non-updatable excluded columns with their insert type', () => {
  const db = null! as Kysely<{
    target: {
      id: number
      created_at: ColumnType<Date, string | undefined, never>
    }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(
        valueOf(eb.ref('excluded.created_at')),
      ).toEqualTypeOf<string>()
      return { id: 1 }
    }),
  )
})

test('reads non-updatable target table columns with their insert type', () => {
  const db = null! as Kysely<{
    target: {
      id: number
      created_at: ColumnType<Date, string | undefined, never>
    }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(valueOf(eb.ref('target.created_at'))).toEqualTypeOf<string>()
      return { id: 1 }
    }),
  )
})

test('reads non-insertable non-updatable conflict columns with their select type', () => {
  const db = null! as Kysely<{
    target: { id: number; generated: ColumnType<number, never, never> }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(
        valueOf(eb.ref('excluded.generated')),
      ).toEqualTypeOf<number>()
      return { id: 1 }
    }),
  )
})

test('accepts non-updatable conflict columns in conflict update values', () => {
  const db = null! as Kysely<{
    target: {
      id: number
      updated_at: ColumnType<Date, string | undefined, string>
      created_at: ColumnType<Date, string | undefined, never>
    }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc
      .column('id')
      .doUpdateSet((eb) => ({ updated_at: eb.ref('excluded.created_at') })),
  )
})

test('reads subquery tables in conflict updates like the conflict row', () => {
  const db = null! as Kysely<{
    target: { id: number }
    other_table: {
      born_at: ColumnType<Date, string, string>
      created_at: ColumnType<Date, string, never>
    }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(
        eb
          .selectFrom('other_table')
          .select(['born_at', 'created_at'])
          .execute(),
      ).toEqualTypeOf<Promise<{ born_at: string; created_at: string }[]>>()
      return { id: 1 }
    }),
  )
})

test('accepts subqueries selecting non-updatable columns in conflict update values', () => {
  const db = null! as Kysely<{
    target: { id: number; born_at: ColumnType<Date, string, string> }
    other_table: { created_at: ColumnType<Date, string, never> }
  }>

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => ({
      born_at: eb
        .selectFrom('other_table')
        .select('other_table.created_at')
        .limit(1),
    })),
  )
})

test('accepts helpers scoped to compatible columns in conflict update factories', () => {
  const db = null! as Kysely<{
    target: { id: number; date: ColumnType<Date, string, string> }
  }>
  const id = (eb: ExpressionBuilder<{ target: { id: number } }, 'target'>) =>
    eb.ref('target.id')

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => ({ id: id(eb) })),
  )
})

test('accepts helpers scoped to excluded in conflict update values', () => {
  type Database = {
    target: { id: number; date: ColumnType<Date, string, string> }
  }

  const db = null! as Kysely<Database>
  const date = (
    eb: ExpressionBuilder<
      OnConflictUpdateDatabase<Database, 'target'>,
      'excluded'
    >,
  ) => eb.ref('excluded.date')

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet({ date }),
  )
})

test('rejects helpers with incompatible column types in conflict update values', () => {
  const db = null! as Kysely<{ target: { id: number } }>
  const id = (eb: ExpressionBuilder<{ target: { id: string } }, 'target'>) =>
    eb.lit(1)

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet({
      // @ts-expect-error target.id is a number, not a string
      id,
    }),
  )
})

test('rejects full-schema helpers in conflict update values when select and update types differ', () => {
  type Database = {
    target: { id: number; date: ColumnType<Date, string, string> }
  }

  const db = null! as Kysely<Database>
  const id = (eb: ExpressionBuilder<Database, 'target'>) => eb.ref('target.id')

  db.insertInto('target').onConflict((oc) =>
    oc.column('id').doUpdateSet({
      // @ts-expect-error the helper reads date as Date, conflict updates read it as string
      id,
    }),
  )
})
