import type { InsertQueryBuilder } from '../query-builder/insert-query-builder.js'
import type { InsertResult } from '../query-builder/insert-result.js'
import type {
  ExtractTableAlias,
  ShadowTableWith,
  SimpleTableReference,
} from './table-parser.js'

export type InsertInto<DB, TE extends SimpleTableReference<DB>> = [TE] extends [
  keyof DB,
]
  ? InsertQueryBuilder<DB, ExtractTableAlias<DB, TE>, InsertResult>
  : [TE] extends [`${infer T} as ${infer A}`]
    ? T extends keyof DB
      ? InsertQueryBuilder<ShadowTableWith<DB, A, DB[T]>, A, InsertResult>
      : never
    : never
