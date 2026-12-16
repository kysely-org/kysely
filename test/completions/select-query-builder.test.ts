import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { Kysely } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string }
  pet: { id: number; owner_id: number; name: string }
  toy: { id: number; pet_id: number }
}

declare const db: Kysely<Database>

describe('SelectQueryBuilder', () => {
  it('should complete table names in `selectFrom`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names in the first array element of `selectFrom`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom([''])).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names after the first array element of `selectFrom`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom(['person', ''])).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete common table expression names in `selectFrom`', () => {
    attest(() =>
      db
        .with('cte', (qc) => qc.selectFrom('person').select('id'))
        // @ts-expect-error
        .selectFrom(''),
    ).completions({
      '': ['cte', 'person', 'pet', 'toy'],
    })
  })

  it('should complete columns in `select`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').select('')).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns in the first array element of `select`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').select([''])).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns after the first array element of `select`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').select(['id', ''])).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns of an aliased table in `select`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom(['person', 'pet as p']).select(''),
    ).completions({
      '': [
        'first_name',
        'id',
        'name',
        'owner_id',
        'p.id',
        'p.name',
        'p.owner_id',
        'person.first_name',
        'person.id',
      ],
    })
  })

  it('should complete columns in `select` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').select((eb) => eb.ref('')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete table names in `select` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .select((eb) => eb.selectFrom('').select('id').as('x')),
    ).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete columns of outer tables in `select` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .select((eb) => eb.selectFrom('pet').select('').as('x')),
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

  it('should complete table names and aliases in `selectAll`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom(['person', 'pet as p']).selectAll(''),
    ).completions({
      '': ['p', 'person'],
    })
  })

  it('should complete table names and aliases after the first array element of `selectAll`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom(['person', 'pet as x']).selectAll(['x', '']),
    ).completions({
      '': ['person', 'x'],
    })
  })

  it('should complete the reference in `where`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').where('', '<>', 1)).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete operators in `where`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').where('id', '', 1)).completions({
      '': [
        '!!',
        '!<',
        '!=',
        '!>',
        '!~',
        '!~*',
        '&&',
        '<',
        '<->',
        '<=',
        '<=>',
        '<>',
        '<@',
        '=',
        '==',
        '>',
        '>=',
        '?',
        '?&',
        '?|',
        '@>',
        '@@',
        '@@@',
        '^@',
        'ilike',
        'in',
        'is',
        'is distinct from',
        'is not',
        'is not distinct from',
        'like',
        'match',
        'not ilike',
        'not in',
        'not like',
        'regexp',
        '~',
        '~*',
      ],
    })
  })

  it('should complete the reference in `where` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb('', '<>', 1)),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `where` value callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where('first_name', '<>', (eb) => eb.ref('')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete table names in `where` value subqueries', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where('id', 'in', (eb) => eb.selectFrom('')),
    ).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete columns of outer tables in `where` value subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .where('id', 'in', (eb) => eb.selectFrom('pet').select('')),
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

  it('should complete table names in nested value subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .where((eb) => eb('id', 'in', (eb2) => eb2.selectFrom(''))),
    ).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete columns of outer tables in `where` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .where((eb) => eb.exists(eb.selectFrom('pet').select(''))),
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

  it('should complete the first reference in `whereRef`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').whereRef('', '<>', 'id')).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the second reference in `whereRef`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').whereRef('id', '<>', '')).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `having`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').having('', '<>', 1)).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the reference in `having` value callbacks', () => {
    attest(() =>
      db
        .selectFrom('person')
        .groupBy('person.id')
        // @ts-expect-error
        .having('first_name', '<>', (eb) => eb.ref('')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the first reference in `havingRef`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').havingRef('', '<>', 'id'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete the second reference in `havingRef`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').havingRef('id', '<>', ''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references and directions in `orderBy`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').orderBy('')).completions({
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
      db.selectFrom('person').orderBy('', 'desc'),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete directions in `orderBy`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').orderBy('id', '')).completions({
      '': ['asc', 'desc'],
    })
  })

  it('should complete selection aliases in `orderBy`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').select('first_name as fn').orderBy(''),
    ).completions({
      '': [
        'first_name',
        'first_name asc',
        'first_name desc',
        'fn',
        'fn asc',
        'fn desc',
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

  it('should complete references in `groupBy`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').groupBy('')).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in the first array element of `groupBy`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').groupBy([''])).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references after the first array element of `groupBy`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').groupBy(['id', ''])).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references in `distinctOn`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').distinctOn('')).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete references after the first array element of `distinctOn`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').distinctOn(['id', '']),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete table names and aliases in `forUpdate`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom(['person', 'pet as p']).forUpdate(''),
    ).completions({
      '': ['p', 'person'],
    })
  })

  it('should complete table names and aliases after the first array element of `forUpdate`', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom(['person', 'pet as x']).forUpdate(['x', '']),
    ).completions({
      '': ['person', 'x'],
    })
  })

  it('should complete table names in `crossJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').crossJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names in `innerJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').innerJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `innerJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person as p').innerJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `innerJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').innerJoin('pet', '')).completions({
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
      db.selectFrom('person').innerJoin('pet', 'pet.owner_id', ''),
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

  it('should complete references in `innerJoin` callbacks', () => {
    attest(() =>
      db
        .selectFrom('person')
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

  it('should complete references in `innerJoin` expression callbacks', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .innerJoin('pet', (join) => join.on((eb) => eb.ref(''))),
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
        .selectFrom('person')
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

  it('should complete references in `rightJoin` callbacks', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .rightJoin('pet', (join) => join.onRef('', '<>', 'person.id')),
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

  it('should complete references in `fullJoin` callbacks', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .fullJoin('pet', (join) => join.onRef('', '<>', 'person.id')),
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

  it('should complete the second reference in `innerJoin` callbacks', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .innerJoin('pet', (join) => join.onRef('pet.owner_id', '<>', '')),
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

  it('should complete the reference in `on` in `innerJoin` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').innerJoin('pet', (join) => join.on('', '<>', 1)),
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
    // @ts-expect-error
    attest(() => db.selectFrom('person').innerJoin('pet as x', '')).completions(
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

  it('should complete table names in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').leftJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person as p').leftJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `leftJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').leftJoin('pet', '')).completions({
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
      db.selectFrom('person').leftJoin('pet', 'pet.owner_id', ''),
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
    attest(() => db.selectFrom('person').leftJoin('pet as x', '')).completions({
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

  it('should complete table names in `rightJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').rightJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `rightJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person as p').rightJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `rightJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').rightJoin('pet', '')).completions({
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
      db.selectFrom('person').rightJoin('pet', 'pet.owner_id', ''),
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
    // @ts-expect-error
    attest(() => db.selectFrom('person').rightJoin('pet as x', '')).completions(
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

  it('should complete table names in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').fullJoin('')).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete table names and aliases in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person as p').fullJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete the first reference in `fullJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person').fullJoin('pet', '')).completions({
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
      db.selectFrom('person').fullJoin('pet', 'pet.owner_id', ''),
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
    attest(() => db.selectFrom('person').fullJoin('pet as x', '')).completions({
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

  it('should complete table names and aliases in `crossJoin`', () => {
    // @ts-expect-error
    attest(() => db.selectFrom('person as p').crossJoin('')).completions({
      '': ['p', 'person', 'pet', 'toy'],
    })
  })

  it('should complete references of a subquery in `innerJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .innerJoin(db.selectFrom('pet').select('pet.id').as('x'), 'x.id', ''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `innerJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .innerJoin(
          (eb) => eb.selectFrom('pet').select('pet.id').as('x'),
          'x.id',
          'person.id',
        )
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `selectFrom`', () => {
    attest(() =>
      db
        .selectFrom((eb) => eb.selectFrom('pet').select('pet.id').as('x'))
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `leftJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .leftJoin(
          (eb) => eb.selectFrom('pet').select('pet.id').as('x'),
          'x.id',
          'person.id',
        )
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `rightJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .rightJoin(
          (eb) => eb.selectFrom('pet').select('pet.id').as('x'),
          'x.id',
          'person.id',
        )
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `fullJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .fullJoin(
          (eb) => eb.selectFrom('pet').select('pet.id').as('x'),
          'x.id',
          'person.id',
        )
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `crossJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .crossJoin((eb) => eb.selectFrom('pet').select('pet.id').as('x'))
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete columns after a subquery callback in `innerJoinLateral`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .innerJoinLateral(
          (eb) => eb.selectFrom('pet').select('pet.id').as('x'),
          (join) => join.onTrue(),
        )
        // @ts-expect-error
        .select(''),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id', 'x.id'],
    })
  })

  it('should complete table names in `crossJoin` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .crossJoin((eb) => eb.selectFrom('').select('id').as('x')),
    ).completions({
      '': ['person', 'pet', 'toy'],
    })
  })

  it('should complete columns of joined tables after `innerJoin`', () => {
    attest(() =>
      db
        .selectFrom('person')
        .innerJoin('pet', 'pet.owner_id', 'person.id')
        // @ts-expect-error
        .select(''),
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

  it('should complete columns of outer tables in `innerJoinLateral` subqueries', () => {
    attest(() =>
      db.selectFrom('person').innerJoinLateral(
        // @ts-expect-error
        (eb) => eb.selectFrom('pet').select('').as('x'),
        (join) => join.onTrue(),
      ),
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

  it('should complete columns of outer tables in `leftJoinLateral` subqueries', () => {
    attest(() =>
      db.selectFrom('person').leftJoinLateral(
        // @ts-expect-error
        (eb) => eb.selectFrom('pet').select('').as('x'),
        (join) => join.onTrue(),
      ),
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

  it('should complete columns of outer tables in `crossJoinLateral` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .crossJoinLateral((eb) => eb.selectFrom('pet').select('').as('x')),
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

  it('should complete columns of outer tables in `crossApply` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .crossApply((eb) => eb.selectFrom('pet').select('').as('x')),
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

  it('should complete columns of outer tables in `outerApply` subqueries', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .outerApply((eb) => eb.selectFrom('pet').select('').as('x')),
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

  it('should complete columns in `eb.and` object form', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb.and({ '': 1 })),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete remaining columns in `eb.and` object form', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb.and({ id: 1, '': 1 })),
    ).completions({
      '': ['first_name', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns in `eb.and` array form', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb.and([eb('', '=', 1)])),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns in `eb.or` object form', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb.or({ '': 1 })),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete remaining columns in `eb.or` object form', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb.or({ id: 1, '': 1 })),
    ).completions({
      '': ['first_name', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns in `eb.or` array form', () => {
    attest(() =>
      // @ts-expect-error
      db.selectFrom('person').where((eb) => eb.or([eb('', '=', 1)])),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })
})
