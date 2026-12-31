import { AliasNode } from '../operation-node/alias-node.js'
import { AndNode } from '../operation-node/and-node.js'
import { IdentifierNode } from '../operation-node/identifier-node.js'
import { isOperationNodeSource } from '../operation-node/operation-node-source.js'
import type { OperationNode } from '../operation-node/operation-node.js'
import { OrNode } from '../operation-node/or-node.js'
import { ParensNode } from '../operation-node/parens-node.js'
import {
  type ComparisonOperatorExpression,
  type OperandValueExpressionOrList,
  parseValueBinaryOperationOrExpression,
} from '../parser/binary-operation-parser.js'
import type { OperandExpression } from '../parser/expression-parser.js'
import type { ReferenceExpression } from '../parser/reference-parser.js'
import type { KyselyTypeError } from '../util/type-error.js'
import type { SqlBool } from '../util/type-utils.js'
import type {
  AliasableExpression,
  AliasedExpression,
  Expression,
} from './expression.js'

export class ExpressionWrapper<
  DB,
  TB extends keyof DB,
  T,
> implements AliasableExpression<T> {
  readonly #node: OperationNode

  constructor(node: OperationNode) {
    this.#node = node
  }

  /** @private */
  get expressionType(): T | undefined {
    return undefined
  }

  /**
   * Returns an aliased version of the expression.
   *
   * ### Examples
   *
   * In addition to slapping `as "the_alias"` to the end of the SQL,
   * this method also provides strict typing:
   *
   * ```ts
   * const result = await db
   *   .selectFrom('person')
   *   .select((eb) =>
   *     eb('first_name', '=', 'Jennifer').as('is_jennifer')
   *   )
   *   .executeTakeFirstOrThrow()
   *
   * // `is_jennifer: SqlBool` field exists in the result type.
   * console.log(result.is_jennifer)
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select "first_name" = $1 as "is_jennifer"
   * from "person"
   * ```
   */
  as<A extends string>(alias: A): AliasedExpression<T, A>

  as<A extends string>(alias: Expression<unknown>): AliasedExpression<T, A>

  as(alias: string | Expression<any>): AliasedExpression<T, string> {
    return new AliasedExpressionWrapper(this, alias)
  }

  /**
   * Combines `this` and another expression using `OR`.
   *
   * Also see {@link ExpressionBuilder.or}
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.selectFrom('person')
   *   .selectAll()
   *   .where(eb => eb('first_name', '=', 'Jennifer')
   *     .or('first_name', '=', 'Arnold')
   *     .or('first_name', '=', 'Sylvester')
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select *
   * from "person"
   * where (
   *   "first_name" = $1
   *   or "first_name" = $2
   *   or "first_name" = $3
   * )
   * ```
   *
   * You can also pass any expression as the only argument to
   * this method:
   *
   * ```ts
   * const result = await db.selectFrom('person')
   *   .selectAll()
   *   .where(eb => eb('first_name', '=', 'Jennifer')
   *     .or(eb('first_name', '=', 'Sylvester').and('last_name', '=', 'Stallone'))
   *     .or(eb.exists(
   *       eb.selectFrom('pet')
   *         .select('id')
   *         .whereRef('pet.owner_id', '=', 'person.id')
   *     ))
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select *
   * from "person"
   * where (
   *   "first_name" = $1
   *   or ("first_name" = $2 and "last_name" = $3)
   *   or exists (
   *     select "id"
   *     from "pet"
   *     where "pet"."owner_id" = "person"."id"
   *   )
   * )
   * ```
   */
  or<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): T extends SqlBool
    ? OrWrapper<DB, TB, SqlBool>
    : KyselyTypeError<'or() method can only be called on boolean expressions'>

  or<E extends OperandExpression<SqlBool>>(
    expression: E,
  ): T extends SqlBool
    ? OrWrapper<DB, TB, SqlBool>
    : KyselyTypeError<'or() method can only be called on boolean expressions'>

  or(...args: any[]): any {
    return new OrWrapper(
      OrNode.create(this.#node, parseValueBinaryOperationOrExpression(args)),
    )
  }

  /**
   * Combines `this` and another expression using `AND`.
   *
   * Also see {@link ExpressionBuilder.and}
   *
   * ### Examples
   *
   * ```ts
   * const result = await db.selectFrom('person')
   *   .selectAll()
   *   .where(eb => eb('first_name', '=', 'Jennifer')
   *     .and('last_name', '=', 'Aniston')
   *     .and('age', '>', 40)
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select *
   * from "person"
   * where (
   *   "first_name" = $1
   *   and "last_name" = $2
   *   and "age" > $3
   * )
   * ```
   *
   * You can also pass any expression as the only argument to
   * this method:
   *
   * ```ts
   * const result = await db.selectFrom('person')
   *   .selectAll()
   *   .where(eb => eb('first_name', '=', 'Jennifer')
   *     .and(eb('first_name', '=', 'Sylvester').or('last_name', '=', 'Stallone'))
   *     .and(eb.exists(
   *       eb.selectFrom('pet')
   *         .select('id')
   *         .whereRef('pet.owner_id', '=', 'person.id')
   *     ))
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select *
   * from "person"
   * where (
   *   "first_name" = $1
   *   and ("first_name" = $2 or "last_name" = $3)
   *   and exists (
   *     select "id"
   *     from "pet"
   *     where "pet"."owner_id" = "person"."id"
   *   )
   * )
   * ```
   */
  and<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(
    lhs: RE,
    op: ComparisonOperatorExpression,
    rhs: VE,
  ): T extends SqlBool
    ? AndWrapper<DB, TB, SqlBool>
    : KyselyTypeError<'and() method can only be called on boolean expressions'>

  and<E extends OperandExpression<SqlBool>>(
    expression: E,
  ): T extends SqlBool
    ? AndWrapper<DB, TB, SqlBool>
    : KyselyTypeError<'and() method can only be called on boolean expressions'>

  and(...args: any[]): any {
    return new AndWrapper(
      AndNode.create(this.#node, parseValueBinaryOperationOrExpression(args)),
    )
  }

  /**
   * Change the output type of the expression.
   *
   * This method call doesn't change the SQL in any way. This methods simply
   * returns a copy of this `ExpressionWrapper` with a new output type.
   */
  $castTo<C>(): ExpressionWrapper<DB, TB, C> {
    return new ExpressionWrapper(this.#node)
  }

  /**
   * Omit null from the expression's type.
   *
   * This function can be useful in cases where you know an expression can't be
   * null, but Kysely is unable to infer it.
   *
   * This method call doesn't change the SQL in any way. This methods simply
   * returns a copy of `this` with a new output type.
   */
  $notNull(): ExpressionWrapper<DB, TB, Exclude<T, null>> {
    return new ExpressionWrapper(this.#node)
  }

  /**
   * Widens the output type of the expression to a union with `U`.
   *
   * This method call doesn't change the SQL in any way. This method simply
   * returns a copy of this `ExpressionWrapper` with a widened output type.
   *
   * ### Examples
   *
   * ```ts
   * db.insertInto('person')
   *   .values({ first_name: 'Arnold', gender: 'male' })
   *   .onConflict((oc) =>
   *     oc.column('id').doUpdateSet((eb) => {
   *       // `excluded.updated_at` has UpdateType `string | null`, so comparing
   *       // it with `new Date()` fails without widening to `Date`.
   *       const updatedAt = eb.ref('excluded.updated_at').$widenType<Date>()
   *
   *       return {
   *         first_name: eb
   *           .case()
   *           .when(updatedAt, '>', new Date())
   *           .then(eb.ref('excluded.first_name'))
   *           .else(eb.ref('person.first_name'))
   *           .end(),
   *       }
   *     }),
   *   )
   * ```
   */
  $widenType<U>(): ExpressionWrapper<DB, TB, T | U> {
    return new ExpressionWrapper(this.#node)
  }

  toOperationNode(): OperationNode {
    return this.#node
  }
}

export class AliasedExpressionWrapper<
  T,
  A extends string,
> implements AliasedExpression<T, A> {
  readonly #expr: Expression<T>
  readonly #alias: A | Expression<unknown>

  constructor(expr: Expression<T>, alias: A | Expression<unknown>) {
    this.#expr = expr
    this.#alias = alias
  }

  /** @private */
  get expression(): Expression<T> {
    return this.#expr
  }

  /** @private */
  get alias(): A | Expression<unknown> {
    return this.#alias
  }

  toOperationNode(): AliasNode {
    return AliasNode.create(
      this.#expr.toOperationNode(),
      isOperationNodeSource(this.#alias)
        ? this.#alias.toOperationNode()
        : IdentifierNode.create(this.#alias),
    )
  }
}

export class OrWrapper<
  DB,
  TB extends keyof DB,
  T extends SqlBool,
> implements AliasableExpression<T> {
  readonly #node: OrNode

  constructor(node: OrNode) {
    this.#node = node
  }

  /** @private */
  get expressionType(): T | undefined {
    return undefined
  }

  /**
   * Returns an aliased version of the expression.
   *
   * In addition to slapping `as "the_alias"` to the end of the SQL,
   * this method also provides strict typing:
   *
   * ```ts
   * const result = await db
   *   .selectFrom('person')
   *   .select(eb =>
   *     eb('first_name', '=', 'Jennifer')
   *       .or('first_name', '=', 'Sylvester')
   *       .as('is_jennifer_or_sylvester')
   *   )
   *   .executeTakeFirstOrThrow()
   *
   * // `is_jennifer_or_sylvester: SqlBool` field exists in the result type.
   * console.log(result.is_jennifer_or_sylvester)
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select "first_name" = $1 or "first_name" = $2 as "is_jennifer_or_sylvester"
   * from "person"
   * ```
   */
  as<A extends string>(alias: A): AliasedExpression<T, A>

  as<A extends string>(alias: Expression<unknown>): AliasedExpression<T, A>

  as(alias: string | Expression<any>): AliasedExpression<T, string> {
    return new AliasedExpressionWrapper(this, alias)
  }

  /**
   * Combines `this` and another expression using `OR`.
   *
   * See {@link ExpressionWrapper.or} for examples.
   */
  or<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(lhs: RE, op: ComparisonOperatorExpression, rhs: VE): OrWrapper<DB, TB, T>

  or<E extends OperandExpression<SqlBool>>(expression: E): OrWrapper<DB, TB, T>

  or(...args: any[]): any {
    return new OrWrapper(
      OrNode.create(this.#node, parseValueBinaryOperationOrExpression(args)),
    )
  }

  /**
   * Change the output type of the expression.
   *
   * This method call doesn't change the SQL in any way. This methods simply
   * returns a copy of this `OrWrapper` with a new output type.
   */
  $castTo<C extends SqlBool>(): OrWrapper<DB, TB, C> {
    return new OrWrapper(this.#node)
  }

  toOperationNode(): ParensNode {
    return ParensNode.create(this.#node)
  }
}

export class AndWrapper<
  DB,
  TB extends keyof DB,
  T extends SqlBool,
> implements AliasableExpression<T> {
  readonly #node: AndNode

  constructor(node: AndNode) {
    this.#node = node
  }

  /** @private */
  get expressionType(): T | undefined {
    return undefined
  }

  /**
   * Returns an aliased version of the expression.
   *
   * In addition to slapping `as "the_alias"` to the end of the SQL,
   * this method also provides strict typing:
   *
   * ```ts
   * const result = await db
   *   .selectFrom('person')
   *   .select(eb =>
   *     eb('first_name', '=', 'Jennifer')
   *       .and('last_name', '=', 'Aniston')
   *       .as('is_jennifer_aniston')
   *   )
   *   .executeTakeFirstOrThrow()
   *
   * // `is_jennifer_aniston: SqlBool` field exists in the result type.
   * console.log(result.is_jennifer_aniston)
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * select "first_name" = $1 and "first_name" = $2 as "is_jennifer_aniston"
   * from "person"
   * ```
   */
  as<A extends string>(alias: A): AliasedExpression<T, A>

  as<A extends string>(alias: Expression<unknown>): AliasedExpression<T, A>

  as(alias: string | Expression<any>): AliasedExpression<T, string> {
    return new AliasedExpressionWrapper(this, alias)
  }

  /**
   * Combines `this` and another expression using `AND`.
   *
   * See {@link ExpressionWrapper.and} for examples.
   */
  and<
    RE extends ReferenceExpression<DB, TB>,
    VE extends OperandValueExpressionOrList<DB, TB, RE>,
  >(lhs: RE, op: ComparisonOperatorExpression, rhs: VE): AndWrapper<DB, TB, T>

  and<E extends OperandExpression<SqlBool>>(
    expression: E,
  ): AndWrapper<DB, TB, T>

  and(...args: any[]): any {
    return new AndWrapper(
      AndNode.create(this.#node, parseValueBinaryOperationOrExpression(args)),
    )
  }

  /**
   * Change the output type of the expression.
   *
   * This method call doesn't change the SQL in any way. This methods simply
   * returns a copy of this `AndWrapper` with a new output type.
   */
  $castTo<C extends SqlBool>(): AndWrapper<DB, TB, C> {
    return new AndWrapper(this.#node)
  }

  toOperationNode(): ParensNode {
    return ParensNode.create(this.#node)
  }
}
