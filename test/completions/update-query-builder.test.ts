import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { Kysely } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string }
  pet: { id: number; owner_id: number; name: string }
  toy: { id: number; pet_id: number }
}

declare const db: Kysely<Database>

describe('UpdateQueryBuilder', () => {
  it('should complete table names in `updateTable`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names in the first array element of `updateTable`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable(['']),
    ).completions({ '': ['person', 'pet', 'toy'] })
  })

  it('should complete table names after the first array element of `updateTable`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable(['person', '']),
    ).completions({ '': ['person', 'pet', 'toy'] })
  })

  it('should complete common table expression names in `updateTable`', () => {
    attest(() =>
      db
        .with('cte', (qc) => qc.selectFrom('person').select('id'))
        // @ts-expect-error
        .updateTable(''),
    ).completions({ '': ['cte', 'person', 'pet', 'toy'] })
  })

  it('should complete table names in `from`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person as p').from('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete table names in the first array element of `from`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person as p').from([''])).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete table names after the first array element of `from`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person as p').from(['pet', '']),
    ).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete table names in `innerJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').innerJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `innerJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person as p').innerJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `innerJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').innerJoin('pet', '')).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete the second reference in `innerJoin`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').innerJoin('pet', 'pet.owner_id', ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete references of an aliased table in `innerJoin`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').innerJoin('pet as x', ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'x.id',
        'x.name',
        'x.owner_id',
      ],
    })
  })

  it('should complete table names in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').leftJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person as p').leftJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').leftJoin('pet', '')).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete the second reference in `leftJoin`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').leftJoin('pet', 'pet.owner_id', ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete references of an aliased table in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').leftJoin('pet as x', '')).completions(
      {
        '': [
          'first_name',
          'id',
          'name',
          'owner_id',
          'person.first_name',
          'person.id',
          'x.id',
          'x.name',
          'x.owner_id',
        ],
      },
    )
  })

  it('should complete table names in `rightJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').rightJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `rightJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person as p').rightJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `rightJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').rightJoin('pet', '')).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete the second reference in `rightJoin`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').rightJoin('pet', 'pet.owner_id', ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete references of an aliased table in `rightJoin`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').rightJoin('pet as x', ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'x.id',
        'x.name',
        'x.owner_id',
      ],
    })
  })

  it('should complete table names in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').fullJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person as p').fullJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').fullJoin('pet', '')).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete the second reference in `fullJoin`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').fullJoin('pet', 'pet.owner_id', ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete references of an aliased table in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.updateTable('person').fullJoin('pet as x', '')).completions(
      {
        '': [
          'first_name',
          'id',
          'name',
          'owner_id',
          'person.first_name',
          'person.id',
          'x.id',
          'x.name',
          'x.owner_id',
        ],
      },
    )
  })

  it('should complete references of a subquery in `innerJoin`', () => {
    attest(() =>
      db
        .updateTable('person')
        // @ts-expect-error
        .innerJoin(db.selectFrom('pet').select('pet.id').as('x'), 'x.id', ''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete references in `innerJoin` callbacks', () => {
    attest(() =>
      db
        .updateTable('person')
        // @ts-expect-error
        .innerJoin('pet', (join) => join.onRef('', '<>', 'person.id')),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete references in `leftJoin` callbacks', () => {
    attest(() =>
      db
        .updateTable('person')
        // @ts-expect-error
        .leftJoin('pet', (join) => join.onRef('', '<>', 'person.id')),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete references after a subquery callback in `innerJoin`', () => {
    attest(() =>
      db
        .updateTable('person')
        .innerJoin(
          (eb) => eb.selectFrom('pet').select('pet.owner_id').as('x'),
          'x.owner_id',
          'person.id',
        )
        // @ts-expect-error
        .where('', '<>', 1),
    ).completions({
      '': [
        'first_name',
        'id',
        'owner_id',
        'person.first_name',
        'person.id',
        'x.owner_id',
      ],
    })
  })

  it('should complete columns of joined tables after `innerJoin`', () => {
    attest(() =>
      db
        .updateTable('person')
        .innerJoin('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .returning(''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete columns in `set`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').set('', 'x'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns of an aliased table in `set`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person as p').set('', 'x'),
    ).completions({ '': ['first_name', 'id', 'p.first_name', 'p.id'] })
  })

  it('should complete references in `set` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').set((eb) => ({ first_name: eb.ref('') })),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns of outer tables in `set` subqueries', () => {
    attest(() =>
      db
        .updateTable('person')
        // @ts-expect-error
        .set((eb) => ({ first_name: eb.selectFrom('pet').select('') })),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete the reference in `where`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').where('', '<>', 1),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `where` after `from`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').from('pet').where('', '<>', 1),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        'pet.id',
        'pet.name',
        'pet.owner_id',
      ],
    })
  })

  it('should complete the reference in `where` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').where((eb) => eb('', '<>', 1)),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `where` value callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').where('first_name', '<>', (eb) => eb.ref('')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete table names in `where` value subqueries', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').where('id', 'in', (eb) => eb.selectFrom('')),
    ).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `whereRef`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').whereRef('', '<>', 'id'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the second reference in `whereRef`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').whereRef('id', '<>', ''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in `returning`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').returning(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in the first array element of `returning`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').returning(['']),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references after the first array element of `returning`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').returning(['id', '']),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in `returning` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').returning((eb) => eb.ref('').as('x')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete table names and aliases in `returningAll`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person as p').from('pet').returningAll(''),
    ).completions({ '': ['p', 'pet'] })
  })

  it('should complete table names and aliases after the first array element of `returningAll`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person as p').from('pet').returningAll(['p', '']),
    ).completions({ p: ['pet'], '': ['p', 'pet'] })
  })

  it('should complete references in `output`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').output(''),
    ).completions({
      '': [
        'deleted.first_name',
        'deleted.id',
        'inserted.first_name',
        'inserted.id',
      ],
    })
  })

  it('should complete references after the first array element of `output`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').output(['inserted.id', '']),
    ).completions({
      '': [
        'deleted.first_name',
        'deleted.id',
        'inserted.first_name',
        'inserted.id',
      ],
    })
  })

  it('should complete references and directions in `orderBy`', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').orderBy(''),
    ).completions({
      '': [
        'first_name',
        'first_name asc',
        'first_name desc',
        'id',
        'id asc',
        'id desc',
        'person.first_name',
        'person.first_name asc',
        'person.first_name desc',
        'person.id',
        'person.id asc',
        'person.id desc',
      ],
    })
  })

  it('should complete the reference in `orderBy` with a direction', () => {
    attest(() =>
      // @ts-expect-error
      db.updateTable('person').orderBy('', 'desc'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the value in `set`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .updateTable('car')
        // @ts-expect-error
        .set('color', ''),
    ).completions({
      '': ['blue', 'red'],
    })
  })

  it('should complete the value in `where`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .updateTable('car')
        // @ts-expect-error
        .where('color', '<>', ''),
    ).completions({
      '': ['blue', 'red'],
    })
  })
})
