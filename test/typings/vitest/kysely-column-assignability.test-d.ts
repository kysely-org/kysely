import { test } from 'vitest'
import type {
  ColumnType,
  ControlledTransaction,
  Kysely,
  MergeQueryBuilder,
  MergeResult,
  Transaction,
} from '../../../dist/esm/index.js'
import { accept, type Instances } from './assignability.fixtures.js'

test('accepts narrower column writes while preserving nullable reads', () => {
  type Source = {
    a: {
      updatedAt: ColumnType<
        Date | null,
        Date | string | null,
        Date | string | null
      >
    }
  }
  type Target = {
    a: { updatedAt: ColumnType<Date | null, Date | string, Date | string> }
  }
  const source = null! as Instances<Source>

  accept<Kysely<Target>>(source.db)
  accept<Kysely<Target>>(source.transaction)
  accept<Transaction<Target>>(source.transaction)
  accept<Kysely<Target>>(source.controlled)
  accept<Transaction<Target>>(source.controlled)
  accept<ControlledTransaction<Target>>(source.controlled)
  accept<MergeQueryBuilder<Target, 'a', MergeResult>>(source.db.mergeInto('a'))

  source.db.transaction().execute(async (transaction) => {
    accept<Transaction<Target>>(transaction)
  })
})
