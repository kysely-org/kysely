import { AddColumnNode } from '../operation-node/add-column-node.js'
import { AlterTableNode } from '../operation-node/alter-table-node.js'
import { ColumnDefinitionNode } from '../operation-node/column-definition-node.js'
import { DropColumnNode } from '../operation-node/drop-column-node.js'
import { IdentifierNode } from '../operation-node/identifier-node.js'
import type { OperationNodeSource } from '../operation-node/operation-node-source.js'
import { RenameColumnNode } from '../operation-node/rename-column-node.js'
import type { CompiledQuery } from '../query-compiler/compiled-query.js'
import type { Compilable } from '../util/compilable.js'
import { freeze, isString, noop } from '../util/object-utils.js'
import {
  ColumnDefinitionBuilder,
  type ColumnDefinitionBuilderCallback,
} from './column-definition-builder.js'
import type { QueryId } from '../util/query-id.js'
import type { QueryExecutor } from '../query-executor/query-executor.js'
import { ModifyColumnNode } from '../operation-node/modify-column-node.js'
import {
  type DataTypeExpression,
  parseDataTypeExpression,
} from '../parser/data-type-parser.js'
import {
  ForeignKeyConstraintBuilder,
  type ForeignKeyConstraintBuilderCallback,
} from './foreign-key-constraint-builder.js'
import { AddConstraintNode } from '../operation-node/add-constraint-node.js'
import { UniqueConstraintNode } from '../operation-node/unique-constraint-node.js'
import { CheckConstraintNode } from '../operation-node/check-constraint-node.js'
import { ForeignKeyConstraintNode } from '../operation-node/foreign-key-constraint-node.js'
import { ColumnNode } from '../operation-node/column-node.js'
import { parseTable } from '../parser/table-parser.js'
import { DropConstraintNode } from '../operation-node/drop-constraint-node.js'
import type { Expression } from '../expression/expression.js'
import {
  AlterColumnBuilder,
  type AlterColumnBuilderCallback,
} from './alter-column-builder.js'
import { AlterTableExecutor } from './alter-table-executor.js'
import { AlterTableAddForeignKeyConstraintBuilder } from './alter-table-add-foreign-key-constraint-builder.js'
import { AlterTableDropConstraintBuilder } from './alter-table-drop-constraint-builder.js'
import { PrimaryKeyConstraintNode } from '../operation-node/primary-key-constraint-node.js'
import { DropIndexNode } from '../operation-node/drop-index-node.js'
import { AddIndexNode } from '../operation-node/add-index-node.js'
import { AlterTableAddIndexBuilder } from './alter-table-add-index-builder.js'
import {
  UniqueConstraintNodeBuilder,
  type UniqueConstraintNodeBuilderCallback,
} from './unique-constraint-builder.js'
import {
  PrimaryKeyConstraintBuilder,
  type PrimaryKeyConstraintBuilderCallback,
} from './primary-key-constraint-builder.js'
import {
  CheckConstraintBuilder,
  type CheckConstraintBuilderCallback,
} from './check-constraint-builder.js'
import { RenameConstraintNode } from '../operation-node/rename-constraint-node.js'
import {
  type ExpressionOrFactory,
  parseExpression,
} from '../parser/expression-parser.js'
import {
  DropColumnBuilder,
  type DropColumnBuilderCallback,
} from './drop-column-builder.js'
import type { AbortableQueryOptions } from '../util/abort.js'

/**
 * This builder can be used to create a `alter table` query.
 */
export class AlterTableBuilder implements ColumnAlteringInterface {
  readonly #props: AlterTableBuilderProps

  constructor(props: AlterTableBuilderProps) {
    this.#props = freeze(props)
  }

