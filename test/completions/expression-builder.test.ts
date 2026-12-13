import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { ExpressionBuilder } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string; gender: 'male' | 'female' }
  pet: { id: number; owner_id: number; name: string }
}

declare const eb: ExpressionBuilder<Database, 'person'>

describe('ExpressionBuilder', () => {
  it('should complete the reference in `eb`', () => {
    // @ts-expect-error
    attest(() => eb('', '<>', 1)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the value in `eb`', () => {
    // @ts-expect-error
    attest(() => eb('gender', '<>', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete array element values in `eb`', () => {
    // @ts-expect-error
    attest(() => eb('gender', 'in', [''])).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in `parens`', () => {
    // @ts-expect-error
    attest(() => eb.parens('', '<>', 1)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the value in `parens`', () => {
    // @ts-expect-error
    attest(() => eb.parens('gender', '<>', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in `between`', () => {
    // @ts-expect-error
    attest(() => eb.between('', 1, 2)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the start value in `between`', () => {
    // @ts-expect-error
    attest(() => eb.between('gender', '', 'male')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the end value in `between`', () => {
    // @ts-expect-error
    attest(() => eb.between('gender', 'female', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in `betweenSymmetric`', () => {
    // @ts-expect-error
    attest(() => eb.betweenSymmetric('', 1, 2)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the start value in `betweenSymmetric`', () => {
    // @ts-expect-error
    attest(() => eb.betweenSymmetric('gender', '', 'male')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the end value in `betweenSymmetric`', () => {
    // @ts-expect-error
    attest(() => eb.betweenSymmetric('gender', 'female', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in `or`', () => {
    // @ts-expect-error
    attest(() => eb.or([]).or('', '<>', 1)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the value in `or`', () => {
    // @ts-expect-error
    attest(() => eb.or([]).or('gender', '<>', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in chained `or`', () => {
    // @ts-expect-error
    attest(() => eb.or([]).or(eb.lit(true)).or('', '<>', 1)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the value in chained `or`', () => {
    // @ts-expect-error
    attest(() => eb.or([]).or(eb.lit(true)).or('gender', '<>', '')).completions(
      {
        '': ['female', 'male'],
      },
    )
  })

  it('should complete the reference in `and`', () => {
    // @ts-expect-error
    attest(() => eb.and([]).and('', '<>', 1)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the value in `and`', () => {
    // @ts-expect-error
    attest(() => eb.and([]).and('gender', '<>', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in chained `and`', () => {
    // @ts-expect-error
    attest(() => eb.and([]).and(eb.lit(true)).and('', '<>', 1)).completions({
      '': [
        'first_name',
        'gender',
        'id',
        'person.first_name',
        'person.gender',
        'person.id',
      ],
    })
  })

  it('should complete the value in chained `and`', () => {
    attest(() =>
      // @ts-expect-error
      eb.and([]).and(eb.lit(true)).and('gender', '<>', ''),
    ).completions({
      '': ['female', 'male'],
    })
  })
})
