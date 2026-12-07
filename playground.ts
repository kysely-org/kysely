import { expressionBuilder, type Kysely, sql } from './src'
import type { DB } from './test/typings/huge-db'

async function foo(db: Kysely<DB>) {
  const eb = expressionBuilder<DB, 'my_table'>()

  // HAPPY PLAY TIME!
}
