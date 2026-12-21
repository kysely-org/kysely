import type { SelectQueryBuilder } from '../query-builder/select-query-builder.js'
import type {
  ExtractTableAlias,
  From,
  FromTables,
  ShadowTableWith,
  TableExpressionOrList,
} from './table-parser.js'

export type SelectFrom<
  DB,
  TB extends keyof DB,
  TE extends TableExpressionOrList<DB, TB>,
> = [TE] extends [keyof DB]
  ? // ExtractTableAlias is needed for the case where DB == any. Without it:
    // selectFrom('person as p') --> SelectQueryBuilder<DB, 'person as p', {}>
    SelectQueryBuilder<DB, TB | ExtractTableAlias<DB, TE>, {}>
  : [TE] extends [`${infer T} as ${infer A}`]
    ? T extends keyof DB
      ? SelectQueryBuilder<ShadowTableWith<DB, A, DB[T]>, TB | A, {}>
      : never
    : TE extends ReadonlyArray<infer T>
      ? SelectQueryBuilder<
          From<DB, T>,
          string extends keyof DB ? string : FromTables<DB, TB, T>,
          {}
        >
      : SelectQueryBuilder<From<DB, TE>, FromTables<DB, TB, TE>, {}>
