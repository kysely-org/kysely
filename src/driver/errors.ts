import { isObject, isString } from '../util/object-utils.js'
import type { DatabaseConnection } from './database-connection.js'

const ABORTED_TRANSACTION_ERROR_PROPERTY: unique symbol = Symbol.for(
  'kysely.AbortedTransactionError',
)

/**
 * Thrown when attempting to use a transaction that the database has aborted,
 * or when committing rolls back without a database error.
 */
export class AbortedTransactionError extends Error {
  override name = 'AbortedTransactionError'

  constructor(options?: ErrorOptions) {
    const cause = options?.cause
    super(
      `Transaction was aborted${isObject(cause) && isString(cause.message) ? `: ${cause.message}` : ''}`,
      options,
    )
    markAsAbortedTransactionError(this)
  }
}

/**
 * Returns `true` if the error is an {@link AbortedTransactionError}, or a database
 * error marked with {@link markAsAbortedTransactionError}.
 *
 * Recognizes errors created or marked by any copy of Kysely.
 */
export function isAbortedTransactionError(error: unknown): boolean {
  return isObject(error) && ABORTED_TRANSACTION_ERROR_PROPERTY in error
}

/**
 * Marks a database error as having aborted the current transaction.
 *
 * For use in {@link DatabaseConnection} implementations when a failing query
 * ends the current transaction, so Kysely can mark the transaction as aborted.
 *
 * If the database rolls back without reporting an error, throw
 * {@link AbortedTransactionError} instead.
 */
export function markAsAbortedTransactionError(error: unknown): void {
  if (isObject(error) && Object.isExtensible(error)) {
    Object.defineProperty(error, ABORTED_TRANSACTION_ERROR_PROPERTY, {
      value: true,
    })
  }
}

const COMMITTED_TRANSACTION_ERROR_PROPERTY: unique symbol = Symbol.for(
  'kysely.CommittedTransactionError',
)

/**
 * Thrown when attempting to use a transaction that is already committed.
 *
 * {@link DatabaseConnection} implementations that can tell the database
 * committed the current transaction (e.g. an implicit commit) should throw
 * this error, so Kysely can mark the transaction as committed.
 */
export class CommittedTransactionError extends Error {
  override name = 'CommittedTransactionError'

  constructor(options?: ErrorOptions) {
    super('Transaction is already committed', options)
    Object.defineProperty(this, COMMITTED_TRANSACTION_ERROR_PROPERTY, {
      value: true,
    })
  }
}

/**
 * Returns `true` if the error is a {@link CommittedTransactionError}.
 *
 * Recognizes errors created by any copy of Kysely.
 */
export function isCommittedTransactionError(error: unknown): boolean {
  return isObject(error) && COMMITTED_TRANSACTION_ERROR_PROPERTY in error
}
