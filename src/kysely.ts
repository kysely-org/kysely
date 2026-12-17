import type { Dialect } from './dialect/dialect.js'
import { SchemaModule } from './schema/schema-module.js'
import { DynamicModule } from './dynamic/dynamic.js'
import { DefaultConnectionProvider } from './driver/default-connection-provider.js'
import type { QueryExecutor } from './query-executor/query-executor.js'
import { QueryCreator, type QueryCreatorProps } from './query-creator.js'
import type { KyselyPlugin } from './plugin/kysely-plugin.js'
import { DefaultQueryExecutor } from './query-executor/default-query-executor.js'
import type { DatabaseIntrospector } from './dialect/database-introspector.js'
import { freeze, isObject, isUndefined } from './util/object-utils.js'
import { RuntimeDriver } from './driver/runtime-driver.js'
import {
  AbortedTransactionError,
  CommittedTransactionError,
  isAbortedTransactionError,
  isCommittedTransactionError,
} from './driver/errors.js'
import { SingleConnectionProvider } from './driver/single-connection-provider.js'
import {
  type Driver,
  type IsolationLevel,
  type AccessMode,
  validateTransactionSettings,
} from './driver/driver.js'
import {
  createFunctionModule,
  type FunctionModule,
} from './query-builder/function-module.js'
import { Log, type LogConfig } from './util/log.js'
import type { QueryExecutorProvider } from './query-executor/query-executor-provider.js'
import type {
  DatabaseConnection,
  QueryResult,
} from './driver/database-connection.js'
import type { CompiledQuery } from './query-compiler/compiled-query.js'
import type { DeleteResult } from './query-builder/delete-result.js'
import type { InsertResult } from './query-builder/insert-result.js'
import type { UpdateResult } from './query-builder/update-result.js'
import { createQueryId, type QueryId } from './util/query-id.js'
import { type Compilable, isCompilable } from './util/compilable.js'
import { CaseBuilder } from './query-builder/case-builder.js'
import { CaseNode } from './operation-node/case-node.js'
import { parseExpression } from './parser/expression-parser.js'
import type { Expression } from './expression/expression.js'
import { WithSchemaPlugin } from './plugin/with-schema/with-schema-plugin.js'
import type { DrainOuterGeneric } from './util/type-utils.js'
import type { QueryCompiler } from './query-compiler/query-compiler.js'
import type {
  ReleaseSavepoint,
  RollbackToSavepoint,
} from './parser/savepoint-parser.js'
import {
  type ControlledConnection,
  provideControlledConnection,
} from './util/provide-controlled-connection.js'
import type { ConnectionProvider } from './driver/connection-provider.js'
import type { RootOperationNode } from './operation-node/root-operation-node.js'
import type {
  AbortableOperationOptions,
  AbortableQueryOptions,
} from './util/abort.js'

declare global {
  interface AsyncDisposable {}
  interface SymbolConstructor {
    readonly asyncDispose: unique symbol
  }
}

// @ts-ignore
Symbol.asyncDispose ??= Symbol('Symbol.asyncDispose')

/**
 * The main Kysely class.
 *
 * You should create one instance of `Kysely` per database using the {@link Kysely}
 * constructor. The dialect manages database connections and may use a shared
 * pool or database instance.
 *
 * ### Examples
 *
 * This example assumes your database has a "person" table:
 *
 * ```ts
 * import * as Sqlite from 'better-sqlite3'
 * import { type Generated, Kysely, SqliteDialect } from 'kysely'
 *
 * interface Database {
 *   person: {
 *     id: Generated<number>
 *     first_name: string
 *     last_name: string | null
 *   }
 * }
 *
 * const db = new Kysely<Database>({
 *   dialect: new SqliteDialect({
 *     database: new Sqlite(':memory:'),
 *   })
 * })
 * ```
 *
 * @typeParam DB - The database interface type. Keys of this type must be table names
 *    in the database and values must be interfaces that describe the rows in those
 *    tables. See the examples above.
 */
