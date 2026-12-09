/**
 * This script removes full-line comments from the generated JavaScript files.
 * Documentation lives in the type definition files, so the comments that
 * TypeScript copies into JavaScript output only add to the package size.
 */

const fs = require('fs')
const path = require('path')
const forEachFile = require('./util/for-each-file.cjs')

const DIST_PATH = path.join(__dirname, '..', 'dist')

const BLOCK_COMMENT_START_REGEX = /^\s*\/\*/
const BLOCK_COMMENT_END_REGEX = /\*\/\s*$/
const LINE_COMMENT_REGEX = /^\s*\/\//

forEachFile(DIST_PATH, (filePath) => {
  if (!filePath.endsWith('.js')) {
    return
  }

  const lines = fs.readFileSync(filePath, { encoding: 'utf-8' }).split('\n')
  const output = []
  let inBlockComment = false

  for (const line of lines) {
    if (inBlockComment) {
      inBlockComment = !BLOCK_COMMENT_END_REGEX.test(line)
    } else if (BLOCK_COMMENT_START_REGEX.test(line)) {
      inBlockComment = !BLOCK_COMMENT_END_REGEX.test(line)
    } else if (!LINE_COMMENT_REGEX.test(line)) {
      output.push(line)
    }
  }

  fs.writeFileSync(filePath, output.join('\n'))
})
