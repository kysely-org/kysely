import {
  expectAssignable,
  expectError,
  expectNotAssignable,
  expectType,
} from 'tsd'
import {
  type ColumnType,
  type Expression,
  type ExpressionBuilder,
  type Generated,
  type Kysely,
  type KyselyTypeError,
  type SqlBool,
  expressionBuilder,
  sql,
} from '../index.js'
import type { Database } from '../shared.js'

function testExpression(db: Kysely<Database>) {
  const e1: Expression<number> = undefined!

  expectAssignable<Expression<number>>(e1)
  expectNotAssignable<Expression<string>>(e1)

  expectAssignable<Expression<{ first_name: string }>>(
    db.selectFrom('person').select('first_name'),
  )
  expectNotAssignable<Expression<{ first_name: number }>>(
    db.selectFrom('person').select('first_name'),
  )
  expectNotAssignable<Expression<{ age: number }>>(
    db.selectFrom('person').select('first_name'),
  )
}

async function testExpressionBuilder(
  eb: ExpressionBuilder<Database, 'person'>,
) {
  // Binary expression
  expectAssignable<Expression<number>>(eb('age', '+', 1))
  expectAssignable<Expression<SqlBool>>(eb('age', '=', 1))
  expectAssignable<Expression<SqlBool>>(eb('age', sql`OP`, 1))
  expectAssignable<Expression<SqlBool>>(eb('age', sql<SqlBool>`OP`, 1))
  expectAssignable<Expression<number>>(eb('age', sql<number>`OP`, 1))
  expectAssignable<Expression<string>>(eb('age', sql<string>`OP`, 1))

  // `not` expression
  expectAssignable<Expression<SqlBool>>(eb.not(eb('age', '>', 10)))

  // `and` expression with one item
  expectAssignable<Expression<SqlBool>>(
    eb.and([eb('first_name', '=', 'Jennifer')]),
  )

  // `and` expression with two items
  expectAssignable<Expression<SqlBool>>(
    eb.and([
      eb('first_name', '=', 'Jennifer'),
      eb.not(eb('last_name', '=', 'Aniston')),
    ]),
  )

  // `or` expression with one item
  expectAssignable<Expression<SqlBool>>(
    eb.or([eb('first_name', '=', 'Jennifer')]),
  )

  // `or` expression with two items
  expectAssignable<Expression<SqlBool>>(
    eb.or([
      eb('first_name', '=', 'Jennifer'),
      eb.not(eb('last_name', '=', 'Aniston')),
    ]),
  )

  // `or` chain with three items
  expectAssignable<Expression<SqlBool>>(
    eb('first_name', '=', 'Jennifer')
      .or(eb.not(eb('last_name', '=', 'Aniston')))
      .or('age', '>', 23),
  )

  // `and` chain with three items
  expectAssignable<Expression<SqlBool>>(
    eb('first_name', '=', 'Jennifer')
      .and(eb.not(eb('last_name', '=', 'Aniston')))
      .and('age', '>', 23),
  )

  // nested `and` and `or` chains.
  expectAssignable<Expression<SqlBool>>(
    eb.and([
      eb('age', '=', 1).or('age', '=', 2),
      eb('first_name', '=', 'Jennifer').or('first_name', '=', 'Arnold'),
    ]),
  )

  expectAssignable<Expression<1>>(eb.lit(1))
  expectAssignable<Expression<boolean>>(eb.lit(true))
  expectAssignable<Expression<null>>(eb.lit(null))

  expectAssignable<Expression<SqlBool>>(
    eb.and({
      'person.age': 10,
      first_name: 'Jennifer',
      last_name: eb.ref('first_name'),
    }),
  )

  expectAssignable<Expression<SqlBool>>(
    eb.or({
      'person.age': 10,
      first_name: 'Jennifer',
      last_name: eb.ref('first_name'),
    }),
  )

  expectAssignable<Expression<number | null>>(
    eb.case().when('age', '=', 10).then(1).else(null).end(),
  )

  expectNotAssignable<Expression<number>>(
    eb.case().when('age', '=', 10).then(1).else(null).end(),
  )

  expectAssignable<Expression<number>>(
    eb.case().when('age', '=', 10).then(1).else(null).end().$notNull(),
  )

  expectType<
    KyselyTypeError<'or() method can only be called on boolean expressions'>
  >(eb('age', '+', 1).or('age', '=', 1))

  expectType<
    KyselyTypeError<'and() method can only be called on boolean expressions'>
  >(eb('age', '+', 1).and('age', '=', 1))

  // `neg` expression
  expectAssignable<Expression<number>>(eb.neg(eb('age', '+', 10)))

  // Binary expression in a comparison expression
  expectAssignable<Expression<SqlBool>>(eb(eb('age', '+', 1), '>', 0))

  // A custom function call
  expectAssignable<Expression<string>>(eb.fn<string>('upper', ['first_name']))

  expectAssignable<Expression<SqlBool>>(eb.between('age', 10, 20))
  expectAssignable<Expression<SqlBool>>(eb.betweenSymmetric('age', 10, 20))

  expectAssignable<Expression<string>>(eb.cast<string>('age', 'text'))
  expectAssignable<Expression<string>>(eb.cast<string>(eb.ref('age'), 'text'))

  expectError(eb('not_a_person_column', '=', 'Jennifer'))
  expectError(eb('not_a_person_column', '=', 'Jennifer'))

  expectError(eb.and([eb.val('not booleanish'), eb.val(true)]))
  expectError(eb.and([eb('age', '+', 1), eb.val(true)]))

  expectError(eb.or([eb.val('not booleanish'), eb.val(true)]))
  expectError(eb.or([eb('age', '+', 1), eb.val(true)]))

  expectError(eb.and({ unknown_column: 'Jennifer' }))
  expectError(eb.and({ age: 'wrong type' }))

  expectError(eb.or({ unknown_column: 'Jennifer' }))
  expectError(eb.or({ age: 'wrong type' }))

  // String literals are not allowed.
  expectError(eb.lit('foobar'))

  expectError(eb.between('age', 'wrong type', 2))
  expectError(eb.between('age', 1, 'wrong type'))
  expectError(eb.betweenSymmetric('age', 'wrong type', 2))
  expectError(eb.betweenSymmetric('age', 1, 'wrong type'))
}

