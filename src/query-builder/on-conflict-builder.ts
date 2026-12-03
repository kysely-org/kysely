import type { Expression } from '../expression/expression.js'
import { ColumnNode } from '../operation-node/column-node.js'
import { IdentifierNode } from '../operation-node/identifier-node.js'
import { OnConflictDoSelectNode } from '../operation-node/on-conflict-do-select-node.js'
import { OnConflictNode } from '../operation-node/on-conflict-node.js'
import type { OperationNodeSource } from '../operation-node/operation-node-source.js'
import { QueryNode } from '../operation-node/query-node.js'
import { SelectModifierNode } from '../operation-node/select-modifier-node.js'
import {
  type ComparisonOperatorExpression,
  type OperandValueExpressionOrList,
  parseValueBinaryOperationOrExpression,
  parseReferentialBinaryOperation,
} from '../parser/binary-operation-parser.js'
import type { ExpressionOrFactory } from '../parser/expression-parser.js'
import type { ReferenceExpression } from '../parser/reference-parser.js'
import {
  type UpdateObjectExpression,
  parseUpdateObjectExpression,
} from '../parser/update-set-parser.js'
import type { Updateable } from '../util/column-type.js'
import { freeze } from '../util/object-utils.js'
import type { AnyColumn, SqlBool } from '../util/type-utils.js'
import type { WhereInterface } from './where-interface.js'

export class OnConflictBuilder<
  DB,
  TB extends keyof DB,
