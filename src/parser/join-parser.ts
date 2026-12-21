import { JoinNode, type JoinType } from '../operation-node/join-node.js'
import type { JoinBuilder } from '../query-builder/join-builder.js'
import type {
  AnyColumn,
  AnyColumnWithTable,
  DrainOuterGeneric,
  Nullable,
} from '../util/type-utils.js'
import { parseReferentialBinaryOperation } from './binary-operation-parser.js'
import { createJoinBuilder } from './parse-utils.js'
import type { AliasedExpressionOrFactory } from './expression-parser.js'
import type { AliasedDynamicTableBuilder } from '../dynamic/dynamic-table-builder.js'
import {
  type AnyTable,
  type From,
  type FromTables,
  type LooseAliasedTable,
  type TableExpression,
  type ValidAliasedTables,
  parseTableExpression,
} from './table-parser.js'

export type JoinTableExpression<DB, TB extends keyof DB> =
  | string
  | AliasedExpressionOrFactory<DB, TB>
  | AliasedDynamicTableBuilder<any, any>

export type ValidJoinTableExpression<DB, TE> = [TE] extends [LooseAliasedTable]
  ? ValidAliasedTables<DB, TE> | AnyTable<DB>
  : [TE] extends [string]
    ? AnyTable<DB>
    : string extends TE
      ? AnyTable<DB> | Exclude<TE, string>
      : TE

export type JoinReferenceExpression<
  DB,
  TB extends keyof DB,
  TE,
> = DrainOuterGeneric<
  AnyJoinColumn<DB, TB, TE> | AnyJoinColumnWithTable<DB, TB, TE>
>

export type JoinCallbackExpression<DB, TB extends keyof DB, TE> = (
  join: JoinBuilder<From<DB, TE>, FromTables<DB, TB, TE>>,
) => JoinBuilder<any, any>

type AnyJoinColumn<DB, TB extends keyof DB, TE> = AnyColumn<
  From<DB, TE>,
  FromTables<DB, TB, TE>
>

type AnyJoinColumnWithTable<DB, TB extends keyof DB, TE> = AnyColumnWithTable<
  From<DB, TE>,
  FromTables<DB, TB, TE>
>

export function parseJoin(joinType: JoinType, args: any[]): JoinNode {
  if (args.length === 3) {
    return parseSingleOnJoin(joinType, args[0], args[1], args[2])
  } else if (args.length === 2) {
    return parseCallbackJoin(joinType, args[0], args[1])
  } else if (args.length === 1) {
    return parseOnlessJoin(joinType, args[0])
  } else {
    throw new Error('not implemented')
  }
}

function parseCallbackJoin(
  joinType: JoinType,
  from: TableExpression<any, any>,
  callback: JoinCallbackExpression<any, any, any>,
): JoinNode {
  return callback(createJoinBuilder(joinType, from)).toOperationNode()
}

function parseSingleOnJoin(
  joinType: JoinType,
  from: TableExpression<any, any>,
  lhsColumn: string,
  rhsColumn: string,
): JoinNode {
  return JoinNode.createWithOn(
    joinType,
    parseTableExpression(from),
    parseReferentialBinaryOperation(lhsColumn, '=', rhsColumn),
  )
}

function parseOnlessJoin(
  joinType: JoinType,
  from: TableExpression<any, any>,
): JoinNode {
  return JoinNode.create(joinType, parseTableExpression(from))
}

/**
 * Makes the tables in `TB` nullable and shadows table `A` in `DB` with row
 * type `R`, or adds it when `DB` has no table named `A`.
 */
export type NullifyTablesAndShadowWith<
  DB,
  TB extends keyof DB,
  A extends keyof any,
  R,
> = {
  [C in keyof DB | A]: C extends A
    ? R
    : C extends TB
      ? Nullable<DB[C]>
      : C extends keyof DB
        ? DB[C]
        : never
}
