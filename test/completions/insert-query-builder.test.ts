import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { ColumnType, Generated, Kysely } from '../../dist/index.js'

interface Database {
  account: {
    id: Generated<number>
    email: string
    created_at: ColumnType<Date, never, never>
    updated_at: ColumnType<Date, string | undefined, string>
  }
  person: { id: number; first_name: string }
  pet: { id: number; owner_id: number; name: string }
  toy: { id: number; pet_id: number }
}

declare const db: Kysely<Database>

describe('InsertQueryBuilder', () => {
  it('should complete table names in `insertInto`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto(''),
    ).completions({ '': ['account', 'person', 'pet', 'toy'] })
  })

  it('should complete table names in `replaceInto`', () => {
    attest(() =>
      // @ts-expect-error
      db.replaceInto(''),
    ).completions({ '': ['account', 'person', 'pet', 'toy'] })
  })

  it('should complete columns in the first array element of `columns`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').columns(['']),
    ).completions({ '': ['first_name', 'id'] })
  })

  it('should complete columns after the first array element of `columns`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').columns(['id', '']),
    ).completions({ '': ['first_name', 'id'] })
  })

  it('should complete table names in `expression` subqueries', () => {
    attest(() =>
      db
        .insertInto('person')
        .columns(['id'])
        // @ts-expect-error
        .expression((eb) => eb.selectFrom('')),
    ).completions({ '': ['account', 'person', 'pet', 'toy'] })
  })

  it('should complete table names in `values` subqueries', () => {
    attest(() =>
      db.insertInto('person').values((eb) => ({
        id: 1,
        // @ts-expect-error
        first_name: eb.selectFrom('').select('name'),
      })),
    ).completions({ '': ['account', 'person', 'pet', 'toy'] })
  })

  it('should complete references in `returning`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').returning(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in the first array element of `returning`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').returning(['']),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references after the first array element of `returning`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').returning(['id', '']),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in `returning` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').returning((eb) => eb.ref('').as('x')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in `output`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').output(''),
    ).completions({ '': ['inserted.first_name', 'inserted.id'] })
  })

  it('should complete references after the first array element of `output`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').output(['inserted.id', '']),
    ).completions({ '': ['inserted.first_name', 'inserted.id'] })
  })

  it('should complete columns in `onConflict` `column`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').onConflict((oc) => oc.column('')),
    ).completions({ '': ['first_name', 'id'] })
  })

  it('should complete columns in the first array element of `onConflict` `columns`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').onConflict((oc) => oc.columns([''])),
    ).completions({ '': ['first_name', 'id'] })
  })

  it('should complete columns after the first array element of `onConflict` `columns`', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').onConflict((oc) => oc.columns(['id', ''])),
    ).completions({ '': ['first_name', 'id'] })
  })

  it('should complete the reference in `onConflict` `where`', () => {
    attest(() =>
      db
        .insertInto('person')
        // @ts-expect-error
        .onConflict((oc) => oc.column('id').where('', '<>', 1).doNothing()),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `onConflict` `doUpdateSet` callbacks', () => {
    attest(() =>
      db.insertInto('person').onConflict((oc) =>
        // @ts-expect-error
        oc.column('id').doUpdateSet((eb) => ({ first_name: eb.ref('') })),
      ),
    ).completions({
      '': [
        'excluded.first_name',
        'excluded.id',
        'first_name',
        'id',
        'person.first_name',
        'person.id',
      ],
    })
  })

  it('should complete the reference in `onConflict` `doUpdateSet` `where`', () => {
    attest(() =>
      db.insertInto('person').onConflict((oc) =>
        // @ts-expect-error
        oc.column('id').doUpdateSet({ first_name: 'x' }).where('', '<>', 1),
      ),
    ).completions({
      '': [
        'excluded.first_name',
        'excluded.id',
        'first_name',
        'id',
        'person.first_name',
        'person.id',
      ],
    })
  })

  it('should complete the first reference in `onConflict` `doUpdateSet` `whereRef`', () => {
    attest(() =>
      db.insertInto('person').onConflict((oc) =>
        oc
          .column('id')
          .doUpdateSet({ first_name: 'x' })
          // @ts-expect-error
          .whereRef('', '<>', 'excluded.first_name'),
      ),
    ).completions({
      '': [
        'excluded.first_name',
        'excluded.id',
        'first_name',
        'id',
        'person.first_name',
        'person.id',
      ],
    })
  })

  it('should complete the second reference in `onConflict` `doUpdateSet` `whereRef`', () => {
    attest(() =>
      db.insertInto('person').onConflict((oc) =>
        oc
          .column('id')
          .doUpdateSet({ first_name: 'x' })
          // @ts-expect-error
          .whereRef('first_name', '<>', ''),
      ),
    ).completions({
      '': [
        'excluded.first_name',
        'excluded.id',
        'first_name',
        'id',
        'person.first_name',
        'person.id',
      ],
    })
  })

  it('should complete columns in `onConflict` `doUpdateSet` objects', () => {
    attest(() =>
      db
        .insertInto('account')
        // @ts-expect-error
        .onConflict((oc) => oc.column('id').doUpdateSet({ '': 'x' })),
    ).completions({ '': ['created_at', 'email', 'id', 'updated_at'] })
  })

  it('should complete columns in `onConflict` `doUpdateSet` callback objects', () => {
    attest(() =>
      db
        .insertInto('account')
        // @ts-expect-error
        .onConflict((oc) => oc.column('id').doUpdateSet(() => ({ '': 'x' }))),
    ).completions({ '': ['created_at', 'email', 'id', 'updated_at'] })
  })

  it('should complete all references in `onConflict` `doUpdateSet` callbacks', () => {
    attest(() =>
      db.insertInto('account').onConflict((oc) =>
        // @ts-expect-error
        oc.column('id').doUpdateSet((eb) => ({ email: eb.ref('') })),
      ),
    ).completions({
      '': [
        'account.created_at',
        'account.email',
        'account.id',
        'account.updated_at',
        'created_at',
        'email',
        'excluded.created_at',
        'excluded.email',
        'excluded.id',
        'excluded.updated_at',
        'id',
        'updated_at',
      ],
    })
  })

  it('should complete all references in `onConflict` `doUpdateSet` `where`', () => {
    attest(() =>
      db.insertInto('account').onConflict((oc) =>
        // @ts-expect-error
        oc.column('id').doUpdateSet({ email: 'x' }).where('', '<>', 1),
      ),
    ).completions({
      '': [
        'account.created_at',
        'account.email',
        'account.id',
        'account.updated_at',
        'created_at',
        'email',
        'excluded.created_at',
        'excluded.email',
        'excluded.id',
        'excluded.updated_at',
        'id',
        'updated_at',
      ],
    })
  })

  it('should complete all references in `onConflict` `doUpdateSet` `whereRef`', () => {
    attest(() =>
      db.insertInto('account').onConflict((oc) =>
        oc
          .column('id')
          .doUpdateSet({ email: 'x' })
          // @ts-expect-error
          .whereRef('email', '<>', ''),
      ),
    ).completions({
      '': [
        'account.created_at',
        'account.email',
        'account.id',
        'account.updated_at',
        'created_at',
        'email',
        'excluded.created_at',
        'excluded.email',
        'excluded.id',
        'excluded.updated_at',
        'id',
        'updated_at',
      ],
    })
  })

  it('should complete the value in `onConflict` `where`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .insertInto('car')
        // @ts-expect-error
        .onConflict((oc) => oc.column('id').where('color', '<>', '')),
    ).completions({
      '': ['blue', 'red'],
    })
  })

  it('should complete the value in `onConflict` `doUpdateSet` `where`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .insertInto('car')
        .onConflict((oc) =>
          // @ts-expect-error
          oc.column('id').doUpdateSet({}).where('car.color', '<>', ''),
        ),
    ).completions({
      '': ['blue', 'red'],
    })
  })
})
