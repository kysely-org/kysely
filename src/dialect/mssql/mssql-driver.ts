import type {
  DatabaseConnection,
  QueryResult,
} from '../../driver/database-connection.js'
import type {
  Driver,
  IsolationLevel,
  TransactionSettings,
} from '../../driver/driver.js'
import {
  freeze,
  isBigInt,
  isBoolean,
  isBuffer,
  isDate,
  isNull,
  isNumber,
  isString,
  isUndefined,
} from '../../util/object-utils.js'
import type {
  MssqlDialectConfig,
  TarnPool,
  Tedious,
  TediousColumnValue,
  TediousConnection,
  TediousRequest,
} from './mssql-dialect-config.js'
import { CompiledQuery } from '../../query-compiler/compiled-query.js'
import { extendStackTrace } from '../../util/stack-trace-utils.js'
import { randomString } from '../../util/random-string.js'
import { Deferred } from '../../util/deferred.js'

const PRIVATE_RESET_METHOD: unique symbol = Symbol()
const PRIVATE_DESTROY_METHOD: unique symbol = Symbol()
const PRIVATE_VALIDATE_METHOD: unique symbol = Symbol()
const PRIVATE_IS_DISCARDED_METHOD: unique symbol = Symbol()

export class MssqlDriver implements Driver {
  readonly #config: MssqlDialectConfig
  readonly #pool: TarnPool<MssqlConnection>

  constructor(config: MssqlDialectConfig) {
    this.#config = freeze({ ...config })

    const { tarn, tedious, validateConnections } = this.#config

    const { ISOLATION_LEVEL } = tedious

    const byName: Record<IsolationLevel, number> = freeze({
      'read committed': ISOLATION_LEVEL.READ_COMMITTED,
      'read uncommitted': ISOLATION_LEVEL.READ_UNCOMMITTED,
      'repeatable read': ISOLATION_LEVEL.REPEATABLE_READ,
      serializable: ISOLATION_LEVEL.SERIALIZABLE,
      snapshot: ISOLATION_LEVEL.SNAPSHOT,
    })

    const isolationLevels: IsolationLevels = freeze({
      byName,
      byLevel: freeze(
        Object.fromEntries(
          Object.entries(byName).map(([name, level]) => [level, name]),
        ),
      ) as never,
    })

    this.#pool = new tarn.Pool({
      ...tarn.options,
      create: async () => {
        const connection = await tedious.connectionFactory()

        return await new MssqlConnection(
          connection,
          tedious,
          isolationLevels,
        ).connect()
      },
      destroy: async (connection) => {
        await connection[PRIVATE_DESTROY_METHOD]()
      },
      // @ts-ignore `tarn` accepts a function that returns a promise here, but
      // the types are not aligned and it type errors.
      validate: (connection) =>
        connection[PRIVATE_VALIDATE_METHOD](validateConnections !== false),
    })
  }

  async init(): Promise<void> {
    // noop
  }

  async acquireConnection(): Promise<DatabaseConnection> {
    return await this.#pool.acquire().promise
  }

  async beginTransaction(
    connection: MssqlConnection,
    settings: TransactionSettings,
  ): Promise<void> {
    await connection.beginTransaction(settings)
  }

  async commitTransaction(connection: MssqlConnection): Promise<void> {
    await connection.commitTransaction()
  }

  async rollbackTransaction(connection: MssqlConnection): Promise<void> {
    await connection.rollbackTransaction()
  }

  async savepoint(
    connection: MssqlConnection,
    savepointName: string,
  ): Promise<void> {
    await connection.savepoint(savepointName)
  }

  async rollbackToSavepoint(
    connection: MssqlConnection,
    savepointName: string,
  ): Promise<void> {
    await connection.rollbackTransaction(savepointName)
  }

  async releaseConnection(connection: MssqlConnection): Promise<void> {
    if (
      this.#config.resetConnectionsOnRelease &&
      !connection[PRIVATE_IS_DISCARDED_METHOD]()
    ) {
      await connection[PRIVATE_RESET_METHOD]()
    }

    this.#pool.release(connection)
  }

  async destroy(): Promise<void> {
    await this.#pool.destroy()
  }
}

