import { ParseRowsPlugin } from '../plugin/parse-rows/parse-rows-plugin.js'
import type { AliasedExpression, Expression } from '../expression/expression.js'
import { InsertQueryNode } from '../operation-node/insert-query-node.js'
import { MergeQueryNode } from '../operation-node/merge-query-node.js'
import type { OperationNodeSource } from '../operation-node/operation-node-source.js'
import { QueryNode } from '../operation-node/query-node.js'
import { UpdateQueryNode } from '../operation-node/update-query-node.js'
import type {
  ComparisonOperatorExpression,
  OperandValueExpressionOrList,
} from '../parser/binary-operation-parser.js'
import type { ExpressionOrFactory } from '../parser/expression-parser.js'
import {
  type InsertExpression,
  type InsertObject,
  type InsertObjectFactory,
  parseInsertExpression,
} from '../parser/insert-values-parser.js'
import {
  type JoinCallbackExpression,
  type JoinReferenceExpression,
  parseJoin,
} from '../parser/join-parser.js'
import { parseMergeThen, parseMergeWhen } from '../parser/merge-parser.js'
import type { ReferenceExpression } from '../parser/reference-parser.js'
import type {
  ReturningAllRow,
  ReturningCallbackRow,
  ReturningRow,
} from '../parser/returning-parser.js'
import {
  parseSelectAll,
  parseSelectArg,
  type SelectCallback,
  type SelectExpression,
} from '../parser/select-parser.js'
import type {
  ShadowTableWith,
  TableExpression,
} from '../parser/table-parser.js'
import { parseTop } from '../parser/top-parser.js'
import type {
  ExtractUpdateTypeFromReferenceExpression,
  UpdateObject,
  UpdateObjectFactory,
} from '../parser/update-set-parser.js'
import type { ValueExpression } from '../parser/value-parser.js'
import type { CompiledQuery } from '../query-compiler/compiled-query.js'
import { NOOP_QUERY_EXECUTOR } from '../query-executor/noop-query-executor.js'
import type { QueryExecutor } from '../query-executor/query-executor.js'
import type { AbortableQueryOptions } from '../util/abort.js'
import type {
  StandardSchemaV1,
  ValidRowSchema,
} from '../util/standard-schema.js'
import type { Insertable, Selectable, Updateable } from '../util/column-type.js'
import type { Compilable } from '../util/compilable.js'
import type {
  Executable,
  ExecuteTakeFirstOrThrowOptions,
} from '../util/executable.js'
import { freeze } from '../util/object-utils.js'
import type { QueryId } from '../util/query-id.js'
import type {
  IsAny,
  SimplifyResult,
  SimplifySingleResult,
  SqlBool,
} from '../util/type-utils.js'
import { MergeResult } from './merge-result.js'
import { NoResultError, isNoResultErrorConstructor } from './no-result-error.js'
import type {
  OutputCallback,
  OutputExpression,
  OutputInterface,
  OutputPrefix,
  SelectExpressionFromOutputCallback,
  SelectExpressionFromOutputExpression,
} from './output-interface.js'
import type { MultiTableReturningInterface } from './returning-interface.js'
import { UpdateQueryBuilder } from './update-query-builder.js'

