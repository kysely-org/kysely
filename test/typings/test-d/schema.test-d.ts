import { expectError, expectType } from 'tsd'
import {
  type CreateIndexBuilder,
  type CreateViewBuilder,
  type DropTypeBuilder,
  type Kysely,
  sql,
} from '../index.js'
import type { Database } from '../shared.js'

async function testCreateIndexWithReadonlyColumns(db: Kysely<Database>) {
  const columns = ['a', 'b desc'] as const

  expectType<CreateIndexBuilder<'a' | 'b'>>(
    db.schema.createIndex('test_index').on('test').columns(columns),
  )

  expectType<CreateIndexBuilder<'a' | 'b'>>(
    db.schema
      .createIndex('test_index')
      .on('test')
      .columns(['a', sql`left(lower("c"), 1)`, 'b desc']),
  )

  expectError(
    db.schema
      .createIndex('test_index')
      .on('test')
      .columns(['a', sql`1`, 'b invalid']),
  )

  expectError(
    db.schema.createIndex('test_index').on('test').columns(['b invalid']),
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