class MssqlConnection implements DatabaseConnection {
  readonly #connection: TediousConnection
  #hasSocketError: boolean
  #isolationLevelToRestore: IsolationLevel | undefined
  readonly #isolationLevels: IsolationLevels
  readonly #tedious: Tedious
  #inflightRequest: MssqlRequest<any> | undefined
  #discarded?: boolean

  constructor(
    connection: TediousConnection,
    tedious: Tedious,
    isolationLevels: IsolationLevels,
  ) {
    this.#connection = connection
    this.#hasSocketError = false
    this.#isolationLevels = isolationLevels
    this.#tedious = tedious
  }

  async beginTransaction(settings: TransactionSettings): Promise<void> {
    this.#assertNotDiscarded()

    const { isolationLevel } = settings

    const tediousIsolationLevel = isolationLevel
      ? this.#getTediousIsolationLevel(isolationLevel)
      : (this.#connection.config?.options?.isolationLevel ??
        this.#tedious.ISOLATION_LEVEL.READ_COMMITTED)

    const sessionIsolationLevel = await this.#getSessionIsolationLevel()

    await new Promise((resolve, reject) =>
      this.#connection.beginTransaction(
        (error) => {
          if (error) reject(error)
          else resolve(undefined)
        },
        isolationLevel ? randomString(8) : undefined,
        isolationLevel ? tediousIsolationLevel : undefined,
      ),
    )

    this.#isolationLevelToRestore =
      tediousIsolationLevel !== this.#tedious.ISOLATION_LEVEL.NO_CHANGE &&
      tediousIsolationLevel !==
        this.#isolationLevels.byName[sessionIsolationLevel]
        ? sessionIsolationLevel
        : undefined
  }

  async cancelQuery(): Promise<void> {
    if (!this.#inflightRequest) {
      return
    }

    return new Promise<void>((resolve) => {
      this.#inflightRequest?.request.once('requestCompleted', resolve)

      const wasCanceled = this.#connection.cancel()

      if (!wasCanceled) {
        this.#inflightRequest?.request.off('requestCompleted', resolve)
        resolve()
      }
    })
  }

