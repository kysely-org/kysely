import type {
  Kysely,
  Selectable,
  UpdateQueryBuilder,
  UpdateResult,
} from '../index.js'
import type { Database, Person, Pet } from '../shared.js'
import { expectType, expectError } from 'tsd'

async function testUpdateTableAliasMatchingTableName(db: Kysely<Database>) {
  db.updateTable('person as pet')
    .set({ first_name: 'Jennifer' })
    .where('pet.age', '>', 18)

  expectError(db.updateTable('person as pet').set({ species: 'cat' }))
  expectError(
    db
      .updateTable('person as pet')
      .set({ first_name: 'Jennifer' })
      .where('species', '=', 'cat'),
  )
}

async function testUpdate(db: Kysely<Database>) {
  const r1 = await db
    .updateTable('pet')
    .where('id', '=', '1')
    .set({ name: 'Fluffy' })
    .executeTakeFirst()
  expectType<UpdateResult>(r1)

  const r2 = await db
    .updateTable('pet as p')
    .where('p.id', '=', '1')
    .set({ name: 'Fluffy' })
    .executeTakeFirst()
  expectType<UpdateResult>(r2)

  const r3 = await db
    .updateTable('pet as p')
    .where('p.id', '=', '1')
    .set((eb) => ({ name: eb.ref('p.id') }))
    .executeTakeFirst()
  expectType<UpdateResult>(r3)

  const r4 = await db
    .updateTable('pet as p')
    .where('p.id', '=', '1')
    .set('name', 'Fluffy')
    .executeTakeFirst()
  expectType<UpdateResult>(r4)

  const r5 = await db
    .updateTable('pet')
    .from((eb) =>
      eb
        .selectFrom('person')
        .select(['person.id as person_id', 'first_name as fn'])
        .where('person.first_name', '=', 'Jennifer')
        .forUpdate()
        .skipLocked()
        .as('p'),
    )
    .set('name', (eb) => eb.ref('p.fn'))
    .returningAll('p')
    .execute()
  expectType<{ fn: string; person_id: number }[]>(r5)

  // Non-existent column
  expectError(
    db
      .updateTable('pet as p')
      .where('p.id', '=', '1')
      .set({ name: 'Fluffy', not_a_column: 'not_a_column' }),
  )

  // Non-existent column in a callback
  expectError(
    db
      .updateTable('pet as p')
      .where('p.id', '=', '1')
      .set((eb) => ({ not_a_column: eb.val('not_a_column') })),
  )

  // GeneratedAlways column is not allowed to be updated
  expectError(db.updateTable('book').set({ id: 1, name: 'foo' }))

  db.updateTable('book').set({ name: 'bar' })

  // Nullable column as undefined
  const mutationObject: { last_name: string | undefined } = {
    last_name: 'smith',
  }

  db.updateTable('person').set(mutationObject)
}

