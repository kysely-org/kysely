import { expectError, expectType } from 'tsd'
import type { CreateTableBuilder, Kysely } from '../index.js'
import type { Database } from '../shared.js'

async function testCreateTableWithSeveralColumns(db: Kysely<Database>) {
  expectType<CreateTableBuilder<'person'>>(db.schema.createTable('person'))

  expectType<CreateTableBuilder<'person', 'a'>>(
    db.schema.createTable('person').addColumn('a', 'varchar(255)'),
  )

  expectError(
    db.schema
      .createTable(1)
      .addColumn('a', 'varchar(255)')
      .addColumn('b', 'varchar(255)'),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn(null, 'varchar(255)')
      .addColumn('b', 'varchar(255)'),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addColumn('b', 'test_type'),
  )
}

async function testCreateTableWithAddUniqueConstraint(db: Kysely<Database>) {
  expectType<CreateTableBuilder<'person', 'a'>>(
    db.schema
      .createTable('person')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint('a_unique', ['a']),
  )

  expectType<CreateTableBuilder<'person', 'a'>>(
    db.schema
      .createTable('person')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint('a_unique', ['a'], (uc) => uc.nullsNotDistinct()),
  )

  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint(1, ['a']),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint('a_unique', 'test'),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint('a_unique', [1]),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint(null, ['a'], (uc) => uc.nullsNotDistinct()),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint('a_unique', [1], (uc) => uc.nullsNotDistinct()),
  )
  expectError(
    db.schema
      .createTable('test')
      .addColumn('a', 'varchar(255)')
      .addUniqueConstraint('a_unique', ['a'], 'wrong option'),
  )
}

async function testCreateTableWithAsStatement(db: Kysely<Database>) {
  expectError(db.schema.createTable('test').as())
  expectError(db.schema.createTable('test').as('test'))
}

async function testCreateTableWithReadonlyArrays(db: Kysely<Database>) {
  const columns = ['a', 'b'] as const

  expectType<CreateTableBuilder<'test', 'a' | 'b'>>(
    db.schema
      .createTable('test')
      .addColumn('a', 'integer')
      .addColumn('b', 'integer')
      .addPrimaryKeyConstraint('test_pk', columns)
      .addUniqueConstraint('test_unique', columns)
      .addIndex('test_index', columns)
      .addForeignKeyConstraint('test_fk', columns, 'other', columns),
  )
}
