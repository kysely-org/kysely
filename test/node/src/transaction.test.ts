import * as sinon from 'sinon'
import { EventEmitter } from 'node:events'
import { setImmediate } from 'node:timers/promises'
import * as Tarn from 'tarn'
import * as Tedious from 'tedious'
import {
  Connection,
  type ConnectionConfiguration,
  ISOLATION_LEVEL,
} from 'tedious'
import {
  CompiledQuery,
  MssqlDialect,
  MssqlDriver,
  MysqlDriver,
  PGliteDriver,
  PostgresDriver,
  SqliteDriver,
  Transaction,
  TRANSACTION_ACCESS_MODES,
  AbortedTransactionError,
  CommittedTransactionError,
  type DatabaseConnection,
  type Driver,
  DummyDriver,
  Kysely,
  markAsAbortedTransactionErrorOrThrow,
  markAsCommittedTransactionErrorOrThrow,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
  sql,
} from '../../../dist/index.js'
import { Deferred } from '../../../dist/util/deferred.js'

import {
  clearDatabase,
  destroyTest,
  initTest,
  type TestContext,
  expect,
  type Database,
  insertDefaultDataSet,
  DIALECTS,
  DIALECT_CONFIGS,
} from './test-setup.js'
import { DatabaseError as PostgresError } from 'pg'
import { SqliteError } from 'better-sqlite3'
import { messages as pgliteMessages } from '@electric-sql/pglite'

