import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { ExpressionBuilder } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string; gender: 'male' | 'female' }
  pet: { id: number; owner_id: number; name: string }
}

declare const eb: ExpressionBuilder<Database, 'person'>

describe('AggregateFunctionBuilder', () => {
  it('should complete the reference in `filterWhere`', () => {
    // @ts-expect-error
    attest(() => eb.fn.countAll().filterWhere('', '<>', 1)).completions({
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

  it('should complete the value in `filterWhere`', () => {
    // @ts-expect-error
    attest(() => eb.fn.countAll().filterWhere('gender', '<>', '')).completions({
      '': ['female', 'male'],
    })
  })

  it('should complete the reference in `filterWhere` callbacks', () => {
    attest(() =>
      // @ts-expect-error
      eb.fn.countAll().filterWhere((eb) => eb('', '<>', 1)),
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
})
