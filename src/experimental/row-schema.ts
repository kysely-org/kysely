import type { AbortableQueryOptions } from '../util/abort.js'
import type {
  Executable,
  ExecuteTakeFirstOrThrowOptions,
} from '../util/executable.js'
import type { StandardSchemaV1 } from '../util/standard-schema.js'
import type { StreamOptions, Streamable } from '../util/streamable.js'
import type { KyselyTypeError } from '../util/type-error.js'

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

/**
 * @experimental This API is experimental and may change or be removed in any
 * release. Please share feedback in https://github.com/kysely-org/kysely/issues/1856.
 *
 * Wraps a query so that each result row is validated (and possibly
 * transformed) with a [Standard Schema](https://standardschema.dev) before
 * it's returned. The schema's output type becomes the result type.
 *
 * The schema's input type must be compatible with the query's output type.
 * Narrowing is allowed, e.g. validating that a `string` column holds an
 * application-side enum value.
 *
 * Throws an `AggregateError` with the schema's issues when a row fails
 * validation. `executeTakeFirst` and `executeTakeFirstOrThrow` only validate
 * the row they return.
 *
 * Only use this when you need runtime guarantees or transformations the type
 * system cannot give you. Kysely's result types are already inferred from your
 * queries.
 *
 * ### Examples
 *
 * ```ts
 * import { withRowSchema } from 'kysely/experimental'
 * import * as z from 'zod'
 *
 * const personSchema = z.object({
 *   id: z.number(),
 *   gender: z.enum(['male', 'female', 'other']),
 *   has_pets: z.enum(['Y', 'N']).transform((value) => value === 'Y'),
 * })
 *
 * const persons = await withRowSchema(
 *   db
 *     .selectFrom('person')
 *     .select(['id', 'gender', 'has_pets'])
 *     .where('gender', 'is not', null),
 *   personSchema,
 * ).execute()
 * ```
 */
export function withRowSchema<
  Q extends Executable<any>,
  S extends StandardSchemaV1,
>(
  query: Q,
  rowSchema: S & ValidRowSchema<RowOf<Q>, S>,
): RowSchemaExecutable<StandardSchemaV1.InferOutput<S>> &
  (Q extends Streamable<any>
    ? RowSchemaStreamable<StandardSchemaV1.InferOutput<S>>
    : unknown) {
  const executable: RowSchemaExecutable<unknown> &
    Partial<RowSchemaStreamable<unknown>> = {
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

  if (isStreamable(query)) {
    executable.stream = async function* (chunkSizeOrOptions) {
      let index = 0

      for await (const row of query.stream(chunkSizeOrOptions)) {
        yield await parseRow(rowSchema, row, index++)
      }
    }
  }

  return executable as never
}

type RowOf<Q extends Executable<any>> = Awaited<
  ReturnType<Q['execute']>
>[number]

type ValidRowSchema<O, S extends StandardSchemaV1> = [O] extends [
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
        ? [O[K]] extends [I[K]]
          ? never
          : [I[K]] extends [O[K]]
            ? never
            : K
        : {} extends Pick<I, K>
          ? never
          : K
    }[keyof I]

function isStreamable(value: object): value is Streamable<unknown> {
  return typeof (value as Partial<Streamable<unknown>>).stream === 'function'
}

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