  async commitTransaction(): Promise<void> {
    this.#assertNotDiscarded()

    await new Promise((resolve, reject) =>
      this.#connection.commitTransaction((error) => {
        if (error) reject(error)
        else resolve(undefined)
      }),
    )

    await this.#restoreIsolationLevel()
  }

  async connect(): Promise<this> {
    const { promise: waitForConnected, reject, resolve } = new Deferred<void>()

    this.#connection.connect((error) => {
      if (error) {
        return reject(error)
      }

      resolve()
    })

    this.#connection.on('error', (error) => {
      if (
        error instanceof Error &&
        'code' in error &&
        error.code === 'ESOCKET'
      ) {
        this.#hasSocketError = true
      }

      console.error(error)
      reject(error)
    })

    function endListener() {
      reject(
        new Error(
          'The connection ended without ever completing the connection',
        ),
      )
    }

    this.#connection.once('end', endListener)

    await waitForConnected

    this.#connection.off('end', endListener)

    return this
  }

  async executeQuery<O>(compiledQuery: CompiledQuery): Promise<QueryResult<O>> {
    this.#assertNotDiscarded()

    try {
      const { rowCount, rows } = await this.#execute(compiledQuery)

      return {
        numAffectedRows: rowCount !== undefined ? BigInt(rowCount) : undefined,
        rows,
      }
    } catch (err) {
      throw extendStackTrace(err, new Error())
    }
  }

  async rollbackTransaction(savepointName?: string): Promise<void> {
    this.#assertNotDiscarded()

    try {
      await new Promise((resolve, reject) =>
        this.#connection.rollbackTransaction((error) => {
          if (error) reject(error)
          else resolve(undefined)
        }, savepointName),
      )
    } catch (err) {
      if (!savepointName) {
        this.#discarded = true
      }

      throw err
    } finally {
      if (!savepointName && !this.#discarded) {
        await this.#restoreIsolationLevel()
      }
    }
  }

  async savepoint(savepointName: string): Promise<void> {
    this.#assertNotDiscarded()

    await new Promise((resolve, reject) =>
      this.#connection.saveTransaction((error) => {
        if (error) reject(error)
        else resolve(undefined)
      }, savepointName),
    )
  }

  async *streamQuery<O>(
    compiledQuery: CompiledQuery,
    chunkSize: number,
  ): AsyncIterableIterator<QueryResult<O>> {
    this.#assertNotDiscarded()

    this.#inflightRequest = new MssqlRequest<O>({
      compiledQuery,
      streamChunkSize: chunkSize,
      tedious: this.#tedious,
    })

    this.#connection.execSql(this.#inflightRequest.request)

    try {
      while (true) {
        const rows = await this.#inflightRequest.readChunk()

        if (rows.length === 0) {
          break
        }

        yield { rows }

        if (rows.length < chunkSize) {
          break
        }
      }
    } finally {
      await this.cancelQuery()
      this.#inflightRequest = undefined
    }
  }

  async #execute(
    compiledQuery: CompiledQuery,
    execMethod: 'execSql' | 'execSqlBatch' = 'execSql',
  ): Promise<OnDone<any>> {
    try {
      const deferred = new Deferred<OnDone<any>>()

      this.#inflightRequest = new MssqlRequest({
        compiledQuery,
        onDone: deferred,
        tedious: this.#tedious,
      })

      this.#connection[execMethod](this.#inflightRequest.request)

      return await deferred.promise
    } finally {
      this.#inflightRequest = undefined
    }
  }

  async #getSessionIsolationLevel(): Promise<IsolationLevel> {
    const {
      rows: [{ level }],
    } = await this.#execute(
      CompiledQuery.raw(
        'select transaction_isolation_level as level from sys.dm_exec_sessions where session_id = @@spid',
      ),
    )

    const isolationLevel = this.#isolationLevels.byLevel[level]

    if (!isolationLevel) {
      throw new Error(`Unknown isolation level: ${level}`)
    }

    return isolationLevel
  }

  #getTediousIsolationLevel(isolationLevel: IsolationLevel) {
    const tediousIsolationLevel = this.#isolationLevels.byName[isolationLevel]

    if (tediousIsolationLevel === undefined) {
      throw new Error(`Unknown isolation level: ${isolationLevel}`)
    }

    return tediousIsolationLevel
  }

  async #restoreIsolationLevel(): Promise<void> {
    const isolationLevel = this.#isolationLevelToRestore

    if (!isolationLevel) {
      return
    }

    this.#isolationLevelToRestore = undefined

    try {
      await this.#execute(
        CompiledQuery.raw(`set transaction isolation level ${isolationLevel}`),
        'execSqlBatch',
      )
    } catch {
      await this[PRIVATE_DESTROY_METHOD]()
    }
  }

  [PRIVATE_DESTROY_METHOD](): Promise<void> {
    if ('closed' in this.#connection && this.#connection.closed) {
      return Promise.resolve()
    }

    return new Promise<void>((resolve) => {
      this.#connection.once('end', resolve)

      this.#connection.close()
    })
  }

  async [PRIVATE_RESET_METHOD](): Promise<void> {
    this.#assertNotDiscarded()

    await new Promise<void>((resolve, reject) => {
      this.#connection.reset((error) => {
        if (error) {
          return reject(error)
        }

        resolve()
      })
    })
  }

  async [PRIVATE_VALIDATE_METHOD](query: boolean): Promise<boolean> {
    if (this.#discarded || this.#hasSocketError || this.#isConnectionClosed()) {
      return false
    }

    if (!query) {
      return true
    }

    try {
      await this.#execute(CompiledQuery.raw('select 1'))

      return true
    } catch {
      return false
    }
  }

  [PRIVATE_IS_DISCARDED_METHOD](): boolean {
    return Boolean(this.#discarded)
  }

  #assertNotDiscarded(): void {
    if (this.#discarded) {
      throw new Error('MSSQL connection has been discarded')
    }
  }

  #isConnectionClosed(): boolean {
    return 'closed' in this.#connection && Boolean(this.#connection.closed)
  }
}

interface IsolationLevels {
  byName: Readonly<Record<IsolationLevel, number>>
  byLevel: Readonly<Partial<Record<number, IsolationLevel>>>
}

interface OnDone<O> {
  rowCount: number | undefined
  rows: O[]
}

interface PlainDeferred<O> {
  reject: (reason: any) => void
  resolve: (value?: O) => void
}

