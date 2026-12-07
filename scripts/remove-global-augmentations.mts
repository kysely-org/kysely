/**
 * This script removes global augmentations so we could publish to JSR.
 * https://github.com/denoland/deno/issues/23427
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'
import { isIdentifier, isModuleDeclaration } from 'typescript-7.1/ast'
import { API } from 'typescript-7.1/sync'

const __dirname = dirname(fileURLToPath(import.meta.url))

const kyselyTSPath = join(__dirname, '../src/kysely.ts')

const sourceCode = readFileSync(kyselyTSPath, 'utf8')

using api = new API()

using retained = api.createSourceFile(kyselyTSPath, sourceCode)

const globalAugmentations = retained.sourceFile.statements.filter(
  (statement) =>
    isModuleDeclaration(statement) &&
    isIdentifier(statement.name) &&
    statement.name.text === 'global',
)

let result = sourceCode

for (const { pos, end } of globalAugmentations.toReversed()) {
  result = result.slice(0, pos) + result.slice(end)
}

writeFileSync(kyselyTSPath, result, 'utf8')
