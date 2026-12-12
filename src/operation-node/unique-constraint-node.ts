import { freeze } from '../util/object-utils.js'
import { IdentifierNode } from './identifier-node.js'
import type { OperationNode } from './operation-node.js'

export interface UniqueConstraintNode extends OperationNode {
  readonly kind: 'UniqueConstraintNode'
  readonly columns: ReadonlyArray<OperationNode>
  readonly name?: IdentifierNode
  readonly nullsNotDistinct?: boolean
  readonly deferrable?: boolean
  readonly initiallyDeferred?: boolean
}

export type UniqueConstraintNodeProps = Omit<
  Partial<UniqueConstraintNode>,
  'kind'
>

type UniqueConstraintNodeFactory = Readonly<{
  is(node: OperationNode): node is UniqueConstraintNode
  create(
    columns: OperationNode[],
    constraintName?: string,
    nullsNotDistinct?: boolean,
  ): UniqueConstraintNode
  cloneWith(
    node: UniqueConstraintNode,
    props: UniqueConstraintNodeProps,
  ): UniqueConstraintNode
}>

/**
 * @internal
 */
export const UniqueConstraintNode: UniqueConstraintNodeFactory = freeze({
  is(node: OperationNode): node is UniqueConstraintNode {
    return node.kind === 'UniqueConstraintNode'
  },

  create(
    columns: OperationNode[],
    constraintName?: string,
    nullsNotDistinct?: boolean,
  ): UniqueConstraintNode {
    return freeze({
      kind: 'UniqueConstraintNode',
      columns: freeze(columns),
      name: constraintName ? IdentifierNode.create(constraintName) : undefined,
      nullsNotDistinct,
    })
  },

  cloneWith(
    node: UniqueConstraintNode,
    props: UniqueConstraintNodeProps,
  ): UniqueConstraintNode {
    return freeze({ ...node, ...props })
  },
})