for (const dialect of DIALECTS) {
  const { sqlSpec, variant } = dialect

  describe(`${variant}: transaction`, () => {
    let ctx: TestContext
    const executedQueries: CompiledQuery[] = []
    const sandbox = sinon.createSandbox()
    let tediousBeginTransactionSpy: sinon.SinonSpy<
      Parameters<Connection['beginTransaction']>,
      ReturnType<Connection['beginTransaction']>
    >
    let tediousCommitTransactionSpy: sinon.SinonSpy<
      Parameters<Connection['commitTransaction']>,
      ReturnType<Connection['commitTransaction']>
    >

    before(async function () {
      ctx = await initTest(this, dialect, {
        log(event) {
          if (event.level === 'query') {
            executedQueries.push(event.query)
          }
        },
      })
    })

    beforeEach(async () => {
      await insertDefaultDataSet(ctx)
      executedQueries.length = 0
      tediousBeginTransactionSpy = sandbox.spy(
        Connection.prototype,
        'beginTransaction',
      )
      tediousCommitTransactionSpy = sandbox.spy(
        Connection.prototype,
        'commitTransaction',
      )
    })

    afterEach(async () => {
      await clearDatabase(ctx)
      sandbox.restore()
    })

    after(async () => {
      await destroyTest(ctx)
    })

    if (
      (sqlSpec === 'postgres' && variant !== 'pglite') ||
      sqlSpec === 'mysql' ||
      sqlSpec === 'mssql'
    ) {
      for (const isolationLevel of [
        'read uncommitted',
        'read committed',
        'repeatable read',
        'serializable',
        ...(sqlSpec === 'mssql' ? (['snapshot'] as const) : []),
      ] as const) {
        it(`should set the transaction isolation level as "${isolationLevel}"`, async () => {
          await ctx.db
            .transaction()
            .setIsolationLevel(isolationLevel)
            .execute(async (trx) => {
              await trx
                .insertInto('person')
                .values({
                  first_name: 'Foo',
                  last_name: 'Barson',
                  gender: 'male',
                })
                .execute()
            })

          if (sqlSpec === 'mssql') {
            expect(tediousBeginTransactionSpy.calledOnce).to.be.true
            expect(tediousBeginTransactionSpy.getCall(0).args[1]).to.not.be
              .undefined
            expect(tediousBeginTransactionSpy.getCall(0).args[2]).to.equal(
              ISOLATION_LEVEL[
                isolationLevel.replace(' ', '_').toUpperCase() as any
              ],
            )
            expect(tediousCommitTransactionSpy.calledOnce).to.be.true
          }

          expect(
            executedQueries.map((it) => ({
              sql: it.sql,
              parameters: it.parameters,
            })),
          ).to.eql(
            {
              postgres: [
                {
                  sql: `start transaction isolation level ${isolationLevel}`,
                  parameters: [],
                },
                {
                  sql: 'insert into "person" ("first_name", "last_name", "gender") values ($1, $2, $3)',
                  parameters: ['Foo', 'Barson', 'male'],
                },
                { sql: 'commit', parameters: [] },
              ],
              mysql: [
                {
                  sql: `set transaction isolation level ${isolationLevel}`,
                  parameters: [],
                },
                { sql: 'begin', parameters: [] },
                {
                  sql: 'insert into `person` (`first_name`, `last_name`, `gender`) values (?, ?, ?)',
                  parameters: ['Foo', 'Barson', 'male'],
                },
                { sql: 'commit', parameters: [] },
              ],
              mssql: [
                {
                  sql: 'insert into "person" ("first_name", "last_name", "gender") values (@1, @2, @3)',
                  parameters: ['Foo', 'Barson', 'male'],
                },
              ],
            }[sqlSpec],
          )
        })
      }
    }

    if (
      (sqlSpec === 'postgres' && variant !== 'pglite') ||
      sqlSpec === 'mysql'
    ) {
      for (const accessMode of TRANSACTION_ACCESS_MODES) {
        it(`should set the transaction access mode as "${accessMode}"`, async () => {
          await ctx.db
            .transaction()
            .setAccessMode(accessMode)
            .execute(async (trx) => {
              await trx.selectFrom('person').selectAll().execute()
            })

          expect(
            executedQueries.map((it) => ({
              sql: it.sql,
              parameters: it.parameters,
            })),
          ).to.eql(
            {
              postgres: [
                { sql: `start transaction ${accessMode}`, parameters: [] },
                { sql: 'select * from "person"', parameters: [] },
                { sql: 'commit', parameters: [] },
              ],
              mysql: [
                { sql: `set transaction ${accessMode}`, parameters: [] },
                { sql: 'begin', parameters: [] },
                { sql: 'select * from `person`', parameters: [] },
                { sql: 'commit', parameters: [] },
              ],
            }[sqlSpec],
          )
        })
      }
    }

    if (variant === 'sqlite') {
      it('should handle an automatic rollback with an uncaught statement error', async () => {
        const commitSpy = sandbox.spy(
          SqliteDriver.prototype,
          'commitTransaction',
        )
        const rollbackSpy = sandbox.spy(
          SqliteDriver.prototype,
          'rollbackTransaction',
        )
        const person = {
          id: -1000000,
          first_name: 'Foo',
          gender: 'male',
        } as const

        const error = await ctx.db
          .transaction()
          .execute(async (trx) => {
            await trx.insertInto('person').values(person).execute()
            await trx.insertInto('person').orRollback().values(person).execute()
          })
          .catch((error: unknown) => error)

        expect(error).to.be.instanceOf(SqliteError)
        expect(commitSpy.notCalled).to.be.true
        expect(rollbackSpy.notCalled).to.be.true
        expect(
          await ctx.db
            .selectFrom('person')
            .selectAll()
            .where('id', '=', person.id)
            .execute(),
        ).to.eql([])
      })

      it('should handle an automatic rollback with a caught statement error', async () => {
        const commitSpy = sandbox.spy(
          SqliteDriver.prototype,
          'commitTransaction',
        )
        const rollbackSpy = sandbox.spy(
          SqliteDriver.prototype,
          'rollbackTransaction',
        )
        const person = {
          id: -1000000,
          first_name: 'Foo',
          gender: 'male',
        } as const

        const error = await ctx.db
          .transaction()
          .execute(async (trx) => {
            await trx.insertInto('person').values(person).execute()
            await expect(
              trx.insertInto('person').orRollback().values(person).execute(),
            ).to.be.rejectedWith(SqliteError)
          })
          .catch((error: unknown) => error)

        expect(error).to.be.instanceOf(AbortedTransactionError)
        expect(commitSpy.notCalled).to.be.true
        expect(rollbackSpy.notCalled).to.be.true
        expect(
          await ctx.db
            .selectFrom('person')
            .selectAll()
            .where('id', '=', person.id)
            .execute(),
        ).to.eql([])
      })

      it('should preserve a callback error thrown after an automatic rollback', async () => {
        const rollbackSpy = sandbox.spy(
          SqliteDriver.prototype,
          'rollbackTransaction',
        )
        const callbackError = new Error('callback failed')
        let escapedTrx: Transaction<Database> | undefined
        const person = {
          id: -1000000,
          first_name: 'Foo',
          gender: 'male',
        } as const

        await expect(
          ctx.db.transaction().execute(async (trx) => {
            escapedTrx = trx
            await trx.insertInto('person').values(person).execute()
            await expect(
              trx.insertInto('person').orRollback().values(person).execute(),
            ).to.be.rejectedWith(SqliteError)

            throw callbackError
          }),
        ).to.be.rejectedWith(callbackError)

        expect(rollbackSpy.notCalled).to.be.true
        await expect(
          escapedTrx!.selectFrom('person').selectAll().execute(),
        ).to.be.rejectedWith(AbortedTransactionError)
      })

      it('should keep a single connection usable after an automatic rollback', async () => {
        const person = {
          id: -1000000,
          first_name: 'Foo',
          gender: 'male',
        } as const

        await ctx.db.connection().execute(async (conn) => {
          await expect(
            conn.transaction().execute(async (trx) => {
              await trx.insertInto('person').values(person).execute()
              await expect(
                trx.insertInto('person').orRollback().values(person).execute(),
              ).to.be.rejectedWith(SqliteError)
            }),
          ).to.be.rejectedWith(AbortedTransactionError)

          expect(
            await conn
              .selectFrom('person')
              .selectAll()
              .where('id', '=', person.id)
              .execute(),
          ).to.eql([])

          await conn.transaction().execute(async (trx) => {
            await trx.insertInto('person').values(person).execute()
          })
        })

        expect(
          await ctx.db
            .selectFrom('person')
            .select('first_name')
            .where('id', '=', person.id)
            .executeTakeFirstOrThrow(),
        ).to.eql({ first_name: 'Foo' })
      })

      it('should commit after a caught constraint violation that only rolls back the statement', async () => {
        const person = {
          id: -1000000,
          first_name: 'Foo',
          gender: 'male',
        } as const

        await ctx.db.transaction().execute(async (trx) => {
          await trx.insertInto('person').values(person).execute()
          await expect(
            trx.insertInto('person').values(person).execute(),
          ).to.be.rejectedWith(SqliteError)
          expect(
            await trx
              .selectFrom('person')
              .select('first_name')
              .where('id', '=', person.id)
              .executeTakeFirstOrThrow(),
          ).to.eql({ first_name: 'Foo' })
        })

        expect(
          await ctx.db
            .selectFrom('person')
            .select('first_name')
            .where('id', '=', person.id)
            .executeTakeFirstOrThrow(),
        ).to.eql({ first_name: 'Foo' })
      })
    }

    if (sqlSpec === 'postgres') {
      it('should reject a commit when a caught statement error aborted the transaction', async () => {
        let escapedTrx: Transaction<Database> | undefined

        await expect(
          ctx.db.transaction().execute(async (trx) => {
            escapedTrx = trx
            const person = {
              id: 1000000,
              first_name: 'Foo',
              gender: 'male',
            } as const

            await trx.insertInto('person').values(person).execute()
            await expect(
              trx.insertInto('person').values(person).execute(),
            ).to.be.rejectedWith(
              variant === 'pglite'
                ? pgliteMessages.DatabaseError
                : PostgresError,
              'duplicate key',
            )

            return 'success'
          }),
        ).to.be.rejectedWith(
          variant === 'pglite'
            ? pgliteMessages.DatabaseError
            : AbortedTransactionError,
        )

        await expect(
          escapedTrx!.selectFrom('person').selectAll().execute(),
        ).to.be.rejectedWith(AbortedTransactionError)
        expect(executedQueries.map((query) => query.sql)).to.not.include(
          'rollback',
        )

        expect(
          await ctx.db
            .selectFrom('person')
            .selectAll()
            .where('id', '=', 1000000)
            .execute(),
        ).to.eql([])
      })
    }

    if (sqlSpec === 'postgres') {
      it('should be able to start a transaction with a single connection', async () => {
        const result = await ctx.db.connection().execute((db) => {
          return db.transaction().execute((trx) => {
            return trx
              .insertInto('person')
              .values({
                first_name: 'Foo',
                last_name: 'Barson',
                gender: 'male',
              })
              .returning('first_name')
              .executeTakeFirstOrThrow()
          })
        })

        expect(result.first_name).to.equal('Foo')
      })
    }

    if (sqlSpec === 'mssql') {
      it('should restore the default isolation level after a commit', async () => {
        await ctx.db.connection().execute(async (conn) => {
          await conn
            .transaction()
            .setIsolationLevel('serializable')
            .execute(async (trx) => {
              await trx.selectFrom('person').selectAll().execute()
            })

          expect(await getIsolationLevel(conn)).to.equal(
            ISOLATION_LEVEL.READ_COMMITTED,
          )
        })
      })

      it('should restore the default isolation level after a rollback', async () => {
        const error = new Error('rollback')

        await ctx.db.connection().execute(async (conn) => {
          await expect(
            conn
              .transaction()
              .setIsolationLevel('serializable')
              .execute(async (trx) => {
                await trx.selectFrom('person').selectAll().execute()

                throw error
              }),
          ).to.be.rejectedWith(error)

          expect(await getIsolationLevel(conn)).to.equal(
            ISOLATION_LEVEL.READ_COMMITTED,
          )
        })
      })

      it('should restore the isolation level the connection had before the transaction', async () => {
        const db = createSingleConnectionDb({
          connectionIsolationLevel: ISOLATION_LEVEL.SERIALIZABLE,
        })

        try {
          await db.transaction().execute(async (trx) => {
            expect(await getIsolationLevel(trx)).to.equal(
              ISOLATION_LEVEL.READ_COMMITTED,
            )
          })

          expect(await getIsolationLevel(db)).to.equal(
            ISOLATION_LEVEL.SERIALIZABLE,
          )
        } finally {
          await db.destroy()
        }
      })

      it('should not begin a transaction when the session isolation level is unknown', async () => {
        const { execSql } = Connection.prototype

        sandbox.stub(Connection.prototype, 'execSql').callsFake(function (
          this: Connection,
          request,
        ) {
          if (
            request.sqlTextOrProcedure?.includes('transaction_isolation_level')
          ) {
            request.sqlTextOrProcedure = 'select 0 as level'
          }

          return execSql.call(this, request)
        })

        await expect(
          ctx.db
            .transaction()
            .setIsolationLevel('serializable')
            .execute(async () => {}),
        ).to.be.rejectedWith('Unknown isolation level: 0')

        expect(tediousBeginTransactionSpy.notCalled).to.be.true
      })

      it('should close a connection when restoring its isolation level fails', async () => {
        const { execSqlBatch } = Connection.prototype

        sandbox.stub(Connection.prototype, 'execSqlBatch').callsFake(function (
          this: Connection,
          request,
        ) {
          if (
            request.sqlTextOrProcedure ===
            'set transaction isolation level read committed'
          ) {
            request.sqlTextOrProcedure = "raiserror('boom', 16, 1)"
          }

          return execSqlBatch.call(this, request)
        })

        const db = createSingleConnectionDb()

        try {
          const connectionId = await getConnectionId(db)

          await db.connection().execute(async (conn) => {
            await conn
              .transaction()
              .setIsolationLevel('serializable')
              .execute(async (trx) => {
                await trx.selectFrom('person').selectAll().execute()
              })

            await expect(getIsolationLevel(conn)).to.be.rejected
          })

          expect(await getConnectionId(db)).to.not.equal(connectionId)
          expect(await getIsolationLevel(db)).to.equal(
            ISOLATION_LEVEL.READ_COMMITTED,
          )
        } finally {
          await db.destroy()
        }
      })
    }

    it('should run multiple transactions in parallel', async () => {
      const threads = Array.from({ length: 100 }).map((_, index) => ({
        id: 1000000 + index + 1,
        fails: Math.random() < 0.5,
      }))

      const results = await Promise.allSettled(
        threads.map((thread) => executeThread(thread.id, thread.fails)),
      )

      for (let i = 0; i < threads.length; ++i) {
        const [personExists, petExists] = await Promise.all([
          doesPersonExists(threads[i].id),
          doesPetExists(threads[i].id),
        ])

        if (threads[i].fails) {
          expect(personExists).to.equal(false)
          expect(petExists).to.equal(false)
          expect(results[i].status === 'rejected')
        } else {
          expect(personExists).to.equal(true)
          expect(petExists).to.equal(true)
          expect(results[i].status === 'fulfilled')
        }
      }

      async function executeThread(id: number, fails: boolean): Promise<void> {
        await ctx.db.transaction().execute(async (trx) => {
          await insertPerson(trx, id)
          await insertPet(trx, id)

          if (fails) {
            throw new Error()
          }
        })
      }
    })

    it('should retain the full stack trace', async () => {
      try {
        await ctx.db.transaction().execute(async (trx) => {
          await trx.selectFrom('person').where('id', 'in', -1).execute()
        })

        expect.fail('Expected transaction to fail')
      } catch (error) {
        if (sqlSpec === 'sqlite') {
          expect(error).to.be.instanceOf(SqliteError)
        } else if (sqlSpec === 'postgres' && variant !== 'pglite') {
          expect(error).to.be.instanceOf(PostgresError)
        }

        expect((error as Error).stack).to.include('transaction.test.js')
      }
    })

    it('should not attempt to rollback if transaction failed to begin', async () => {
      const driverProto = {
        postgres: PostgresDriver,
        mysql: MysqlDriver,
        mssql: MssqlDriver,
        sqlite: SqliteDriver,
        pglite: PGliteDriver,
      }[variant].prototype
      const beginStub = sandbox.stub(driverProto, 'beginTransaction').throws()
      const callbackSpy = sandbox.spy()
      const rollbackSpy = sandbox.spy(driverProto, 'rollbackTransaction')

      await ctx.db
        .transaction()
        .execute(async (trx) => {
          callbackSpy()
          await trx.selectFrom('person').where('id', 'in', -1).execute()
        })
        .catch(() => {})

      expect(beginStub.called, 'begin called').to.be.true
      beginStub.restore()
      expect(callbackSpy.notCalled, 'callback not called').to.be.true
      expect(rollbackSpy.notCalled, 'rollback not called').to.be.true
    })

    it('should throw an error when trying to execute a query after the transaction has been committed', async () => {
      let escapedTrx: Transaction<Database> | undefined

      await ctx.db.transaction().execute(async (trx) => {
        escapedTrx = trx

        await trx
          .insertInto('person')
          .values({
            first_name: 'Key',
            last_name: 'Selly',
            gender: 'other',
          })
          .execute()
      })

      await expect(
        escapedTrx!
          .insertInto('person')
          .values({
            first_name: 'Koi',
            last_name: 'Slee',
            gender: 'other',
          })
          .execute(),
      ).to.be.rejectedWith('Transaction is already committed')
    })

    it('should throw an error when trying to execute a query after the transaction has been rolled back', async () => {
      let escapedTrx: Transaction<Database> | undefined

      await ctx.db
        .transaction()
        .execute(async (trx) => {
          escapedTrx = trx

          await trx
            .insertInto('person')
            .values({
              first_name: 'Key',
              last_name: 'Selly',
              gender: 'other',
            })
            .execute()

          throw new Error('rollback')
        })
        .catch(() => {})

      await expect(
        escapedTrx!
          .insertInto('person')
          .values({
            first_name: 'Koi',
            last_name: 'Slee',
            gender: 'other',
          })
          .execute(),
      ).to.be.rejectedWith('Transaction is already rolled back')
    })

    async function insertPet(
      trx: Transaction<Database>,
      ownerId: number,
    ): Promise<void> {
      await trx
        .insertInto('pet')
        .values({
          name: `Pet of ${ownerId}`,
          owner_id: ownerId,
          species: 'cat',
        })
        .execute()
    }

    async function insertPerson(
      trx: Transaction<Database>,
      id: number,
    ): Promise<void> {
      const query = trx.insertInto('person').values({
        id: id,
        first_name: `Person ${id}`,
        last_name: null,
        gender: 'other',
      })

      if (sqlSpec === 'mssql') {
        const compiledQuery = query.compile()

        await trx.executeQuery(
          CompiledQuery.raw(
            `set identity_insert "person" on; ${compiledQuery.sql}; set identity_insert "person" off;`,
            [...compiledQuery.parameters],
          ),
        )
      } else {
        await query.execute()
      }
    }

    async function doesPersonExists(id: number): Promise<boolean> {
      return !!(await ctx.db
        .selectFrom('person')
        .select('id')
        .where('id', '=', id)
        .where('first_name', '=', `Person ${id}`)
        .executeTakeFirst())
    }

    async function doesPetExists(ownerId: number): Promise<boolean> {
      return !!(await ctx.db
        .selectFrom('pet')
        .select('id')
        .where('owner_id', '=', ownerId)
        .where('name', '=', `Pet of ${ownerId}`)
        .executeTakeFirst())
    }
  })
}

