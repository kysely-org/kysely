import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { ExpressionBuilder } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string; gender: 'male' | 'female' }
  pet: { id: number; owner_id: number; name: string }
}

declare const eb: ExpressionBuilder<Database, 'person'>

describe('CaseBuilder', () => {
  it('should complete the reference in `when`', () => {
    // @ts-expect-error
    attest(() => eb.case().when('', '<>', 1)).completions({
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

  it('should complete the value in `when`', () => {
    // @ts-expect-error
    attest(() => eb.case().when('gender', '<>', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in chained `when`', () => {
    attest(() =>
      // @ts-expect-error
      eb.case().when(eb.lit(true)).then(1).when('', '<>', 1),
    ).completions({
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

  it('should complete the value in chained `when`', () => {
    attest(() =>
      // @ts-expect-error
      eb.case().when(eb.lit(true)).then(1).when('gender', '<>', ''),
    ).completions({
      '': ['female', 'male'],
    })
  })
})
