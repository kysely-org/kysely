import { AliasNode } from '../../operation-node/alias-node.js'
import type { AddColumnNode } from '../../operation-node/add-column-node.js'
import type { AlterTableColumnAlterationNode } from '../../operation-node/alter-table-node.js'
import type { DropColumnNode } from '../../operation-node/drop-column-node.js'
import type { OffsetNode } from '../../operation-node/offset-node.js'
import type { MergeQueryNode } from '../../operation-node/merge-query-node.js'
import { DefaultQueryCompiler } from '../../query-compiler/default-query-compiler.js'
import type { CollateNode } from '../../operation-node/collate-node.js'
import type { InsertQueryNode } from '../../operation-node/insert-query-node.js'

const COLLATION_CHAR_REGEX = /^[a-z0-9_]$/i

export class MssqlQueryCompiler extends DefaultQueryCompiler {
  protected override getCurrentParameterPlaceholder(): string {
    return `@${this.numParameters}`
  }

  protected override visitInsertQuery(node: InsertQueryNode): void {
    if (node.into && AliasNode.is(node.into)) {
      throw new Error(
        "MSSQL doesn't support aliasing the target table in an insert query.",
      )
    }

    super.visitInsertQuery(node)
  }

  protected override visitOffset(node: OffsetNode): void {
    super.visitOffset(node)
    this.append(' rows')
  }

  // mssql allows multi-column alterations in a single statement,
  // but you can only use the command keyword/s once.
  // it also doesn't support multiple kinds of commands in the same
  // alter table statement, but we compile that anyway for the sake
  // of WYSIWYG.
  protected override compileColumnAlterations(
    columnAlterations: readonly AlterTableColumnAlterationNode[],
  ): void {
    const nodesByKind: Partial<
      Record<
        AlterTableColumnAlterationNode['kind'],
        AlterTableColumnAlterationNode[]
      >
    > = {}

    for (const columnAlteration of columnAlterations) {
      if (!nodesByKind[columnAlteration.kind]) {
        nodesByKind[columnAlteration.kind] = []
      }

      nodesByKind[columnAlteration.kind]!.push(columnAlteration)
    }

    let first = true

    if (nodesByKind.AddColumnNode) {
      this.append('add ')
      this.compileList(nodesByKind.AddColumnNode)
      first = false
    }

    // multiple of these are not really supported by mssql,
    // but for the sake of WYSIWYG.
    if (nodesByKind.AlterColumnNode) {
      if (!first) {
        this.append(', ')
      }

      this.compileList(nodesByKind.AlterColumnNode)
    }

    if (nodesByKind.DropColumnNode) {
      if (!first) {
        this.append(', ')
      }

      this.append('drop ')
      this.compileList(nodesByKind.DropColumnNode)
      first = false
    }

    // not really supported by mssql, but for the sake of WYSIWYG.
    if (nodesByKind.ModifyColumnNode) {
      if (!first) {
        this.append(', ')
      }

      this.compileList(nodesByKind.ModifyColumnNode)
    }

    // not really supported by mssql, but for the sake of WYSIWYG.
    if (nodesByKind.RenameColumnNode) {
      if (!first) {
        this.append(', ')
      }

      this.compileList(nodesByKind.RenameColumnNode)
    }
  }

  protected override visitAddColumn(node: AddColumnNode): void {
    this.visitNode(node.column)
  }

  protected override visitDropColumn(node: DropColumnNode): void {
    this.append('column ')

    if (node.ifExists) {
      this.append('if exists ')
    }

    this.visitNode(node.column)
  }

  protected override visitMergeQuery(node: MergeQueryNode): void {
    super.visitMergeQuery(node)
    this.append(';')
  }

  protected override visitCollate(node: CollateNode): void {
    this.append('collate ')

    const { name } = node.collation

    for (const char of name) {
      if (!COLLATION_CHAR_REGEX.test(char)) {
        throw new Error(`Invalid collation: ${name}`)
      }
    }

    this.append(name)
  }

  protected override announcesNewColumnDataType(): boolean {
    return false
  }
}
