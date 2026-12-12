import { expectTypeOf, test } from 'vitest'
import type {
  ColumnType,
  Expression,
  ExpressionBuilder,
  ExpressionWrapper,
  Kysely,
  OnConflictUpdateDatabase,
} from '../../../dist/index.js'
import {
  accept,
  type DatabaseA,
  type DatabaseAB,
} from './assignability.fixtures.js'

test('accepts expression helpers in conflict update values', () => {
  const db = null! as Kysely<DatabaseAB>
  const id = (eb: ExpressionBuilder<DatabaseA, 'a'>) => eb.ref('a.id')

  db.insertInto('a')
    .values({ id: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet({ id }))
})

test('accepts expression helpers in conflict update factories', () => {
  const db = null! as Kysely<DatabaseAB>

  db.insertInto('a')
    .values({ id: 1 })
    .onConflict((oc) =>
      oc.column('id').doUpdateSet((eb) => {
        accept<ExpressionBuilder<DatabaseA, 'a'>>(eb)
        accept<ExpressionBuilder<{ excluded: { id: number } }, 'excluded'>>(eb)
        return { id: eb.ref('excluded.id') }
      }),
    )
})

test('accepts reusable conflict update factories', () => {
  const db = null! as Kysely<DatabaseAB>
  const update = (
    eb: ExpressionBuilder<{ excluded: { id: number } }, 'excluded'>,
  ) => ({
    id: eb.ref('excluded.id'),
  })

  db.insertInto('a')
    .values({ id: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet(update))
})

test('keeps conflict update values optional', () => {
  const db = null! as Kysely<{ a: { id: number; n: number } }>

  db.insertInto('a')
    .values({ id: 1, n: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet({ n: 2 }))
  db.insertInto('a')
    .values({ id: 1, n: 1 })
    .onConflict((oc) => oc.column('id').doUpdateSet({ id: 1, n: undefined }))
})

test('preserves explicit undefined and null in conflict column update types', () => {
  const db = null! as Kysely<{
    a: {
      id: number
      converted: ColumnType<Date, string, string>
      optional: ColumnType<string, string | undefined, string | undefined>
      nullable: number | null
    }
  }>

  db.insertInto('a').onConflict((oc) =>
    oc.doUpdateSet((eb) => {
      accept<Expression<number>>(eb.ref('a.id'))
      accept<Expression<number>>(eb.ref('excluded.id'))
      accept<Expression<string>>(eb.ref('excluded.converted'))
      // @ts-expect-error conflict expressions use the update type, not Date
      accept<Expression<Date>>(eb.ref('excluded.converted'))
      accept<Expression<string | undefined>>(eb.ref('excluded.optional'))
      const optional = eb.ref('excluded.optional')
      expectTypeOf<
        typeof optional extends ExpressionWrapper<any, any, infer T> ? T : never
      >().toEqualTypeOf<string | undefined>()
      accept<Expression<number | null>>(eb.ref('excluded.nullable'))
      // @ts-expect-error nullable columns must not become nonnullable
      accept<Expression<number>>(eb.ref('excluded.nullable'))
      return { converted: eb.ref('excluded.converted') }
    }),
  )
})

test('keeps non-updatable columns out of conflict update targets', () => {
  const db = null! as Kysely<{
    a: { id: number; locked: ColumnType<number, number, never> }
  }>

  db.insertInto('a').onConflict((oc) =>
    oc.doUpdateSet((eb) => {
      accept<Expression<number>>(eb.ref('a.locked'))
      // @ts-expect-error excluded contains columns of a, not arbitrary columns
      eb.ref('excluded.missing')
      return { id: eb.ref('excluded.locked') }
    }),
  )
  db.insertInto('a').onConflict((oc) =>
    oc.doUpdateSet({
      // @ts-expect-error locked cannot be updated
      locked: 1,
    }),
  )
})

test('reads non-updatable columns with their insert type, then their select type', () => {
  const db = null! as Kysely<{
    a: {
      id: number
      updated_at: ColumnType<Date, string | undefined, string>
      created_at: ColumnType<Date, string | undefined, never>
      generated: ColumnType<number, never, never>
    }
  }>

  db.insertInto('a').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      accept<Expression<string>>(eb.ref('excluded.created_at'))
      accept<Expression<string>>(eb.ref('a.created_at'))
      // @ts-expect-error insert types without undefined come first
      accept<Expression<Date>>(eb.ref('excluded.created_at'))
      accept<Expression<number>>(eb.ref('excluded.generated'))
      return { updated_at: eb.ref('excluded.created_at') }
    }),
  )
})

