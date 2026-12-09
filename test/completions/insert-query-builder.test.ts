import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { Kysely } from '../../dist/index.js'

interface Database {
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
    ).completions({ '': ['person', 'pet', 'toy'] })
  })

  it('should complete table names in `replaceInto`', () => {
    attest(() =>
      // @ts-expect-error
      db.replaceInto(''),
    ).completions({ '': ['person', 'pet', 'toy'] })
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
      // @ts-expect-error
      db
        .insertInto('person')
        .columns(['id'])
        .expression((eb) => eb.selectFrom('')),
    ).completions({ '': ['person', 'pet', 'toy'] })
  })

  it('should complete table names in `values` subqueries', () => {
    attest(() =>
      // @ts-expect-error
      db.insertInto('person').values((eb) => ({
        id: 1,
        first_name: eb.selectFrom('').select('name'),
      })),
    ).completions({ '': ['person', 'pet', 'toy'] })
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
      // @ts-expect-error
      db
        .insertInto('person')
        .onConflict((oc) => oc.column('id').where('', '<>', 1).doNothing()),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `onConflict` `doUpdateSet` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db
        .insertInto('person')
        .onConflict((oc) =>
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
      // @ts-expect-error
      db
        .insertInto('person')
        .onConflict((oc) =>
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
      // @ts-expect-error
      db
        .insertInto('person')
        .onConflict((oc) =>
          oc
            .column('id')
            .doUpdateSet({ first_name: 'x' })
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
      // @ts-expect-error
      db
        .insertInto('person')
        .onConflict((oc) =>
          oc
            .column('id')
            .doUpdateSet({ first_name: 'x' })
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
})
