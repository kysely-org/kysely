/**
 * This file is more of a performance test. The tests in this file will become
 * extremely slow if type performance regressions are introduced to the codebase.
 */

import { expectError } from 'tsd'
import type { Kysely } from '../index.js'
import type { DB } from '../huge-db.js'

function testHugeDBSelect(db: Kysely<DB>) {
  db.selectFrom((eb) =>
    eb
      .selectFrom('my_table')
      .where((eb) => eb('my_table.id', 'in', [1, 2, 3]))
      .selectAll()
      .as('test'),
  ).selectAll()

  expectError(
    db
      .selectFrom((eb) =>
        eb
          .selectFrom('not_a_table')
          .where('my_table.id', 'in', [1, 2, 3])
          .selectAll()
          .as('test'),
      )
      .selectAll(),
  )
}

function testHugeDBInsert(db: Kysely<DB>) {
  db.insertInto('my_table').defaultValues()

  expectError(db.insertInto('not_a_table').defaultValues())
}

function testHugeDBUpdate(db: Kysely<DB>) {
  db.updateTable('my_table').where((eb) => eb('my_table.id', 'in', [1, 2, 3]))
  db.updateTable('my_table')
    .from('table_000a8a0cb7f265a624c851d3e7f8b946')
    .where((eb) => eb('my_table.id', 'in', [1, 2, 3]))
    .set('my_table.col_164b7896ec8e770207febe0812c5f052', 1)

  expectError(
    db.updateTable('not_a_table').where('my_table.id', 'in', [1, 2, 3]),
  )
}

function testHugeDBDelete(db: Kysely<DB>) {
  db.deleteFrom('my_table').where((eb) => eb('my_table.id', 'in', [1, 2, 3]))

  expectError(
    db.deleteFrom('not_a_table').where('my_table.id', 'in', [1, 2, 3]),
  )
}
