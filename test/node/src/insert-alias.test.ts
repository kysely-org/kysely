import { InsertResult, type Kysely, sql } from '../../../dist/index.js'

import {
  clearDatabase,
  destroyTest,
  expect,
  initTest,
  type Person,
  type Database,
  NOT_SUPPORTED,
  DIALECTS,
  testSql,
  type TestContext,
} from './test-setup.js'

for (const dialect of DIALECTS) {
  const { sqlSpec, variant } = dialect

  describe(`${variant}: insert into with table alias`, () => {
    let ctx: TestContext

    before(async function () {
      ctx = await initTest(this, dialect)
    })

    afterEach(async () => {
      await clearDatabase(ctx)
    })

    after(async () => {
      await destroyTest(ctx)
    })

    if (sqlSpec === 'postgres' || sqlSpec === 'sqlite') {
      it('should insert one row with table alias', async () => {
        const query = ctx.db.insertInto('person as p').values({
          first_name: 'Foo',
          last_name: 'Barson',
          gender: 'other',
        })

        testSql(query, dialect, {
          postgres: {
            sql: 'insert into "person" as "p" ("first_name", "last_name", "gender") values ($1, $2, $3)',
            parameters: ['Foo', 'Barson', 'other'],
          },
          mysql: NOT_SUPPORTED,
          mssql: NOT_SUPPORTED,
          sqlite: {
            sql: 'insert into "person" as "p" ("first_name", "last_name", "gender") values (?, ?, ?)',
            parameters: ['Foo', 'Barson', 'other'],
          },
        })

        const result = await query.executeTakeFirst()

        expect(result).to.be.instanceOf(InsertResult)
        expect(result.numInsertedOrUpdatedRows).to.equal(1n)
        expect(await getNewestPerson(ctx.db)).to.eql({
          first_name: 'Foo',
          last_name: 'Barson',
        })
      })
    }

    if (sqlSpec === 'postgres') {
      it('should return aliased columns when inserting into an aliased table', async () => {
        const query = ctx.db
          .insertInto('person as p')
          .values({
            first_name: 'Foo',
            last_name: 'Barson',
            gender: 'other',
          })
          .returning(['p.id', 'p.first_name'])

        testSql(query, dialect, {
          postgres: {
            sql: 'insert into "person" as "p" ("first_name", "last_name", "gender") values ($1, $2, $3) returning "p"."id", "p"."first_name"',
            parameters: ['Foo', 'Barson', 'other'],
          },
          mysql: NOT_SUPPORTED,
          mssql: NOT_SUPPORTED,
          sqlite: NOT_SUPPORTED,
        })

        const result = await query.executeTakeFirstOrThrow()

        expect(result.id).to.be.a('number')
        expect(result.first_name).to.equal('Foo')
      })
    }

    if (sqlSpec === 'mysql' || sqlSpec === 'mssql') {
      it('should throw when inserting into an aliased table', () => {
        const query = ctx.db.insertInto('person as p').values({
          first_name: 'Foo',
          last_name: 'Barson',
          gender: 'other',
        })

        expect(() => query.compile()).to.throw(
          `${sqlSpec === 'mysql' ? 'MySQL' : 'MSSQL'} doesn't support aliasing the target table in an insert query.`,
        )
      })
    }

    async function getNewestPerson(
      db: Kysely<Database>,
    ): Promise<Pick<Person, 'first_name' | 'last_name'> | undefined> {
      return await db
        .selectFrom('person')
        .select(['first_name', 'last_name'])
        .where(
          'id',
          '=',
          db.selectFrom('person').select(sql<number>`max(id)`.as('max_id')),
        )
        .executeTakeFirst()
    }
  })
}