> implements WhereInterface<DB, TB> {
  readonly #props: OnConflictBuilderProps

  constructor(props: OnConflictBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * Specify a single column as the conflict target.
   *
   * Also see the {@link columns}, {@link constraint} and {@link expression}
   * methods for alternative ways to specify the conflict target.
   */
  column(column: AnyColumn<DB, TB>): OnConflictBuilder<DB, TB> {
    const columnNode = ColumnNode.create(column)

    return new OnConflictBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        columns: this.#props.onConflictNode.columns
          ? freeze([...this.#props.onConflictNode.columns, columnNode])
          : freeze([columnNode]),
      }),
    })
  }

  /**
   * Specify a list of columns as the conflict target.
   *
   * Also see the {@link column}, {@link constraint} and {@link expression}
   * methods for alternative ways to specify the conflict target.
   */
  columns(
    columns: ReadonlyArray<AnyColumn<DB, TB>>,
  ): OnConflictBuilder<DB, TB> {
    const columnNodes = columns.map(ColumnNode.create)

    return new OnConflictBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        columns: this.#props.onConflictNode.columns
          ? freeze([...this.#props.onConflictNode.columns, ...columnNodes])
          : freeze(columnNodes),
      }),
    })
  }

  /**
   * Specify a specific constraint by name as the conflict target.
   *
   * Also see the {@link column}, {@link columns} and {@link expression}
   * methods for alternative ways to specify the conflict target.
   */
  constraint(constraintName: string): OnConflictBuilder<DB, TB> {
    return new OnConflictBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        constraint: IdentifierNode.create(constraintName),
      }),
    })
  }

  /**
   * Specify an expression as the conflict target.
   *
   * This can be used if the unique index is an expression index.
   *
   * Also see the {@link column}, {@link columns} and {@link constraint}
   * methods for alternative ways to specify the conflict target.
   */
  expression(expression: Expression<any>): OnConflictBuilder<DB, TB> {
    return new OnConflictBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        indexExpression: expression.toOperationNode(),
      }),
    })
  }

  where<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): OnConflictBuilder<DB, TB>

  where<E extends ExpressionOrFactory<DB, TB, SqlBool>>(
    expression: E,
  ): OnConflictBuilder<DB, TB>

  where(...args: any[]): OnConflictBuilder<DB, TB> {
    return new OnConflictBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWithIndexWhere(
        this.#props.onConflictNode,
        parseValueBinaryOperationOrExpression(args),
      ),
    })
  }

  whereRef<
    LRE extends ReferenceExpression<DB, TB>,
    RRE extends ReferenceExpression<DB, TB>,
  >(
    lhs: LRE,
    op: ComparisonOperatorExpression,
    rhs: RRE,
  ): OnConflictBuilder<DB, TB> {
    return new OnConflictBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWithIndexWhere(
        this.#props.onConflictNode,
        parseReferentialBinaryOperation(lhs, op, rhs),
      ),
    })
  }

  clearWhere(): OnConflictBuilder<DB, TB> {
    return new OnConflictBuilder<DB, TB>({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWithoutIndexWhere(
        this.#props.onConflictNode,
      ),
    })
  }

  /**
   * Adds the "do nothing" conflict action.
   *
   * ### Examples
   *
   * ```ts
   * const id = 1
   * const first_name = 'John'
   *
   * await db
   *   .insertInto('person')
   *   .values({ first_name, id })
   *   .onConflict((oc) => oc
   *     .column('id')
   *     .doNothing()
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * insert into "person" ("first_name", "id")
   * values ($1, $2)
   * on conflict ("id") do nothing
   * ```
   */
  doNothing(): OnConflictDoNothingBuilder<DB, TB> {
    return new OnConflictDoNothingBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        doNothing: true,
      }),
    })
  }

  /**
   * Adds the "do update set" conflict action.
   *
   * ### Examples
   *
   * ```ts
   * const id = 1
   * const first_name = 'John'
   *
   * await db
   *   .insertInto('person')
   *   .values({ first_name, id })
   *   .onConflict((oc) => oc
   *     .column('id')
   *     .doUpdateSet({ first_name })
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * insert into "person" ("first_name", "id")
   * values ($1, $2)
   * on conflict ("id")
   * do update set "first_name" = $3
   * ```
   *
   * In the next example we use the `ref` method to reference
   * columns of the virtual table `excluded` in a type-safe way
   * to create an upsert operation:
   *
   * ```ts
   * import type { NewPerson } from 'type-editor' // imaginary module
   *
   * async function upsertPerson(person: NewPerson): Promise<void> {
   *   await db.insertInto('person')
   *     .values(person)
   *     .onConflict((oc) => oc
   *       .column('id')
   *       .doUpdateSet((eb) => ({
   *         first_name: eb.ref('excluded.first_name'),
   *         last_name: eb.ref('excluded.last_name')
   *       })
   *     )
   *   )
   *   .execute()
   * }
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * insert into "person" ("first_name", "last_name")
   * values ($1, $2)
   * on conflict ("id")
   * do update set
   *  "first_name" = excluded."first_name",
   *  "last_name" = excluded."last_name"
   * ```
   */
  doUpdateSet(
    update: UpdateObjectExpression<
      OnConflictUpdateDatabase<DB, TB>,
      OnConflictTables<TB>,
      OnConflictTables<TB>
    >,
  ): OnConflictUpdateBuilder<OnConflictDatabase<DB, TB>, OnConflictTables<TB>> {
    return new OnConflictUpdateBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        updates: parseUpdateObjectExpression(update),
      }),
    })
  }

  /**
   * Adds the `do select` conflict action.
   *
   * Instead of updating or ignoring a conflicting row, `do select` returns it
   * as is. Rows that don't conflict are inserted and returned as usual.
   *
   * This is only supported by some dialects like PostgreSQL. PostgreSQL
   * requires a conflict target (`column`, `columns`, `constraint` or
   * `expression`) and a `returning` clause.
   *
   * Conflicting rows that don't satisfy the `where` condition are neither
   * inserted nor returned.
   *
   * ### Examples
   *
   * ```ts
   * const email = 'jon@doe.com'
   * const first_name = 'John'
   *
   * const newOrExisting = await db
   *   .insertInto('person')
   *   .values({ first_name, email })
   *   .onConflict((oc) => oc
   *     .column('email')
   *     .doSelect()
   *   )
   *   .returning(['id', 'first_name', 'email'])
   *   .executeTakeFirstOrThrow()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * insert into "person" ("first_name", "email")
   * values ($1, $2)
   * on conflict ("email") do select
   * returning "id", "first_name", "email"
   * ```
   *
   * You can lock the conflicting row and filter it:
   *
   * ```ts
   * const email = 'jon@doe.com'
   * const first_name = 'John'
   *
   * const newOrExisting = await db
   *   .insertInto('person')
   *   .values({ first_name, email })
   *   .onConflict((oc) => oc
   *     .column('email')
   *     .doSelect()
   *     .forUpdate()
   *     .where('person.first_name', '=', first_name)
   *   )
   *   .returningAll()
   *   .executeTakeFirst()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * insert into "person" ("first_name", "email")
   * values ($1, $2)
   * on conflict ("email") do select
   * for update
   * where "person"."first_name" = $3
   * returning *
   * ```
   */
  doSelect(): OnConflictSelectBuilder<
    OnConflictDatabase<DB, TB>,
    OnConflictTables<TB>
  > {
    return new OnConflictSelectBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        doSelect: OnConflictDoSelectNode.create(),
      }),
    })
  }

  /**
   * Simply calls the provided function passing `this` as the only argument. `$call` returns
   * what the provided function returns.
   */
  $call<T>(func: (qb: this) => T): T {
    return func(this)
  }
}

