import type { AbortableQueryOptions } from './abort.js'
import type {
  Executable,
  ExecuteTakeFirstOrThrowOptions,
} from './executable.js'
import type { StandardSchemaV1 } from './standard-schema.js'
import type { StreamOptions, Streamable } from './streamable.js'
import type { KyselyTypeError } from './type-error.js'

export interface RowSchemaExecutable<R> {
  /**
   * Executes the query, validates each row with the row schema and returns
   * an array of the parsed rows.
   */
  execute(options?: AbortableQueryOptions): Promise<R[]>

  /**
   * Executes the query and returns the first row parsed with the row schema,
   * or undefined if the query returned no rows.
   */
  executeTakeFirst(options?: AbortableQueryOptions): Promise<R | undefined>

  /**
   * Executes the query and returns the first row parsed with the row schema,
   * or throws if the query returned no rows.
   */
  executeTakeFirstOrThrow(
    options?:
      | ExecuteTakeFirstOrThrowOptions
      | ExecuteTakeFirstOrThrowOptions['errorConstructor'],
  ): Promise<R>
}

export interface RowSchemaStreamable<R> {
  /**
   * Executes the query and streams the rows, validating each one with the row
   * schema as it's yielded.
   */
  stream(
    chunkSizeOrOptions?: StreamOptions | StreamOptions['chunkSize'],
  ): AsyncIterableIterator<R>
}

export function createRowSchemaExecutable(
  query: Executable<unknown>,
  rowSchema: StandardSchemaV1,
): RowSchemaExecutable<unknown> {
  return {
    async execute(options) {
      const rows = await query.execute(options)

      return Promise.all(
        rows.map((row, index) => parseRow(rowSchema, row, index)),
      )
    },

    async executeTakeFirst(options) {
      const row = await query.executeTakeFirst(options)

      return row === undefined ? undefined : parseRow(rowSchema, row, 0)
    },

    async executeTakeFirstOrThrow(options) {
      const row = await query.executeTakeFirstOrThrow(options)

      return parseRow(rowSchema, row, 0)
    },
  }
}

export function createRowSchemaQuery(
  query: Executable<unknown> & Streamable<unknown>,
  rowSchema: StandardSchemaV1,
): RowSchemaExecutable<unknown> & RowSchemaStreamable<unknown> {
  return {
    ...createRowSchemaExecutable(query, rowSchema),

    async *stream(chunkSizeOrOptions) {
      let index = 0

      for await (const row of query.stream(chunkSizeOrOptions)) {
        yield await parseRow(rowSchema, row, index++)
      }
    },
  }
}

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

async function parseRow(
  rowSchema: StandardSchemaV1,
  row: unknown,
  index: number,
): Promise<unknown> {
  const result = await rowSchema['~standard'].validate(row)

  if (result.issues) {
    throw new AggregateError(
      result.issues.map(formatIssue),
      `Result row at index ${index} has failed parsing! Check \`.errors\` for more details.`,
    )
  }

  return result.value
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
