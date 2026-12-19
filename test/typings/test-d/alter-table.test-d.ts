import { expectError, expectType } from 'tsd'
import { type AlterTableBuilder, type Kysely, sql } from '../index.js'
import type { Database } from '../shared.js'
import { AlterTableExecutor } from '../../../dist/schema/alter-table-executor.js'
import { AlterTableAddForeignKeyConstraintBuilder } from '../../../dist/schema/alter-table-add-foreign-key-constraint-builder.js'
import { AlterTableAddIndexBuilder } from '../../../dist/schema/alter-table-add-index-builder.js'

async function testAlterTableWithAddUniqueConstraint(db: Kysely<Database>) {
  expectType<AlterTableBuilder>(db.schema.alterTable('test'))

  expectType<AlterTableExecutor>(
    db.schema.alterTable('test').addUniqueConstraint('a_unique', ['a']),
  )

  expectType<AlterTableExecutor>(
    db.schema
      .alterTable('test')
      .addUniqueConstraint('a_unique', ['a'], (uc) => uc.nullsNotDistinct()),
  )

  expectError(
    db.schema.alterTable('test').addUniqueConstraint('a_unique', null),
  )
  expectError(db.schema.alterTable('test').addUniqueConstraint('a_unique', [1]))
  expectError(
    db.schema
      .alterTable('test')
      .addUniqueConstraint(null, ['a'], (uc) => uc.nullsNotDistinct()),
  )
  expectError(
    db.schema
      .alterTable('test')
      .addUniqueConstraint('a_unique', [1], (uc) => uc.nullsNotDistinct()),
  )
  expectError(
    db.schema
      .alterTable('test')
      .addUniqueConstraint('a_unique', ['a'], 'wrong option'),
  )
}

async function testAlterTableWithReadonlyArrays(db: Kysely<Database>) {
  const columns = ['a', 'b'] as const

  expectType<AlterTableExecutor>(
    db.schema.alterTable('test').addPrimaryKeyConstraint('test_pk', columns),
  )

  expectType<AlterTableExecutor>(
    db.schema.alterTable('test').addUniqueConstraint('test_unique', columns),
  )

  expectType<AlterTableAddForeignKeyConstraintBuilder>(
    db.schema
      .alterTable('test')
      .addForeignKeyConstraint('test_fk', columns, 'other', columns),
  )

  expectType<AlterTableAddIndexBuilder>(
    db.schema.alterTable('test').addIndex('test_index').columns(columns),
  )

  expectType<AlterTableAddIndexBuilder>(
    db.schema
      .alterTable('test')
      .addIndex('test_index')
      .columns(['a', sql`left(lower("b"), 1)`, 'c desc']),
  )

  expectError(
    db.schema
      .alterTable('test')
      .addIndex('test_index')
      .columns(['a', sql`left(lower("b"), 1)`, 'c invalid']),
  )
}
