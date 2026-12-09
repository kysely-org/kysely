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
})
