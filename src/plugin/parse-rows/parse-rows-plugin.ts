import type { QueryResult } from '../../driver/database-connection.js'
import type { StandardSchemaV1 } from '../../util/standard-schema.js'
import type { UnknownRow } from '../../util/type-utils.js'
import type {
  KyselyPlugin,
  PluginTransformQueryArgs,
  PluginTransformResultArgs,
} from '../kysely-plugin.js'

/**
 * Parses result rows with a Standard Schema. Used by `$parseRows` and the
 * `rowSchema` option of `executeQuery`.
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
        { cause: result.issues },
      )
    }

    return result.value as UnknownRow
  }
}

function formatIssue({ message, path }: StandardSchemaV1.Issue): string {
  if (!path?.length) {
    return message
  }

  let formattedPath = ''

  for (let i = 0; i < path.length; i++) {
    const segment = path[i]
    const key = typeof segment === 'object' ? segment.key : segment

    formattedPath += `${i ? '->' : ''}${typeof key === 'string' ? JSON.stringify(key) : String(key)}`
  }

  return `${message} @ ${formattedPath}`
}
