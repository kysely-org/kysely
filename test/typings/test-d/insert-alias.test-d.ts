import { expectError, expectType } from 'tsd'
import {
  type InsertQueryBuilder,
  type InsertResult,
  type Kysely,
} from '../index.js'
import type { Database } from '../shared.js'

async function testInsertIntoAlias(db: Kysely<Database>) {
  expectType<InsertQueryBuilder<Database, 'person', InsertResult>>(
    db.insertInto('person'),
  )

  db.insertInto('person as p').values({
    first_name: 'Jennifer',
    last_name: 'Aniston',
    gender: 'other',
    age: 30,
  })

  expectError(db.insertInto('NO_SUCH_TABLE as p'))
  expectError(db.insertInto(['person']))
  expectError(db.insertInto(['person as p']))
  expectError(db.insertInto('person as p').values({ not_column: 'foo' }))

  db.insertInto('person as p')
    .values({
      first_name: 'Jennifer',
      last_name: 'Aniston',
      gender: 'other',
      age: 30,
    })
    .returning('p.first_name')

  expectError(
    db
      .insertInto('person as p')
      .values({
        first_name: 'Jennifer',
        last_name: 'Aniston',
        gender: 'other',
        age: 30,
      })
      .returning('p.not_column'),
  )
}

async function testInsertIntoAliasMatchingTableName(db: Kysely<Database>) {
  db.insertInto('person as pet')
    .values({
      first_name: 'Jennifer',
      last_name: 'Aniston',
      gender: 'other',
      age: 30,
    })
    .returning('pet.first_name')

  expectError(
    db
      .insertInto('person as pet')
      .values({
        first_name: 'Jennifer',
        last_name: 'Aniston',
        gender: 'other',
        age: 30,
      })
      .returning('pet.species'),
  )
  expectError(
    db.insertInto('person as pet').values({
      first_name: 'Jennifer',
      last_name: 'Aniston',
      gender: 'other',
      age: 30,
      species: 'cat',
    }),
  )
}
