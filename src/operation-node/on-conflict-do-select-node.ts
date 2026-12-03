import { freeze } from '../util/object-utils.js'
import type { OperationNode } from './operation-node.js'
import type { SelectLockStrength } from './select-modifier-node.js'
import type { WhereNode } from './where-node.js'

export interface OnConflictDoSelectNode extends OperationNode {
  readonly kind: 'OnConflictDoSelectNode'
  readonly for?: SelectLockStrength
  readonly where?: WhereNode
}

type OnConflictDoSelectNodeFactory = Readonly<{
  is(node: OperationNode): node is OnConflictDoSelectNode
  create(): Readonly<OnConflictDoSelectNode>
  cloneWithFor(
    node: OnConflictDoSelectNode,
    lockStrength: SelectLockStrength,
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

    cloneWithFor(node, lockStrength) {
      return freeze({
        ...node,
        for: lockStrength,
      })
    },
  })