  /**
   * Renames the table.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema.alterTable('person').renameTo('person_backup').execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" rename to "person_backup"
   * ```
   */
  renameTo(newTableName: string): AlterTableExecutor {
    return new AlterTableExecutor({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        renameTo: parseTable(newTableName),
      }),
    })
  }

  /**
   * Moves the table to another schema.
   *
   * Only supported by PostgreSQL.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema.alterTable('person').setSchema('archive').execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" set schema "archive"
   * ```
   */
  setSchema(newSchema: string): AlterTableExecutor {
    return new AlterTableExecutor({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        setSchema: IdentifierNode.create(newSchema),
      }),
    })
  }

  /**
   * Alters a column using the provided callback.
   *
   * The callback must return exactly one alteration. To alter multiple properties
   * of a column, call `alterColumn` separately for each property. Support for
   * individual alterations and multiple alterations in one query varies by dialect.
   * SQLite doesn't support `alter column`.
   *
   * For MySQL column definitions, see {@link modifyColumn}.
   *
   * ### Examples
   *
   * Set a default and make a column non-nullable on PostgreSQL:
   *
   * ```ts
   * await db.schema
   *   .alterTable('person')
   *   .alterColumn('first_name', (ac) => ac.setDefault('Anonymous'))
   *   .alterColumn('first_name', (ac) => ac.setNotNull())
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" alter column "first_name" set default 'Anonymous', alter column "first_name" set not null
   * ```
   */
  alterColumn(
    column: string,
    alteration: AlterColumnBuilderCallback,
  ): AlterTableColumnAlteringBuilder {
    const builder = alteration(new AlterColumnBuilder(column))

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        builder.toOperationNode(),
      ),
    })
  }

  /**
   * Drops a column from the table.
   *
   * Use the callback to add `if exists` on dialects that support it.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema
   *   .alterTable('person')
   *   .dropColumn('middle_name', (dc) => dc.ifExists())
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" drop column if exists "middle_name"
   * ```
   */
  dropColumn(
    column: string,
    build: DropColumnBuilderCallback = noop,
  ): AlterTableColumnAlteringBuilder {
    const builder = build(
      new DropColumnBuilder({ node: DropColumnNode.create(column) }),
    )

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        builder.toOperationNode(),
      ),
    })
  }

  /**
   * Renames a column in the table.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema
   *   .alterTable('person')
   *   .renameColumn('first_name', 'given_name')
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" rename column "first_name" to "given_name"
   * ```
   */
  renameColumn(
    column: string,
    newColumn: string,
  ): AlterTableColumnAlteringBuilder {
    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        RenameColumnNode.create(column, newColumn),
      ),
    })
  }

  addColumn(
    columnName: string,
    dataType: DataTypeExpression,
    build: ColumnDefinitionBuilderCallback = noop,
  ): AlterTableColumnAlteringBuilder {
    const builder = build(
      new ColumnDefinitionBuilder(
        ColumnDefinitionNode.create(
          columnName,
          parseDataTypeExpression(dataType),
        ),
      ),
    )

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        AddColumnNode.create(builder.toOperationNode()),
      ),
    })
  }

  /**
   * Changes a column definition using MySQL's `modify column` syntax.
   *
   * Only supported by MySQL. Include all attributes that should remain on the
   * column, such as `not null` and its default value.
   *
   * For `alter column` syntax, see {@link alterColumn}.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema
   *   .alterTable('person')
   *   .modifyColumn('first_name', 'varchar(255)', (col) => col.notNull())
   *   .execute()
   * ```
   *
   * The generated SQL (MySQL):
   *
   * ```sql
   * alter table `person` modify column `first_name` varchar(255) not null
   * ```
   */
  modifyColumn(
    columnName: string,
    dataType: DataTypeExpression,
    build: ColumnDefinitionBuilderCallback = noop,
  ): AlterTableColumnAlteringBuilder {
    const builder = build(
      new ColumnDefinitionBuilder(
        ColumnDefinitionNode.create(
          columnName,
          parseDataTypeExpression(dataType),
        ),
      ),
    )

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        ModifyColumnNode.create(builder.toOperationNode()),
      ),
    })
  }

  /**
   * See {@link CreateTableBuilder.addUniqueConstraint}
   */
  addUniqueConstraint(
    constraintName: string,
    columns: ReadonlyArray<string | ExpressionOrFactory<any, any, any>>,
    build: UniqueConstraintNodeBuilderCallback = noop,
  ): AlterTableExecutor {
    const uniqueConstraintBuilder = build(
      new UniqueConstraintNodeBuilder(
        UniqueConstraintNode.create(
          columns.map((column) =>
            isString(column)
              ? ColumnNode.create(column)
              : parseExpression(column),
          ),
          constraintName,
        ),
      ),
    )

    return new AlterTableExecutor({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        addConstraint: AddConstraintNode.create(
          uniqueConstraintBuilder.toOperationNode(),
        ),
      }),
    })
  }

  /**
   * See {@link CreateTableBuilder.addCheckConstraint}
   */
  addCheckConstraint(
    constraintName: string,
    checkExpression: Expression<any>,
    build: CheckConstraintBuilderCallback = noop,
  ): AlterTableExecutor {
    const constraintBuilder = build(
      new CheckConstraintBuilder(
        CheckConstraintNode.create(
          checkExpression.toOperationNode(),
          constraintName,
        ),
      ),
    )

    return new AlterTableExecutor({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        addConstraint: AddConstraintNode.create(
          constraintBuilder.toOperationNode(),
        ),
      }),
    })
  }

  /**
   * See {@link CreateTableBuilder.addForeignKeyConstraint}
   *
   * Returns a constraint builder that can be used to configure and execute the
   * query. You can also configure the constraint using the last callback argument.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema
   *   .alterTable('pet')
   *   .addForeignKeyConstraint(
   *     'pet_owner_id_foreign',
   *     ['owner_id'],
   *     'person',
   *     ['id'],
   *     (fk) => fk.onDelete('cascade'),
   *   )
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "pet" add constraint "pet_owner_id_foreign" foreign key ("owner_id") references "person" ("id") on delete cascade
   * ```
   */
  addForeignKeyConstraint(
    constraintName: string,
    columns: ReadonlyArray<string>,
    targetTable: string,
    targetColumns: ReadonlyArray<string>,
    build: ForeignKeyConstraintBuilderCallback = noop,
  ): AlterTableAddForeignKeyConstraintBuilder {
    const constraintBuilder = build(
      new ForeignKeyConstraintBuilder(
        ForeignKeyConstraintNode.create(
          columns.map(ColumnNode.create),
          parseTable(targetTable),
          targetColumns.map(ColumnNode.create),
          constraintName,
        ),
      ),
    )

    return new AlterTableAddForeignKeyConstraintBuilder({
      ...this.#props,
      constraintBuilder,
    })
  }

  /**
   * See {@link CreateTableBuilder.addPrimaryKeyConstraint}
   */
  addPrimaryKeyConstraint(
    constraintName: string,
    columns: ReadonlyArray<string>,
    build: PrimaryKeyConstraintBuilderCallback = noop,
  ): AlterTableExecutor {
    const constraintBuilder = build(
      new PrimaryKeyConstraintBuilder(
        PrimaryKeyConstraintNode.create(columns, constraintName),
      ),
    )

    return new AlterTableExecutor({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        addConstraint: AddConstraintNode.create(
          constraintBuilder.toOperationNode(),
        ),
      }),
    })
  }

  /**
   * Drops a named constraint.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema
   *   .alterTable('person')
   *   .dropConstraint('person_email_unique')
   *   .ifExists()
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" drop constraint if exists "person_email_unique"
   * ```
   */
  dropConstraint(constraintName: string): AlterTableDropConstraintBuilder {
    return new AlterTableDropConstraintBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        dropConstraint: DropConstraintNode.create(constraintName),
      }),
    })
  }

  /**
   * Renames a constraint. Only supported by PostgreSQL.
   *
   * ### Examples
   *
   * ```ts
   * await db.schema
   *   .alterTable('person')
   *   .renameConstraint('person_email_unique', 'person_email_key')
   *   .execute()
   * ```
   *
   * The generated SQL (PostgreSQL):
   *
   * ```sql
   * alter table "person" rename constraint "person_email_unique" to "person_email_key"
   * ```
   */
  renameConstraint(
    oldName: string,
    newName: string,
  ): AlterTableDropConstraintBuilder {
    return new AlterTableDropConstraintBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        renameConstraint: RenameConstraintNode.create(oldName, newName),
      }),
    })
  }

  /**
   * This can be used to add index to table.
   *
   *  ### Examples
   *
   * ```ts
   * db.schema.alterTable('person')
   *   .addIndex('person_email_index')
   *   .column('email')
   *   .unique()
   *   .execute()
   * ```
   *
   * The generated SQL (MySQL):
   *
   * ```sql
   * alter table `person` add unique index `person_email_index` (`email`)
   * ```
   */
  addIndex(indexName: string): AlterTableAddIndexBuilder {
    return new AlterTableAddIndexBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        addIndex: AddIndexNode.create(indexName),
      }),
    })
  }

  /**
   * This can be used to drop index from table.
   *
   * ### Examples
   *
   * ```ts
   * db.schema.alterTable('person')
   *   .dropIndex('person_email_index')
   *   .execute()
   * ```
   *
   * The generated SQL (MySQL):
   *
   * ```sql
   * alter table `person` drop index `test_first_name_index`
   * ```
   */
  dropIndex(indexName: string): AlterTableExecutor {
    return new AlterTableExecutor({
      ...this.#props,
      node: AlterTableNode.cloneWithTableProps(this.#props.node, {
        dropIndex: DropIndexNode.create(indexName),
      }),
    })
  }

  /**
   * Calls the given function passing `this` as the only argument.
   *
   * See {@link CreateTableBuilder.$call}
   */
  $call<T>(func: (qb: this) => T): T {
    return func(this)
  }
}