async function textExpressionBuilderAny(
  eb: ExpressionBuilder<
    Database & {
      actor: {
        id: string
        movie_earnings: number[]
        nicknames: string[] | null
      }
    },
    'actor'
  >,
) {
  expectAssignable<Expression<string>>(eb.fn.any('nicknames'))
  expectAssignable<Expression<number>>(eb.fn.any('movie_earnings'))
  expectAssignable<Expression<number>>(eb.fn.any(eb.val([1, 2, 3])))

  expectAssignable<Expression<SqlBool>>(
    eb(eb.val('Jen'), '=', eb.fn.any('nicknames')),
  )

  expectAssignable<Expression<SqlBool>>(
    eb(eb.val(42_000_000), '=', eb.fn.any('movie_earnings')),
  )

  expectAssignable<Expression<SqlBool>>(
    eb(eb.val('cat'), '=', eb.fn.any(eb.selectFrom('pet').select('species'))),
  )

  // Wrong array type
  expectError(eb(eb.val('Jen'), '=', eb.fn.any('movie_earnings')))

  // Not an array
  expectError(eb(eb.val('Jen'), '=', eb.fn.any('id')))
}

async function testExpressionBuilderAnyWithColumnType(
  eb: ExpressionBuilder<
    Database & {
      person_with_column_type: {
        id: Generated<number>
        ids: ColumnType<number[] | null>
        names: ColumnType<string[], never, string[]>
        regular_array: number[]
      }
    },
    'person_with_column_type'
  >,
) {
  expectAssignable<Expression<number>>(eb.fn.any('ids'))
  expectAssignable<Expression<string>>(eb.fn.any('names'))
  expectAssignable<Expression<number>>(eb.fn.any('regular_array'))

  // Should work in where clauses
  expectAssignable<Expression<SqlBool>>(eb(eb.val(42), '=', eb.fn.any('ids')))
  expectAssignable<Expression<SqlBool>>(
    eb(eb.val('test'), '=', eb.fn.any('names')),
  )
}

