import {
  clearDatabase,
  destroyTest,
  initTest,
  insertDefaultDataSet,
  type TestContext,
  testSql,
  expect,
  DIALECTS,
} from './test-setup.js'

for (const dialect of DIALECTS) {
  const { variant } = dialect

  describe(`${variant}: nullif`, () => {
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

    it('should return null when the arguments are equal', async () => {
      const query = ctx.db
        .selectFrom('person')
        .select((eb) => eb.fn.nullif('first_name', eb.val('Arnold')).as('name'))
        .orderBy('first_name')

      testSql(query, dialect, {
        postgres: {
          sql: 'select nullif("first_name", $1) as "name" from "person" order by "first_name"',
          parameters: ['Arnold'],
        },
        mysql: {
          sql: 'select nullif(`first_name`, ?) as `name` from `person` order by `first_name`',
          parameters: ['Arnold'],
        },
        mssql: {
          sql: 'select nullif("first_name", @1) as "name" from "person" order by "first_name"',
          parameters: ['Arnold'],
        },
        sqlite: {
          sql: 'select nullif("first_name", ?) as "name" from "person" order by "first_name"',
          parameters: ['Arnold'],
        },
      })

      const result = await query.execute()

      expect(result).to.eql([
        { name: null },
        { name: 'Jennifer' },
        { name: 'Sylvester' },
      ])
    })
  })
}
