import { expectError, expectType } from 'tsd'
import {
  sql,
  type CreateIndexBuilder,
  type CreateViewBuilder,
  type DropTypeBuilder,
  type Kysely,
} from '../index.js'
import type { Database } from '../shared.js'

async function testCreateIndexWithReadonlyColumns(db: Kysely<Database>) {
  const columns = ['a', 'b desc'] as const

  expectType<CreateIndexBuilder<'a' | 'b'>>(
    db.schema.createIndex('test_index').on('test').columns(columns),
  )

  expectType<CreateIndexBuilder<'first_name' | 'age'>>(
    db.schema
      .createIndex('person_first_name_and_age_index')
      .on('person')
      .columns(['first_name', sql`left(lower("last_name"), 1)`, 'age desc']),
  )

  expectError(
    db.schema
      .createIndex('invalid_direction_index')
      .on('person')
      .columns(['first_name', sql`left(lower("last_name"), 1)`, 'age invalid']),
  )
}

async function testCreateViewWithReadonlyColumns(db: Kysely<Database>) {
  const columns = ['a', 'b'] as const

  expectType<CreateViewBuilder>(
    db.schema.createView('test_view').columns(columns),
  )
}

async function testDropTypeWithReadonlyArray(db: Kysely<Database>) {
  const types = ['a', 'b'] as const

  expectType<DropTypeBuilder>(db.schema.dropType(types))
}
