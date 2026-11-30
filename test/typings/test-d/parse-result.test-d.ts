import * as z from 'zod'
import { expectError, expectType } from 'tsd'
import type { Kysely } from '..'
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
    .$parseResult(personSchema)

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
    .$parseResult(z.object({ id: z.number() }))
    .execute()

  expectType<{ id: number }[]>(rows)
}

async function testOptionalSchemaKeyNotSelected(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('id')
    .$parseResult(z.object({ id: z.number(), nickname: z.string().optional() }))
    .execute()

  expectType<{ id: number; nickname?: string | undefined }[]>(rows)
}

async function testNarrowingNullability(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('last_name')
    .$parseResult(z.object({ last_name: z.string() }))
    .execute()

  expectType<{ last_name: string }[]>(rows)
}

async function testWideningInput(db: Kysely<Database>) {
  const rows = await db
    .selectFrom('person')
    .select('first_name')
    .$parseResult(z.object({ first_name: z.string().nullable() }))
    .execute()

  expectType<{ first_name: string | null }[]>(rows)
}

async function testRequiredSchemaKeyNotSelected(db: Kysely<Database>) {
  expectError(db.selectFrom('person').select('id').$parseResult(personSchema))
}

async function testIncompatibleColumnType(db: Kysely<Database>) {
  expectError(
    db
      .selectFrom('person')
      .select(['id', 'first_name'])
      .$parseResult(z.object({ id: z.string(), first_name: z.string() })),
  )
}

async function testIncompatibleTransformInput(db: Kysely<Database>) {
  expectError(
    db
      .selectFrom('person')
      .select('modified_at')
      .$parseResult(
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
      .$parseResult(schema)
      .executeTakeFirstOrThrow(),
  )

  expectType<{ id: string }[]>(
    await db
      .updateTable('person')
      .set({ age: 43 })
      .returning('id')
      .$parseResult(schema)
      .execute(),
  )

  expectType<{ id: string } | undefined>(
    await db
      .deleteFrom('person')
      .returning('id')
      .$parseResult(schema)
      .executeTakeFirst(),
  )

  expectError(
    db.deleteFrom('person').returning('first_name').$parseResult(schema),
  )
}

async function testMerge(db: Kysely<Database>) {
  const query = db
    .mergeInto('person')
    .using('pet', 'pet.owner_id', 'person.id')
    .whenMatched()
    .thenDelete()
    .returning('person.id')
    .$parseResult(z.object({ id: z.number().transform(String) }))

  expectType<{ id: string }[]>(await query.execute())

  expectError(
    db
      .mergeInto('person')
      .using('pet', 'pet.owner_id', 'person.id')
      .whenMatched()
      .thenDelete()
      .returning('person.first_name')
      .$parseResult(z.object({ id: z.number() })),
  )
}

async function testConditionalSelect(db: Kysely<Database>, condition: boolean) {
  const query = db
    .selectFrom('person')
    .select('id')
    .$if(condition, (qb) => qb.select('first_name'))

  expectType<{ id: number; first_name?: string | undefined }[]>(
    await query
      .$parseResult(
        z.object({ id: z.number(), first_name: z.string().optional() }),
      )
      .execute(),
  )

  expectError(
    query.$parseResult(z.object({ id: z.number(), first_name: z.string() })),
  )
}
