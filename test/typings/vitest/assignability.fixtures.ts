import type {
  ControlledTransaction,
  Kysely,
  Transaction,
} from '../../../dist/index.js'

export type Instances<DB> = {
  db: Kysely<DB>
  transaction: Transaction<DB>
  controlled: ControlledTransaction<DB>
}

export declare function accept<T>(value: T): void
