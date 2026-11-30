import type { StandardSchemaV1 } from './standard-schema.js'
import type { KyselyTypeError } from './type-error.js'

export interface ResultSchemaOptions<O, S extends StandardSchemaV1> {
  /**
   * A [Standard Schema](https://standardschema.dev) that each result row is
   * validated (and possibly transformed) with before it's returned. The
   * schema's output type becomes the result type.
   *
   * The schema's input type must be compatible with the query's output type.
   * Narrowing is allowed, e.g. validating that a `string` column holds
   * an application-side enum value.
   *
   * Throws an `AggregateError` with the schema's issues when a row fails
   * validation.
   *
   * Only use this when you need runtime guarantees or transformations the
   * type system cannot give you. Kysely's result types are already inferred
   * from your queries.
   *
   * ### Examples
   *
   * ```ts
   * import * as z from 'zod'
   *
   * const personSchema = z.object({
   *   id: z.number(),
   *   gender: z.enum(['male', 'female', 'other']),
   *   has_pets: z.enum(['Y', 'N']).transform((value) => value === 'Y'),
   * })
   *
   * const persons = await db
   *   .selectFrom('person')
   *   .select(['id', 'gender', 'has_pets'])
   *   .where('gender', 'is not', null)
   *   .execute({ resultSchema: personSchema })
   * ```
   */
  readonly resultSchema: S & ValidResultSchema<O, S>
}

export interface AnyResultSchemaOptions {
  readonly resultSchema?: StandardSchemaV1 | undefined
}

type ValidResultSchema<O, S extends StandardSchemaV1> = [O] extends [
  StandardSchemaV1.InferInput<S>,
]
  ? unknown
  : unknown extends O
    ? unknown
    : [ResultSchemaMismatch<O, StandardSchemaV1.InferInput<S>>] extends [never]
      ? unknown
      : KyselyTypeError<`resultSchema's input type is incompatible with the query's output type at key: ${ResultSchemaMismatch<
          O,
          StandardSchemaV1.InferInput<S>
        > &
          string}`>

type ResultSchemaMismatch<O, I> = unknown extends I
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

export async function parseResultRow<S extends StandardSchemaV1>(
  schema: S,
  row: unknown,
  index: number,
): Promise<StandardSchemaV1.InferOutput<S>> {
  const result = await schema['~standard'].validate(row)

  if (result.issues) {
    throw new AggregateError(
      result.issues.map(formatIssue),
      `Result row at index ${index} has failed parsing! Check \`.errors\` for more details.`,
    )
  }

  return result.value as never
}

export function parseResultRows<S extends StandardSchemaV1>(
  schema: S,
  rows: readonly unknown[],
): Promise<StandardSchemaV1.InferOutput<S>[]> {
  return Promise.all(
    rows.map((row, index) => parseResultRow(schema, row, index)),
  )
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
