import type { StandardSchemaV1 } from './standard-schema.js'
import type { KyselyTypeError } from './type-error.js'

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
