import * as z from 'zod'
import { expectError, expectType } from 'tsd'
import { withRowSchema, type Kysely } from '..'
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
  const query = withRowSchema(
    db
      .selectFrom('person')
      .select(['id', 'first_name', 'gender', 'modified_at']),
    personSchema,
  )

  expectType<ParsedPerson[]>(await query.execute())
  expectType<ParsedPerson | undefined>(await query.executeTakeFirst())
  expectType<ParsedPerson>(await query.executeTakeFirstOrThrow())

  for await (const row of query.stream(10)) {
    expectType<ParsedPerson>(row)
  }
}

async function testExtraSelectedColumns(db: Kysely<Database>) {
  const rows = await withRowSchema(
    db.selectFrom('person').selectAll(),
    z.object({ id: z.number() }),
  ).execute()

  expectType<{ id: number }[]>(rows)
}

async function testOptionalSchemaKeyNotSelected(db: Kysely<Database>) {
  const rows = await withRowSchema(
    db.selectFrom('person').select('id'),
    z.object({ id: z.number(), nickname: z.string().optional() }),
  ).execute()

  expectType<{ id: number; nickname?: string | undefined }[]>(rows)
}

async function testNarrowingNullability(db: Kysely<Database>) {
  const rows = await withRowSchema(
    db.selectFrom('person').select('last_name'),
    z.object({ last_name: z.string() }),
  ).execute()

  expectType<{ last_name: string }[]>(rows)
}

async function testWideningInput(db: Kysely<Database>) {
  const rows = await withRowSchema(
    db.selectFrom('person').select('first_name'),
    z.object({ first_name: z.string().nullable() }),
  ).execute()

  expectType<{ first_name: string | null }[]>(rows)
}

async function testRequiredSchemaKeyNotSelected(db: Kysely<Database>) {
  expectError(withRowSchema(db.selectFrom('person').select('id'), personSchema))
}

async function testIncompatibleColumnType(db: Kysely<Database>) {
  expectError(
    withRowSchema(
      db.selectFrom('person').select(['id', 'first_name']),
      z.object({ id: z.string(), first_name: z.string() }),
    ),
  )
}

async function testIncompatibleTransformInput(db: Kysely<Database>) {
  expectError(
    withRowSchema(
      db.selectFrom('person').select('modified_at'),
      z.object({
        modified_at: z.string().transform((value) => new Date(value)),
      }),
    ),
  )
}

async function testWrites(db: Kysely<Database>) {
  const schema = z.object({ id: z.number().transform(String) })

  expectType<{ id: string }>(
    await withRowSchema(
      db
        .insertInto('person')
        .values({ first_name: 'Jennifer', age: 42, gender: 'female' })
        .returning('id'),
      schema,
    ).executeTakeFirstOrThrow(),
  )

  expectType<{ id: string }[]>(
    await withRowSchema(
      db.updateTable('person').set({ age: 43 }).returning('id'),
      schema,
    ).execute(),
  )

  expectType<{ id: string } | undefined>(
    await withRowSchema(
      db.deleteFrom('person').returning('id'),
      schema,
    ).executeTakeFirst(),
  )

  expectError(
    withRowSchema(db.deleteFrom('person').returning('first_name'), schema),
  )
}

async function testMerge(db: Kysely<Database>) {
  const query = withRowSchema(
    db
      .mergeInto('person')
      .using('pet', 'pet.owner_id', 'person.id')
      .whenMatched()
      .thenDelete()
      .returning('person.id'),
    z.object({ id: z.number() }),
  )

  expectType<{ id: number }[]>(await query.execute())

  expectError(query.stream())
}