async function testUpdateWithJoins(db: Kysely<Database>) {
  const r1 = await db
    .updateTable('person')
    .from('pet')
    .leftJoin('toy', 'toy.pet_id', 'pet.id')
    .whereRef('person.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'pet.name', 'toy.price'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; name: string; price: number | null }>(r1)

  const r2 = await db
    .updateTable('person')
    .from('pet')
    .rightJoin('toy', 'toy.pet_id', 'pet.id')
    .whereRef('person.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'pet.name', 'toy.price'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; name: string | null; price: number }>(r2)

  const r3 = await db
    .updateTable('person')
    .from('pet')
    .fullJoin('toy', 'toy.pet_id', 'pet.id')
    .whereRef('person.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'pet.name', 'toy.price'])
    .executeTakeFirstOrThrow()

  expectType<{
    first_name: string
    name: string | null
    price: number | null
  }>(r3)

  const r4 = await db
    .updateTable('person')
    .from('pet')
    .leftJoin('toy as movie', 'movie.pet_id', 'pet.id')
    .whereRef('person.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'movie.price'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; price: number | null }>(r4)

  const r5 = await db
    .updateTable('person as p')
    .from('pet')
    .rightJoin('toy', 'toy.pet_id', 'pet.id')
    .whereRef('p.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .returning(['p.first_name', 'pet.name', 'toy.price'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; name: string | null; price: number }>(r5)

  const r6 = await db
    .updateTable('person as p')
    .from('pet')
    .fullJoin('toy', 'toy.pet_id', 'pet.id')
    .whereRef('p.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .returning(['p.first_name', 'pet.name', 'toy.price'])
    .executeTakeFirstOrThrow()

  expectType<{
    first_name: string
    name: string | null
    price: number | null
  }>(r6)

  const r7 = await db
    .updateTable('person')
    .from('pet')
    .returning(['person.first_name', 'pet.name'])
    .rightJoin('toy', 'toy.pet_id', 'pet.id')
    .whereRef('person.id', '=', 'pet.owner_id')
    .set({ last_name: 'Jennifer' })
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string | null; name: string | null }>(r7)

  const r8 = await db
    .updateTable('person')
    .from('person')
    .output('inserted.first_name')
    .rightJoin('pet', 'pet.owner_id', 'person.id')
    .set({ last_name: 'Jennifer' })
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string }>(r8)
}

async function testOutput(db: Kysely<Database>) {
  const r1 = await db
    .updateTable('pet')
    .set({ name: 'Doggo' })
    .outputAll('deleted')
    .executeTakeFirstOrThrow()

  expectType<Selectable<Pet>>(r1)

  const query = db
    .updateTable('person')
    .from('pet')
    .whereRef('person.id', '=', 'pet.owner_id')
    .set({ first_name: 'Jennifer' })

  const r2 = await query.output('inserted.id').executeTakeFirstOrThrow()

  expectType<{ id: number }>(r2)

  const r3 = await query
    .output(['inserted.first_name', 'deleted.first_name as old_first_name'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; old_first_name: string }>(r3)

  const r4 = await query
    .output((eb) => ['inserted.age', eb.ref('deleted.age').as('old_age')])
    .executeTakeFirstOrThrow()

  expectType<{ age: number; old_age: number }>(r4)

  const r5 = await query.outputAll('inserted').executeTakeFirstOrThrow()

  expectType<Selectable<Person>>(r5)

  const r6 = await query.output('deleted.first_name').executeTakeFirstOrThrow()

  expectType<{ first_name: string }>(r6)

  const r7 = await query.outputAll('deleted').executeTakeFirstOrThrow()

  expectType<Selectable<Person>>(r7)

  expectError(query.output('inserted.name'))
  expectError(query.output(['inserted.species']))
  expectError(query.output((eb) => [eb.ref('deleted.owner_id').as('owner')]))
}

async function testUpdateFromReadonlyArray(db: Kysely<Database>) {
  const tables = ['pet', 'toy'] as const

  const r = await db
    .updateTable('person')
    .from(tables)
    .whereRef('person.id', '=', 'pet.owner_id')
    .whereRef('toy.pet_id', '=', 'pet.id')
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'pet.name', 'toy.price'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; name: string; price: number }>(r)
}

async function testUpdateJoinNonExistentTable(db: Kysely<Database>) {
  const r1 = db
    .updateTable('person')
    // @ts-expect-error
    .innerJoin('NO_SUCH_TABLE', 'NO_SUCH_TABLE.id', 'person.id')
  expectType<UpdateQueryBuilder<any, any, any, UpdateResult>>(r1)
}

async function testUpdateJoinSubqueryWithReferences(db: Kysely<Database>) {
  const r1 = await db
    .updateTable('person')
    .innerJoin(
      (eb) => eb.selectFrom('pet').select(['owner_id', 'name']).as('p'),
      'p.owner_id',
      'person.id',
    )
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'p.name'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; name: string }>(r1)

  const r2 = await db
    .updateTable('person')
    .leftJoin(
      (eb) => eb.selectFrom('pet').select(['owner_id', 'name']).as('p'),
      'p.owner_id',
      'person.id',
    )
    .set({ last_name: 'Jennifer' })
    .returning(['person.first_name', 'p.name'])
    .executeTakeFirstOrThrow()

  expectType<{ first_name: string; name: string | null }>(r2)
}

async function testUpdateValueTypes(db: Kysely<Database>) {
  db.updateTable('person').set('age', 31).where('gender', '=', 'female')

  // Invalid type for column in `set`
  expectError(db.updateTable('person').set('age', '31'))

  // Invalid type for column in `set`
  expectError(db.updateTable('person').set('gender', 'not_a_gender'))

  // Invalid type for column in `where`
  expectError(db.updateTable('person').set('age', 31).where('age', '=', '30'))

  // Invalid type for column in `where`
  expectError(
    db
      .updateTable('person')
      .set('age', 31)
      .where('gender', 'in', ['female', 'not_a_gender']),
  )

  // Invalid type for column in a `where` callback
  expectError(
    db
      .updateTable('person')
      .set('age', 31)
      .where((eb) => eb('age', '>', '30')),
  )
}

async function testUpdateTableUnion(db: Kysely<Database>) {
  const dynamicTables =
    Math.random() < 0.5
      ? db.dynamic.table('person').as('t')
      : db.dynamic.table('pet').as('t')

  db.updateTable(dynamicTables)
}