function createSingleConnectionDb(
  options?: ConnectionConfiguration['options'],
): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new MssqlDialect({
      tarn: { ...Tarn, options: { max: 1, min: 0 } },
      tedious: {
        ...Tedious,
        connectionFactory: () =>
          new Connection({
            ...DIALECT_CONFIGS.mssql,
            options: { ...DIALECT_CONFIGS.mssql.options, ...options },
          }),
      },
      validateConnections: false,
    }),
  })
}

async function getIsolationLevel(db: Kysely<Database>): Promise<number> {
  const { rows } = await sql<{
    level: number
  }>`select transaction_isolation_level as level from sys.dm_exec_sessions where session_id = @@spid`.execute(
    db,
  )

  return rows[0].level
}

async function getConnectionId(db: Kysely<Database>): Promise<string> {
  const { rows } = await sql<{
    id: string
  }>`select connection_id as id from sys.dm_exec_connections where session_id = @@spid`.execute(
    db,
  )

  return rows[0].id
}

describe('custom dialect: transaction', () => {
  const sandbox = sinon.createSandbox()
  let driver: Driver
  let connection: DatabaseConnection
  let db: Kysely<Database>

  beforeEach(async () => {
    driver = new DummyDriver()
    connection = await driver.acquireConnection()
    sandbox.stub(driver, 'acquireConnection').resolves(connection)
    db = new Kysely<Database>({
      dialect: {
        createAdapter: () => new PostgresAdapter(),
        createDriver: () => driver,
        createIntrospector: (db) => new PostgresIntrospector(db),
        createQueryCompiler: () => new PostgresQueryCompiler(),
      },
    })
  })

  afterEach(async () => {
    sandbox.restore()
    await db.destroy()
  })

  it('should keep a callback transaction connection reserved until its callback exits after an automatic rollback', async () => {
    const rollbackError = new AbortedTransactionError()
    sandbox.stub(connection, 'executeQuery').rejects(rollbackError)
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')
    const caught = new Deferred<void>()
    const finishCallback = new Deferred<void>()
    const transaction = expect(
      db.transaction().execute(async (trx) => {
        await expect(
          trx.selectFrom('person').selectAll().execute(),
        ).to.be.rejectedWith(rollbackError)
        caught.resolve()
        await finishCallback.promise
      }),
    ).to.be.rejectedWith(AbortedTransactionError)

    await caught.promise
    expect(releaseSpy.notCalled).to.be.true
    finishCallback.resolve()
    await transaction

    expect(commitSpy.notCalled).to.be.true
    expect(rollbackSpy.notCalled).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should not commit or roll back a callback transaction when a query reports it is already committed', async () => {
    const committedError = new CommittedTransactionError()
    sandbox.stub(connection, 'executeQuery').rejects(committedError)
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')

    await expect(
      db.transaction().execute(async (trx) => {
        await trx.selectFrom('person').selectAll().execute()
      }),
    ).to.be.rejectedWith(committedError)

    expect(commitSpy.notCalled).to.be.true
    expect(rollbackSpy.notCalled).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should fail a callback transaction that returns after a query reported it is already committed', async () => {
    sandbox
      .stub(connection, 'executeQuery')
      .rejects(new CommittedTransactionError())
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')

    await expect(
      db.transaction().execute(async (trx) => {
        await expect(
          trx.selectFrom('person').selectAll().execute(),
        ).to.be.rejectedWith(CommittedTransactionError)
      }),
    ).to.be.rejectedWith(CommittedTransactionError)

    expect(commitSpy.notCalled).to.be.true
    expect(rollbackSpy.notCalled).to.be.true
  })

  it('should not commit or roll back a callback transaction when committing reports it is already committed', async () => {
    const committedError = new CommittedTransactionError()
    sandbox.stub(driver, 'commitTransaction').rejects(committedError)
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')

    await expect(db.transaction().execute(async () => {})).to.be.rejectedWith(
      committedError,
    )

    expect(rollbackSpy.notCalled).to.be.true
  })

  it('should not roll back a callback transaction when committing rethrows a marked error', async () => {
    const committedError = new Error('there is no transaction in progress')
    markAsCommittedTransactionErrorOrThrow(committedError)
    sandbox.stub(driver, 'commitTransaction').rejects(committedError)
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')

    await expect(db.transaction().execute(async () => {})).to.be.rejectedWith(
      committedError,
    )

    expect(rollbackSpy.notCalled).to.be.true
  })

  it('should reject a callback transaction when a swallowed stream error reports an automatic rollback', async () => {
    const rollbackError = new SqliteError(
      'database or disk is full',
      'SQLITE_FULL',
    )
    markAsAbortedTransactionErrorOrThrow(rollbackError)
    sandbox.stub(connection, 'streamQuery').callsFake(async function* () {
      throw rollbackError
    })
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')

    await expect(
      db.transaction().execute(async (trx) => {
        try {
          for await (const _ of trx.selectFrom('person').selectAll().stream()) {
          }
        } catch {}
      }),
    ).to.be.rejectedWith(AbortedTransactionError)
    expect(commitSpy.notCalled).to.be.true
    expect(rollbackSpy.notCalled).to.be.true
  })

  it('should wait for an inflight query to finish before committing a callback transaction', async () => {
    const queryFinished = new Deferred<void>()
    sandbox.stub(connection, 'executeQuery').callsFake(async () => {
      await queryFinished.promise
      return { rows: [] }
    })
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')

    const transaction = db.transaction().execute(async (trx) => {
      void trx.selectFrom('person').selectAll().execute()
    })
    await setImmediate()
    expect(commitSpy.notCalled, 'commit waits for query').to.be.true
    expect(releaseSpy.notCalled, 'connection is held').to.be.true

    queryFinished.resolve()
    await transaction
    expect(commitSpy.calledOnce).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should wait for an inflight query to finish before rolling back a callback transaction', async () => {
    const queryError = new Error('query failed')
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox.stub(connection, 'executeQuery')
    executeQueryStub.onFirstCall().rejects(queryError)
    executeQueryStub.onSecondCall().callsFake(async () => {
      await queryFinished.promise
      return { rows: [] }
    })
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')

    const transaction = db
      .transaction()
      .execute(async (trx) => {
        await Promise.all([
          trx.selectFrom('person').selectAll().execute(),
          trx.selectFrom('pet').selectAll().execute(),
        ])
      })
      .catch((error: unknown) => error)
    await setImmediate()
    expect(executeQueryStub.calledTwice, 'second query is running').to.be.true
    expect(rollbackSpy.notCalled, 'rollback waits for query').to.be.true
    expect(releaseSpy.notCalled, 'connection is held').to.be.true

    queryFinished.resolve()
    expect(await transaction).to.equal(queryError)
    expect(rollbackSpy.calledOnce).to.be.true
    expect(rollbackSpy.calledAfter(executeQueryStub)).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should not roll back a callback transaction when an inflight query reports an automatic rollback', async () => {
    const queryError = new Error('query failed')
    const rollbackError = new AbortedTransactionError()
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox.stub(connection, 'executeQuery')
    executeQueryStub.onFirstCall().rejects(queryError)
    executeQueryStub.onSecondCall().callsFake(async () => {
      await queryFinished.promise
      throw rollbackError
    })
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')

    const transaction = db
      .transaction()
      .execute(async (trx) => {
        await Promise.all([
          trx.selectFrom('person').selectAll().execute(),
          trx.selectFrom('pet').selectAll().execute(),
        ])
      })
      .catch((error: unknown) => error)
    await setImmediate()

    queryFinished.resolve()
    expect(await transaction).to.equal(queryError)
    expect(rollbackSpy.notCalled).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should not commit a callback transaction when an inflight query reports an automatic rollback', async () => {
    const queryFinished = new Deferred<void>()
    sandbox.stub(connection, 'executeQuery').callsFake(async () => {
      await queryFinished.promise
      throw new AbortedTransactionError()
    })
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')
    let query: Promise<unknown> | undefined

    const transaction = db.transaction().execute(async (trx) => {
      query = trx.selectFrom('person').selectAll().execute()
    })
    await setImmediate()

    queryFinished.resolve()
    await expect(transaction).to.be.rejectedWith(AbortedTransactionError)
    await expect(query).to.be.rejectedWith(AbortedTransactionError)
    expect(commitSpy.notCalled).to.be.true
    expect(rollbackSpy.notCalled).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should run queries queued before a callback transaction returns', async () => {
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox
      .stub(connection, 'executeQuery')
      .callsFake(async () => {
        await queryFinished.promise
        return { rows: [] }
      })
    const commitSpy = sandbox.spy(driver, 'commitTransaction')

    const transaction = db.transaction().execute(async (trx) => {
      void trx.selectFrom('person').selectAll().execute()
      void trx.selectFrom('pet').selectAll().execute()
    })
    await setImmediate()

    queryFinished.resolve()
    await transaction
    expect(executeQueryStub.calledTwice).to.be.true
    expect(commitSpy.calledOnce).to.be.true
    expect(commitSpy.calledAfter(executeQueryStub)).to.be.true
  })

  it('should reject queries started after a callback transaction returns', async () => {
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox
      .stub(connection, 'executeQuery')
      .callsFake(async () => {
        await queryFinished.promise
        return { rows: [] }
      })
    const commitSpy = sandbox.spy(driver, 'commitTransaction')
    let escapedTrx: Transaction<Database> | undefined

    const transaction = db.transaction().execute(async (trx) => {
      escapedTrx = trx
      void trx.selectFrom('person').selectAll().execute()
    })
    await setImmediate()

    await expect(
      escapedTrx!.selectFrom('pet').selectAll().execute(),
    ).to.be.rejectedWith('Transaction is already committing')

    queryFinished.resolve()
    await transaction
    expect(executeQueryStub.calledOnce).to.be.true
    expect(commitSpy.calledOnce).to.be.true
  })

  it('should not run queued queries before rolling back a callback transaction', async () => {
    const queryError = new Error('query failed')
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox.stub(connection, 'executeQuery')
    executeQueryStub.onFirstCall().rejects(queryError)
    executeQueryStub.onSecondCall().callsFake(async () => {
      await queryFinished.promise
      return { rows: [] }
    })
    const rollbackSpy = sandbox.spy(driver, 'rollbackTransaction')
    let queuedQuery: Promise<unknown> | undefined

    const transaction = db
      .transaction()
      .execute(async (trx) => {
        const queries = [
          trx.selectFrom('person').selectAll().execute(),
          trx.selectFrom('pet').selectAll().execute(),
          trx.selectFrom('toy').selectAll().execute(),
        ]
        queuedQuery = queries[2].catch((error: unknown) => error)
        await Promise.all(queries)
      })
      .catch((error: unknown) => error)
    await setImmediate()

    queryFinished.resolve()
    expect(await transaction).to.equal(queryError)
    expect(await queuedQuery)
      .to.be.instanceOf(Error)
      .with.property('message', 'Transaction is already rolled back')
    expect(executeQueryStub.calledTwice).to.be.true
    expect(rollbackSpy.calledOnce).to.be.true
  })
})

