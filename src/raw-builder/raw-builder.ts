import type { QueryResult } from '../driver/database-connection.js'
import { AliasNode } from '../operation-node/alias-node.js'
import type { RawNode } from '../operation-node/raw-node.js'
import type { CompiledQuery } from '../query-compiler/compiled-query.js'
import type { QueryExecutor } from '../query-executor/query-executor.js'
import { freeze } from '../util/object-utils.js'
import type { KyselyPlugin } from '../plugin/kysely-plugin.js'
import { NOOP_QUERY_EXECUTOR } from '../query-executor/noop-query-executor.js'
import type { QueryExecutorProvider } from '../query-executor/query-executor-provider.js'
import type { QueryId } from '../util/query-id.js'
import { IdentifierNode } from '../operation-node/identifier-node.js'
import type {
  AliasableExpression,
  AliasedExpression,
  Expression,
} from '../expression/expression.js'
import { isOperationNodeSource } from '../operation-node/operation-node-source.js'
import type { AbortableQueryOptions } from '../util/abort.js'
import type { StreamOptions } from '../util/streamable.js'
import type {
  StandardSchemaV1,
  ValidRowSchema,
} from '../util/standard-schema.js'
import { ParseRowsPlugin } from '../plugin/parse-rows/parse-rows-plugin.js'

/**
 * An instance of this class can be used to create raw SQL snippets or queries.
 *
 * You shouldn't need to create `RawBuilder` instances directly. Instead you should
 * use the {@link sql} template tag.
 */
export interface RawBuilder<O> extends AliasableExpression<O> {
  get isRawBuilder(): true

  /**
   * Returns an aliased version of the SQL expression.
   *
   * In addition to slapping `as "the_alias"` to the end of the SQL,
   * this method also provides strict typing:
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * const result = await db
   *   .selectFrom('person')
   *   .select(
   *     sql<string>`concat(first_name, ' ', last_name)`.as('full_name')
   *   )
   *   .executeTakeFirstOrThrow()
   *
   * // `full_name: string` field exists in the result type.
   * console.log(result.full_name)
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select concat(first_name, ' ', last_name) as "full_name"
   * from "person"
   * ```
   *
   * You can also pass in a raw SQL snippet but in that case you must
   * provide the alias as the only type argument:
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * const values = sql<{ a: number, b: string }>`(values (1, 'foo'))`
   *
   * // The alias is `t(a, b)` which specifies the column names
   * // in addition to the table name. We must tell kysely that
   * // columns of the table can be referenced through `t`
   * // by providing an explicit type argument.
   * const aliasedValues = values.as<'t'>(sql`t(a, b)`)
   *
   * await db
   *   .insertInto('person')
   *   .columns(['first_name', 'last_name'])
   *   .expression(
   *     db.selectFrom(aliasedValues).select(['t.a', 't.b'])
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * insert into "person" ("first_name", "last_name")
   * from (values (1, 'foo')) as t(a, b)
   * select "t"."a", "t"."b"
   * ```
   */
  as<A extends string>(alias: A): AliasedRawBuilder<O, A>
  as<A extends string>(alias: Expression<any>): AliasedRawBuilder<O, A>

  /**
   * Change the output type of the raw expression.
   *
   * This method call doesn't change the SQL in any way. This methods simply
   * returns a copy of this `RawBuilder` with a new output type.
   */
  $castTo<C>(): RawBuilder<C>

  /**
   * Omit null from the expression's type.
   *
   * This function can be useful in cases where you know an expression can't be
   * null, but Kysely is unable to infer it.
   *
   * This method call doesn't change the SQL in any way. This methods simply
   * returns a copy of `this` with a new output type.
   */
  $notNull(): RawBuilder<Exclude<O, null>>

  /**
   * Adds a plugin for this SQL snippet.
   */
  withPlugin(plugin: KyselyPlugin): RawBuilder<O>

  /**
   * Compiles the builder to a `CompiledQuery`.
   *
   * ### Examples
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * const compiledQuery = sql`select * from ${sql.table('person')}`.compile(db)
   * console.log(compiledQuery.sql)
   * ```
   */
  compile(executorProvider: QueryExecutorProvider): CompiledQuery<O>

  /**
   * Executes the raw query.
   *
   * ### Examples
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * const result = await sql`select * from ${sql.table('person')}`.execute(db)
   * ```
   */
  execute(
    executorProvider: QueryExecutorProvider,
    options?: AbortableQueryOptions,
  ): Promise<QueryResult<O>>

  /**
   * Executes the raw query and streams the rows.
   */
  stream(
    executorOrProvider: QueryExecutorProvider,
    options?: StreamOptions | StreamOptions['chunkSize'],
  ): AsyncIterableIterator<O>

