import { EXPLAIN_FORMATS, type ExplainFormat } from '../util/explainable.js'

export function parseExplainFormat(
  format: ExplainFormat | undefined,
): ExplainFormat | undefined {
  if (format === undefined || EXPLAIN_FORMATS.includes(format)) {
    return format
  }

  throw new Error(`invalid ExplainFormat ${format}`)
}