export class Kysely<DB>
  extends QueryCreator<DB>
  implements QueryExecutorProvider, AsyncDisposable
{
  readonly #props: KyselyProps

  constructor(args: KyselyConfig)
  constructor(args: KyselyProps)
  constructor(args: KyselyConfig | KyselyProps) {
    let superProps: QueryCreatorProps
    let props: KyselyProps

    if (isKyselyProps(args)) {
      superProps = { executor: args.executor }
      props = { ...args }
    } else {
      const dialect = args.dialect

      const driver = dialect.createDriver()
      const compiler = dialect.createQueryCompiler()
      const adapter = dialect.createAdapter()

      const log = new Log(args.log ?? [])
      const runtimeDriver = new RuntimeDriver(driver, adapter, log)

      const connectionProvider = new DefaultConnectionProvider(runtimeDriver)
      const executor = new DefaultQueryExecutor(
        compiler,
        adapter,
        connectionProvider,
        args.plugins ?? [],
      )

      superProps = { executor }
      props = {
        config: args,
        executor,
        dialect,
        driver: runtimeDriver,
      }
    }

    super(superProps)
    this.#props = freeze(props)
  }

  /**
   * Returns the {@link SchemaModule} module for building database schema.
   */
  get schema(): SchemaModule {
    return new SchemaModule(this.#props.executor)
  }

  /**
   * Returns a the {@link DynamicModule} module.
   *
   * The {@link DynamicModule} module can be used to bypass strict typing and
   * passing in dynamic values for the queries.
   */
  get dynamic(): DynamicModule<DB> {
    return new DynamicModule<DB>()
  }

  /**
   * Returns a {@link DatabaseIntrospector | database introspector}.
   */
  get introspection(): DatabaseIntrospector {
    return this.#props.dialect.createIntrospector(this.withoutPlugins())
  }

  /**
   * Creates a `case` statement/operator.
   *
   * See {@link ExpressionBuilder.case} for more information.
   */
  case(): CaseBuilder<DB, keyof DB>

  case<V>(value: Expression<V>): CaseBuilder<DB, keyof DB, V>

  case<V>(value?: Expression<V>): any {
    return new CaseBuilder({
      node: CaseNode.create(
        isUndefined(value) ? undefined : parseExpression(value),
      ),
    })
  }

  /**
   * Returns a {@link FunctionModule} that can be used to write somewhat type-safe function
   * calls.
   *
   * ```ts
   * const { count } = db.fn
   *
   * await db.selectFrom('person')
   *   .innerJoin('pet', 'pet.owner_id', 'person.id')
   *   .select([
   *     'id',
   *     count('pet.id').as('person_count'),
   *   ])
   *   .groupBy('person.id')
   *   .having(count('pet.id'), '>', 10)
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select "person"."id", count("pet"."id") as "person_count"
   * from "person"
   * inner join "pet" on "pet"."owner_id" = "person"."id"
   * group by "person"."id"
   * having count("pet"."id") > $1
   * ```
   *
   * Why "somewhat" type-safe? Because the function calls are not bound to the
   * current query context. They allow you to reference columns and tables that
   * are not in the current query. E.g. remove the `innerJoin` from the previous
   * query and TypeScript won't even complain.
   *
   * If you want to make the function calls fully type-safe, you can use the
   * {@link ExpressionBuilder.fn} getter for a query context-aware, stricter {@link FunctionModule}.
   *
   * ```ts
   * await db.selectFrom('person')
   *   .innerJoin('pet', 'pet.owner_id', 'person.id')
   *   .select((eb) => [
   *     'person.id',
   *     eb.fn.count('pet.id').as('pet_count')
   *   ])
   *   .groupBy('person.id')
   *   .having((eb) => eb.fn.count('pet.id'), '>', 10)
   *   .execute()
   * ```
   */
  get fn(): FunctionModule<DB, keyof DB> {
    return createFunctionModule()
  }

  /**
   * Creates a {@link TransactionBuilder} that can be used to run queries inside a transaction.
   *
   * The returned {@link TransactionBuilder} can be used to configure the transaction. The
   * {@link TransactionBuilder.execute} method can then be called to run the transaction.
   * {@link TransactionBuilder.execute} takes a function that is run inside the
   * transaction. If the function throws an exception,
   * 1. the exception is caught,
   * 2. the transaction is rolled back, and
   * 3. the exception is thrown again.
   * Otherwise the transaction is committed.
   *
   * Before committing, waits for the transaction's inflight and queued queries
   * to finish. Before rolling back, waits only for the query that's already
   * running, and rejects the queued ones. Once the transaction starts
   * committing or rolling back, new queries are rejected. An open stream counts
   * as an inflight query, so a stream that is neither exhausted nor closed when
   * the callback returns keeps the transaction from finishing.
   *
   * The callback function passed to the {@link TransactionBuilder.execute | execute}
   * method gets the transaction object as its only argument. The transaction is
   * of type {@link Transaction} which inherits {@link Kysely}. Any query
   * started through the transaction object is executed inside the transaction.
   *
   * To run a controlled transaction, allowing you to commit and rollback manually,
   * use {@link startTransaction} instead.
   *
   * ### Examples
   *
   * <!-- siteExample("transactions", "Simple transaction", 10) -->
   *
   * This example inserts two rows in a transaction. If an exception is thrown inside
   * the callback passed to the `execute` method,
   * 1. the exception is caught,
   * 2. the transaction is rolled back, and
   * 3. the exception is thrown again.
   * Otherwise the transaction is committed.
   *
   * ```ts
   * const catto = await db.transaction().execute(async (trx) => {
   *   const jennifer = await trx.insertInto('person')
   *     .values({
   *       first_name: 'Jennifer',
   *       last_name: 'Aniston',
   *       age: 40,
   *     })
   *     .returning('id')
   *     .executeTakeFirstOrThrow()
   *
   *   return await trx.insertInto('pet')
   *     .values({
   *       owner_id: jennifer.id,
   *       name: 'Catto',
   *       species: 'cat',
   *       is_favorite: false,
   *     })
   *     .returningAll()
   *     .executeTakeFirst()
   * })
   * ```
   *
   * Setting the isolation level:
   *
   * ```ts
   * import type { Kysely } from 'kysely'
   *
   * await db
   *   .transaction()
   *   .setIsolationLevel('serializable')
   *   .execute(async (trx) => {
   *     await doStuff(trx)
   *   })
   *
   * async function doStuff(kysely: typeof db) {
   *   // ...
   * }
   * ```
   */
  transaction(): TransactionBuilder<DB> {
    return new TransactionBuilder({ ...this.#props })
  }

  /**
   * Creates a {@link ControlledTransactionBuilder} that can be used to run queries inside a controlled transaction.
   *
   * The returned {@link ControlledTransactionBuilder} can be used to configure the transaction.
   * The {@link ControlledTransactionBuilder.execute} method can then be called
   * to start the transaction and return a {@link ControlledTransaction}.
   *
   * A {@link ControlledTransaction} allows you to commit and rollback manually,
   * execute savepoint commands. It extends {@link Transaction} which extends {@link Kysely},
   * so you can run queries inside the transaction. Once the transaction is committed,
   * or rolled back, it can't be used anymore - all queries will throw an error.
   * This is to prevent accidentally running queries outside the transaction - where
   * atomicity is not guaranteed anymore.
   *
   * ### Examples
   *
   * <!-- siteExample("transactions", "Controlled transaction", 11) -->
   *
   * A controlled transaction allows you to commit and rollback manually, execute
   * savepoint commands, and queries in general.
   *
   * In this example we start a transaction, use it to insert two rows and then commit
   * the transaction. If an error is thrown, we catch it and rollback the transaction.
   *
   * ```ts
   * const trx = await db.startTransaction().execute()
   *
   * try {
   *   const jennifer = await trx.insertInto('person')
   *     .values({
   *       first_name: 'Jennifer',
   *       last_name: 'Aniston',
   *       age: 40,
   *     })
   *     .returning('id')
   *     .executeTakeFirstOrThrow()
   *
   *   const catto = await trx.insertInto('pet')
   *     .values({
   *       owner_id: jennifer.id,
   *       name: 'Catto',
   *       species: 'cat',
   *       is_favorite: false,
   *     })
   *     .returningAll()
   *     .executeTakeFirstOrThrow()
   *
   *   await trx.commit().execute()
   *
   *   // ...
   * } catch (error) {
   *   if (!trx.isCommitted && !trx.isRolledBack) {
   *     await trx.rollback().execute()
   *   }
   * }
   * ```
   *
   * <!-- siteExample("transactions", "Controlled transaction /w savepoints", 12) -->
   *
   * A controlled transaction allows you to commit and rollback manually, execute
   * savepoint commands, and queries in general.
   *
   * In this example we start a transaction, insert a person, create a savepoint,
   * try inserting a toy and a pet, and if an error is thrown, we rollback to the
   * savepoint. Eventually we release the savepoint, insert an audit record and
   * commit the transaction. If an error is thrown, we catch it and rollback the
   * transaction.
   *
   * ```ts
   * const trx = await db.startTransaction().execute()
   *
   * try {
   *   const jennifer = await trx
   *     .insertInto('person')
   *     .values({
   *       first_name: 'Jennifer',
   *       last_name: 'Aniston',
   *       age: 40,
   *     })
   *     .returning('id')
   *     .executeTakeFirstOrThrow()
   *
   *   const trxAfterJennifer = await trx.savepoint('after_jennifer').execute()
   *
   *   try {
   *     const catto = await trxAfterJennifer
   *       .insertInto('pet')
   *       .values({
   *         owner_id: jennifer.id,
   *         name: 'Catto',
   *         species: 'cat',
   *       })
   *       .returning('id')
   *       .executeTakeFirstOrThrow()
   *
   *     await trxAfterJennifer
   *       .insertInto('toy')
   *       .values({ name: 'Bone', price: 1.99, pet_id: catto.id })
   *       .execute()
   *   } catch (error) {
   *     await trxAfterJennifer.rollbackToSavepoint('after_jennifer').execute()
   *   }
   *
   *   await trxAfterJennifer.releaseSavepoint('after_jennifer').execute()
   *
   *   await trx.insertInto('audit').values({ action: 'added Jennifer' }).execute()
   *
   *   await trx.commit().execute()
   * } catch (error) {
   *   if (!trx.isCommitted && !trx.isRolledBack) {
   *     await trx.rollback().execute()
   *   }
   * }
   * ```
   */
  startTransaction(): ControlledTransactionBuilder<DB> {
    return new ControlledTransactionBuilder({ ...this.#props })
  }

  /**
   * Provides a kysely instance bound to a single database connection.
   *
   * Before releasing the connection, waits for the callback's ongoing queries
   * to finish. Streams must be exhausted or closed, and controlled transactions
   * committed or rolled back, before the callback returns. When consuming a
   * stream with `for await`, exit the loop before returning.
   *
   * Queries started through the provided kysely instance after the callback
   * settles are rejected.
   *
   * ### Examples
   *
   * ```ts
   * await db
   *   .connection()
   *   .execute(async (db) => {
   *     // `db` is an instance of `Kysely` that's bound to a single
   *     // database connection. All queries executed through `db` use
   *     // the same connection.
   *     await doStuff(db)
   *   })
   *
   * async function doStuff(kysely: typeof db) {
   *   // ...
   * }
   * ```
   */
  connection(): ConnectionBuilder<DB> {
    return new ConnectionBuilder({ ...this.#props })
  }

  /**
   * Returns a copy of this Kysely instance with the given plugin installed.
   */
  override withPlugin(plugin: KyselyPlugin): Kysely<DB> {
    return new Kysely({
      ...this.#props,
      executor: this.#props.executor.withPlugin(plugin),
    })
  }

  /**
   * Returns a copy of this Kysely instance without any plugins.
   */
  override withoutPlugins(): Kysely<DB> {
    return new Kysely({
      ...this.#props,
      executor: this.#props.executor.withoutPlugins(),
    })
  }

  /**
   * @override
   */
  override withSchema(schema: string): Kysely<DB> {
    return new Kysely({
      ...this.#props,
      executor: this.#props.executor.withPluginAtFront(
        new WithSchemaPlugin(schema),
      ),
    })
  }

  /**
   * Returns a copy of this Kysely instance with tables added to its
   * database type.
   *
   * This method only modifies the types and doesn't affect any of the
   * executed queries in any way.
   *
   * ### Examples
   *
   * The following example adds and uses a temporary table:
   *
   * ```ts
   * await db.schema
   *   .createTable('temp_table')
   *   .temporary()
   *   .addColumn('some_column', 'integer')
   *   .execute()
   *
   * const tempDb = db.$extendTables<{
   *   temp_table: {
   *     some_column: number
   *   }
   * }>()
   *
   * await tempDb
   *   .insertInto('temp_table')
   *   .values({ some_column: 100 })
   *   .execute()
   * ```
   */
  $extendTables<T extends Record<string, Record<string, any>>>(): Kysely<
    DrainOuterGeneric<DB & T>
  > {
    return new Kysely({ ...this.#props })
  }

  /**
   * Returns a copy of this Kysely instance without the given tables (provided as
   * a union type of table names).
   *
   * This method only modifies the types and doesn't affect any of the executed
   * queries in any way.
   *
   * See also {@link $pickTables} and {@link $extendTables}.
   *
   * ### Examples
   *
   * The following example omits tables not used in the downstream query. This
   * can help with compile-time performance as downstream checks and calculations
   * work against a smaller scope of the database - less tables and columns.
   *
   * Don't optimize prematurely! Build your queries first, measure later. If you
   * realize the query has a noticeable impact on compilation - try the helper.
   *
   * ```ts
   * const results = await db
   *   .$omitTables<'toy'>()
   *   .selectFrom('person')
   *   .innerJoin('pet', 'pet.owner_id', 'person.id')
   *   .selectAll()
   *   .execute()
   * ```
   *
   * The query is arguably less readable now, and changing it is less obvious -
   * e.g. adding another table.
   */
  $omitTables<T extends keyof DB>(): Kysely<
    DB extends object ? Omit<DB, T> : DB
  > {
    return new Kysely({ ...this.#props })
  }

  /**
   * Returns a copy of this Kysely instance with just the given tables (provided as
   * a union type of table names).
   *
   * This method only modifies the types and doesn't affect any of the executed
   * queries in any way.
   *
   * See also {@link $omitTables} and {@link $extendTables}.
   *
   * ### Examples
   *
   * The following example picks the tables used in the downstream query. This
   * can help with compile-time performance as downstream checks and calculations
   * work against a smaller scope of the database - less tables and columns.
   *
   * Don't optimize prematurely! Build your queries first, measure later. If you
   * realize the query has a noticeable impact on compilation - try the helper.
   *
   * ```ts
   * const results = await db
   *   .$pickTables<'person' | 'pet'>()
   *   .selectFrom('person')
   *   .innerJoin('pet', 'pet.owner_id', 'person.id')
   *   .selectAll()
   *   .execute()
   * ```
   *
   * The query is arguably less readable now, and changing it is less obvious -
   * e.g. adding another table.
   */
  $pickTables<T extends keyof DB>(): Kysely<
    DB extends object ? Pick<DB, T> : DB
  > {
    return new Kysely({ ...this.#props })
  }

  /**
   * @deprecated use {@link $extendTables} instead.
   */
  // TODO: remove in 0.30
  withTables<T extends Record<string, Record<string, any>>>(): Kysely<
    DrainOuterGeneric<DB & T>
  > {
    return this.$extendTables()
  }

  /**
   * Releases all resources and disconnects from the database.
   *
   * Call this when you are done using the `Kysely` instance and Kysely is
   * responsible for closing its connections, pool, or database instance.
   *
   * If the pool or database instance is shared with other consumers or its
   * lifecycle is managed elsewhere, skip this call. Let the application close it
   * once all consumers, including Kysely, have finished. No separate cleanup of
   * the `Kysely` instance is needed.
   *
   * The driver is initialized lazily. If initialization hasn't started, this
   * method does nothing.
   */
  async destroy(): Promise<void> {
    await this.#props.driver.destroy()
  }

  /**
   * Returns true if this `Kysely` instance is a transaction.
   *
   * You can also use `db instanceof Transaction`.
   */
  get isTransaction(): boolean {
    return false
  }

  /**
   * @internal
   * @private
   */
  getExecutor(): QueryExecutor {
    return this.#props.executor
  }

  /**
   * Executes a given compiled query or query builder.
   *
   * Returns a {@link QueryResult} containing `rows` and any metadata provided
   * by the dialect, such as `numAffectedRows` or `insertId`.
   * Unlike a query builder's `execute`, this method doesn't wrap write metadata
   * in an {@link InsertResult}, {@link UpdateResult} or {@link DeleteResult}.
   * Without `returning` or `output`, a write normally has an empty `rows` array.
   *
   * ### Examples
   *
   * ```ts
   * const query = db
   *   .selectFrom('person')
   *   .select(['id', 'first_name'])
   *   .where('id', '=', 123)
   *   .compile()
   *
   * const { rows } = await db.executeQuery(query)
   * console.log(rows[0]?.first_name)
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select "id", "first_name"
   * from "person"
   * where "id" = $1
   * ```
   *
   * Read metadata from a write query:
   *
   * ```ts
   * const query = db
   *   .updateTable('person')
   *   .set({ first_name: 'Jennifer' })
   *   .where('id', '=', 123)
   *   .compile()
   *
   * const { numAffectedRows } = await db.executeQuery(query)
   * console.log(numAffectedRows)
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * update "person"
   * set "first_name" = $1
   * where "id" = $2
   * ```
   *
   * See {@link https://github.com/kysely-org/kysely/blob/master/site/docs/recipes/0004-splitting-query-building-and-execution.md#execute-compiled-queries splitting build, compile and execute code recipe} for more information.
   */
  async executeQuery<R>(
    query: CompiledQuery<R> | Compilable<R>,
    options?: AbortableQueryOptions,
  ): Promise<QueryResult<R>> {
    const compiledQuery = isCompilable(query) ? query.compile() : query

    return await this.#props.executor.executeQuery<R>(compiledQuery, options)
  }

  async [Symbol.asyncDispose]() {
    await this.destroy()
  }
}

export class Transaction<DB> extends Kysely<DB> {
  readonly #props: KyselyProps

  constructor(props: KyselyProps) {
    super(props)
    this.#props = props
  }

  // The return type is `true` instead of `boolean` to make Kysely<DB>
  // unassignable to Transaction<DB> while allowing assignment the
  // other way around.
  override get isTransaction(): true {
    return true
  }

  /**
   * @deprecated calling the transaction method for a Transaction is not supported
   */
  override transaction(): never {
    throw new Error(
      'calling the transaction method for a Transaction is not supported',
    )
  }

  /**
   * @deprecated calling the controlled transaction method for a Transaction is not supported
   */
  override startTransaction(): never {
    throw new Error(
      'calling the controlled transaction method for a Transaction is not supported',
    )
  }

  /**
   * @deprecated calling the connection method for a Transaction is not supported
   */
  override connection(): never {
    throw new Error(
      'calling the connection method for a Transaction is not supported',
    )
  }

  /**
   * @deprecated calling the destroy method for a Transaction is not supported
   */
  override destroy(): never {
    throw new Error(
      'calling the destroy method for a Transaction is not supported',
    )
  }

  /**
   * Similar to {@link Kysely.withPlugin} but returns the transaction.
   */
  override withPlugin(plugin: KyselyPlugin): Transaction<DB> {
    return new Transaction({
      ...this.#props,
      executor: this.#props.executor.withPlugin(plugin),
    })
  }

  /**
   * Similar to {@link Kysely.withoutPlugins} but returns the transaction.
   */
  override withoutPlugins(): Transaction<DB> {
    return new Transaction({
      ...this.#props,
      executor: this.#props.executor.withoutPlugins(),
    })
  }

  /**
   * Similar to {@link Kysely.withSchema} but returns the transaction.
   */
  override withSchema(schema: string): Transaction<DB> {
    return new Transaction({
      ...this.#props,
      executor: this.#props.executor.withPluginAtFront(
        new WithSchemaPlugin(schema),
      ),
    })
  }

  /**
   * Similar to {@link Kysely.withTables} but returns the transaction.
   *
   * @deprecated use {@link $extendTables} instead.
   */
  // Base return overloads allow assignment to parent classes with fewer tables.
  // Keep the transaction overload first for calls and last for ReturnType.
  override withTables<
    T extends Record<string, Record<string, any>>,
  >(): Transaction<DrainOuterGeneric<DB & T>>

  override withTables<T extends Record<string, Record<string, any>>>(): Kysely<
    DrainOuterGeneric<DB & T>
  >

  override withTables<
    T extends Record<string, Record<string, any>>,
  >(): Transaction<DrainOuterGeneric<DB & T>>

  override withTables<
    T extends Record<string, Record<string, any>>,
  >(): Transaction<DrainOuterGeneric<DB & T>> {
    return new Transaction({ ...this.#props })
  }

  /**
   * Similar to {@link Kysely.$extendTables} but returns the transaction.
   */
  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): Transaction<DrainOuterGeneric<DB & T>>

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): Kysely<DrainOuterGeneric<DB & T>>

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): Transaction<DrainOuterGeneric<DB & T>>

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): Transaction<DrainOuterGeneric<DB & T>> {
    return new Transaction({ ...this.#props })
  }

  /**
   * Similar to {@link Kysely.$omitTables} but returns the transaction.
   */
  override $omitTables<T extends keyof DB>(): Transaction<
    DB extends object ? Omit<DB, T> : DB
  >

  override $omitTables<T extends keyof DB>(): Kysely<
    DB extends object ? Omit<DB, T> : DB
  >

  override $omitTables<T extends keyof DB>(): Transaction<
    DB extends object ? Omit<DB, T> : DB
  >

  override $omitTables<T extends keyof DB>(): Transaction<
    DB extends object ? Omit<DB, T> : DB
  > {
    return new Transaction({ ...this.#props })
  }

  /**
   * Similar to {@link Kysely.$pickTables} but returns the transaction.
   */
  override $pickTables<T extends keyof DB>(): Transaction<
    DB extends object ? Pick<DB, T> : DB
  >

  override $pickTables<T extends keyof DB>(): Kysely<
    DB extends object ? Pick<DB, T> : DB
  >

  override $pickTables<T extends keyof DB>(): Transaction<
    DB extends object ? Pick<DB, T> : DB
  >

  override $pickTables<T extends keyof DB>(): Transaction<
    DB extends object ? Pick<DB, T> : DB
  > {
    return new Transaction({ ...this.#props })
  }
}

export interface KyselyProps {
  readonly config: KyselyConfig
  readonly driver: Driver
  readonly executor: QueryExecutor
  readonly dialect: Dialect
}

export function isKyselyProps(obj: unknown): obj is KyselyProps {
  return (
    isObject(obj) &&
    isObject(obj.config) &&
    isObject(obj.driver) &&
    isObject(obj.executor) &&
    isObject(obj.dialect)
  )
}

export interface KyselyConfig {
  readonly dialect: Dialect
  readonly plugins?: KyselyPlugin[]

  /**
   * A list of log levels to log or a custom logger function.
   *
   * Currently there's only two levels: `query` and `error`.
   * This will be expanded based on user feedback later.
   *
   * ### Examples
   *
   * Setting up built-in logging for preferred log levels:
   *
   * ```ts
   * import * as Sqlite from 'better-sqlite3'
   * import { Kysely, SqliteDialect } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const db = new Kysely<Database>({
   *   dialect: new SqliteDialect({
   *     database: new Sqlite(':memory:'),
   *   }),
   *   log: ['query', 'error']
   * })
   * ```
   *
   * Setting up custom logging:
   *
   * ```ts
   * import * as Sqlite from 'better-sqlite3'
   * import { Kysely, SqliteDialect } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const db = new Kysely<Database>({
   *   dialect: new SqliteDialect({
   *     database: new Sqlite(':memory:'),
   *   }),
   *   log(event): void {
   *     if (event.level === 'query') {
   *       console.log(event.query.sql)
   *       console.log(event.query.parameters)
   *     }
   *   }
   * })
   * ```
   */
  readonly log?: LogConfig
}

export class ConnectionBuilder<DB> {
  readonly #props: ConnectionBuilderProps

  constructor(props: ConnectionBuilderProps) {
    this.#props = freeze(props)
  }

  async execute<T>(
    callback: (db: Kysely<DB>) => Promise<T>,
    options?: AbortableOperationOptions,
  ): Promise<T> {
    return this.#props.executor.provideConnection(
      async (connection) => {
        const connectionState: ConnectionState = { status: 'active' }
        const connectionProvider = new SingleConnectionProvider(connection)

        const executor = this.#props.executor.withConnectionProvider({
          provideConnection: (consumer) => {
            assertNotReleased(connectionState)

            return connectionProvider.provideConnection(async (connection) => {
              assertNotReleased(connectionState)

              return await consumer(connection)
            })
          },
        })

        const db = new Kysely<DB>({ ...this.#props, executor })

        try {
          const result = await callback(db)

          await executor.provideConnection(async () => {
            connectionState.status = 'released'
          })

          return result
        } catch (error) {
          connectionState.status = 'releasing'

          await connectionProvider.provideConnection(async () => {
            connectionState.status = 'released'
          })

          throw error
        }
      },
      freeze({ signal: options?.signal }),
    )
  }
}

interface ConnectionBuilderProps extends KyselyProps {}

interface ConnectionState {
  status: 'active' | 'releasing' | 'released'
}

function assertNotReleased(connectionState: ConnectionState): void {
  if (connectionState.status !== 'active') {
    throw new Error('Connection is already released')
  }
}

export class TransactionBuilder<DB> {
  readonly #props: TransactionBuilderProps

  constructor(props: TransactionBuilderProps) {
    this.#props = freeze(props)
  }

  setAccessMode(accessMode: AccessMode): TransactionBuilder<DB> {
    return new TransactionBuilder({
      ...this.#props,
      accessMode,
    })
  }

  setIsolationLevel(isolationLevel: IsolationLevel): TransactionBuilder<DB> {
    return new TransactionBuilder({
      ...this.#props,
      isolationLevel,
    })
  }

  async execute<T>(callback: (trx: Transaction<DB>) => Promise<T>): Promise<T> {
    const { isolationLevel, accessMode, ...kyselyProps } = this.#props
    const settings = { isolationLevel, accessMode }

    validateTransactionSettings(settings)

    return this.#props.executor.provideConnection(async (connection) => {
      const transactionState: ControlledTransactionState = {
        status: 'active',
      }

      const connectionProvider = new SingleConnectionProvider(connection)

      const executor = new NotCommittedOrRolledBackAssertingExecutor(
        this.#props.executor.withConnectionProvider(connectionProvider),
        transactionState,
      )

      const transaction = new Transaction<DB>({ ...kyselyProps, executor })

      let transactionBegun = false
      try {
        await this.#props.driver.beginTransaction(connection, settings)
        transactionBegun = true

        const result = await callback(transaction)

        if (transactionState.status === 'aborted') {
          throw new AbortedTransactionError()
        }

        if (transactionState.status === 'committed') {
          throw new CommittedTransactionError()
        }

        transactionState.status = 'committing'

        await connectionProvider.provideConnection(async (connection) => {
          if (transactionState.status !== 'committing') {
            assertNotCommittedOrRolledBack(transactionState)
          }

          await this.#props.driver.commitTransaction(connection)
          transactionState.status = 'committed'
        })

        return result
      } catch (error) {
        endTransactionOnError(transactionState, error)

        if (
          transactionBegun &&
          (transactionState.status === 'active' ||
            transactionState.status === 'committing')
        ) {
          transactionState.status = 'rolling back'

          await connectionProvider.provideConnection(async (connection) => {
            if (transactionState.status === 'rolling back') {
              await this.#props.driver.rollbackTransaction(connection)
              transactionState.status = 'rolled back'
            }
          })
        }

        throw error
      }
    })
  }
}

interface TransactionBuilderProps extends KyselyProps {
  readonly accessMode?: AccessMode
  readonly isolationLevel?: IsolationLevel
}

export class ControlledTransactionBuilder<DB> {
  readonly #props: TransactionBuilderProps

  constructor(props: TransactionBuilderProps) {
    this.#props = freeze(props)
  }

  setAccessMode(accessMode: AccessMode): ControlledTransactionBuilder<DB> {
    return new ControlledTransactionBuilder({
      ...this.#props,
      accessMode,
    })
  }

  setIsolationLevel(
    isolationLevel: IsolationLevel,
  ): ControlledTransactionBuilder<DB> {
    return new ControlledTransactionBuilder({
      ...this.#props,
      isolationLevel,
    })
  }

  async execute(): Promise<ControlledTransaction<DB>> {
    const { isolationLevel, accessMode, ...props } = this.#props
    const settings = { isolationLevel, accessMode }

    validateTransactionSettings(settings)

    const connection = await provideControlledConnection(this.#props.executor)

    try {
      await this.#props.driver.beginTransaction(connection.connection, settings)
    } catch (error) {
      connection.release()
      throw error
    }

    return new ControlledTransaction({
      ...props,
      connection,
      transactionState: {
        status: 'active',
        release: connection.release,
      },
      executor: this.#props.executor.withConnectionProvider(
        new SingleConnectionProvider(connection.connection),
      ),
    })
  }
}

export class ControlledTransaction<
  DB,
  S extends string[] = [],
> extends Transaction<DB> {
  readonly #props: ControlledTransactionProps
  readonly #compileQuery: QueryCompiler['compileQuery']
  readonly #connectionProvider: ConnectionProvider

  constructor(props: ControlledTransactionProps) {
    props = {
      ...props,
      executor: new NotCommittedOrRolledBackAssertingExecutor(
        props.executor,
        props.transactionState,
      ),
    }
    const { connection, transactionState, ...transactionProps } = props
    super(transactionProps)

    this.#props = freeze(props)
    this.#connectionProvider = NotCommittedOrRolledBackAssertingExecutor[
      PRIVATE_EXECUTOR_GETTER
    ](props.executor)

    const queryId = createQueryId()
    this.#compileQuery = (node) => props.executor.compileQuery(node, queryId)
  }

  /**
   * Whether the transaction is known to be committed.
   *
   * Can be `false` together with {@link isRolledBack} even after calling
   * {@link rollback}.
   */
  get isCommitted(): boolean {
    return this.#props.transactionState.status === 'committed'
  }

  /**
   * Whether the transaction is known to be rolled back.
   *
   * Can be `false` together with {@link isCommitted} even after calling
   * {@link rollback}.
   */
  get isRolledBack(): boolean {
    return (
      this.#props.transactionState.status === 'rolled back' ||
      this.#props.transactionState.status === 'aborted'
    )
  }

  /**
   * Commits the transaction.
   *
   * If the database rolls back instead of committing, marks the transaction
   * as aborted, releases the connection and throws the database error, or
   * {@link AbortedTransactionError} if the database did not report an error.
   *
   * If the driver reports that the transaction is already committed (e.g. by
   * another library sharing the connection), marks the transaction as
   * committed, releases the connection and throws the error, so
   * {@link isCommitted} is `true` even though this command failed.
   *
   * If committing fails in any other way, the transaction is in an unknown
   * state: it might still be open, or the database might have ended it. Every
   * action except {@link rollback} is rejected, so it can only be rolled back.
   *
   * Waits for inflight and queued queries to finish. Queries started after
   * this command are rejected. Streams must be exhausted or closed before
   * awaiting this command. When consuming a stream with `for await`, exit the
   * loop before committing.
   *
   * See {@link rollback}.
   *
   * ### Examples
   *
   * ```ts
   * import type { Kysely } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const trx = await db.startTransaction().execute()
   *
   * try {
   *   await doSomething(trx)
   *
   *   await trx.commit().execute()
   * } catch (error) {
   *   if (!trx.isCommitted && !trx.isRolledBack) {
   *     await trx.rollback().execute()
   *   }
   * }
   *
   * async function doSomething(kysely: Kysely<Database>) {}
   * ```
   */
  commit(): Command<void> {
    return new Command(async (): Promise<void> => {
      const { transactionState } = this.#props

      assertNotCommittedOrRolledBack(transactionState)

      transactionState.status = 'committing'

      await this.#connectionProvider.provideConnection(async (connection) => {
        if (transactionState.status !== 'committing') {
          assertNotCommittedOrRolledBack(transactionState)
        }

        try {
          await this.#props.driver.commitTransaction(connection)
          transactionState.status = 'committed'
        } catch (error) {
          endTransactionOnError(transactionState, error)

          if (transactionState.status === 'committing') {
            transactionState.status = 'unknown'
          }

          throw error
        }

        this.#props.connection.release()
      })
    })
  }

  /**
   * Rolls back the transaction.
   *
   * Throws {@link AbortedTransactionError} if a query or commit already reported
   * that the database rolled back the transaction. The connection is already
   * released in that case, and {@link isRolledBack} is `true`.
   *
   * Throws {@link CommittedTransactionError} if the transaction is already
   * committed, including when a query or commit reported it. The connection is
   * already released in that case, and {@link isCommitted} is `true`.
   *
   * The connection is released even if the rollback fails, so the transaction
   * cannot be used afterwards in either case.
   *
   * If the rollback fails, the transaction is in an unknown state and every
   * action is rejected, another rollback included. In that case, or if an earlier
   * {@link commit} left the transaction in an unknown state, both
   * {@link isCommitted} and {@link isRolledBack} are `false`.
   *
   * Waits for the query that's already running to finish. Queries waiting for
   * the connection, and queries started after this command, are rejected.
   * Streams must be exhausted or closed before awaiting this command. When
   * consuming a stream with `for await`, exit the loop before rolling back.
   *
   * See {@link commit} and {@link rollbackToSavepoint}.
   *
   * ### Examples
   *
   * ```ts
   * import type { Kysely } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const trx = await db.startTransaction().execute()
   *
   * try {
   *   await doSomething(trx)
   *
   *   await trx.commit().execute()
   * } catch (error) {
   *   if (!trx.isCommitted && !trx.isRolledBack) {
   *     await trx.rollback().execute()
   *   }
   * }
   *
   * async function doSomething(kysely: Kysely<Database>) {}
   * ```
   */
  rollback(): Command<void> {
    return new Command(async (): Promise<void> => {
      const { transactionState } = this.#props

      const isUnknown = isUnknownAndNotReleased(transactionState)

      if (!isUnknown) {
        assertNotCommittedOrRolledBack(transactionState)
      }

      transactionState.status = 'rolling back'

      await this.#connectionProvider.provideConnection(async (connection) => {
        if (transactionState.status !== 'rolling back') {
          assertNotCommittedOrRolledBack(transactionState)
        }

        // A failed rollback can't be meaningfully retried (e.g. dead connection).
        try {
          await this.#props.driver.rollbackTransaction(connection)
          transactionState.status = isUnknown ? 'ended' : 'rolled back'
        } catch (error) {
          endTransactionOnError(transactionState, error)

          if (transactionState.status === 'rolling back') {
            transactionState.status = 'unknown'
          }

          throw error
        } finally {
          transactionState.isReleased = true
          this.#props.connection.release()
        }
      })
    })
  }

  /**
   * Creates a savepoint with a given name.
   *
   * Waits for ongoing queries to finish. Streams must be exhausted or closed
   * before awaiting this command. When consuming a stream with `for await`,
   * exit the loop before creating a savepoint.
   *
   * See {@link rollbackToSavepoint} and {@link releaseSavepoint}.
   *
   * For a type-safe experience, you should use the returned instance from now on.
   *
   * ### Examples
   *
   * ```ts
   * import type { Kysely } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const trx = await db.startTransaction().execute()
   *
   * await insertJennifer(trx)
   *
   * const trxAfterJennifer = await trx.savepoint('after_jennifer').execute()
   *
   * try {
   *   await doSomething(trxAfterJennifer)
   * } catch (error) {
   *   await trxAfterJennifer.rollbackToSavepoint('after_jennifer').execute()
   * }
   *
   * async function insertJennifer(kysely: Kysely<Database>) {}
   * async function doSomething(kysely: Kysely<Database>) {}
   * ```
   */
  savepoint<SN extends string>(
    savepointName: SN extends S ? never : SN,
  ): Command<ControlledTransaction<DB, [...S, SN]>> {
    return new Command(
      async (): Promise<ControlledTransaction<DB, [...S, SN]>> => {
        assertNotCommittedOrRolledBack(this.#props.transactionState)

        await this.#props.executor.provideConnection(async (connection) => {
          await this.#props.driver.savepoint?.(
            connection,
            savepointName,
            this.#compileQuery,
          )
        })

        return new ControlledTransaction({ ...this.#props })
      },
    )
  }

  /**
   * Rolls back to a savepoint with a given name.
   *
   * Waits for ongoing queries to finish. Streams must be exhausted or closed
   * before awaiting this command. When consuming a stream with `for await`,
   * exit the loop before rolling back to a savepoint.
   *
   * See {@link savepoint} and {@link releaseSavepoint}.
   *
   * You must use the same instance returned by {@link savepoint}, or
   * escape the type-check by using `as any`.
   *
   * ### Examples
   *
   * ```ts
   * import type { Kysely } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const trx = await db.startTransaction().execute()
   *
   * await insertJennifer(trx)
   *
   * const trxAfterJennifer = await trx.savepoint('after_jennifer').execute()
   *
   * try {
   *   await doSomething(trxAfterJennifer)
   * } catch (error) {
   *   await trxAfterJennifer.rollbackToSavepoint('after_jennifer').execute()
   * }
   *
   * async function insertJennifer(kysely: Kysely<Database>) {}
   * async function doSomething(kysely: Kysely<Database>) {}
   * ```
   */
  rollbackToSavepoint<SN extends S[number]>(
    savepointName: SN,
  ): RollbackToSavepoint<S, SN> extends string[]
    ? Command<ControlledTransaction<DB, RollbackToSavepoint<S, SN>>>
    : never {
    return new Command(
      async (): Promise<
        ControlledTransaction<DB, RollbackToSavepoint<S, SN>>
      > => {
        assertNotCommittedOrRolledBack(this.#props.transactionState)

        await this.#props.executor.provideConnection(async (connection) => {
          await this.#props.driver.rollbackToSavepoint?.(
            connection,
            savepointName,
            this.#compileQuery,
          )
        })

        return new ControlledTransaction({ ...this.#props })
      },
    ) as never
  }

  /**
   * Releases a savepoint with a given name.
   *
   * Waits for ongoing queries to finish. Streams must be exhausted or closed
   * before awaiting this command. When consuming a stream with `for await`,
   * exit the loop before releasing a savepoint.
   *
   * See {@link savepoint} and {@link rollbackToSavepoint}.
   *
   * You must use the same instance returned by {@link savepoint}, or
   * escape the type-check by using `as any`.
   *
   * ### Examples
   *
   * ```ts
   * import type { Kysely } from 'kysely'
   * import type { Database } from 'type-editor' // imaginary module
   *
   * const trx = await db.startTransaction().execute()
   *
   * await insertJennifer(trx)
   *
   * const trxAfterJennifer = await trx.savepoint('after_jennifer').execute()
   *
   * try {
   *   await doSomething(trxAfterJennifer)
   * } catch (error) {
   *   await trxAfterJennifer.rollbackToSavepoint('after_jennifer').execute()
   * }
   *
   * await trxAfterJennifer.releaseSavepoint('after_jennifer').execute()
   *
   * await doSomethingElse(trx)
   *
   * async function insertJennifer(kysely: Kysely<Database>) {}
   * async function doSomething(kysely: Kysely<Database>) {}
   * async function doSomethingElse(kysely: Kysely<Database>) {}
   * ```
   */
  releaseSavepoint<SN extends S[number]>(
    savepointName: SN,
  ): ReleaseSavepoint<S, SN> extends string[]
    ? Command<ControlledTransaction<DB, ReleaseSavepoint<S, SN>>>
    : never {
    return new Command(
      async (): Promise<ControlledTransaction<DB, ReleaseSavepoint<S, SN>>> => {
        assertNotCommittedOrRolledBack(this.#props.transactionState)

        await this.#props.executor.provideConnection(async (connection) => {
          await this.#props.driver.releaseSavepoint?.(
            connection,
            savepointName,
            this.#compileQuery,
          )
        })

        return new ControlledTransaction({ ...this.#props })
      },
    ) as never
  }

  override withPlugin(plugin: KyselyPlugin): ControlledTransaction<DB, S> {
    return new ControlledTransaction({
      ...this.#props,
      executor: this.#props.executor.withPlugin(plugin),
    })
  }

  override withoutPlugins(): ControlledTransaction<DB, S> {
    return new ControlledTransaction({
      ...this.#props,
      executor: this.#props.executor.withoutPlugins(),
    })
  }

  override withSchema(schema: string): ControlledTransaction<DB, S> {
    return new ControlledTransaction({
      ...this.#props,
      executor: this.#props.executor.withPluginAtFront(
        new WithSchemaPlugin(schema),
      ),
    })
  }

  // Base return overloads allow assignment to Kysely with fewer tables.
  // Keep the controlled transaction overload first for calls and last for ReturnType.
  override withTables<
    T extends Record<string, Record<string, any>>,
  >(): ControlledTransaction<DrainOuterGeneric<DB & T>, S>

  override withTables<T extends Record<string, Record<string, any>>>(): Kysely<
    DrainOuterGeneric<DB & T>
  >

  override withTables<
    T extends Record<string, Record<string, any>>,
  >(): ControlledTransaction<DrainOuterGeneric<DB & T>, S>

  override withTables<
    T extends Record<string, Record<string, any>>,
  >(): ControlledTransaction<DrainOuterGeneric<DB & T>, S> {
    return new ControlledTransaction({ ...this.#props })
  }

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): ControlledTransaction<DrainOuterGeneric<DB & T>, S>

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): Kysely<DrainOuterGeneric<DB & T>>

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): ControlledTransaction<DrainOuterGeneric<DB & T>, S>

  override $extendTables<
    T extends Record<string, Record<string, any>>,
  >(): ControlledTransaction<DrainOuterGeneric<DB & T>, S> {
    return new ControlledTransaction({ ...this.#props })
  }

  override $omitTables<T extends keyof DB>(): ControlledTransaction<
    DB extends object ? Omit<DB, T> : DB,
    S
  >

  override $omitTables<T extends keyof DB>(): Kysely<
    DB extends object ? Omit<DB, T> : DB
  >

  override $omitTables<T extends keyof DB>(): Transaction<
    DB extends object ? Omit<DB, T> : DB
  >

  override $omitTables<T extends keyof DB>(): ControlledTransaction<
    DB extends object ? Omit<DB, T> : DB,
    S
  >

  override $omitTables<T extends keyof DB>(): ControlledTransaction<
    DB extends object ? Omit<DB, T> : DB,
    S
  > {
    return new ControlledTransaction({ ...this.#props })
  }

  override $pickTables<T extends keyof DB>(): ControlledTransaction<
    DB extends object ? Pick<DB, T> : DB,
    S
  >

  override $pickTables<T extends keyof DB>(): Kysely<
    DB extends object ? Pick<DB, T> : DB
  >

  override $pickTables<T extends keyof DB>(): ControlledTransaction<
    DB extends object ? Pick<DB, T> : DB,
    S
  >

  override $pickTables<T extends keyof DB>(): ControlledTransaction<
    DB extends object ? Pick<DB, T> : DB,
    S
  > {
    return new ControlledTransaction({ ...this.#props })
  }
}

interface ControlledTransactionState {
  status:
    | 'active'
    | 'committing'
    | 'committed'
    | 'rolling back'
    | 'rolled back'
    | 'aborted'
    | 'unknown'
    | 'ended'
  isReleased?: boolean
  readonly release?: () => void
}

interface ControlledTransactionProps extends KyselyProps {
  readonly connection: ControlledConnection
  readonly transactionState: ControlledTransactionState
}

export class Command<T> {
  readonly #cb: () => Promise<T>

  constructor(cb: () => Promise<T>) {
    this.#cb = cb
  }

  /**
   * Executes the command.
   */
  async execute(): Promise<T> {
    return await this.#cb()
  }
}

/**
 * An executor wrapper that asserts that the transaction state is not committed
 * or rolled back when a query is executed.
 *
 * @internal
 */
const PRIVATE_EXECUTOR_GETTER = Symbol('privateExecutorGetter')

class NotCommittedOrRolledBackAssertingExecutor implements QueryExecutor {
  readonly #executor: QueryExecutor
  readonly #transactionState: ControlledTransactionState

  constructor(
    executor: QueryExecutor,
    transactionState: ControlledTransactionState,
  ) {
    this.#executor =
      NotCommittedOrRolledBackAssertingExecutor[PRIVATE_EXECUTOR_GETTER](
        executor,
      )
    this.#transactionState = transactionState
  }

  static [PRIVATE_EXECUTOR_GETTER](executor: QueryExecutor): QueryExecutor {
    return executor instanceof NotCommittedOrRolledBackAssertingExecutor
      ? executor.#executor
      : executor
  }

  get adapter() {
    return this.#executor.adapter
  }

  get plugins() {
    return this.#executor.plugins
  }

  transformQuery<T extends RootOperationNode>(node: T, queryId: QueryId): T {
    return this.#executor.transformQuery(node, queryId)
  }

  compileQuery<R = unknown>(
    node: RootOperationNode,
    queryId: QueryId,
  ): CompiledQuery<R> {
    return this.#executor.compileQuery(node, queryId)
  }

  provideConnection<T>(
    consumer: (connection: DatabaseConnection) => Promise<T>,
    options?: AbortableOperationOptions,
  ): Promise<T> {
    try {
      if (!isUnknownAndNotReleased(this.#transactionState)) {
        assertNotCommittedOrRolledBack(this.#transactionState)
      }
    } catch (error) {
      const { status } = this.#transactionState

      if (status === 'committing' || status === 'rolling back') {
        return Promise.reject(error)
      }

      throw error
    }

    return this.#executor.provideConnection(async (connection) => {
      const { status } = this.#transactionState

      if (status !== 'committing' && status !== 'unknown') {
        assertNotCommittedOrRolledBack(this.#transactionState)
      }

      try {
        return await consumer(connection)
      } catch (error) {
        endTransactionOnError(this.#transactionState, error)

        throw error
      }
    }, options)
  }

  async executeQuery<R>(
    compiledQuery: CompiledQuery<R>,
    options?: AbortableQueryOptions,
  ): Promise<QueryResult<R>> {
    assertNotCommittedOrRolledBack(this.#transactionState)

    try {
      return await this.#executor
        .withConnectionProvider(this)
        .executeQuery(compiledQuery, options)
    } catch (error) {
      endTransactionOnError(this.#transactionState, error)

      throw error
    }
  }

  async *stream<R>(
    compiledQuery: CompiledQuery<R>,
    chunkSize: number,
    options?: AbortableOperationOptions,
  ): AsyncIterableIterator<QueryResult<R>> {
    assertNotCommittedOrRolledBack(this.#transactionState)

    try {
      yield* this.#executor
        .withConnectionProvider(this)
        .stream(compiledQuery, chunkSize, options)
    } catch (error) {
      endTransactionOnError(this.#transactionState, error)

      throw error
    }
  }

  withConnectionProvider(
    connectionProvider: ConnectionProvider,
  ): QueryExecutor {
    return new NotCommittedOrRolledBackAssertingExecutor(
      this.#executor.withConnectionProvider(connectionProvider),
      this.#transactionState,
    )
  }

  withPlugin(plugin: KyselyPlugin): QueryExecutor {
    return new NotCommittedOrRolledBackAssertingExecutor(
      this.#executor.withPlugin(plugin),
      this.#transactionState,
    )
  }

  withPlugins(plugins: ReadonlyArray<KyselyPlugin>): QueryExecutor {
    return new NotCommittedOrRolledBackAssertingExecutor(
      this.#executor.withPlugins(plugins),
      this.#transactionState,
    )
  }

  withPluginAtFront(plugin: KyselyPlugin): QueryExecutor {
    return new NotCommittedOrRolledBackAssertingExecutor(
      this.#executor.withPluginAtFront(plugin),
      this.#transactionState,
    )
  }

  withoutPlugins(): QueryExecutor {
    return new NotCommittedOrRolledBackAssertingExecutor(
      this.#executor.withoutPlugins(),
      this.#transactionState,
    )
  }
}

function isUnknownAndNotReleased(
  transactionState: ControlledTransactionState,
): boolean {
  return transactionState.status === 'unknown' && !transactionState.isReleased
}

function assertNotCommittedOrRolledBack(
  transactionState: ControlledTransactionState,
): void {
  if (transactionState.status === 'aborted') {
    throw new AbortedTransactionError()
  }

  if (transactionState.status === 'committed') {
    throw new CommittedTransactionError()
  }

  if (transactionState.status === 'committing') {
    throw new Error('Transaction is already committing')
  }

  if (transactionState.status === 'unknown') {
    throw new Error('Transaction is in an unknown state')
  }

  if (transactionState.status === 'ended') {
    throw new Error('Transaction has already ended')
  }

  if (transactionState.status !== 'active') {
    throw new Error('Transaction is already rolled back')
  }
}

function endTransactionOnError(
  transactionState: ControlledTransactionState,
  error: unknown,
): void {
  if (
    transactionState.status !== 'active' &&
    transactionState.status !== 'committing' &&
    transactionState.status !== 'rolling back'
  ) {
    return
  }

  if (isAbortedTransactionError(error)) {
    transactionState.status = 'aborted'
  } else if (isCommittedTransactionError(error)) {
    transactionState.status = 'committed'
  } else {
    return
  }

  transactionState.release?.()
}
