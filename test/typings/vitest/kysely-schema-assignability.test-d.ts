import { test } from 'vitest'
import type {
  ControlledTransaction,
  Kysely,
  Transaction,
} from '../../../dist/esm/index.js'
import {
  accept,
  a,
  type Instances,
  type Row,
  type DatabaseA,
  type DatabaseAB,
} from './assignability.fixtures.js'

test('accepts unions whose every member declares the required table', () => {
  const source = null! as Instances<DatabaseA | DatabaseAB>

  accept<Kysely<DatabaseA>>(source.db)
  accept<Kysely<DatabaseA>>(source.transaction)
  accept<Transaction<DatabaseA>>(source.transaction)
  accept<Kysely<DatabaseA>>(source.controlled)
  accept<Transaction<DatabaseA>>(source.controlled)
  accept<ControlledTransaction<DatabaseA>>(source.controlled)
})

test('accepts any as an explicit schema escape hatch', () => {
  const source = null! as Instances<any>

  accept<Kysely<DatabaseA>>(source.db)
  accept<Kysely<DatabaseA>>(source.transaction)
  accept<Transaction<DatabaseA>>(source.transaction)
  accept<Kysely<DatabaseA>>(source.controlled)
  accept<Transaction<DatabaseA>>(source.controlled)
  accept<ControlledTransaction<DatabaseA>>(source.controlled)
})

test('accepts concrete schemas where any is requested', () => {
  const source = null! as Instances<DatabaseA>

  accept<Kysely<any>>(source.db)
  accept<Kysely<any>>(source.transaction)
  accept<Transaction<any>>(source.transaction)
  accept<Kysely<any>>(source.controlled)
  accept<Transaction<any>>(source.controlled)
  accept<ControlledTransaction<any>>(source.controlled)
})

test('accepts interface and type alias schemas with the same structure', () => {
  interface InterfaceDatabase {
    a: Row
  }
  const source = null! as Instances<InterfaceDatabase>
  accept<Kysely<DatabaseA>>(source.db)
  accept<Kysely<DatabaseA>>(source.transaction)
  accept<Kysely<DatabaseA>>(source.controlled)
  accept<Transaction<DatabaseA>>(source.transaction)
  accept<Transaction<DatabaseA>>(source.controlled)
  accept<ControlledTransaction<DatabaseA>>(source.controlled)
  accept<Kysely<InterfaceDatabase>>(a.db)
  accept<Transaction<InterfaceDatabase>>(a.transaction)
  accept<ControlledTransaction<InterfaceDatabase>>(a.controlled)
})
