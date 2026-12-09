/**
 * This script ensures bundler hint comments in the source files, such as
 * `webpackIgnore`, survive the build.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'

const __dirname = dirname(fileURLToPath(import.meta.url))

const HINT_REGEX =
  /\/\*\s*(?:(?:webpack|turbopack)[A-Z]\w*\s*:[^*]*|[@#]vite-ignore|[@#]__PURE__|[@#]__NO_SIDE_EFFECTS__)\s*\*\//g

function countHints(dir: string, extension: string): Map<string, number> {
  const counts = new Map<string, number>()

  for (const file of readdirSync(dir, { encoding: 'utf8', recursive: true })) {
    if (!file.endsWith(extension) || file.endsWith('.d.ts')) {
      continue
    }

    for (const [hint] of readFileSync(join(dir, file), 'utf8').matchAll(
      HINT_REGEX,
    )) {
      const normalizedHint = hint.replace(/\s+/g, ' ')

      counts.set(normalizedHint, (counts.get(normalizedHint) ?? 0) + 1)
    }
  }

  return counts
}

const sourceHints = countHints(join(__dirname, '../src'), '.ts')
const distHints = countHints(join(__dirname, '../dist'), '.js')

let errorsFound = false

for (const [hint, count] of sourceHints) {
  const distCount = distHints.get(hint) ?? 0

  if (distCount < count) {
    console.log(
      `Missing bundler hint: ${hint} (${count} in src, ${distCount} in dist)`,
    )
    errorsFound = true
  }
}

if (errorsFound) {
  console.log(' ')
  console.log('check-bundler-hints.mts failed!')
  process.exit(1)
}
