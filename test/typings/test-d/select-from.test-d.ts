import { type Kysely, sql } from '../index.js'
import type { Database } from '../shared.js'
import { expectType, expectError } from 'tsd'

async function testFromSingle(db: Kysely<Database>) {
  // Single table
  const [r1] = await db.selectFrom('person').selectAll().execute()

  expectType<{
    id: number
    first_name: string
    last_name: string | null
    age: number
    gender: 'male' | 'female' | 'other'
    modified_at: Date
    marital_status: 'single' | 'married' | 'divorced' | 'widowed' | null
    deleted_at: Date | null
  }>(r1)

  // Table with alias
  const [r2] = await db.selectFrom('pet as p').select('p.species').execute()
  expectType<{ species: 'dog' | 'cat' }>(r2)

  // Subquery
  const [r3] = await db
    .selectFrom(db.selectFrom('movie').select('movie.stars as strs').as('m'))
    .selectAll()
    .execute()
  expectType<{ strs: number }>(r3)

  // Subquery factory
  const [r4] = await db
    .selectFrom((eb) =>
      eb.selectFrom('movie').select('movie.stars as strs').as('m'),
    )
    .selectAll('m')
    .execute()
  expectType<{ strs: number }>(r4)

  // Subquery factory list
  const [r4_2] = await db
    .selectFrom([
      (eb) => eb.selectFrom('movie').select('movie.stars as strs').as('m'),
      (eb) => eb.selectFrom('pet').select('id').as('p'),
    ])
    .selectAll(['m', 'p'])
    .execute()
  expectType<{ strs: number; id: string }>(r4_2)

  // Table with schema
  const [r5] = await db
    .selectFrom('some_schema.movie')
    .select('stars')
    .execute()
  expectType<{ stars: number }>(r5)

  // Table with schema and alias
  const [r6] = await db
    .selectFrom('some_schema.movie as m')
    .select('m.stars')
    .execute()
  expectType<{ stars: number }>(r6)

  // Raw expression
  const [r7] = await db
    .selectFrom(sql<{ one: 1 }>`(select 1 as one)`.as('o'))
    .select('o.one')
    .execute()
  expectType<{ one: 1 }>(r7)

  // Raw expression factory
  const [r8] = await db
    .selectFrom(() => sql<{ one: 1 }>`(select 1 as one)`.as('o'))
    .select('o.one')
    .execute()
  expectType<{ one: 1 }>(r8)

  // Deeply nested subqueries
  const [r9] = await db
    .selectFrom((eb) =>
      eb
        .selectFrom((eb2) =>
          eb2
            .selectFrom((eb3) =>
              eb3.selectFrom('movie').select('stars as s').as('m1'),
            )
            .select('m1.s as s2')
            .as('m2'),
        )
        .select('m2.s2 as s3')
        .as('m3'),
    )
    .selectAll('m3')
    .execute()
  expectType<{ s3: number }>(r9)

  // Raw expression with raw alias
  const [r10] = await db
    .selectFrom(sql<{ one: 1 }>`(select 1 as one)`.as<'o'>(sql`o(one)`))
    .select('o.one')
    .execute()
  expectType<{ one: 1 }>(r10)

  const [r11] = await db.selectFrom('book').select('id').execute()
  expectType<{ id: number }>(r11)

  // Should not be able to select animal columns from person.
  expectError(db.selectFrom('person').select('pet.id'))

  // Should not be able to start a query against non-existent table.
  expectError(db.selectFrom('doesnt_exists'))

  // Should not be able to start a query against non-existent aliased table.
  expectError(db.selectFrom('doesnt_exists as de'))
}

async function testFromMultiple(db: Kysely<Database>) {
  const [r1] = await db
    .selectFrom([
      'person',
      'pet as a',
      db.selectFrom('movie').select('movie.id as movie_id').as('m'),
      (eb) => eb.selectFrom('book').select('book.name').as('b'),
    ])
    .select([
      'person.first_name',
      'm.movie_id',
      'a.species',
      'b.name as book_name',
    ])
    .execute()
  expectType<{
    first_name: string
    movie_id: string
    species: 'dog' | 'cat'
    book_name: string
  }>(r1)

  // Should not be able to select animal columns from person or movie.
  expectError(db.selectFrom(['person', 'movie']).select('pet.id'))

  // Should not be able to start a query against non-existent table.
  expectError(db.selectFrom(['person', 'doesnt_exists']))
}

async function testFromAliasMatchingTableName(db: Kysely<Database>) {
  const [r1] = await db
    .selectFrom('person as pet')
    .select('first_name')
    .execute()
  expectType<{ first_name: string }>(r1)

  const [r2] = await db
    .selectFrom('person as pet')
    .select(['pet.id', 'pet.first_name'])
    .execute()
  expectType<{ id: number; first_name: string }>(r2)

  const [r3] = await db.selectFrom('person as pet').selectAll().execute()
  expectType<{
    id: number
    first_name: string
    last_name: string | null
    age: number
    gender: 'male' | 'female' | 'other'
    modified_at: Date
    marital_status: 'single' | 'married' | 'divorced' | 'widowed' | null
    deleted_at: Date | null
  }>(r3)

  expectError(db.selectFrom('person as pet').select('species'))
  expectError(db.selectFrom('person as pet').select('pet.species'))
  expectError(
    db.selectFrom('person as pet').selectAll().where('species', '=', 'cat'),
  )
}

async function testFromUnion(db: Kysely<Database>, anyDb: Kysely<any>) {
  const dynamicTables =
    Math.random() < 0.5
      ? db.dynamic.table('person').as('t')
      : db.dynamic.table('pet').as('t')

  db.selectFrom(dynamicTables)

  const dynamicTableOrSubquery =
    Math.random() < 0.5
      ? db.dynamic.table('person').as('t')
      : db.selectFrom('pet').select('id').as('t')

  db.selectFrom(dynamicTableOrSubquery)

  const table = Math.random().toString()

  const anyDynamicTableOrSubquery =
    Math.random() < 0.5
      ? anyDb.dynamic.table(table).as('t')
      : anyDb
          .selectFrom(anyDb.dynamic.table(table).as('t'))
          .selectAll('t')
          .as('t')

  anyDb
    .selectFrom(anyDynamicTableOrSubquery)
    .leftJoin('pet as p', (join) => join.onRef('p.owner_id', '=', 't.id'))
    .select('p.name')
}
