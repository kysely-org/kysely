import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { Kysely } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string }
  pet: { id: number; owner_id: number; name: string }
  toy: { id: number; pet_id: number }
}

declare const db: Kysely<Database>

describe('MergeQueryBuilder', () => {
  it('should complete table names in `mergeInto`', () => {
    attest(() =>
      // @ts-expect-error
      db.mergeInto(''),
    ).completions({ '': ['person', 'pet', 'toy'] })
  })

  it('should complete table names in `using`', () => {
    attest(() =>
      // @ts-expect-error
      db.mergeInto('person').using(''),
    ).completions({ '': ['person', 'pet', 'toy'] })
  })

  it('should complete table names and aliases in `using`', () => {
    attest(() =>
      // @ts-expect-error
      db.mergeInto('person as p').using(''),
    ).completions({ '': ['p', 'person', 'pet', 'toy'] })
  })

  it('should complete common table expression names in `using`', () => {
    attest(() =>
      db
        .with('cte', (qc) => qc.selectFrom('pet').select('owner_id'))
        .mergeInto('person')
        // @ts-expect-error
        .using(''),
    ).completions({ '': ['cte', 'person', 'pet', 'toy'] })
  })

  it('should complete the first reference in `using`', () => {
    attest(() =>
      // @ts-expect-error
      db.mergeInto('person').using('pet', ''),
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

  it('should complete the second reference in `using`', () => {
    attest(() =>
      // @ts-expect-error
      db.mergeInto('person').using('pet', 'pet.owner_id', ''),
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

  it('should complete references of an aliased table in `using`', () => {
    attest(() =>
      // @ts-expect-error
      db.mergeInto('person').using('pet as x', ''),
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

  it('should complete references of a subquery in `using`', () => {
    attest(() =>
      db
        .mergeInto('person')
        // @ts-expect-error
        .using(db.selectFrom('pet').select(['owner_id', 'name']).as('s'), ''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'person.first_name',
        'person.id',
        's.name',
        's.owner_id',
      ],
    })
  })

  it('should complete references in `using` callbacks', () => {
    attest(() =>
      db
        .mergeInto('person')
        // @ts-expect-error
        .using('pet', (join) => join.onRef('', '<>', 'person.id')),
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

  it('should complete the reference in `whenMatchedAnd`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenMatchedAnd('', '<>', 1),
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

  it('should complete the reference in `whenMatchedAnd` callbacks', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenMatchedAnd((eb) => eb('', '<>', 1)),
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

  it('should complete the reference in `whenMatchedAnd` value callbacks', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenMatchedAnd('person.first_name', '<>', (eb) => eb.ref('')),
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

  it('should complete the first reference in `whenMatchedAndRef`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenMatchedAndRef('', '<>', 'id'),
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

  it('should complete the second reference in `whenMatchedAndRef`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenMatchedAndRef('id', '<>', ''),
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

  it('should complete the reference in `whenNotMatchedAnd`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedAnd('', '<>', 1),
    ).completions({
      '': ['id', 'name', 'owner_id', 'pet.id', 'pet.name', 'pet.owner_id'],
    })
  })

  it('should complete the reference in `whenNotMatchedAnd` value callbacks', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedAnd('pet.name', '<>', (eb) => eb.ref('')),
    ).completions({
      '': ['id', 'name', 'owner_id', 'pet.id', 'pet.name', 'pet.owner_id'],
    })
  })

  it('should complete the first reference in `whenNotMatchedAndRef`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedAndRef('', '<>', 'id'),
    ).completions({
      '': ['id', 'name', 'owner_id', 'pet.id', 'pet.name', 'pet.owner_id'],
    })
  })

  it('should complete the second reference in `whenNotMatchedAndRef`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedAndRef('id', '<>', ''),
    ).completions({
      '': ['id', 'name', 'owner_id', 'pet.id', 'pet.name', 'pet.owner_id'],
    })
  })

  it('should complete the reference in `whenNotMatchedBySourceAnd`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedBySourceAnd('', '<>', 1),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `whenNotMatchedBySourceAnd` value callbacks', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedBySourceAnd('person.first_name', '<>', (eb) =>
          // @ts-expect-error
          eb.ref(''),
        ),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the first reference in `whenNotMatchedBySourceAndRef`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedBySourceAndRef('', '<>', 'id'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the second reference in `whenNotMatchedBySourceAndRef`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedBySourceAndRef('id', '<>', ''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns in `thenUpdateSet`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        .whenMatched()
        // @ts-expect-error
        .thenUpdateSet('', 'x'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in `thenUpdateSet` callbacks', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        .whenMatched()
        // @ts-expect-error
        .thenUpdateSet((eb) => ({ first_name: eb.ref('') })),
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

  it('should complete the reference in `thenUpdate` `where`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        .whenMatched()
        // @ts-expect-error
        .thenUpdate((ub) => ub.set({ first_name: 'x' }).where('', '<>', 1)),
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

  it('should complete references in `returning`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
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

  it('should complete references after the first array element of `returning`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .returning(['pet.name', '']),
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

  it('should complete table names in `returningAll`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .returningAll(''),
    ).completions({ '': ['person', 'pet'] })
  })

  it('should complete references in `output`', () => {
    attest(() =>
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .output(''),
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
      db
        .mergeInto('person')
        .using('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .output(['inserted.id', '']),
    ).completions({
      '': [
        'deleted.first_name',
        'deleted.id',
        'inserted.first_name',
        'inserted.id',
      ],
    })
  })

  it('should complete the value in `whenMatchedAnd`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .mergeInto('car')
        .using('pet', 'pet.id', 'car.id')
        // @ts-expect-error
        .whenMatchedAnd('color', '<>', ''),
    ).completions({
      '': ['blue', 'red'],
    })
  })

  it('should complete the value in `whenNotMatchedAnd`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .mergeInto('person')
        .using('car', 'car.id', 'person.id')
        // @ts-expect-error
        .whenNotMatchedAnd('color', '<>', ''),
    ).completions({
      '': ['blue', 'red'],
    })
  })

  it('should complete the value in `whenNotMatchedBySourceAnd`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .mergeInto('car')
        .using('pet', 'pet.id', 'car.id')
        // @ts-expect-error
        .whenNotMatchedBySourceAnd('color', '<>', ''),
    ).completions({
      '': ['blue', 'red'],
    })
  })

  it('should complete the value in `thenUpdateSet`', () => {
    attest(() =>
      db
        .$extendTables<{ car: { id: number; color: 'blue' | 'red' } }>()
        .mergeInto('car')
        .using('pet', 'pet.id', 'car.id')
        .whenMatched()
        // @ts-expect-error
        .thenUpdateSet('color', ''),
    ).completions({
      '': ['blue', 'red'],
    })
  })
})