describe('mssql driver: transaction', () => {
  const sandbox = sinon.createSandbox()

  afterEach(() => {
    sandbox.restore()
  })

  function createMockMssqlDb() {
    const connections: Array<{
      close: sinon.SinonStub
      rollbackTransaction: sinon.SinonStub
    }> = []

    const db = new Kysely<Database>({
      dialect: new MssqlDialect({
        tarn: {
          ...Tarn,
          options: { min: 0, max: 1 },
        },
        tedious: {
          ...Tedious,
          Request: class MockRequest extends EventEmitter {
            readonly sql: string
            readonly cb: (err: unknown, rowCount: number) => void
            constructor(
              sql: string,
              cb: (err: unknown, rowCount: number) => void,
            ) {
              super()
              this.sql = sql
              this.cb = cb
            }
            addParameter() {
              return this
            }
          } as never,
          connectionFactory: () => {
            const closeStub = sandbox.stub().callsFake(function (this: {
              emit: (ev: string) => void
            }) {
              this.emit('end')
            })
            const rollbackStub = sandbox
              .stub()
              .callsFake((cb: (err?: unknown) => void) =>
                cb(new Error('rollback failed')),
              )

            const listeners = new Map<string, Array<(...args: any[]) => void>>()
            const conn = {
              closed: false,
              on(ev: string, fn: (...args: any[]) => void) {
                const arr = listeners.get(ev) ?? []
                arr.push(fn)
                listeners.set(ev, arr)
                return this
              },
              once(ev: string, fn: (...args: any[]) => void) {
                const wrapper = (...args: any[]) => {
                  this.off(ev, wrapper)
                  fn(...args)
                }
                return this.on(ev, wrapper)
              },
              off(ev: string, fn: (...args: any[]) => void) {
                listeners.set(
                  ev,
                  (listeners.get(ev) ?? []).filter((f) => f !== fn),
                )
                return this
              },
              emit(ev: string, ...args: any[]) {
                for (const fn of [...(listeners.get(ev) ?? [])]) {
                  fn(...args)
                }
              },
              connect: (cb: (err?: unknown) => void) => cb(),
              close: closeStub,
              beginTransaction: (cb: (err?: unknown) => void) => cb(),
              commitTransaction: (cb: (err?: unknown) => void) => cb(),
              rollbackTransaction: rollbackStub,
              execSql: (
                req: EventEmitter & {
                  sql: string
                  cb: (err: unknown, rowCount: number) => void
                },
              ) => {
                queueMicrotask(() => {
                  if (req.sql.includes('sys.dm_exec_sessions')) {
                    req.emit('row', [
                      { metadata: { colName: 'level' }, value: 2 },
                    ])
                  }
                  req.cb(null, 0)
                  req.emit('requestCompleted')
                })
              },
              cancel: () => false,
              reset: (cb: (err?: unknown) => void) => cb(),
            }
            connections.push({
              close: closeStub,
              rollbackTransaction: rollbackStub,
            })
            return conn as never
          },
        },
      }),
    })

    return { db, connections }
  }

  it('should discard the connection when rollback fails in db.transaction()', async () => {
    const { db, connections } = createMockMssqlDb()

    try {
      await expect(
        db.transaction().execute(async () => {
          throw new Error('oops')
        }),
      ).to.be.rejectedWith('rollback failed')

      // Next transaction must acquire a fresh connection (old one destroyed)
      await db
        .startTransaction()
        .execute()
        .then((t) => t.commit().execute())
      expect(connections).to.have.lengthOf(2)
      expect(connections[0].close.calledOnce).to.be.true
    } finally {
      await db.destroy()
    }
  })

  it('should discard the connection when rollback fails in db.startTransaction()', async () => {
    const { db, connections } = createMockMssqlDb()

    try {
      const trx = await db.startTransaction().execute()
      await expect(trx.rollback().execute()).to.be.rejectedWith(
        'rollback failed',
      )

      await db
        .startTransaction()
        .execute()
        .then((t) => t.commit().execute())
      expect(connections).to.have.lengthOf(2)
      expect(connections[0].close.calledOnce).to.be.true
    } finally {
      await db.destroy()
    }
  })

  it('should reject follow-up queries on the same connection after rollback fails inside db.connection()', async () => {
    const { db, connections } = createMockMssqlDb()

    try {
      await db.connection().execute(async (conn) => {
        await expect(
          conn.transaction().execute(async () => {
            throw new Error('oops')
          }),
        ).to.be.rejectedWith('rollback failed')

        await expect(
          conn.selectFrom('person').selectAll().execute(),
        ).to.be.rejectedWith('MSSQL connection has been discarded')
      })

      await db
        .startTransaction()
        .execute()
        .then((t) => t.commit().execute())
      expect(connections).to.have.lengthOf(2)
      expect(connections[0].close.calledOnce).to.be.true
    } finally {
      await db.destroy()
    }
  })
})
