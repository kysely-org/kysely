/**
 * This script removes full-line comments from the generated JavaScript files.
 * Documentation lives in the type definition files, so the comments that
 * TypeScript copies into JavaScript output only add to the package size.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'

const __dirname = dirname(fileURLToPath(import.meta.url))

const distPath = join(__dirname, '../dist')

const BLOCK_COMMENT_START_REGEX = /^\s*\/\*/
const BLOCK_COMMENT_END_REGEX = /\*\/\s*$/
const LINE_COMMENT_REGEX = /^\s*\/\//

for (const file of readdirSync(distPath, {
  recursive: true,
  encoding: 'utf8',
})) {
  if (!file.endsWith('.js')) {
    continue
  }

  const filePath = join(distPath, file)

  const output: string[] = []

  let inBlockComment = false

  for (const line of readFileSync(filePath, 'utf8').split('\n')) {
    if (inBlockComment) {
      inBlockComment = !BLOCK_COMMENT_END_REGEX.test(line)
    } else if (BLOCK_COMMENT_START_REGEX.test(line)) {
      inBlockComment = !BLOCK_COMMENT_END_REGEX.test(line)
    } else if (!LINE_COMMENT_REGEX.test(line)) {
      output.push(line)
    }
  }

  writeFileSync(filePath, output.join('\n'))
}
