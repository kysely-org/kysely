import { isObject } from '../util/object-utils.js'

const TRANSACTION_ERROR_SOURCE_PROPERTY: unique symbol = Symbol.for(
  'kysely.transactionErrorSource',
)

/**
 * Records the transaction an error was raised for.
 *
 * A handle that outlives its transaction throws when used, and that error can
 * surface inside an unrelated transaction. Recording the source lets
 * {@link isTransactionErrorFor} tell the two apart.
 *
 * Errors that cannot carry the mark (e.g. frozen ones) are left alone; they
 * are then treated as belonging to whichever transaction is running.
 */
export function markTransactionErrorSource(
  error: unknown,
  source: object,
): void {
  if (!isObject(error) || !Object.isExtensible(error)) {
    return
  }

  Object.defineProperty(error, TRANSACTION_ERROR_SOURCE_PROPERTY, {
    value: source,
  })
}

/**
 * Returns `true` unless the error records a different transaction as its
 * source.
 *
 * An unmarked error belongs to whichever transaction is running, which is the
 * case for errors marked by a {@link DatabaseConnection} implementation
 * through {@link markAsAbortedTransactionErrorOrThrow} or
 * {@link markAsCommittedTransactionErrorOrThrow}.
 */
export function isTransactionErrorFor(error: unknown, source: object): boolean {
  if (!isObject(error)) {
    return true
  }

  const markedSource = (error as Record<symbol, unknown>)[
    TRANSACTION_ERROR_SOURCE_PROPERTY
  ]

  return markedSource === undefined || markedSource === source
}
