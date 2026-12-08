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
})