export class MergeQueryBuilder<DB, TT extends keyof DB, O>
  implements MultiTableReturningInterface<DB, TT, O>, OutputInterface<DB, TT, O>
{
  // Keep the schema mapped for table-subset assignability on TypeScript 5.
  declare protected readonly '~DB': IsAny<DB> extends true
    ? any
    : {
        [T in keyof DB]: {
          select: () => Selectable<DB[T]>
          insert: (row: Insertable<DB[T]>) => void
          update: (row: Updateable<DB[T]>) => void
        }
      }

  readonly #props: MergeQueryBuilderProps

  constructor(props: MergeQueryBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * This can be used to add any additional SQL to the end of the query.
   *
   * ### Examples
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * await db
   *   .mergeInto('person')
   *   .using('pet', 'pet.owner_id', 'person.id')
   *   .whenMatched()
   *   .thenDelete()
   *   .modifyEnd(sql.raw('-- this is a comment'))
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person" using "pet" on "pet"."owner_id" = "person"."id" when matched then delete -- this is a comment
   * ```
   */
  modifyEnd(modifier: Expression<any>): MergeQueryBuilder<DB, TT, O> {
    return new MergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithEndModifier(
        this.#props.queryNode,
        modifier.toOperationNode(),
      ),
    })
  }

  /**
   * Changes a `merge into` query to an `merge top into` query.
   *
   * `top` clause is only supported by some dialects like MS SQL Server.
   *
   * ### Examples
   *
   * Affect 5 matched rows at most:
   *
   * ```ts
   * await db.mergeInto('person')
   *   .top(5)
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenDelete()
   *   .execute()
   * ```
   *
   * The generated SQL (MS SQL Server):
   *
   * ```sql
   * merge top(5) into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   delete
   * ```
   *
   * Affect 50% of matched rows:
   *
   * ```ts
   * await db.mergeInto('person')
   *   .top(50, 'percent')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenDelete()
   *   .execute()
   * ```
   *
   * The generated SQL (MS SQL Server):
   *
   * ```sql
   * merge top(50) percent into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   delete
   * ```
   */
  top(
    expression: number | bigint,
    modifiers?: 'percent',
  ): MergeQueryBuilder<DB, TT, O> {
    return new MergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithTop(
        this.#props.queryNode,
        parseTop(expression, modifiers),
      ),
    })
  }

  /**
   * Adds the `using` clause to the query.
   *
   * This method is similar to {@link SelectQueryBuilder.innerJoin}, so see the
   * documentation for that method for more examples.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenDelete()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   delete
   * ```
   */
  using<
    TE extends TableExpression<DB, TT>,
    K1 extends JoinReferenceExpression<DB, TT, TE>,
    K2 extends JoinReferenceExpression<DB, TT, TE>,
  >(
    sourceTable: TE,
    k1: K1,
    k2: K2,
  ): ExtractWheneableMergeQueryBuilder<DB, TT, TE, O>

  using<
    TE extends TableExpression<DB, TT>,
    const FN extends JoinCallbackExpression<DB, TT, TE>,
  >(
    sourceTable: TE,
    callback: FN,
  ): ExtractWheneableMergeQueryBuilder<DB, TT, TE, O>

  using(...args: any): any {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithUsing(
        this.#props.queryNode,
        parseJoin('Using', args),
      ),
    })
  }

  returning<SE extends SelectExpression<DB, TT>>(
    selections: ReadonlyArray<SE>,
  ): MergeQueryBuilder<DB, TT, ReturningRow<DB, TT, O, SE>>

  returning<const CB extends SelectCallback<DB, TT>>(
    callback: CB,
  ): MergeQueryBuilder<DB, TT, ReturningCallbackRow<DB, TT, O, CB>>

  returning<SE extends SelectExpression<DB, TT>>(
    selection: SE,
  ): MergeQueryBuilder<DB, TT, ReturningRow<DB, TT, O, SE>>

  returning(args: any): any {
    return new MergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithReturning(
        this.#props.queryNode,
        parseSelectArg(args),
      ),
    })
  }

  returningAll<T extends TT>(
    table: T,
  ): MergeQueryBuilder<DB, TT, ReturningAllRow<DB, T, O>>

  returningAll(): MergeQueryBuilder<DB, TT, ReturningAllRow<DB, TT, O>>

  returningAll(table?: any): any {
    return new MergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithReturning(
        this.#props.queryNode,
        parseSelectAll(table),
      ),
    })
  }

  output<OE extends OutputExpression<DB, TT>>(
    selections: readonly OE[],
  ): MergeQueryBuilder<
    DB,
    TT,
    ReturningRow<DB, TT, O, SelectExpressionFromOutputExpression<OE>>
  >

  output<const CB extends OutputCallback<DB, TT>>(
    callback: CB,
  ): MergeQueryBuilder<
    DB,
    TT,
    ReturningRow<DB, TT, O, SelectExpressionFromOutputCallback<CB>>
  >

  output<OE extends OutputExpression<DB, TT>>(
    selection: OE,
  ): MergeQueryBuilder<
    DB,
    TT,
    ReturningRow<DB, TT, O, SelectExpressionFromOutputExpression<OE>>
  >

  output(args: any): any {
    return new MergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithOutput(
        this.#props.queryNode,
        parseSelectArg(args),
      ),
    })
  }

  outputAll(
    table: OutputPrefix,
  ): MergeQueryBuilder<DB, TT, ReturningAllRow<DB, TT, O>> {
    return new MergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithOutput(
        this.#props.queryNode,
        parseSelectAll(table),
      ),
    })
  }
}

