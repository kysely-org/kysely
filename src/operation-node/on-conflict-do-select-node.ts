import { freeze } from '../util/object-utils.js'
import type { OperationNode } from './operation-node.js'
import type { SelectModifierNode } from './select-modifier-node.js'
import type { WhereNode } from './where-node.js'

export type OnConflictDoSelectNodeProps = Omit<
  OnConflictDoSelectNode,
  'kind' | 'where'
>

export interface OnConflictDoSelectNode extends OperationNode {
  readonly kind: 'OnConflictDoSelectNode'
  readonly locking?: SelectModifierNode
  readonly where?: WhereNode
}

type OnConflictDoSelectNodeFactory = Readonly<{
  is(node: OperationNode): node is OnConflictDoSelectNode
  create(): Readonly<OnConflictDoSelectNode>
  cloneWith(
    node: OnConflictDoSelectNode,
    props: OnConflictDoSelectNodeProps,
  ): Readonly<OnConflictDoSelectNode>
}>

/**
 * @internal
 */
export const OnConflictDoSelectNode: OnConflictDoSelectNodeFactory =
  freeze<OnConflictDoSelectNodeFactory>({
    is(node): node is OnConflictDoSelectNode {
      return node.kind === 'OnConflictDoSelectNode'
    },

    create() {
      return freeze({
        kind: 'OnConflictDoSelectNode',
      })
    },

    cloneWith(node, props) {
      return freeze({
        ...node,
        ...props,
      })
    },
  })