class MssqlRequest<O> {
  readonly #request: TediousRequest
  readonly #rows: O[]
  readonly #streamChunkSize: number | undefined
  readonly #subscribers: Record<
    string,
    (event: 'completed' | 'chunkReady' | 'error', error?: unknown) => void
  >
  readonly #tedious: Tedious
  #rowCount: number | undefined

  constructor(props: MssqlRequestProps<O>) {
    const { compiledQuery, onDone, streamChunkSize, tedious } = props

    this.#rows = []
    this.#streamChunkSize = streamChunkSize
    this.#subscribers = {}
    this.#tedious = tedious

    if (onDone) {
      const subscriptionKey = 'onDone'

      this.#subscribers[subscriptionKey] = (event, error) => {
        if (event === 'chunkReady') {
          return
        }

        delete this.#subscribers[subscriptionKey]

        if (event === 'error') {
          return onDone.reject(error)
        }

        onDone.resolve({
          rowCount: this.#rowCount,
          rows: this.#rows,
        })
      }
    }

    this.#request = new this.#tedious.Request(
      compiledQuery.sql,
      (err, rowCount) => {
        if (err) {
          return Object.values(this.#subscribers).forEach((subscriber) =>
            subscriber(
              'error',
              err instanceof AggregateError ? err.errors : err,
            ),
          )
        }

        this.#rowCount = rowCount
      },
    )

    this.#addParametersToRequest(compiledQuery.parameters)
    this.#attachListeners()
  }

  get request(): TediousRequest {
    return this.#request
  }

  readChunk(): Promise<O[]> {
    const subscriptionKey = this.readChunk.name

    return new Promise<O[]>((resolve, reject) => {
      this.#subscribers[subscriptionKey] = (event, error) => {
        delete this.#subscribers[subscriptionKey]

        if (event === 'error') {
          return reject(error)
        }

        resolve(this.#rows.splice(0, this.#streamChunkSize))
      }

      this.#request.resume()
    })
  }

  #addParametersToRequest(parameters: readonly unknown[]): void {
    for (let i = 0; i < parameters.length; i++) {
      const parameter = parameters[i]

      this.#request.addParameter(
        String(i + 1),
        this.#getTediousDataType(parameter),
        parameter,
      )
    }
  }

  #attachListeners(): void {
    const pauseAndEmitChunkReady = this.#streamChunkSize
      ? () => {
          if (this.#streamChunkSize! <= this.#rows.length) {
            this.#request.pause()

            Object.values(this.#subscribers).forEach((subscriber) =>
              subscriber('chunkReady'),
            )
          }
        }
      : () => {}

    const rowListener = (columns: TediousColumnValue[]) => {
      const row: Record<string, unknown> = {}

      for (const column of columns) {
        row[column.metadata.colName] = column.value
      }

      this.#rows.push(row as O)

      pauseAndEmitChunkReady()
    }

    this.#request.on('row', rowListener)

    this.#request.once('requestCompleted', () => {
      Object.values(this.#subscribers).forEach((subscriber) =>
        subscriber('completed'),
      )
      this.#request.off('row', rowListener)
    })
  }

  #getTediousDataType(value: unknown): any {
    if (isNull(value) || isUndefined(value) || isString(value)) {
      return this.#tedious.TYPES.NVarChar
    }

    if (isBigInt(value) || (isNumber(value) && value % 1 === 0)) {
      if (value < -2147483648 || value > 2147483647) {
        return this.#tedious.TYPES.BigInt
      } else {
        return this.#tedious.TYPES.Int
      }
    }

    if (isNumber(value)) {
      return this.#tedious.TYPES.Float
    }

    if (isBoolean(value)) {
      return this.#tedious.TYPES.Bit
    }

    if (isDate(value)) {
      return this.#tedious.TYPES.DateTime
    }

    if (isBuffer(value)) {
      return this.#tedious.TYPES.VarBinary
    }

    return this.#tedious.TYPES.NVarChar
  }
}

interface MssqlRequestProps<O> {
  compiledQuery: CompiledQuery
  onDone?: Deferred<OnDone<O>> | PlainDeferred<OnDone<O>>
  streamChunkSize?: number
  tedious: Tedious
}