export interface MergeQueryBuilderProps {
  readonly queryId: QueryId
  readonly queryNode: MergeQueryNode
  readonly executor: QueryExecutor
}

export class WheneableMergeQueryBuilder<
  DB,
  TT extends keyof DB,
  ST extends keyof DB,
  O,
>
  implements
    MultiTableReturningInterface<DB, TT | ST, O>,
    OutputInterface<DB, TT, O>,
    OperationNodeSource,
    Compilable<O>,
    Executable<O>
{
  readonly #props: MergeQueryBuilderProps

  constructor(props: MergeQueryBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * This can be used to add any additional SQL to the end of the query.
   *
   * ### Examples
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * await db
   *   .mergeInto('person')
   *   .using('pet', 'pet.owner_id', 'person.id')
   *   .whenMatched()
   *   .thenDelete()
   *   .modifyEnd(sql.raw('-- this is a comment'))
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person" using "pet" on "pet"."owner_id" = "person"."id" when matched then delete -- this is a comment
   * ```
   */
  modifyEnd(
    modifier: Expression<any>,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithEndModifier(
        this.#props.queryNode,
        modifier.toOperationNode(),
      ),
    })
  }

  /**
   * See {@link MergeQueryBuilder.top}.
   */
  top(
    expression: number | bigint,
    modifiers?: 'percent',
  ): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithTop(
        this.#props.queryNode,
        parseTop(expression, modifiers),
      ),
    })
  }

  /**
   * Adds a simple `when matched` clause to the query.
   *
   * For a `when matched` clause with an `and` condition, see {@link whenMatchedAnd}.
   *
   * For a simple `when not matched` clause, see {@link whenNotMatched}.
   *
   * For a `when not matched` clause with an `and` condition, see {@link whenNotMatchedAnd}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenDelete()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   delete
   * ```
   */
  whenMatched(): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT | ST, O> {
    return this.#whenMatched([])
  }

  /**
   * Adds the `when matched` clause to the query with an `and` condition.
   *
   * This method is similar to {@link SelectQueryBuilder.where}, so see the documentation
   * for that method for more examples.
   *
   * For a simple `when matched` clause (without an `and` condition) see {@link whenMatched}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatchedAnd('person.first_name', '=', 'John')
   *   .thenDelete()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched and "person"."first_name" = $1 then
   *   delete
   * ```
   */
  whenMatchedAnd<
    RE extends ReferenceExpression<DB, TT | ST>,
    VE extends OperandValueExpressionOrList<DB, TT | ST, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT | ST, O>

  whenMatchedAnd<E extends ExpressionOrFactory<DB, TT | ST, SqlBool>>(
    expression: E,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT | ST, O>

  whenMatchedAnd(
    ...args: any[]
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT | ST, O> {
    return this.#whenMatched(args)
  }

  /**
   * Adds the `when matched` clause to the query with an `and` condition. But unlike
   * {@link whenMatchedAnd}, this method accepts a column reference as the 3rd argument.
   *
   * This method is similar to {@link SelectQueryBuilder.whereRef}, so see the documentation
   * for that method for more examples.
   */
  whenMatchedAndRef<
    LRE extends ReferenceExpression<DB, TT | ST>,
    RRE extends ReferenceExpression<DB, TT | ST>,
  >(
    lhs: LRE,
    op: ComparisonOperatorExpression,
    rhs: RRE,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT | ST, O> {
    return this.#whenMatched([lhs, op, rhs], true)
  }

  #whenMatched(
    args: any[],
    refRight?: boolean,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT | ST, O> {
    return new MatchedThenableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithWhen(
        this.#props.queryNode,
        parseMergeWhen({ isMatched: true }, args, refRight),
      ),
    })
  }

  /**
   * Adds a simple `when not matched` clause to the query.
   *
   * For a `when not matched` clause with an `and` condition, see {@link whenNotMatchedAnd}.
   *
   * For a simple `when matched` clause, see {@link whenMatched}.
   *
   * For a `when matched` clause with an `and` condition, see {@link whenMatchedAnd}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenNotMatched()
   *   .thenInsertValues({
   *     first_name: 'John',
   *     last_name: 'Doe',
   *   })
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when not matched then
   *   insert ("first_name", "last_name") values ($1, $2)
   * ```
   */
  whenNotMatched(): NotMatchedThenableMergeQueryBuilder<DB, TT, ST, O> {
    return this.#whenNotMatched([])
  }

  /**
   * Adds the `when not matched` clause to the query with an `and` condition.
   *
   * This method is similar to {@link SelectQueryBuilder.where}, so see the documentation
   * for that method for more examples.
   *
   * For a simple `when not matched` clause (without an `and` condition) see {@link whenNotMatched}.
   *
   * Unlike {@link whenMatchedAnd}, you cannot reference columns from the table merged into.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenNotMatchedAnd('pet.name', '=', 'Lucky')
   *   .thenInsertValues({
   *     first_name: 'John',
   *     last_name: 'Doe',
   *   })
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when not matched and "pet"."name" = $1 then
   *   insert ("first_name", "last_name") values ($2, $3)
   * ```
   */
  whenNotMatchedAnd<
    RE extends ReferenceExpression<DB, ST>,
    VE extends OperandValueExpressionOrList<DB, ST, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): NotMatchedThenableMergeQueryBuilder<DB, TT, ST, O>

  whenNotMatchedAnd<E extends ExpressionOrFactory<DB, ST, SqlBool>>(
    expression: E,
  ): NotMatchedThenableMergeQueryBuilder<DB, TT, ST, O>

  whenNotMatchedAnd(
    ...args: any[]
  ): NotMatchedThenableMergeQueryBuilder<DB, TT, ST, O> {
    return this.#whenNotMatched(args)
  }

  /**
   * Adds the `when not matched` clause to the query with an `and` condition. But unlike
   * {@link whenNotMatchedAnd}, this method accepts a column reference as the 3rd argument.
   *
   * Unlike {@link whenMatchedAndRef}, you cannot reference columns from the target table.
   *
   * This method is similar to {@link SelectQueryBuilder.whereRef}, so see the documentation
   * for that method for more examples.
   */
  whenNotMatchedAndRef<
    LRE extends ReferenceExpression<DB, ST>,
    RRE extends ReferenceExpression<DB, ST>,
  >(
    lhs: LRE,
    op: ComparisonOperatorExpression,
    rhs: RRE,
  ): NotMatchedThenableMergeQueryBuilder<DB, TT, ST, O> {
    return this.#whenNotMatched([lhs, op, rhs], true)
  }

  /**
   * Adds a simple `when not matched by source` clause to the query.
   *
   * Supported in MS SQL Server.
   *
   * Similar to {@link whenNotMatched}, but returns a {@link MatchedThenableMergeQueryBuilder}.
   */
  whenNotMatchedBySource(): MatchedThenableMergeQueryBuilder<
    DB,
    TT,
    ST,
    TT,
    O
  > {
    return this.#whenNotMatched([], false, true)
  }

  /**
   * Adds the `when not matched by source` clause to the query with an `and` condition.
   *
   * Supported in MS SQL Server.
   *
   * Similar to {@link whenNotMatchedAnd}, but returns a {@link MatchedThenableMergeQueryBuilder}.
   */
  whenNotMatchedBySourceAnd<
    RE extends ReferenceExpression<DB, TT>,
    VE extends OperandValueExpressionOrList<DB, TT, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT, O>

  whenNotMatchedBySourceAnd<E extends ExpressionOrFactory<DB, TT, SqlBool>>(
    expression: E,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT, O>

  whenNotMatchedBySourceAnd(
    ...args: any[]
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT, O> {
    return this.#whenNotMatched(args, false, true)
  }

  /**
   * Adds the `when not matched by source` clause to the query with an `and` condition.
   *
   * Similar to {@link whenNotMatchedAndRef}, but you can reference columns from
   * the target table, and not from source table and returns a {@link MatchedThenableMergeQueryBuilder}.
   */
  whenNotMatchedBySourceAndRef<
    LRE extends ReferenceExpression<DB, TT>,
    RRE extends ReferenceExpression<DB, TT>,
  >(
    lhs: LRE,
    op: ComparisonOperatorExpression,
    rhs: RRE,
  ): MatchedThenableMergeQueryBuilder<DB, TT, ST, TT, O> {
    return this.#whenNotMatched([lhs, op, rhs], true, true)
  }

  returning<SE extends SelectExpression<DB, TT | ST>>(
    selections: ReadonlyArray<SE>,
  ): WheneableMergeQueryBuilder<DB, TT, ST, ReturningRow<DB, TT | ST, O, SE>>

  returning<const CB extends SelectCallback<DB, TT | ST>>(
    callback: CB,
  ): WheneableMergeQueryBuilder<
    DB,
    TT,
    ST,
    ReturningCallbackRow<DB, TT | ST, O, CB>
  >

  returning<SE extends SelectExpression<DB, TT | ST>>(
    selection: SE,
  ): WheneableMergeQueryBuilder<DB, TT, ST, ReturningRow<DB, TT | ST, O, SE>>

  returning(args: any): any {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithReturning(
        this.#props.queryNode,
        parseSelectArg(args),
      ),
    })
  }

  returningAll<T extends TT | ST>(
    table: T,
  ): WheneableMergeQueryBuilder<DB, TT, ST, ReturningAllRow<DB, T, O>>

  returningAll(): WheneableMergeQueryBuilder<
    DB,
    TT,
    ST,
    ReturningAllRow<DB, TT | ST, O>
  >

  returningAll(table?: any): any {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithReturning(
        this.#props.queryNode,
        parseSelectAll(table),
      ),
    })
  }

  output<OE extends OutputExpression<DB, TT>>(
    selections: readonly OE[],
  ): WheneableMergeQueryBuilder<
    DB,
    TT,
    ST,
    ReturningRow<DB, TT, O, SelectExpressionFromOutputExpression<OE>>
  >

  output<const CB extends OutputCallback<DB, TT>>(
    callback: CB,
  ): WheneableMergeQueryBuilder<
    DB,
    TT,
    ST,
    ReturningRow<DB, TT, O, SelectExpressionFromOutputCallback<CB>>
  >

  output<OE extends OutputExpression<DB, TT>>(
    selection: OE,
  ): WheneableMergeQueryBuilder<
    DB,
    TT,
    ST,
    ReturningRow<DB, TT, O, SelectExpressionFromOutputExpression<OE>>
  >

  output(args: any): any {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithOutput(
        this.#props.queryNode,
        parseSelectArg(args),
      ),
    })
  }

  outputAll(
    table: OutputPrefix,
  ): WheneableMergeQueryBuilder<DB, TT, ST, ReturningAllRow<DB, TT, O>> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: QueryNode.cloneWithOutput(
        this.#props.queryNode,
        parseSelectAll(table),
      ),
    })
  }

  #whenNotMatched(
    args: any[],
    refRight: boolean = false,
    bySource: boolean = false,
  ): any {
    const props: MergeQueryBuilderProps = {
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithWhen(
        this.#props.queryNode,
        parseMergeWhen({ isMatched: false, bySource }, args, refRight),
      ),
    }

    const Builder: any = bySource
      ? MatchedThenableMergeQueryBuilder
      : NotMatchedThenableMergeQueryBuilder

    return new Builder(props)
  }

  /**
   * Simply calls the provided function passing `this` as the only argument. `$call` returns
   * what the provided function returns.
   *
   * If you want to conditionally call a method on `this`, see
   * the {@link $if} method.
   *
   * ### Examples
   *
   * The next example uses a helper function `log` to log a query:
   *
   * ```ts
   * import type { Compilable } from 'kysely'
   *
   * function log<T extends Compilable>(qb: T): T {
   *   console.log(qb.compile())
   *   return qb
   * }
   *
   * await db.updateTable('person')
   *   .set({ first_name: 'John' })
   *   .$call(log)
   *   .execute()
   * ```
   */
  $call<T>(func: (qb: this) => T): T {
    return func(this)
  }

  /**
   * Call `func(this)` if `condition` is true.
   *
   * This method is especially handy with optional selects. Any `returning` or `returningAll`
   * method calls add columns as optional fields to the output type when called inside
   * the `func` callback. This is because we can't know if those selections were actually
   * made before running the code.
   *
   * You can also call any other methods inside the callback.
   *
   * ### Examples
   *
   * ```ts
   * import type { PersonUpdate } from 'type-editor' // imaginary module
   *
   * async function updatePerson(id: number, updates: PersonUpdate, returnLastName: boolean) {
   *   return await db
   *     .updateTable('person')
   *     .set(updates)
   *     .where('id', '=', id)
   *     .returning(['id', 'first_name'])
   *     .$if(returnLastName, (qb) => qb.returning('last_name'))
   *     .executeTakeFirstOrThrow()
   * }
   * ```
   *
   * Any selections added inside the `if` callback will be added as optional fields to the
   * output type since we can't know if the selections were actually made before running
   * the code. In the example above the return type of the `updatePerson` function is:
   *
   * ```ts
   * Promise<{
   *   id: number
   *   first_name: string
   *   last_name?: string
   * }>
   * ```
   */
  $if<O2>(
    condition: boolean,
    func: (qb: this) => WheneableMergeQueryBuilder<any, any, any, O2>,
  ): O2 extends MergeResult
    ? WheneableMergeQueryBuilder<DB, TT, ST, MergeResult>
    : O2 extends O & infer E
      ? WheneableMergeQueryBuilder<DB, TT, ST, O & Partial<E>>
      : WheneableMergeQueryBuilder<DB, TT, ST, Partial<O2>> {
    if (condition) {
      return func(this) as any
    }

    return new WheneableMergeQueryBuilder({
      ...this.#props,
    }) as any
  }

  /**
   * Parses each result row with a [Standard Schema](https://standardschema.dev)
   * when the query is executed, validating it and applying the schema's
   * transformations, e.g. turning a `string` into a `Date`.
   * The schema's output type becomes the result type.
   *
   * The schema's input type must be compatible with the query's output type.
   * Narrowing is allowed, e.g. validating that a `string` column holds an
   * application-side enum value.
   *
   * Throws an `AggregateError` when a row fails parsing. Its `errors` are the
   * formatted issue messages, and its `cause` is the schema's original issues.
   *
   * Only use this when you need runtime guarantees or transformations the type
   * system cannot give you. Kysely's result types are already inferred from
   * your queries.
   *
   * Must be the last call in the chain, before executing the query. The schema
   * only applies to the executed query's rows. When used inside another query
   * (e.g. interpolated into a `sql` template), the schema is not applied.
   *
   * ### Examples
   *
   * ```ts
   * import { z } from 'zod'
   *
   * const persons = await db
   *   .mergeInto('person')
   *   .using('pet', 'pet.owner_id', 'person.id')
   *   .whenMatched()
   *   .thenDelete()
   *   .returning(['person.id', 'person.gender'])
   *   .$parseRows(
   *     z.object({
   *       id: z.number(),
   *       gender: z.enum(['male', 'female', 'other']),
   *     }),
   *   )
   *   .execute()
   * ```
   */
  $parseRows<S extends StandardSchemaV1, R>(
    this: Compilable<R>,
    rowSchema: S & ValidRowSchema<R, S>,
  ): Executable<StandardSchemaV1.InferOutput<S>>

  $parseRows(rowSchema: StandardSchemaV1): Executable<any> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      executor: this.#props.executor.withPlugin(new ParseRowsPlugin(rowSchema)),
    }) as never
  }

  toOperationNode(): MergeQueryNode {
    return this.#props.executor.transformQuery(
      this.#props.queryNode,
      this.#props.queryId,
    )
  }

  compile(): CompiledQuery<O> {
    return this.#props.executor.compileQuery(
      this.toOperationNode(),
      this.#props.queryId,
    )
  }

  async execute(options?: AbortableQueryOptions): Promise<SimplifyResult<O>[]> {
    const compiledQuery = this.compile()

    const result = await this.#props.executor.executeQuery<O>(
      compiledQuery,
      options,
    )

    const { adapter } = this.#props.executor
    const query = compiledQuery.query as MergeQueryNode

    if (
      (query.returning && adapter.supportsReturning) ||
      (query.output && adapter.supportsOutput)
    ) {
      return result.rows as never
    }

    return [new MergeResult(result.numAffectedRows) as never]
  }

  async executeTakeFirst(
    options?: AbortableQueryOptions,
  ): Promise<SimplifySingleResult<O>> {
    const [result] = await this.execute(options)

    return result
  }

  async executeTakeFirstOrThrow(
    errorConstructorOrOptions?:
      | ExecuteTakeFirstOrThrowOptions
      | ExecuteTakeFirstOrThrowOptions['errorConstructor'],
  ): Promise<SimplifyResult<O>> {
    if (typeof errorConstructorOrOptions === 'function') {
      errorConstructorOrOptions = {
        errorConstructor: errorConstructorOrOptions,
      }
    }

    const result = await this.executeTakeFirst(errorConstructorOrOptions)

    if (result === undefined) {
      const errorConstructor =
        errorConstructorOrOptions?.errorConstructor ?? NoResultError

      const error = isNoResultErrorConstructor(errorConstructor)
        ? new errorConstructor(this.toOperationNode())
        : errorConstructor(this.toOperationNode())

      throw error
    }

    return result as never
  }
}

