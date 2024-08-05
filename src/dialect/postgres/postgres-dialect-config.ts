import type { DatabaseConnection } from '../../driver/database-connection.js'
import type { AbortableOperationOptions } from '../../util/abort.js'

/**
 * Config for the PostgreSQL dialect.
 */
export interface PostgresDialectConfig {
  /**
   * A `pg` `Client` constructor, to be used for connecting to the database
   * outside of the `pool` to avoid waiting for an idle connection.
   *
   * This is useful for cancelling queries on the database side.
   *
   * Defaults to the `Pool`'s undocumented `Client` member, if it exists.
   */
  controlClient?: PostgresClientConstructor

  /**
   * https://github.com/brianc/node-postgres/tree/master/packages/pg-cursor
   *
   * ```ts
   * import { PostgresDialect } from 'kysely'
   * import { Pool } from 'pg'
   * import Cursor from 'pg-cursor'
   * // or import * as Cursor from 'pg-cursor'
   *
   * new PostgresDialect({
   *  cursor: Cursor,
   *  pool: new Pool('postgres://localhost:5432/mydb')
   * })
   * ```
   */
  cursor?: PostgresCursorConstructor

  /**
   * Called once for each created connection.
   */
  onCreateConnection?: (
    connection: DatabaseConnection,
    options?: AbortableOperationOptions,
  ) => Promise<void>

  /**
   * Called every time a connection is acquired from the pool.
   */
  onReserveConnection?: (
    connection: DatabaseConnection,
    options?: AbortableOperationOptions,
  ) => Promise<void>

  /**
   * A postgres `Pool` instance or a function that returns one.
   *
   * If a function is provided, it's called once when the first query is executed.
   *
   * Once the driver has initialized, {@link Kysely.destroy} calls `pool.end()`,
   * whether the pool is supplied directly or returned by a function. If
   * initialization hasn't started, `db.destroy()` does nothing, even if the
   * supplied pool has been used outside Kysely.
   *
   * If Kysely is not the sole consumer of the pool, or the pool's lifecycle is
   * managed elsewhere, skip `db.destroy()`. Let the application call `pool.end()`
   * once all consumers, including Kysely, have finished. No separate cleanup of
   * the `Kysely` instance is needed.
   *
   * https://node-postgres.com/apis/pool
   */
  pool:
    | PostgresPool
    | ((options?: AbortableOperationOptions) => Promise<PostgresPool>)
}

/**
 * This interface is the subset of pg driver's `Pool` class that
 * kysely needs.
 *
 * We don't use the type from `pg` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/pool
 */
export interface PostgresPool {
  // internal
  Client?: PostgresClientConstructor
  connect(): Promise<PostgresPoolClient>
  end(): Promise<void>
  // we don't care about the type of options here, for now.
  options: object
}

/**
 * This interface is the subset of pg driver's `Client` class that
 * kysely needs.
 *
 * We don't use the type from `pg` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/client
 */
export interface PostgresClient {
  connect(): Promise<PostgresClient>
  end(): void
  // internal
  processID?: number
  query<R>(queryConfig: PostgresQueryConfig): Promise<PostgresQueryResult<R>>
  query<R>(
    sql: string,
    parameters: ReadonlyArray<unknown>,
  ): Promise<PostgresQueryResult<R>>
  query<R>(cursor: PostgresCursor<R>): PostgresCursor<R>
}

/**
 * This interface is the subset of pg driver's `QueryConfig` that kysely needs.
 *
 * We don't use the type from `pg` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/client#queryconfig
 */
export interface PostgresQueryConfig {
  text: string
  values: ReadonlyArray<unknown>
  rowMode: 'array'
}

export type PostgresClientConstructor = new (options: any) => PostgresClient

/**
 * This interface is the subset of pg driver's `Client` class that
 * is returned by the `Pool` class, and that kysely needs.
 *
 * We don't use the type from `pg` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/pool#releasing-clients
 */
export interface PostgresPoolClient extends Omit<
  PostgresClient,
  'connect' | 'end'
> {
  release(destroy?: boolean): void
}

/**
 * This interface is pg driver's `Cursor` class that kysely needs.
 *
 * We don't use the type from `pg-cursor` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/cursor
 */
export interface PostgresCursor<T> {
  read(
    rowCount: number,
    cb: (err: Error | null, rows: T[], result?: PostgresQueryResult<T>) => void,
  ): void
  close(): Promise<void>
}

/**
 * This interface is pg driver's `Cursor` class constructor that kysely needs.
 *
 * We don't use the type from `pg-cursor` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/cursor#constructor
 */
export type PostgresCursorConstructor = new <T>(
  sql: string,
  parameters: unknown[],
  queryConfig?: { rowMode?: 'array' },
) => PostgresCursor<T>

/**
 * This interface is the subset of pg driver's `Result` shape that kysely needs.
 *
 * We don't use the type from `pg` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/result
 */
export interface PostgresQueryResult<R> {
  command:
    'UPDATE' | 'DELETE' | 'INSERT' | 'SELECT' | 'MERGE' | 'COMMIT' | 'ROLLBACK'
  rowCount: number
  rows: R[]
  fields: PostgresField<R>[]
  rowAsArray: boolean
}

/**
 * This interface is the subset of pg driver's `FieldDef` shape that kysely needs.
 *
 * We don't use the type from `pg` here to not have a dependency to it.
 *
 * https://node-postgres.com/apis/result#resultfields-arrayfielddef
 */
export interface PostgresField<R> {
  name: keyof R
}

export interface PostgresStream<T> {
  [Symbol.asyncIterator](): AsyncIterableIterator<T>
}
