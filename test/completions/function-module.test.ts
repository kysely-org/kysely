import { attest } from '@ark/attest'
import { describe, it } from 'vitest'
import type { Kysely } from '../../dist/index.js'

interface Database {
  person: { id: number; first_name: string }
}

declare const db: Kysely<Database>

describe('FunctionModule', () => {
  it('should complete columns in the first argument of `nullif`', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .select((eb) => eb.fn.nullif('', eb.lit(0)).as('x')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })

  it('should complete columns in the second argument of `nullif`', () => {
    attest(() =>
      db
        .selectFrom('person')
        // @ts-expect-error
        .select((eb) => eb.fn.nullif('first_name', '').as('x')),
    ).completions({
      '': ['first_name', 'id', 'person.first_name', 'person.id'],
    })
  })
})
