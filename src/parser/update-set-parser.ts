import { ColumnNode } from '../operation-node/column-node.js'
import { ColumnUpdateNode } from '../operation-node/column-update-node.js'
import {
  expressionBuilder,
  type ExpressionBuilder,
} from '../expression/expression-builder.js'
import type { UpdateType } from '../util/column-type.js'
import { isFunction } from '../util/object-utils.js'
import { parseValueExpression, type ValueExpression } from './value-parser.js'
import {
  type ExtractRawTypeFromReferenceExpression,
  parseReferenceExpression,
  type ReferenceExpression,
} from './reference-parser.js'
import type { AnyColumn, DrainOuterGeneric } from '../util/type-utils.js'
import type { KyselyTypeError } from '../util/type-error.js'

export type UpdateObject<
  DB,
  TB extends keyof DB,
  UT extends keyof DB = TB,
> = DrainOuterGeneric<{
  [C in AnyColumn<DB, UT>]?: {
    [T in UT]: C extends keyof DB[T]
      ? ValueExpression<DB, TB, UpdateType<DB[T][C]>> | undefined
      : never
  }[UT]
}>

export type UpdateObjectFactory<
  DB,
  TB extends keyof DB,
  UT extends keyof DB,
> = (eb: ExpressionBuilder<DB, TB>) => UpdateObject<DB, TB, UT>

export type UpdateObjectExpression<
  DB,
  TB extends keyof DB,
  UT extends keyof DB = TB,
> = UpdateObject<DB, TB, UT> | UpdateObjectFactory<DB, TB, UT>

type NonEmptyUpdateObject<DB, UT extends keyof DB, U> = 0 extends 1 & U
  ? unknown
  : [keyof U] extends [never]
    ? KyselyTypeError<'update object cannot be empty'>
    : [Exclude<keyof U, AnyColumn<DB, UT>>] extends [never]
      ? unknown
      : KyselyTypeError<`column '${Exclude<keyof U, AnyColumn<DB, UT>> & string}' does not exist in table`>

export type NonEmptyUpdateObjectExpression<
  DB,
  TB extends keyof DB,
  UT extends keyof DB,
  U extends UpdateObjectExpression<DB, TB, UT>,
> =
  U extends UpdateObjectFactory<DB, TB, UT>
    ? (
        eb: ExpressionBuilder<DB, TB>,
      ) => ReturnType<U> & NonEmptyUpdateObject<DB, UT, ReturnType<U>>
    : U & NonEmptyUpdateObject<DB, UT, U>

export type ExtractUpdateTypeFromReferenceExpression<
  DB,
  TB extends keyof DB,
  RE,
  DV = unknown,
> = UpdateType<ExtractRawTypeFromReferenceExpression<DB, TB, RE, DV>>

export function parseUpdate(
  ...args:
    | [UpdateObjectExpression<any, any, any>]
    | [ReferenceExpression<any, any>, ValueExpression<any, any, any>]
): ReadonlyArray<ColumnUpdateNode> {
  if (args.length === 2) {
    return [
      ColumnUpdateNode.create(
        parseReferenceExpression(args[0]),
        parseValueExpression(args[1]),
      ),
    ]
  }

  return parseUpdateObjectExpression(args[0])
}

export function parseUpdateObjectExpression(
  update: UpdateObjectExpression<any, any, any>,
): ReadonlyArray<ColumnUpdateNode> {
  const updateObj = isFunction(update) ? update(expressionBuilder()) : update

  return Object.entries(updateObj)
    .filter(([_, value]) => value !== undefined)
    .map(([key, value]) => {
      return ColumnUpdateNode.create(
        ColumnNode.create(key),
        parseValueExpression(value),
      )
    })
}