export interface AlterTableBuilderProps {
  readonly executor: QueryExecutor
  readonly node: AlterTableNode
  readonly queryId: QueryId
}

export interface ColumnAlteringInterface {
  alterColumn(
    column: string,
    alteration: AlterColumnBuilderCallback,
  ): ColumnAlteringInterface

  dropColumn(column: string): ColumnAlteringInterface

  renameColumn(column: string, newColumn: string): ColumnAlteringInterface

  /**
   * See {@link CreateTableBuilder.addColumn}
   */
  addColumn(
    columnName: string,
    dataType: DataTypeExpression,
    build?: ColumnDefinitionBuilderCallback,
  ): ColumnAlteringInterface

  /**
   * Creates an `alter table modify column` query. The `modify column` statement
   * is only implemeted by MySQL and oracle AFAIK. On other databases you
   * should use the `alterColumn` method.
   */
  modifyColumn(
    columnName: string,
    dataType: DataTypeExpression,
    build: ColumnDefinitionBuilderCallback,
  ): ColumnAlteringInterface
}

export class AlterTableColumnAlteringBuilder
  implements ColumnAlteringInterface, OperationNodeSource, Compilable
{
  readonly #props: AlterTableColumnAlteringBuilderProps

  constructor(props: AlterTableColumnAlteringBuilderProps) {
    this.#props = freeze(props)
  }

  alterColumn(
    column: string,
    alteration: AlterColumnBuilderCallback,
  ): AlterTableColumnAlteringBuilder {
    const builder = alteration(new AlterColumnBuilder(column))

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        builder.toOperationNode(),
      ),
    })
  }

  dropColumn(
    column: string,
    build: DropColumnBuilderCallback = noop,
  ): AlterTableColumnAlteringBuilder {
    const builder = build(
      new DropColumnBuilder({ node: DropColumnNode.create(column) }),
    )

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        builder.toOperationNode(),
      ),
    })
  }

  renameColumn(
    column: string,
    newColumn: string,
  ): AlterTableColumnAlteringBuilder {
    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        RenameColumnNode.create(column, newColumn),
      ),
    })
  }

  addColumn(
    columnName: string,
    dataType: DataTypeExpression,
    build: ColumnDefinitionBuilderCallback = noop,
  ): AlterTableColumnAlteringBuilder {
    const builder = build(
      new ColumnDefinitionBuilder(
        ColumnDefinitionNode.create(
          columnName,
          parseDataTypeExpression(dataType),
        ),
      ),
    )

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        AddColumnNode.create(builder.toOperationNode()),
      ),
    })
  }

  modifyColumn(
    columnName: string,
    dataType: DataTypeExpression,
    build: ColumnDefinitionBuilderCallback = noop,
  ): AlterTableColumnAlteringBuilder {
    const builder = build(
      new ColumnDefinitionBuilder(
        ColumnDefinitionNode.create(
          columnName,
          parseDataTypeExpression(dataType),
        ),
      ),
    )

    return new AlterTableColumnAlteringBuilder({
      ...this.#props,
      node: AlterTableNode.cloneWithColumnAlteration(
        this.#props.node,
        ModifyColumnNode.create(builder.toOperationNode()),
      ),
    })
  }

  toOperationNode(): AlterTableNode {
    return this.#props.executor.transformQuery(
      this.#props.node,
      this.#props.queryId,
    )
  }

  compile(): CompiledQuery {
    return this.#props.executor.compileQuery(
      this.toOperationNode(),
      this.#props.queryId,
    )
  }

  async execute(options?: AbortableQueryOptions): Promise<void> {
    await this.#props.executor.executeQuery(this.compile(), options)
  }
}

export interface AlterTableColumnAlteringBuilderProps extends AlterTableBuilderProps {}