test('reads subquery tables like the conflict row', () => {
  const db = null! as Kysely<{
    a: {
      id: number
      born_at: ColumnType<Date, string, string>
      created_at: ColumnType<Date, string, never>
    }
    b: {
      id: number
      born_at: ColumnType<Date, string, string>
      created_at: ColumnType<Date, string, never>
    }
  }>

  db.insertInto('a').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => {
      expectTypeOf(
        eb.selectFrom('b').select(['born_at', 'created_at']).execute(),
      ).toEqualTypeOf<Promise<{ born_at: string; created_at: string }[]>>()

      return {
        born_at: eb.selectFrom('b').select('b.born_at').limit(1),
      }
    }),
  )
  db.insertInto('a').onConflict((oc) =>
    oc.column('id').doUpdateSet((eb) => ({
      born_at: eb.selectFrom('b').select('b.created_at').limit(1),
    })),
  )
})

test('rejects incompatible conflict expression helpers', () => {
  const db = null! as Kysely<DatabaseA>
  const id = (eb: ExpressionBuilder<{ a: { id: string } }, 'a'>) => eb.lit(1)

  db.insertInto('a')
    .values({ id: 1 })
    .onConflict((oc) =>
      oc.doUpdateSet({
        // @ts-expect-error a.id is numeric, not a string
        id,
      }),
    )
})

type ConvertedDatabase = {
  a: { id: number; converted: ColumnType<Date, string, string> }
}

test('accepts helpers scoped to compatible columns alongside converted columns', () => {
  const db = null! as Kysely<ConvertedDatabase>
  const id = (eb: ExpressionBuilder<{ a: { id: number } }, 'a'>) =>
    eb.ref('a.id')

  db.insertInto('a').onConflict((oc) =>
    oc.doUpdateSet((eb) => ({
      id: id(eb),
      converted: eb.ref('excluded.converted'),
    })),
  )
  db.insertInto('a').onConflict((oc) => oc.doUpdateSet({ id }))
})

test('accepts converted-column helpers using the conflict update schema', () => {
  const db = null! as Kysely<ConvertedDatabase>
  const converted = (
    eb: ExpressionBuilder<
      OnConflictUpdateDatabase<ConvertedDatabase, 'a'>,
      'excluded'
    >,
  ) => eb.ref('excluded.converted')

  db.insertInto('a').onConflict((oc) =>
    oc.doUpdateSet({ converted }).where((eb) => {
      accept<ExpressionBuilder<ConvertedDatabase, 'a'>>(eb)
      accept<Expression<Date>>(eb.ref('excluded.converted'))
      return eb('a.converted', '=', new Date())
    }),
  )
})

test('requires compatible select types when reusing full-schema helpers in SET', () => {
  const db = null! as Kysely<ConvertedDatabase>
  const id = (eb: ExpressionBuilder<ConvertedDatabase, 'a'>) => eb.ref('a.id')
  const predicate = (eb: ExpressionBuilder<ConvertedDatabase, 'a'>) =>
    eb('a.converted', '=', new Date())

  db.insertInto('a').onConflict((oc) =>
    oc
      .doUpdateSet({
        // @ts-expect-error the helper's full schema selects Date; SET references string
        id,
      })
      .where(predicate),
  )
  db.insertInto('a').onConflict((oc) =>
    oc.doUpdateSet((eb) => {
      // @ts-expect-error even unused columns must match the helper's declared schema
      id(eb)
      return { converted: eb.ref('excluded.converted') }
    }),
  )
})
