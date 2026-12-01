import * as z from 'zod'
import { expectDeprecated, expectError, expectType } from 'tsd'
import {
  CompiledQuery,
  sql,
  type Kysely,
  type ReadonlyKysely,
  type ReadonlyQueryResult,
} from '..'
import type { Database } from '../shared'

const personSchema = z.object({
  id: z.number(),
  first_name: z.string(),
  gender: z.enum(['male', 'female']),
  modified_at: z.date().transform((date) => date.toISOString()),
})

type ParsedPerson = {
  id: number
  first_name: string
  gender: 'male' | 'female'
  modified_at: string
}

async function testSelect(db: Kysely<Database>) {
  const query = db
    .selectFrom('person')
    .select(['id', 'first_name', 'gender', 'modified_at'])
    .$parseRows(personSchema)

  expectType<ParsedPerson[]>(await query.execute())
  expectType<ParsedPerson | undefined>(await query.executeTakeFirst())
  expectType<ParsedPerson>(await query.executeTakeFirstOrThrow())

  for await (const row of query.stream(10)) {
    expectType<ParsedPerson>(row)
  }
}

async function testExtraSelectedColumns(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .selectAll()
    .$parseRows(z.object({ id: z.number() }))
    .execute()

  expectType<{ id: number }[]>(rows)
}

async function testOptionalSchemaKeyNotSelected(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('id')
    .$parseRows(z.object({ id: z.number(), nickname: z.string().optional() }))
    .execute()

  expectType<{ id: number; nickname?: string | undefined }[]>(rows)
}

async function testNarrowingNullability(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('last_name')
    .$parseRows(z.object({ last_name: z.string() }))
    .execute()

  expectType<{ last_name: string }[]>(rows)
}

async function testWideningInput(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('first_name')
    .$parseRows(z.object({ first_name: z.string().nullable() }))
    .execute()

  expectType<{ first_name: string | null }[]>(rows)
}

async function testRequiredSchemaKeyNotSelected(db: Kysely<Database>) {
  expectError(db.selectFrom('person').select('id').$parseRows(personSchema))
}

async function testIncompatibleColumnType(db: Kysely<Database>) {
  expectError(
    db
      .selectFrom('person')
      .select(['id', 'first_name'])
      .$parseRows(z.object({ id: z.string(), first_name: z.string() })),
  )
}

async function testIncompatibleTransformInput(db: Kysely<Database>) {
  expectError(
    db
      .selectFrom('person')
      .select('modified_at')
      .$parseRows(
        z.object({
          modified_at: z.string().transform((value) => new Date(value)),
        }),
      ),
  )
}

async function testWrites(db: Kysely<Database>) {
  const schema = z.object({ id: z.number().transform(String) })

  expectType<{ id: string }>(
    await db
      .insertInto('person')
      .values({ first_name: 'Jennifer', age: 42, gender: 'female' })
      .returning('id')
      .$parseRows(schema)
      .executeTakeFirstOrThrow(),
  )

  expectType<{ id: string }[]>(
    await db
      .updateTable('person')
      .set({ age: 43 })
      .returning('id')
      .$parseRows(schema)
      .execute(),
  )

  expectType<{ id: string } | undefined>(
    await db
      .deleteFrom('person')
      .returning('id')
      .$parseRows(schema)
      .executeTakeFirst(),
  )

  expectError(
    db.deleteFrom('person').returning('first_name').$parseRows(schema),
  )
}

async function testMerge(db: Kysely<Database>) {
  const query = db
    .mergeInto('person')
    .using('pet', 'pet.owner_id', 'person.id')
    .whenMatched()
    .thenDelete()
    .returning('person.id')
    .$parseRows(z.object({ id: z.number().transform(String) }))

  expectType<{ id: string }[]>(await query.execute())

  expectError(
    db
      .mergeInto('person')
      .using('pet', 'pet.owner_id', 'person.id')
      .whenMatched()
      .thenDelete()
      .returning('person.first_name')
      .$parseRows(z.object({ id: z.number() })),
  )
}

async function testConditionalSelect(db: Kysely<Database>, condition: boolean) {
  const query = db
    .selectFrom('person')
    .select('id')
    .$if(condition, (qb) => qb.select('first_name'))

  expectType<{ id: number; first_name?: string | undefined }[]>(
    await query
      .$parseRows(
        z.object({ id: z.number(), first_name: z.string().optional() }),
      )
      .execute(),
  )

  expectError(
    query.$parseRows(z.object({ id: z.number(), first_name: z.string() })),
  )
}

async function testRawSql(db: Kysely<Database>) {
  const query = sql<{
    id: number
    first_name: string
  }>`select id, first_name from person`

  const result = await query
    .$parseRows(z.object({ id: z.number().transform(String) }))
    .execute(db)

  expectType<{ id: string }[]>(result.rows)

  for await (const row of query
    .$parseRows(z.object({ id: z.number().transform(String) }))
    .stream(db)) {
    expectType<{ id: string }>(row)
  }

  expectError(query.$parseRows(z.object({ id: z.string() })))
  expectError(query.$parseRows(z.object({ last_name: z.string() })))
}

async function testUntypedRawSql(db: Kysely<Database>) {
  const result = await sql`select id from person`
    .$parseRows(z.object({ id: z.number() }))
    .execute(db)

  expectType<{ id: number }[]>(result.rows)
}

async function testExecuteQuery(db: Kysely<Database>) {
  const rowSchema = z.object({ id: z.number().transform(String) })

  const raw = await db.executeQuery(
    CompiledQuery.raw('select id from person'),
    {
      rowSchema,
    },
  )

  expectType<{ id: string }[]>(raw.rows)

  const query = db.selectFrom('person').select(['id', 'first_name'])

  expectType<{ id: string }[]>(
    (await db.executeQuery(query.compile(), { rowSchema })).rows,
  )
  expectType<{ id: string }[]>(
    (await db.executeQuery(query, { rowSchema })).rows,
  )

  const options = { rowSchema }

  expectType<{ id: string }[]>((await db.executeQuery(query, options)).rows)

  expectType<{ id: number; first_name: string }[]>(
    (await db.executeQuery(query)).rows,
  )

  expectError(
    db.executeQuery(query, { rowSchema: z.object({ id: z.string() }) }),
  )
  expectError(
    db.executeQuery(query.compile(), {
      rowSchema: z.object({ last_name: z.string() }),
    }),
  )
}

async function testReadonlyExecuteQuery(db: ReadonlyKysely<Database>) {
  const rowSchema = z.object({ id: z.number().transform(String) })
  const query = db.selectFrom('person').select('id')

  expectType<ReadonlyQueryResult<{ id: string }>>(
    await db.executeQuery(query, { rowSchema }),
  )

  expectDeprecated(
    db.executeQuery(query, { rowSchema: z.object({ id: z.string() }) }),
  )
}
