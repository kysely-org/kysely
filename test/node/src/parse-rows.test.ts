import { z } from 'zod'
import { CompiledQuery, NoResultError, sql } from '../../../dist/index.js'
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

  describe(`${variant}: parse rows`, () => {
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
        .$parseRows(personSchema)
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
        .$parseRows(femaleSchema)
        .execute()
        .catch((error) => error)

      expect(error).to.be.instanceOf(AggregateError)
      expect(error.errors).to.have.length(1)
      expect(error.errors[0]).to.include('@ "gender"')
      expect(error.cause).to.have.length(1)
      expect(error.cause[0].path).to.eql(['gender'])
    })

    it('should parse the first row in executeTakeFirst', async () => {
      const person = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Jennifer')
        .$parseRows(femaleSchema)
        .executeTakeFirst()

      expect(person).to.eql({ first_name: 'Jennifer', gender: 'female' })
    })

    it('should return undefined without parsing in executeTakeFirst when there are no rows', async () => {
      const person = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Nobody')
        .$parseRows(femaleSchema)
        .executeTakeFirst()

      expect(person).to.equal(undefined)
    })

    it('should parse the first row in executeTakeFirstOrThrow', async () => {
      const person = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Arnold')
        .$parseRows(personSchema)
        .executeTakeFirstOrThrow()

      expect(person).to.eql({ first_name: 'Arnold', gender: 'MALE' })
    })

    it('should throw NoResultError in executeTakeFirstOrThrow when there are no rows', async () => {
      const error = await ctx.db
        .selectFrom('person')
        .select(['first_name', 'gender'])
        .where('first_name', '=', 'Nobody')
        .$parseRows(femaleSchema)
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
          .$parseRows(personSchema)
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
            .$parseRows(femaleSchema)
            .stream(1)) {
            persons.push(person)
          }
        })().catch((error) => error)

        expect(error).to.be.instanceOf(AggregateError)
        expect(error.message).to.include('index 0')
        expect(persons).to.eql([])
      })
    }

    it('should parse rows in raw sql execute', async () => {
      const { rows } = await sql<{ first_name: string; gender: string }>`
        select ${sql.ref('first_name')}, ${sql.ref('gender')}
        from ${sql.table('person')}
        order by ${sql.ref('first_name')}
      `
        .$parseRows(personSchema)
        .execute(ctx.db)

      expect(rows).to.eql([
        { first_name: 'Arnold', gender: 'MALE' },
        { first_name: 'Jennifer', gender: 'FEMALE' },
        { first_name: 'Sylvester', gender: 'MALE' },
      ])
    })

    it('should throw an AggregateError when a row fails parsing in raw sql execute', async () => {
      const error = await sql`
        select ${sql.ref('first_name')}, ${sql.ref('gender')}
        from ${sql.table('person')}
        where ${sql.ref('first_name')} = ${'Arnold'}
      `
        .$parseRows(femaleSchema)
        .execute(ctx.db)
        .catch((error) => error)

      expect(error).to.be.instanceOf(AggregateError)
      expect(error.errors).to.have.length(1)
      expect(error.errors[0]).to.include('@ "gender"')
      expect(error.cause).to.have.length(1)
      expect(error.cause[0].path).to.eql(['gender'])
    })

    if (variant !== 'pglite') {
      it('should parse rows in raw sql stream', async () => {
        const persons: unknown[] = []

        for await (const person of sql<{ first_name: string; gender: string }>`
          select ${sql.ref('first_name')}, ${sql.ref('gender')}
          from ${sql.table('person')}
          order by ${sql.ref('first_name')}
        `
          .$parseRows(personSchema)
          .stream(ctx.db, 1)) {
          persons.push(person)
        }

        expect(persons).to.eql([
          { first_name: 'Arnold', gender: 'MALE' },
          { first_name: 'Jennifer', gender: 'FEMALE' },
          { first_name: 'Sylvester', gender: 'MALE' },
        ])
      })
    }

    it('should parse rows of a compiled query in executeQuery', async () => {
      const { rows } = await ctx.db
        .$parseRows(personSchema)
        .executeQuery(
          ctx.db
            .selectFrom('person')
            .select(['first_name', 'gender'])
            .orderBy('first_name')
            .compile(),
        )

      expect(rows).to.eql([
        { first_name: 'Arnold', gender: 'MALE' },
        { first_name: 'Jennifer', gender: 'FEMALE' },
        { first_name: 'Sylvester', gender: 'MALE' },
      ])
    })

    it('should parse rows of a raw compiled query in executeQuery', async () => {
      const { sql: query, parameters } = sql`
        select ${sql.ref('first_name')}, ${sql.ref('gender')}
        from ${sql.table('person')}
        where ${sql.ref('first_name')} = ${'Jennifer'}
      `.compile(ctx.db)

      const { rows } = await ctx.db
        .$parseRows(femaleSchema)
        .executeQuery(CompiledQuery.raw(query, [...parameters]))

      expect(rows).to.eql([{ first_name: 'Jennifer', gender: 'female' }])
    })

    it('should throw an AggregateError when a row fails parsing in executeQuery', async () => {
      const error = await ctx.db
        .$parseRows(femaleSchema)
        .executeQuery(
          ctx.db
            .selectFrom('person')
            .select(['first_name', 'gender'])
            .where('first_name', '=', 'Arnold'),
        )
        .catch((error) => error)

      expect(error).to.be.instanceOf(AggregateError)
      expect(error.errors).to.have.length(1)
      expect(error.errors[0]).to.include('@ "gender"')
      expect(error.cause).to.have.length(1)
      expect(error.cause[0].path).to.eql(['gender'])
    })

    it('should not parse rows in executeQuery of the original instance', async () => {
      ctx.db.$parseRows(femaleSchema)

      const { rows } = await ctx.db.executeQuery(
        ctx.db
          .selectFrom('person')
          .select(['first_name', 'gender'])
          .where('first_name', '=', 'Arnold'),
      )

      expect(rows).to.eql([{ first_name: 'Arnold', gender: 'male' }])
    })

    if (sqlSpec === 'postgres' || sqlSpec === 'sqlite') {
      it('should parse returned rows', async () => {
        const persons = await ctx.db
          .deleteFrom('person')
          .where('first_name', '=', 'Jennifer')
          .returning(['first_name', 'gender'])
          .$parseRows(personSchema)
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
          .$parseRows(personSchema)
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