export class MatchedThenableMergeQueryBuilder<
  DB,
  TT extends keyof DB,
  ST extends keyof DB,
  UT extends TT | ST,
  O,
> {
  readonly #props: MergeQueryBuilderProps

  constructor(props: MergeQueryBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * Performs the `delete` action.
   *
   * To perform the `do nothing` action, see {@link thenDoNothing}.
   *
   * To perform the `update` action, see {@link thenUpdate} or {@link thenUpdateSet}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenDelete()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   delete
   * ```
   */
  thenDelete(): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithThen(
        this.#props.queryNode,
        parseMergeThen('delete'),
      ),
    })
  }

  /**
   * Performs the `do nothing` action.
   *
   * This is supported in PostgreSQL.
   *
   * To perform the `delete` action, see {@link thenDelete}.
   *
   * To perform the `update` action, see {@link thenUpdate} or {@link thenUpdateSet}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenDoNothing()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   do nothing
   * ```
   */
  thenDoNothing(): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithThen(
        this.#props.queryNode,
        parseMergeThen('do nothing'),
      ),
    })
  }

  /**
   * Perform an `update` operation with a full-fledged {@link UpdateQueryBuilder}.
   * This is handy when multiple `set` invocations are needed.
   *
   * For a shorthand version of this method, see {@link thenUpdateSet}.
   *
   * To perform the `delete` action, see {@link thenDelete}.
   *
   * To perform the `do nothing` action, see {@link thenDoNothing}.
   *
   * ### Examples
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenUpdate((ub) => ub
   *     .set(sql`metadata['has_pets']`, 'Y')
   *     .set({
   *       updated_at: new Date().toISOString(),
   *     })
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   update set metadata['has_pets'] = $1, "updated_at" = $2
   * ```
   */
  thenUpdate<QB extends UpdateQueryBuilder<DB, TT, UT, never>>(
    set: (ub: QB) => QB,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithThen(
        this.#props.queryNode,
        parseMergeThen(
          set(
            new UpdateQueryBuilder({
              queryId: this.#props.queryId,
              executor: NOOP_QUERY_EXECUTOR,
              queryNode: UpdateQueryNode.createWithoutTable(),
            }) as QB,
          ),
        ),
      ),
    })
  }

  /**
   * Performs an `update set` action, similar to {@link UpdateQueryBuilder.set}.
   *
   * For a full-fledged update query builder, see {@link thenUpdate}.
   *
   * To perform the `delete` action, see {@link thenDelete}.
   *
   * To perform the `do nothing` action, see {@link thenDoNothing}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenMatched()
   *   .thenUpdateSet({
   *     middle_name: 'dog owner',
   *   })
   *   .execute()
   * ```
   *
   * The generate SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when matched then
   *   update set "middle_name" = $1
   * ```
   */
  thenUpdateSet<UO extends UpdateObject<DB, UT, TT>>(
    update: UO,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O>

  thenUpdateSet<U extends UpdateObjectFactory<DB, UT, TT>>(
    update: U,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O>

  thenUpdateSet<
    RE extends ReferenceExpression<DB, TT>,
    VE extends ValueExpression<
      DB,
      UT,
      ExtractUpdateTypeFromReferenceExpression<DB, TT, RE>
    >,
  >(key: RE, value: VE): WheneableMergeQueryBuilder<DB, TT, ST, O>

  thenUpdateSet(...args: any[]): any {
    // @ts-ignore not sure how to type this so it won't complain about set(...args).
    return this.thenUpdate((ub) => ub.set(...args))
  }
}

export class NotMatchedThenableMergeQueryBuilder<
  DB,
  TT extends keyof DB,
  ST extends keyof DB,
  O,
> {
  readonly #props: MergeQueryBuilderProps

  constructor(props: MergeQueryBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * Performs the `do nothing` action.
   *
   * This is supported in PostgreSQL.
   *
   * To perform the `insert` action, see {@link thenInsertValues}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenNotMatched()
   *   .thenDoNothing()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when not matched then
   *   do nothing
   * ```
   */
  thenDoNothing(): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithThen(
        this.#props.queryNode,
        parseMergeThen('do nothing'),
      ),
    })
  }

  /**
   * Performs the `insert (...) values` action.
   *
   * This method is similar to {@link InsertQueryBuilder.values}, so see the documentation
   * for that method for more examples.
   *
   * To perform the `do nothing` action, see {@link thenDoNothing}.
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.mergeInto('person')
   *   .using('pet', 'person.id', 'pet.owner_id')
   *   .whenNotMatched()
   *   .thenInsertValues({
   *     first_name: 'John',
   *     last_name: 'Doe',
   *   })
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * merge into "person"
   * using "pet" on "person"."id" = "pet"."owner_id"
   * when not matched then
   *   insert ("first_name", "last_name") values ($1, $2)
   * ```
   */
  thenInsertValues<I extends InsertObject<DB, TT>>(
    insert: I,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O>

  thenInsertValues<IO extends InsertObjectFactory<DB, TT, ST>>(
    insert: IO,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O>

  thenInsertValues<IE extends InsertExpression<DB, TT, ST>>(
    insert: IE,
  ): WheneableMergeQueryBuilder<DB, TT, ST, O> {
    const [columns, values] = parseInsertExpression(insert)

    return new WheneableMergeQueryBuilder({
      ...this.#props,
      queryNode: MergeQueryNode.cloneWithThen(
        this.#props.queryNode,
        parseMergeThen(
          InsertQueryNode.cloneWith(InsertQueryNode.createWithoutInto(), {
            columns,
            values,
          }),
        ),
      ),
    })
  }
}

export type ExtractWheneableMergeQueryBuilder<
  DB,
  TT extends keyof DB,
  TE extends TableExpression<DB, TT>,
  O,
> = TE extends `${infer T} as ${infer A}`
  ? T extends keyof DB
    ? WheneableMergeQueryBuilder<ShadowTableWith<DB, A, DB[T]>, TT, A, O>
    : never
  : TE extends keyof DB
    ? WheneableMergeQueryBuilder<DB, TT, TE, O>
    : TE extends AliasedExpression<infer QO, infer QA>
      ? WheneableMergeQueryBuilder<ShadowTableWith<DB, QA, QO>, TT, QA, O>
      : TE extends (qb: any) => AliasedExpression<infer QO, infer QA>
        ? WheneableMergeQueryBuilder<ShadowTableWith<DB, QA, QO>, TT, QA, O>
        : never
