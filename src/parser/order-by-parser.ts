import {
  type DynamicReferenceBuilder,
  isDynamicReferenceBuilder,
} from '../dynamic/dynamic-reference-builder.js'
import type { OperationNode } from '../operation-node/operation-node.js'
import { OrderByItemNode } from '../operation-node/order-by-item-node.js'
import { RawNode } from '../operation-node/raw-node.js'
import { OrderByItemBuilder } from '../query-builder/order-by-item-builder.js'
import {
  type ExpressionOrFactory,
  isExpressionOrFactory,
  parseExpression,
} from './expression-parser.js'
import {
  type StringReference,
  parseStringReference,
} from './reference-parser.js'

export type OrderByExpression<DB, TB extends keyof DB, O> =
  | StringReference<DB, TB>
  | (keyof O & string)
  | ExpressionOrFactory<DB, TB, any>
  | DynamicReferenceBuilder<any>

export type OrderByModifiers =
  OrderByDirection | OrderByModifiersCallbackExpression

export type OrderByDirection = 'asc' | 'desc'

export function isOrderByDirection(thing: unknown): thing is OrderByDirection {
  return thing === 'asc' || thing === 'desc'
}

export type OrderByModifiersCallbackExpression = (
  builder: OrderByItemBuilder,
) => OrderByItemBuilder

export function parseOrderByItem(
  expr: OrderByExpression<any, any, any>,
  modifiers?: OrderByModifiers,
): OrderByItemNode {
  const parsedRef = parseOrderByExpression(expr)

  if (OrderByItemNode.is(parsedRef)) {
    if (modifiers) {
      throw new Error('Cannot specify direction twice!')
    }

    return parsedRef
  }

  return parseOrderByWithModifiers(parsedRef, modifiers)
}

function parseOrderByExpression(
  expr: OrderByExpression<any, any, any>,
): OperationNode {
  if (isExpressionOrFactory(expr)) {
    return parseExpression(expr)
  }

  if (isDynamicReferenceBuilder(expr)) {
    return expr.toOperationNode()
  }

  return parseStringReference(expr)
}

function parseOrderByWithModifiers(
  expr: OperationNode,
  modifiers: OrderByModifiers | undefined,
): OrderByItemNode {
  if (typeof modifiers === 'string') {
    if (!isOrderByDirection(modifiers)) {
      throw new Error(`Invalid order by direction: ${modifiers}`)
    }

    return OrderByItemNode.create(expr, RawNode.createWithSql(modifiers))
  }

  const node = OrderByItemNode.create(expr)

  if (!modifiers) {
    return node
  }

  return modifiers(new OrderByItemBuilder({ node })).toOperationNode()
}