export interface OnConflictBuilderProps {
  readonly onConflictNode: OnConflictNode
}

export type OnConflictUpdateDatabase<DB, TB extends keyof DB> = {
  [K in keyof DB | 'excluded']: Updateable<K extends keyof DB ? DB[K] : DB[TB]>
}

// Predicates read rows, including columns that cannot be updated. Preserve
// their original column types so reference expressions use the select types.
export type OnConflictDatabase<DB, TB extends keyof DB> = {
  [K in keyof DB | 'excluded']: K extends keyof DB ? DB[K] : DB[TB]
}

export type OnConflictTables<TB> = TB | 'excluded'

export class OnConflictDoNothingBuilder<
  DB,
  _TB extends keyof DB,
> implements OperationNodeSource {
  readonly #props: OnConflictBuilderProps

  constructor(props: OnConflictBuilderProps) {
    this.#props = freeze(props)
  }

  toOperationNode(): OnConflictNode {
    return this.#props.onConflictNode
  }
}

export class OnConflictUpdateBuilder<DB, TB extends keyof DB>
  implements WhereInterface<DB, TB>, OperationNodeSource
{
  readonly #props: OnConflictBuilderProps

  constructor(props: OnConflictBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * Specify a where condition for the update operation.
   *
   * See {@link WhereInterface.where} for more info.
   */
  where<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): OnConflictUpdateBuilder<DB, TB>

  where<E extends ExpressionOrFactory<DB, TB, SqlBool>>(
    expression: E,
  ): OnConflictUpdateBuilder<DB, TB>

  where(...args: any[]): OnConflictUpdateBuilder<DB, TB> {
    return new OnConflictUpdateBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWithUpdateWhere(
        this.#props.onConflictNode,
        parseValueBinaryOperationOrExpression(args),
      ),
    })
  }

  /**
   * Specify a where condition for the update operation.
   *
   * See {@link WhereInterface.whereRef} for more info.
   */
  whereRef<
    LRE extends ReferenceExpression<DB, TB>,
    RRE extends ReferenceExpression<DB, TB>,
  >(
    lhs: LRE,
    op: ComparisonOperatorExpression,
    rhs: RRE,
  ): OnConflictUpdateBuilder<DB, TB> {
    return new OnConflictUpdateBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWithUpdateWhere(
        this.#props.onConflictNode,
        parseReferentialBinaryOperation(lhs, op, rhs),
      ),
    })
  }

  clearWhere(): OnConflictUpdateBuilder<DB, TB> {
    return new OnConflictUpdateBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWithoutUpdateWhere(
        this.#props.onConflictNode,
      ),
    })
  }

  /**
   * Simply calls the provided function passing `this` as the only argument. `$call` returns
   * what the provided function returns.
   */
  $call<T>(func: (qb: this) => T): T {
    return func(this)
  }

  toOperationNode(): OnConflictNode {
    return this.#props.onConflictNode
  }
}

