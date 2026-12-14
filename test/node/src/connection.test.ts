import * as sinon from 'sinon'
import { setImmediate } from 'node:timers/promises'
import {
  type DatabaseConnection,
  type Driver,
  DummyDriver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
} from '../../../dist/cjs/index.js'
import { Deferred } from '../../../dist/cjs/util/deferred.js'

import { expect, type Database } from './test-setup.js'

describe('custom dialect: connection', () => {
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

  it('should wait for an ongoing query to finish before releasing the connection', async () => {
    const queryFinished = new Deferred<void>()
    sandbox.stub(connection, 'executeQuery').callsFake(async () => {
      await queryFinished.promise
      return { rows: [] }
    })
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')
    let query: Promise<unknown> | undefined

    const execution = db.connection().execute(async (conn) => {
      query = conn.selectFrom('person').selectAll().execute()
    })
    await setImmediate()
    expect(releaseSpy.notCalled, 'connection is held').to.be.true

    queryFinished.resolve()
    await execution
    expect(await query).to.eql([])
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should wait for a stream to close before releasing the connection', async () => {
    let streamClosed = false
    sandbox.stub(connection, 'streamQuery').callsFake(async function* () {
      try {
        yield { rows: [{ id: 1 }] }
      } finally {
        streamClosed = true
      }
    })
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')
    let stream: AsyncIterableIterator<unknown> | undefined

    const execution = db.connection().execute(async (conn) => {
      stream = conn.selectFrom('person').selectAll().stream()
      await stream.next()
    })
    await setImmediate()
    expect(releaseSpy.notCalled, 'connection is held').to.be.true

    await stream!.return!()
    await execution
    expect(streamClosed).to.be.true
    expect(releaseSpy.calledOnce).to.be.true
  })

  it('should wait for an ongoing query to finish before releasing the connection after the callback fails', async () => {
    const queryError = new Error('query failed')
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox.stub(connection, 'executeQuery')
    executeQueryStub.onFirstCall().rejects(queryError)
    executeQueryStub.onSecondCall().callsFake(async () => {
      await queryFinished.promise
      return { rows: [] }
    })
    const releaseSpy = sandbox.spy(driver, 'releaseConnection')

    const execution = db
      .connection()
      .execute(async (conn) => {
        await Promise.all([
          conn.selectFrom('person').selectAll().execute(),
          conn.selectFrom('pet').selectAll().execute(),
        ])
      })
      .catch((error: unknown) => error)
    await setImmediate()
    expect(executeQueryStub.calledTwice, 'second query is running').to.be.true
    expect(releaseSpy.notCalled, 'connection is held').to.be.true

    queryFinished.resolve()
    expect(await execution).to.equal(queryError)
    expect(releaseSpy.calledOnce).to.be.true
    expect(releaseSpy.calledAfter(executeQueryStub)).to.be.true
  })

  it('should not run queued queries after the callback fails', async () => {
    const queryError = new Error('query failed')
    const queryFinished = new Deferred<void>()
    const executeQueryStub = sandbox.stub(connection, 'executeQuery')
    executeQueryStub.onFirstCall().rejects(queryError)
    executeQueryStub.onSecondCall().callsFake(async () => {
      await queryFinished.promise
      return { rows: [] }
    })
    let queuedQuery: Promise<unknown> | undefined

    const execution = db
      .connection()
      .execute(async (conn) => {
        const queries = [
          conn.selectFrom('person').selectAll().execute(),
          conn.selectFrom('pet').selectAll().execute(),
          conn.selectFrom('toy').selectAll().execute(),
        ]
        queuedQuery = queries[2].catch((error: unknown) => error)
        await Promise.all(queries)
      })
      .catch((error: unknown) => error)
    await setImmediate()

    queryFinished.resolve()
    expect(await execution).to.equal(queryError)
    expect(await queuedQuery)
      .to.be.instanceOf(Error)
      .with.property('message', 'Connection is already released')
    expect(executeQueryStub.calledTwice).to.be.true
  })

  it('should not run queries started after the connection is released', async () => {
    const executeQuerySpy = sandbox.spy(connection, 'executeQuery')
    let leaked: Kysely<Database> | undefined

    await db.connection().execute(async (conn) => {
      leaked = conn
    })

    await expect(
      leaked!.selectFrom('person').selectAll().execute(),
    ).to.be.rejectedWith('Connection is already released')
    expect(executeQuerySpy.notCalled).to.be.true
  })
})