function testExpressionBuilderTuple(db: Kysely<Database>) {
  db.selectFrom('person')
    .selectAll()
    .where(({ eb, refTuple, tuple }) =>
      eb(refTuple('first_name', 'last_name'), 'in', [
        tuple('Jennifer', 'Aniston'),
        tuple('Sylvester', 'Stallone'),
      ]),
    )

  db.selectFrom('person')
    .selectAll()
    .where(({ eb, refTuple, selectFrom }) =>
      eb(
        refTuple('first_name', 'last_name'),
        'in',
        selectFrom('person')
          .select(['first_name', 'last_name'])
          .$asTuple('first_name', 'last_name'),
      ),
    )

  // Wrong tuple type
  expectError(
    db
      .selectFrom('person')
      .where(({ eb, refTuple, tuple }) =>
        eb(refTuple('first_name', 'last_name'), 'in', [
          tuple('Jennifer', 'Aniston'),
          tuple('Sylvester', 1),
        ]),
      ),
  )

  // Wrong tuple length
  expectError(
    db
      .selectFrom('person')
      .where(({ eb, refTuple, tuple }) =>
        eb(refTuple('first_name', 'last_name'), 'in', [
          tuple('Jennifer', 'Aniston', 'Extra'),
          tuple('Sylvester', 'Stallone'),
        ]),
      ),
  )

  // Not all selected columns provided for $asTuple
  expectType<
    KyselyTypeError<'$asTuple() call failed: All selected columns must be provided as arguments'>
  >(
    db
      .selectFrom('person')
      .select(['first_name', 'last_name', 'age'])
      .$asTuple('first_name', 'last_name'),
  )

  // Duplicate column provided for $asTuple
  expectError(
    db
      .selectFrom('person')
      .select(['first_name', 'last_name'])
      .$asTuple('first_name', 'last_name', 'last_name'),
  )
}

function testExpressionBuilderConstructor(db: Kysely<Database>) {
  const eb1 = expressionBuilder<Database, 'person'>()
  expectType<ExpressionBuilder<Database, 'person'>>(eb1)

  const eb2 = expressionBuilder<Database>()
  expectType<ExpressionBuilder<Database, never>>(eb2)

  const eb3 = expressionBuilder(
    db.selectFrom('action').innerJoin('pet', (join) => join.onTrue()),
  )
  expectType<ExpressionBuilder<Database, 'action' | 'pet'>>(eb3)
}

// See: https://github.com/kysely-org/kysely/issues/2350
function testScalarSubqueryMustSelectOneColumn(db: Kysely<Database>) {
  // Single-column scalar subqueries are fine.
  db.selectFrom('person')
    .select((eb) =>
      eb
        .selectFrom('pet')
        .select('pet.id')
        .whereRef('pet.owner_id', '=', 'person.id')
        .limit(1)
        .as('pet'),
    )
    .where('person.id', '=', (eb) =>
      eb.selectFrom('pet').select('pet.owner_id'),
    )
    .execute()

  // Aliased subquery in select must select exactly one column. The
  // selection type becomes a KyselyTypeError instead of a scalar union.
  expectType<
    Promise<
      {
        pet: KyselyTypeError<'aliased subquery in select must select exactly one column'>
      }[]
    >
  >(
    db
      .selectFrom('person')
      .select((eb) =>
        eb
          .selectFrom('pet')
          .select(['pet.id', 'pet.name'])
          .whereRef('pet.owner_id', '=', 'person.id')
          .limit(1)
          .as('pet'),
      )
      .execute(),
  )

  db.selectFrom('person')
    .selectAll()
    .where(
      'person.id',
      'in',
      // @ts-expect-error scalar subquery must select exactly one column
      (eb) => eb.selectFrom('person').select(['person.id', 'person.age']),
    )

  db.selectFrom('person')
    .selectAll()
    .where(
      'person.id',
      '=',
      // @ts-expect-error scalar subquery must select exactly one column
      (eb) => eb.selectFrom('person').select(['person.id', 'person.age']),
    )

  db.selectFrom('person')
    .selectAll()
    .where(({ eb, selectFrom }) =>
      eb(
        'person.id',
        '=',
        // @ts-expect-error scalar subquery must select exactly one column
        selectFrom('person').select(['person.id', 'person.age']),
      ),
    )

  // Multi-column subqueries are still fine in exists() and as tuples.
  db.selectFrom('person')
    .selectAll()
    .where(({ eb, exists, selectFrom }) =>
      exists(selectFrom('pet').select(['pet.id', 'pet.name'])),
    )
    .where(({ eb, refTuple, selectFrom }) =>
      eb(
        refTuple('first_name', 'last_name'),
        'in',
        selectFrom('person')
          .select(['first_name', 'last_name'])
          .$asTuple('first_name', 'last_name'),
      ),
    )
}

// See: https://github.com/kysely-org/kysely/issues/1783
function testTablelessExpressionBuilder(
  eb: ExpressionBuilder<Database, never>,
) {
  eb.and([eb.or([])])
  eb.or([eb.and([])])
  expectError(eb.and({}))
  expectError(eb.or({}))
  expectError(eb.and(eb.or([])))
  expectError(eb.or(eb.and([])))
}
