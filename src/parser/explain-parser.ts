import type { ArrayItemType } from '../util/type-utils.js'

export const EXPLAIN_FORMATS = [
  'text',
  'xml',
  'json',
  'yaml',
  'traditional',
  'tree',
] as const

export type ExplainFormat = ArrayItemType<typeof EXPLAIN_FORMATS>

export function parseExplainFormat(
  format: ExplainFormat | undefined,
): ExplainFormat | undefined {
  if (format === undefined || EXPLAIN_FORMATS.includes(format)) {
    return format
  }

  throw new Error(`invalid ExplainFormat ${format}`)
}
