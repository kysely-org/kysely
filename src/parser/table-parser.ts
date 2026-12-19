import { isReadonlyArray, isString } from '../util/object-utils.js'
import { AliasNode } from '../operation-node/alias-node.js'
import { TableNode } from '../operation-node/table-node.js'
import {
  type AliasedExpressionOrFactory,
  parseAliasedExpression,
} from './expression-parser.js'
import { IdentifierNode } from '../operation-node/identifier-node.js'
import type { OperationNode } from '../operation-node/operation-node.js'
import type { AliasedExpression } from '../expression/expression.js'
import type { DrainOuterGeneric } from '../util/type-utils.js'
import {
  type AliasedDynamicTableBuilder,
  isAliasedDynamicTableBuilder,
} from '../dynamic/dynamic-table-builder.js'

export type TableExpression<DB, TB extends keyof DB> =
  | AnyAliasedTable<DB>
  | AnyTable<DB>
  | AliasedExpressionOrFactory<DB, TB>
  | AliasedDynamicTableBuilder<any, any>

export type TableExpressionOrList<DB, TB extends keyof DB> =
  TableExpression<DB, TB> | ReadonlyArray<TableExpression<DB, TB>>

export declare const NON_SELECTABLE_TABLES: unique symbol

export type SimpleTableReference<DB> = AnyAliasedTable<DB> | AnyTable<DB>
export type AnyAliasedTable<DB> = `${AnyTable<DB>} as ${string}`
export type AnyTable<DB> = 0 extends 1 & DB
  ? string
  : Exclude<
      keyof DB & string,
      DB extends { readonly [NON_SELECTABLE_TABLES]: infer T extends string }
        ? T
        : never
    >

export type From<DB, TE> = DrainOuterGeneric<{
  [
    C in keyof DB | ExtractAliasFromTableExpression<DB, TE>
  ]: C extends ExtractAliasFromTableExpression<DB, TE>
    ? ExtractRowTypeFromTableExpression<DB, TE, C>
    : C extends keyof DB
      ? DB[C]
      : never
}>

/**
 * Shadows table `A` in `DB` with row type `R`, or adds it when `DB` has no
 * table named `A`. Falls back to an intersection when `A` or the keys of `DB`
 * are `string`.
 */
export type ShadowTableWith<DB, A extends keyof any, R> = string extends
  A | keyof DB
  ? DB & { [C in A]: R }
  : ShadowMapped<DB, A, R>

type ShadowMapped<DB, A extends keyof any, R> = {
  [C in keyof DB | A]: C extends A ? R : C extends keyof DB ? DB[C] : never
}

export type FromTables<DB, TB extends keyof DB, TE> = DrainOuterGeneric<
  TB | ExtractAliasFromTableExpression<DB, TE>
>

export type ExtractTableAlias<DB, TE> = TE extends `${string} as ${infer TA}`
  ? TA extends keyof DB
    ? TA
    : never
  : TE extends keyof DB
    ? TE
    : never

type ExtractAliasFromTableExpression<DB, TE> = TE extends string
  ? TE extends `${string} as ${infer TA}`
    ? TA
    : TE extends keyof DB
      ? TE
      : never
  : TE extends AliasedExpression<any, infer QA>
    ? QA
    : TE extends (qb: any) => AliasedExpression<any, infer QA>
      ? QA
      : TE extends AliasedDynamicTableBuilder<any, infer DA>
        ? DA
        : never

type ExtractRowTypeFromTableExpression<
  DB,
  TE,
  A extends keyof any,
> = TE extends `${infer T} as ${infer TA}`
  ? TA extends A
    ? T extends keyof DB
      ? DB[T]
      : never
    : never
  : TE extends A
    ? TE extends keyof DB
      ? DB[TE]
      : never
    : TE extends AliasedExpression<infer O, infer QA>
      ? QA extends A
        ? O
        : never
      : TE extends (qb: any) => AliasedExpression<infer O, infer QA>
        ? QA extends A
          ? O
          : never
        : TE extends AliasedDynamicTableBuilder<infer T, infer DA>
          ? DA extends A
            ? T extends keyof DB
              ? DB[T]
              : never
            : never
          : never

export function parseTableExpressionOrList(
  table: TableExpressionOrList<any, any>,
): OperationNode[] {
  if (isReadonlyArray(table)) {
    return table.map((it) => parseTableExpression(it))
  } else {
    return [parseTableExpression(table)]
  }
}

export function parseTableExpression(
  table: TableExpression<any, any>,
): OperationNode {
  if (isString(table)) {
    return parseAliasedTable(table)
  } else if (isAliasedDynamicTableBuilder(table)) {
    return table.toOperationNode()
  } else {
    return parseAliasedExpression(table)
  }
}

export function parseAliasedTable(from: string): TableNode | AliasNode {
  const ALIAS_SEPARATOR = ' as '

  if (from.includes(ALIAS_SEPARATOR)) {
    const [table, alias] = from.split(ALIAS_SEPARATOR).map(trim)

    return AliasNode.create(parseTable(table), IdentifierNode.create(alias))
  } else {
    return parseTable(from)
  }
}

export function parseTable(from: string): TableNode {
  const SCHEMA_SEPARATOR = '.'

  if (from.includes(SCHEMA_SEPARATOR)) {
    const [schema, table] = from.split(SCHEMA_SEPARATOR).map(trim)

    return TableNode.createWithSchema(schema, table)
  } else {
    return TableNode.create(from)
  }
}

function trim(str: string): string {
  return str.trim()
}