export class OnConflictSelectBuilder<DB, TB extends keyof DB>
  implements WhereInterface<DB, TB>, OperationNodeSource
{
  readonly #props: OnConflictBuilderProps

  constructor(props: OnConflictBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * Specify a where condition for the select operation.
   *
   * See {@link WhereInterface.where} for more info.
   */
  where<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): OnConflictSelectBuilder<DB, TB>

  where<E extends ExpressionOrFactory<DB, TB, SqlBool>>(
    expression: E,
  ): OnConflictSelectBuilder<DB, TB>

  where(...args: any[]): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      QueryNode.cloneWithWhere(
        this.#getDoSelectNode(),
        parseValueBinaryOperationOrExpression(args),
      ),
    )
  }

  /**
   * Specify a where condition for the select operation.
   *
   * See {@link WhereInterface.whereRef} for more info.
   */
  whereRef<
    LRE extends ReferenceExpression<DB, TB>,
    RRE extends ReferenceExpression<DB, TB>,
  >(
    lhs: LRE,
    op: ComparisonOperatorExpression,
    rhs: RRE,
  ): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      QueryNode.cloneWithWhere(
        this.#getDoSelectNode(),
        parseReferentialBinaryOperation(lhs, op, rhs),
      ),
    )
  }

  clearWhere(): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      QueryNode.cloneWithoutWhere(this.#getDoSelectNode()),
    )
  }

  /**
   * Adds the `for update` modifier to the `do select` clause
   */
  forUpdate(): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      OnConflictDoSelectNode.cloneWith(this.#getDoSelectNode(), {
        locking: SelectModifierNode.create('ForUpdate'),
      }),
    )
  }

  /**
   * Adds the `for no key update` modifier to the `do select` clause
   */
  forNoKeyUpdate(): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      OnConflictDoSelectNode.cloneWith(this.#getDoSelectNode(), {
        locking: SelectModifierNode.create('ForNoKeyUpdate'),
      }),
    )
  }

  /**
   * Adds the `for share` modifier to the `do select` clause
   */
  forShare(): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      OnConflictDoSelectNode.cloneWith(this.#getDoSelectNode(), {
        locking: SelectModifierNode.create('ForShare'),
      }),
    )
  }

  /**
   * Adds the `for key share` modifier to the `do select` clause
   */
  forKeyShare(): OnConflictSelectBuilder<DB, TB> {
    return this.#cloneWithDoSelect(
      OnConflictDoSelectNode.cloneWith(this.#getDoSelectNode(), {
        locking: SelectModifierNode.create('ForKeyShare'),
      }),
    )
  }

  /**
   * Simply calls the provided function passing `this` as the only argument. `$call` returns
   * what the provided function returns.
   */
  $call<T>(func: (qb: this) => T): T {
    return func(this)
  }

  toOperationNode(): OnConflictNode {
    return this.#props.onConflictNode
  }

  #getDoSelectNode(): OnConflictDoSelectNode {
    return (
      this.#props.onConflictNode.doSelect ?? OnConflictDoSelectNode.create()
    )
  }

  #cloneWithDoSelect(
    doSelect: OnConflictDoSelectNode,
  ): OnConflictSelectBuilder<DB, TB> {
    return new OnConflictSelectBuilder({
      ...this.#props,
      onConflictNode: OnConflictNode.cloneWith(this.#props.onConflictNode, {
        doSelect,
      }),
    })
  }
}
