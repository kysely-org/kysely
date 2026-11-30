import * as z from 'zod'
import { expectError, expectType } from 'tsd'
import { sql, type Kysely, type QueryResult } from '..'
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

  expectType<ParsedPerson[]>(
    await query.execute({ resultSchema: personSchema }),
  )

  expectType<ParsedPerson | undefined>(
    await query.executeTakeFirst({ resultSchema: personSchema }),
  )

  expectType<ParsedPerson>(
    await query.executeTakeFirstOrThrow({ resultSchema: personSchema }),
  )

  for await (const row of query.stream({
    resultSchema: personSchema,
    chunkSize: 10,
  })) {
    expectType<ParsedPerson>(row)
  }

  expectType<
    {
      id: number
      first_name: string
      gender: 'male' | 'female' | 'other'
      modified_at: Date
    }[]
  >(await query.execute())
}

async function testSelectExtraColumns(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .selectAll()
    .execute({ resultSchema: z.object({ id: z.number() }) })

  expectType<{ id: number }[]>(rows)
}

async function testSelectOptionalSchemaKey(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('id')
    .execute({
      resultSchema: z.object({
        id: z.number(),
        nickname: z.string().optional(),
      }),
    })

  expectType<{ id: number; nickname?: string | undefined }[]>(rows)
}

async function testSelectMissingColumn(db: Kysely<Database>) {
  expectError(
    db
      .selectFrom('person')
      .select('id')
      .execute({ resultSchema: personSchema }),
  )
}

async function testSelectIncompatibleColumn(db: Kysely<Database>) {
  expectError(
    db
      .selectFrom('person')
      .select(['id', 'first_name'])
      .execute({
        resultSchema: z.object({ id: z.string(), first_name: z.string() }),
      }),
  )
}

async function testWrites(db: Kysely<Database>) {
  const schema = z.object({ id: z.number().transform(String) })

  expectType<{ id: string }>(
    await db
      .insertInto('person')
      .values({ first_name: 'Jennifer', age: 42, gender: 'female' })
      .returning('id')
      .executeTakeFirstOrThrow({ resultSchema: schema }),
  )

  expectType<{ id: string }[]>(
    await db
      .updateTable('person')
      .set({ age: 43 })
      .returning('id')
      .execute({ resultSchema: schema }),
  )

  expectType<{ id: string } | undefined>(
    await db
      .deleteFrom('person')
      .returning('id')
      .executeTakeFirst({ resultSchema: schema }),
  )

  expectType<{ id: string }[]>(
    await db
      .mergeInto('person')
      .using('pet', 'pet.owner_id', 'person.id')
      .whenMatched()
      .thenDelete()
      .returning('person.id')
      .execute({ resultSchema: schema }),
  )

  expectError(
    db
      .deleteFrom('person')
      .returning('first_name')
      .execute({ resultSchema: schema }),
  )
}

async function testRaw(db: Kysely<Database>) {
  const schema = z.object({ id: z.number() })

  expectType<QueryResult<{ id: number }>>(
    await sql`select id from person`.execute(db, { resultSchema: schema }),
  )

  for await (const row of sql`select id from person`.stream(db, {
    resultSchema: schema,
  })) {
    expectType<{ id: number }>(row)
  }

  expectError(
    sql<{ id: string }>`select id from person`.execute(db, {
      resultSchema: schema,
    }),
  )
}
