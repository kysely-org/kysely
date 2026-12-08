import { expectType } from 'tsd'
import type {
  CreateIndexBuilder,
  CreateViewBuilder,
  DropTypeBuilder,
  Kysely,
} from '../index.js'
import type { Database } from '../shared.js'

async function testCreateIndexWithReadonlyColumns(db: Kysely<Database>) {
  const columns = ['a', 'b desc'] as const

  expectType<CreateIndexBuilder<'a' | 'b'>>(
    db.schema.createIndex('test_index').on('test').columns(columns),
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
