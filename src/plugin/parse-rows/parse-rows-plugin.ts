import type { QueryResult } from '../../driver/database-connection.js'
import type { StandardSchemaV1 } from '../../util/standard-schema.js'
import type { KyselyTypeError } from '../../util/type-error.js'
import type { UnknownRow } from '../../util/type-utils.js'
import type {
  KyselyPlugin,
  PluginTransformQueryArgs,
  PluginTransformResultArgs,
} from '../kysely-plugin.js'

/**
 * Parses result rows with a Standard Schema. Used by `$parseRows` and the
 * `rowSchema` option of `executeQuery`.
 *
 * WARNING! This should never be part of the public API. Users should never use this.
 * This is an internal helper.
 *
 * @internal
 */
export class ParseRowsPlugin implements KyselyPlugin {
  readonly #rowSchema: StandardSchemaV1

  constructor(rowSchema: StandardSchemaV1) {
    this.#rowSchema = rowSchema
  }

  transformQuery(args: PluginTransformQueryArgs) {
    return args.node
  }

  async transformResult(
    args: PluginTransformResultArgs,
  ): Promise<QueryResult<UnknownRow>> {
    const { result } = args

    return {
      ...result,
      rows: await Promise.all(
        result.rows.map((row, index) => this.#parseRow(row, index)),
      ),
    }
  }

  async #parseRow(row: UnknownRow, index: number): Promise<UnknownRow> {
    const result = await this.#rowSchema['~standard'].validate(row)

    if (result.issues) {
      throw new AggregateError(
        result.issues.map(formatIssue),
        `Result row at index ${index} has failed parsing! Check \`.errors\` for more details.`,
      )
    }

    return result.value as UnknownRow
  }
}

function formatIssue({ message, path }: StandardSchemaV1.Issue): string {
  if (!path?.length) {
    return message
  }

  return `${message} @ ${path
    .map((segment) => (typeof segment === 'object' ? segment.key : segment))
    .map(String)
    .join('->')}`
}

export interface RowSchemaOptions<R, S extends StandardSchemaV1> {
  /**
   * A [Standard Schema](https://standardschema.dev) to validate (and possibly
   * transform) each result row with. The schema's output type becomes the
   * result type, and its input type must be compatible with the query's output
   * type.
   *
   * Throws an `AggregateError` with the schema's issues when a row fails
   * validation.
   *
   * @experimental This API is experimental and may change or be removed in any
   * release. Please share feedback in https://github.com/kysely-org/kysely/issues/1856.
   */
  readonly rowSchema?: S & ValidRowSchema<R, S>
}

export type RowSchemaOutput<R, S extends StandardSchemaV1> = [S] extends [never]
  ? R
  : StandardSchemaV1.InferOutput<S>

export type ValidRowSchema<O, S extends StandardSchemaV1> = [O] extends [
  StandardSchemaV1.InferInput<S>,
]
  ? unknown
  : unknown extends O
    ? unknown
    : [RowSchemaMismatch<O, StandardSchemaV1.InferInput<S>>] extends [never]
      ? unknown
      : KyselyTypeError<`rowSchema's input type is incompatible with the query's output type at key: ${RowSchemaMismatch<
          O,
          StandardSchemaV1.InferInput<S>
        > &
          string}`>

type RowSchemaMismatch<O, I> = unknown extends I
  ? never
  : {
      [K in keyof I]-?: K extends keyof O
        ? {} extends Pick<I, K>
          ? IncomparableKey<O[K], I[K], K>
          : {} extends Pick<O, K>
            ? K
            : IncomparableKey<O[K], I[K], K>
        : {} extends Pick<I, K>
          ? never
          : K
    }[keyof I]

type IncomparableKey<A, B, K> = [A] extends [B]
  ? never
  : [B] extends [A]
    ? never
    : K
