import { setImmediate, setTimeout } from 'node:timers/promises'
import { setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { expect } from 'chai'
import { createConnection, createPool } from 'mysql2'
import { Client, Pool } from 'pg'
import {
  type AbortableOperationOptions,
  type CompiledQuery,
  type DatabaseConnection,
  DummyDriver,
  Kysely,
  MysqlDialect,
  PostgresAdapter,
  PostgresDialect,
  PostgresIntrospector,
  PostgresQueryCompiler,
  type QueryResult,
  type RawBuilder,
  sql,
} from '../../../dist/index.js'
import {
  clearDatabase,
  type Database,
  destroyTest,
  DIALECT_CONFIGS,
  DIALECTS,
  initTest,
  insertDefaultDataSet,
  PG_ERRORS,
  type TestContext,
} from './test-setup.js'

for (const dialect of DIALECTS) {
  const { sqlSpec, variant } = dialect

  describe(`${variant}: cancellation`, () => {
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

    function getLongRunningWriteQuery(
      sqlSpec: Exclude<(typeof dialect)['sqlSpec'], 'sqlite'>,
    ) {
      return (
        {
          postgres: sql`with delayed as (select pg_sleep(0.1)) insert into person (gender) select 'woah' from delayed;`,
          mysql: sql`insert into person (gender) select 'woah' from (select sleep(0.1)) as t;`,
          mssql: sql`waitfor delay '00:00:00.100'; insert into person (gender) values ('woah');`,
        } as const satisfies Record<typeof sqlSpec, RawBuilder<any>>
      )[sqlSpec]
    }

    it('should execute queries normally when not aborted', async () => {
      await expect(
        ctx.db.selectFrom('person').selectAll().executeTakeFirstOrThrow({
          signal: new AbortController().signal,
        }),
      ).to.not.be.eventually.rejected
    })

    it('should throw an abort error when aborted before query execution', async () => {
      const reason = new Error("rip d'angelo")

      await expect(
        ctx.db
          .selectFrom('person')
          .selectAll()
          .executeTakeFirstOrThrow({ signal: AbortSignal.abort(reason) }),
      )
        .to.eventually.be.rejectedWith(reason)
        .and.satisfies((error: { __kysely_timing__: string }) => {
          expect(error.__kysely_timing__).to.equal('before query execution')
          return true
        })
    })

    if (variant === 'mssql' || variant === 'mysql' || variant === 'postgres') {
      it('should throw an abort error when aborted during query execution', async () => {
        await expect(
          getLongRunningWriteQuery(sqlSpec).execute(ctx.db, {
            signal: AbortSignal.timeout(10),
          }),
        )
          .to.eventually.be.rejectedWith(DOMException)
          .and.satisfies(
            (error: DOMException & { __kysely_timing__: string }) => {
              expect(error.name).to.equal('TimeoutError')
              expect(error.__kysely_timing__).to.equal('during query execution')
              return true
            },
          )

        const deadline = Date.now() + 5_000
        let count = 0

        while (count === 0 && Date.now() < deadline) {
          await setTimeout(25)

          const result = await ctx.db
            .selectFrom('person')
            .where('gender', '=', 'woah' as never)
            .select(ctx.db.fn.countAll().as('count'))
            .executeTakeFirstOrThrow()

          count = Number(result.count)
        }

        expect(count).to.equal(1)
      })
    }

    if (variant === 'postgres' || variant === 'mysql' || variant === 'mssql') {
      it("should cancel query on database side when inflightQueryAbortStrategy is 'cancel query'", async () => {
        await expect(
          getLongRunningWriteQuery(sqlSpec).execute(ctx.db, {
            inflightQueryAbortStrategy: 'cancel query',
            signal: AbortSignal.timeout(10),
          }),
        )
          .to.eventually.be.rejectedWith(DOMException)
          .and.satisfies(
            (error: DOMException & { __kysely_timing__: string }) => {
              expect(error.name).to.equal('TimeoutError')
              expect(error.__kysely_timing__).to.equal('during query execution')
              return true
            },
          )

        await setTimeout(250)
        await expect(
          ctx.db
            .selectFrom('person')
            .where('gender', '=', 'woah' as never)
            .select(ctx.db.fn.countAll().as('count'))
            .executeTakeFirstOrThrow(),
        ).to.eventually.satisfy((result: { count: unknown }) =>
          expect(Number(result.count)).to.equal(0),
        )
      })
    }

    if (variant === 'postgres' || variant === 'mysql') {
      it("should kill session on database side when inflightQueryAbortStrategy is 'kill session'", async () => {
        await expect(
          getLongRunningWriteQuery(sqlSpec).execute(ctx.db, {
            inflightQueryAbortStrategy: 'kill session',
            signal: AbortSignal.timeout(10),
          }),
        )
          .to.eventually.be.rejectedWith(DOMException)
          .and.satisfies(
            (error: DOMException & { __kysely_timing__: string }) => {
              expect(error.name).to.equal('TimeoutError')
              expect(error.__kysely_timing__).to.equal('during query execution')
              return true
            },
          )

        await setTimeout(250)
        await expect(
          ctx.db
            .selectFrom('person')
            .where('gender', '=', 'woah' as never)
            .select(ctx.db.fn.countAll().as('count'))
            .executeTakeFirstOrThrow(),
        ).to.eventually.satisfy((result: { count: unknown }) =>
          expect(Number(result.count)).to.equal(0),
        )

        if (variant === 'postgres') {
          expect(PG_ERRORS.at(-1)?.message).to.equal(
            'Connection terminated unexpectedly',
          )
        }
      })

      it("should not cancel anything when the query finishes while the control connection is connecting and inflightQueryAbortStrategy is 'cancel query'", async () => {
        let resolveCancelQuery!: () => void
        let rejectCancelQuery!: (error: unknown) => void
        const cancelQuerySettled = new Promise<void>((resolve, reject) => {
          resolveCancelQuery = resolve
          rejectCancelQuery = reject
        })

        let resolveQuery!: () => void
        const querySettled = new Promise<void>((resolve) => {
          resolveQuery = resolve
        })

        const onCreateConnection = async (connection: DatabaseConnection) => {
          const cancelQuery = connection.cancelQuery!.bind(connection)
          const executeQuery = connection.executeQuery.bind(connection)

          connection.executeQuery = <R>(
            compiledQuery: CompiledQuery,
            options?: AbortableOperationOptions,
          ) => {
            const promise = executeQuery<R>(compiledQuery, options)

            if (compiledQuery.sql.includes('woah')) {
              promise.then(resolveQuery, resolveQuery)
            }

            return promise
          }

          connection.cancelQuery = (controlConnectionProvider) => {
            const promise = cancelQuery(controlConnectionProvider)
            promise.then(resolveCancelQuery, rejectCancelQuery)
            return promise
          }
        }

        const db = new Kysely<Database>({
          dialect:
            variant === 'postgres'
              ? new PostgresDialect({
                  controlClient: class extends Client {
                    override async connect(): Promise<Client> {
                      await querySettled
                      return super.connect()
                    }
                  },
                  onCreateConnection,
                  pool: new Pool(DIALECT_CONFIGS.postgres),
                })
              : new MysqlDialect({
                  controlConnection: (config: any) => {
                    const connection = createConnection(config)
                    const connect = connection.connect.bind(connection)
                    connection.connect = (callback) =>
                      void querySettled.then(() => connect(callback))
                    return connection
                  },
                  onCreateConnection,
                  pool: createPool(DIALECT_CONFIGS.mysql),
                }),
        })

        try {
          // warm up pool.
          await sql`select 1`.execute(db)

          await expect(
            getLongRunningWriteQuery(sqlSpec).execute(db, {
              inflightQueryAbortStrategy: 'cancel query',
              signal: AbortSignal.timeout(10),
            }),
          ).to.eventually.be.rejectedWith(DOMException)

          await cancelQuerySettled

          await expect(
            ctx.db
              .selectFrom('person')
              .where('gender', '=', 'woah' as never)
              .select(ctx.db.fn.countAll().as('count'))
              .executeTakeFirstOrThrow(),
          ).to.eventually.satisfy((result: { count: unknown }) =>
            expect(Number(result.count)).to.equal(1),
          )
        } finally {
          await db.destroy()
        }
      })
    }

    it('should throw an abort error when aborted during result transformation', async () => {
      const abortController = new AbortController()

      const reason = new Error('i like trains')

      await expect(
        ctx.db
          .selectFrom('person')
          .selectAll()
          .withPlugin({
            transformQuery: (args) => args.node,
            transformResult: async (result) => {
              abortController.abort(reason)
              return result.result
            },
          })
          .executeTakeFirstOrThrow({ signal: abortController.signal }),
      )
        .to.eventually.be.rejectedWith(reason)
        .and.satisfies((error: { __kysely_timing__: string }) => {
          expect(error.__kysely_timing__).to.equal(
            'during result transformation',
          )
          return true
        })
    })

    // pglite doesn't support streaming.
    if (variant !== 'pglite') {
      it('should stream queries normally when not aborted', async () => {
        const abortController = new AbortController()

        await expect(
          (async () => {
            for await (const _ of ctx.db
              .selectFrom('person')
              .selectAll()
              .stream({ signal: abortController.signal, chunkSize: 1 })) {
              // noop
            }
          })(),
        ).to.not.be.eventually.rejected
      })

      it('should throw an abort error when streaming is aborted before query execution', async () => {
        const reason = new Error('top of the morning!')

        await expect(
          (async () => {
            for await (const _ of ctx.db
              .selectFrom('person')
              .selectAll()
              .stream({ signal: AbortSignal.abort(reason), chunkSize: 1 })) {
              // noop
            }
          })(),
        )
          .to.eventually.be.rejectedWith(reason)
          .and.satisfies((error: { __kysely_timing__: string }) => {
            expect(error.__kysely_timing__).to.equal(
              'before connection acquisition',
            )
            return true
          })
      })

      it('should throw an abort error when streaming is aborted during query execution', async () => {
        const abortController = new AbortController()

        const reason = new Error('ani kaki metumtam')

        await expect(
          (async () => {
            for await (const _ of ctx.db
              .selectFrom('person')
              .selectAll()
              .stream({ signal: abortController.signal, chunkSize: 1 })) {
              abortController.abort(reason)
            }
          })(),
        )
          .to.eventually.be.rejectedWith(reason)
          .and.satisfies((error: { __kysely_timing__: string }) => {
            expect(error.__kysely_timing__).to.equal('during query streaming')
            return true
          })
      })

      it('should throw an abort error when streaming is aborted during result transformation', async () => {
        const abortController = new AbortController()

        const reason = new Error('spaghetti and meat balls')

        await expect(
          (async () => {
            for await (const _ of ctx.db
              .selectFrom('person')
              .selectAll()
              .withPlugin({
                transformQuery: (args) => args.node,
                transformResult: async (args) => {
                  abortController.abort(reason)
                  return args.result
                },
              })
              .stream({
                chunkSize: 1,
                signal: abortController.signal,
              })) {
              // noop
            }
          })(),
        )
          .to.eventually.be.rejectedWith(reason)
          .and.satisfies((error: { __kysely_timing__: string }) => {
            expect(error.__kysely_timing__).to.equal(
              'during result transformation',
            )
            return true
          })
      })
    }

    describe('ConnectionBuilder', () => {
      it('should execute normally when not aborted', async () => {
        await expect(
          ctx.db
            .connection()
            .execute(
              async (con) =>
                con.selectFrom('person').selectAll().executeTakeFirstOrThrow(),
              { signal: new AbortController().signal },
            ),
        ).to.not.be.eventually.rejected
      })

      it('should throw an abort error when aborted before connection acquisition', async () => {
        const reason = new Error('blazers in 5')

        await expect(
          ctx.db
            .connection()
            .execute(
              async (con) =>
                con.selectFrom('person').selectAll().executeTakeFirstOrThrow(),
              { signal: AbortSignal.abort(reason) },
            ),
        )
          .to.eventually.be.rejectedWith(reason)
          .and.satisfies((error: { __kysely_timing__: string }) => {
            expect(error.__kysely_timing__).to.equal(
              ctx.db.getExecutor().adapter.supportsMultipleConnections
                ? 'before acquireConnection:acquire'
                : 'before acquireConnection:mutex',
            )
            return true
          })
      })
    })
  })
}

describe('custom dialect: cancellation', () => {
  it('should not retain streamed rows when streaming with a signal', async () => {
    const connection: DatabaseConnection = {
      executeQuery: async () => ({ rows: [] }),
      async *streamQuery<R>(): AsyncIterableIterator<QueryResult<R>> {
        yield { rows: [{ id: 1 } as R] }
        yield { rows: [{ id: 2 } as R] }
      },
    }

    const db = new Kysely<Database>({
      dialect: {
        createAdapter: () => new PostgresAdapter(),
        createDriver: () =>
          new (class extends DummyDriver {
            override async acquireConnection() {
              return connection
            }
          })(),
        createIntrospector: (db) => new PostgresIntrospector(db),
        createQueryCompiler: () => new PostgresQueryCompiler(),
      },
    })

    const iterator = db
      .selectFrom('person')
      .selectAll()
      .stream({ signal: new AbortController().signal })

    const firstRow = new WeakRef((await iterator.next()).value)
    await iterator.next()

    await setImmediate()
    collectGarbage()

    expect(firstRow.deref()).to.be.undefined

    await iterator.return!()
    await db.destroy()
  })
})

function collectGarbage(): void {
  setFlagsFromString('--expose-gc')
  runInNewContext('gc')()
}
