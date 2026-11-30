import * as z from 'zod'
import { NoResultError } from '../../../dist/index.js'
import {
  clearDatabase,
  destroyTest,
  initTest,
  insertDefaultDataSet,
  type TestContext,
  expect,
  DIALECTS,
} from './test-setup.js'

const personSchema = z.object({
  first_name: z.string(),
  gender: z
    .enum(['male', 'female', 'other'])
    .transform((gender) => gender.toUpperCase()),
})

const femaleSchema = z.object({
  first_name: z.string(),
  gender: z.literal('female'),
})

for (const dialect of DIALECTS) {
  const { sqlSpec, variant } = dialect

  describe(`${variant}: parse result`, () => {
    let ctx: TestContext

    before(async function () {
      ctx = await initTest(this, dialect)
    })

    beforeEach(async () => {
      await insertDefaultDataSet(ctx)
    })

    afterEach(async () => {
      await clearDatabase(ctx)
    })

    after(async () => {
      await destroyTest(ctx)
    })

    it('should parse rows in execute', async () => {
      const persons = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .orderBy('first_name')
        .$parseResult(personSchema)
        .execute()

      expect(persons).to.eql([
        { first_name: 'Arnold', gender: 'MALE' },
        { first_name: 'Jennifer', gender: 'FEMALE' },
        { first_name: 'Sylvester', gender: 'MALE' },
      ])
    })

    it('should throw an AggregateError with the issues when a row fails parsing in execute', async () => {
      const error = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .orderBy('first_name')
        .$parseResult(femaleSchema)
        .execute()
        .catch((error) => error)

      expect(error).to.be.instanceOf(AggregateError)
      expect(error.errors).to.have.length(1)
      expect(error.errors[0]).to.include('@ gender')
    })

    it('should parse only the first row in executeTakeFirst', async () => {
      const person = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '!=', 'Sylvester')
        .orderBy('first_name', 'desc')
        .$parseResult(femaleSchema)
        .executeTakeFirst()

      expect(person).to.eql({ first_name: 'Jennifer', gender: 'female' })
    })

    it('should return undefined without parsing in executeTakeFirst when there are no rows', async () => {
      const person = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Nobody')
        .$parseResult(femaleSchema)
        .executeTakeFirst()

      expect(person).to.equal(undefined)
    })

    it('should parse the first row in executeTakeFirstOrThrow', async () => {
      const person = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Arnold')
        .$parseResult(personSchema)
        .executeTakeFirstOrThrow()

      expect(person).to.eql({ first_name: 'Arnold', gender: 'MALE' })
    })

    it('should throw NoResultError in executeTakeFirstOrThrow when there are no rows', async () => {
      const error = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Nobody')
        .$parseResult(femaleSchema)
        .executeTakeFirstOrThrow()
        .catch((error) => error)

      expect(error).to.be.instanceOf(NoResultError)
    })

    if (variant !== 'pglite') {
      it('should parse rows in stream', async () => {
        const persons: unknown[] = []

        for await (const person of ctx.db
          .selectFrom('person')
          .select(['first_name', 'gender'])
          .orderBy('first_name')
          .$parseResult(personSchema)
          .stream(1)) {
          persons.push(person)
        }

        expect(persons).to.eql([
          { first_name: 'Arnold', gender: 'MALE' },
          { first_name: 'Jennifer', gender: 'FEMALE' },
          { first_name: 'Sylvester', gender: 'MALE' },
        ])
      })

      it('should throw when a row fails parsing in stream', async () => {
        const persons: unknown[] = []

        const error = await (async () => {
          for await (const person of ctx.db
            .selectFrom('person')
            .select(['first_name', 'gender'])
            .orderBy('first_name', 'desc')
            .$parseResult(femaleSchema)
            .stream(1)) {
            persons.push(person)
          }
        })().catch((error) => error)

        expect(error).to.be.instanceOf(AggregateError)
        expect(error.message).to.include('index 0')
        expect(persons).to.eql([])
      })
    }

    if (sqlSpec === 'postgres' || sqlSpec === 'sqlite') {
      it('should parse returned rows', async () => {
        const persons = await ctx.db
          .deleteFrom('person')
          .where('first_name', '=', 'Jennifer')
          .returning(['first_name', 'gender'])
          .$parseResult(personSchema)
          .execute()

        expect(persons).to.eql([{ first_name: 'Jennifer', gender: 'FEMALE' }])
      })
    }

    if (sqlSpec === 'postgres') {
      it('should parse merge returned rows', async () => {
        const persons = await ctx.db
          .mergeInto('pet')
          .using('person', 'pet.owner_id', 'person.id')
          .whenMatched()
          .thenDelete()
          .returning(['person.first_name', 'person.gender'])
          .$parseResult(personSchema)
          .execute()

        expect(
          persons.sort((a, b) => a.first_name.localeCompare(b.first_name)),
        ).to.eql([
          { first_name: 'Arnold', gender: 'MALE' },
          { first_name: 'Jennifer', gender: 'FEMALE' },
          { first_name: 'Sylvester', gender: 'MALE' },
        ])
      })
    }
  })
}