  /**
   * Parses each result row with a [Standard Schema](https://standardschema.dev)
   * when the query is executed, validating it and applying the schema's
   * transformations, e.g. turning a `string` into a `Date`.
   * The schema's output type becomes the result type.
   *
   * The schema's input type must be compatible with the output type passed to
   * `sql<O>`. Narrowing is allowed, e.g. validating that a `string` column
   * holds an application-side enum value. Without an output type, any schema
   * is accepted.
   *
   * Throws an `AggregateError` when a row fails parsing. Its `errors` are the
   * formatted issue messages, and its `cause` is the schema's original issues.
   *
   * Must be the last call in the chain, before executing the query. The schema
   * only applies to the executed query's rows. When used inside another query
   * (e.g. interpolated into a `sql` template), the schema is not applied.
   *
   * ### Examples
   *
   * ```ts
   * import { sql } from 'kysely'
   * import { z } from 'zod'
   *
   * const { rows } = await sql<{ id: number; first_name: string }>`
   *   select id, first_name from person
   * `
   *   .$parseRows(
   *     z.object({
   *       id: z.number(),
   *       first_name: z.string().min(1),
   *     }),
   *   )
   *   .execute(db)
   * ```
   */
  $parseRows<S extends StandardSchemaV1>(
    rowSchema: S & ValidRowSchema<O, S>,
  ): Pick<RawBuilder<StandardSchemaV1.InferOutput<S>>, 'execute' | 'stream'>

  toOperationNode(): RawNode
}

class RawBuilderImpl<O> implements RawBuilder<O> {
  readonly #props: RawBuilderProps

  constructor(props: RawBuilderProps) {
    this.#props = freeze(props)
  }

  get expressionType(): O | undefined {
    return undefined
  }

  get isRawBuilder(): true {
    return true
  }

  as(alias: string | Expression<unknown>): AliasedRawBuilder<O, string> {
    return new AliasedRawBuilderImpl(this, alias)
  }

  $castTo<C>(): RawBuilder<C> {
    return new RawBuilderImpl({ ...this.#props })
  }

  $notNull(): RawBuilder<Exclude<O, null>> {
    return new RawBuilderImpl(this.#props)
  }

  withPlugin(plugin: KyselyPlugin): RawBuilder<O> {
    return new RawBuilderImpl({
      ...this.#props,
      plugins:
        this.#props.plugins !== undefined
          ? freeze([...this.#props.plugins, plugin])
          : freeze([plugin]),
    })
  }

  toOperationNode(): RawNode {
    return this.#toOperationNode(this.#getExecutor())
  }

  compile(executorProvider: QueryExecutorProvider): CompiledQuery<O> {
    return this.#compile(this.#getExecutor(executorProvider))
  }

  async execute(
    executorProvider: QueryExecutorProvider,
    options?: AbortableQueryOptions,
  ): Promise<QueryResult<O>> {
    const executor = this.#getExecutor(executorProvider)

    return executor.executeQuery<O>(this.#compile(executor), options)
  }

  async *stream(
    executorProvider: QueryExecutorProvider,
    chunkSizeOrOptions?: StreamOptions | StreamOptions['chunkSize'],
  ): AsyncIterableIterator<O> {
    const executor = this.#getExecutor(executorProvider)

    if (typeof chunkSizeOrOptions !== 'object') {
      chunkSizeOrOptions = {
        chunkSize: chunkSizeOrOptions,
      }
    }

    const stream = executor.stream<O>(
      this.#compile(executor),
      chunkSizeOrOptions.chunkSize ?? 100,
      chunkSizeOrOptions,
    )

    for await (const item of stream) {
      yield* item.rows
    }
  }

  $parseRows(
    rowSchema: StandardSchemaV1,
  ): Pick<RawBuilder<unknown>, 'execute' | 'stream'> {
    return this.withPlugin(new ParseRowsPlugin(rowSchema))
  }

  #getExecutor(executorProvider?: QueryExecutorProvider): QueryExecutor {
    const executor =
      executorProvider !== undefined
        ? executorProvider.getExecutor()
        : NOOP_QUERY_EXECUTOR

    return this.#props.plugins !== undefined
      ? executor.withPlugins(this.#props.plugins)
      : executor
  }

  #toOperationNode(executor: QueryExecutor): RawNode {
    return executor.transformQuery(this.#props.rawNode, this.#props.queryId)
  }

  #compile(executor: QueryExecutor): CompiledQuery {
    return executor.compileQuery(
      this.#toOperationNode(executor),
      this.#props.queryId,
    )
  }
}

export interface RawBuilderProps {
  readonly queryId: QueryId
  readonly rawNode: RawNode
  readonly plugins?: ReadonlyArray<KyselyPlugin>
}

export function createRawBuilder<O>(props: RawBuilderProps): RawBuilder<O> {
  return new RawBuilderImpl(props)
}

/**
 * {@link RawBuilder} with an alias. The result of calling {@link RawBuilder.as}.
 */
export interface AliasedRawBuilder<
  out O = unknown,
  out A extends string = never,
> extends AliasedExpression<O, A> {
  get rawBuilder(): RawBuilder<O>
}

class AliasedRawBuilderImpl<
  O = unknown,
  A extends string = never,
> implements AliasedRawBuilder<O, A> {
  readonly #rawBuilder: RawBuilder<O>
  readonly #alias: A | Expression<unknown>

  constructor(rawBuilder: RawBuilder<O>, alias: A | Expression<unknown>) {
    this.#rawBuilder = rawBuilder
    this.#alias = alias
  }

  get expression(): Expression<O> {
    return this.#rawBuilder
  }

  get alias(): A | Expression<unknown> {
    return this.#alias
  }

  get rawBuilder(): RawBuilder<O> {
    return this.#rawBuilder
  }

  toOperationNode(): AliasNode {
    return AliasNode.create(
      this.#rawBuilder.toOperationNode(),
      isOperationNodeSource(this.#alias)
        ? this.#alias.toOperationNode()
        : IdentifierNode.create(this.#alias),
    )
  }
}
