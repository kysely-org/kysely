/**
 * This script goes through all generated type definition files and copies
 * method/property documentation from interfaces to the implementing methods
 * IF the implementation doesn't have its own documentation.
 *
 * This is done for convenience: users can cmd-click method names and immediately
 * see the documentation. If we don't do this, users need to cmd-click the method
 * and then manually find the correct interface that contains the documentation.
 *
 * Hovering over a method/property works even without this script, but not all
 * people are happy reading docs from the small hovering window.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'pathe'

interface DeclarationFile {
  path: string
  lines: string[]
  objects: ObjectDeclaration[]
}

interface ObjectDeclaration {
  name: string
  lineIdx: number
  implements: string[]
  properties: PropertyDeclaration[]
}

interface PropertyDeclaration {
  name: string
  lineIdx: number
  doc: string[] | undefined
}

const __dirname = dirname(fileURLToPath(import.meta.url))

const distPath = join(__dirname, '../dist')

const PROPERTY_REGEX = /^\s+(?:get )?(?:readonly )?(?:abstract )?(\w+)[\(:<]/
const OBJECT_REGEXES = [
  /^(?:export )?declare (?:abstract )?class (\w+)/,
  /^(?:export )?interface (\w+)/,
]
const GENERIC_ARGUMENTS_REGEX = /<[\w"'`,{}=|\[\] ]+>/g
const JSDOC_START_REGEX = /^\s+\/\*\*/
const JSDOC_END_REGEX = /^\s+\*\//

function main(): void {
  const files: DeclarationFile[] = []

  for (const file of readdirSync(distPath, {
    encoding: 'utf8',
    recursive: true,
  })) {
    if (!file.endsWith('.d.ts')) {
      continue
    }

    const path = join(distPath, file)
    const lines = readFileSync(path, 'utf8').split('\n')
    const objects = parseObjects(lines)

    if (objects.length > 0) {
      files.push({ path, lines, objects })
    }
  }

  copyDocumentation(files)
}

/**
 * Parses all object (class, interface) declarations from the given
 * type declaration file.
 */
function parseObjects(lines: string[]): ObjectDeclaration[] {
  const objects: ObjectDeclaration[] = []
  let lineIdx = 0

  while (lineIdx < lines.length) {
    for (const regex of OBJECT_REGEXES) {
      const objectMatch = regex.exec(lines[lineIdx])

      if (objectMatch) {
        const isEmpty = lines[lineIdx].endsWith('{}')

        const object: ObjectDeclaration = {
          name: objectMatch[1],
          lineIdx,
          implements: parseImplements(
            isEmpty ? lines[lineIdx].slice(0, -1) : lines[lineIdx],
          ),
          properties: [],
        }

        while (!isEmpty && !lines[++lineIdx].startsWith('}')) {
          const propertyMatch = PROPERTY_REGEX.exec(lines[lineIdx])

          if (propertyMatch) {
            object.properties.push({
              name: propertyMatch[1],
              lineIdx,
              doc: parseDocumentation(lines, lineIdx),
            })
          }
        }

        objects.push(object)

        continue
      }
    }

    ++lineIdx
  }

  return objects
}

/**
 * Given an object declaration line like
 *
 *   export class A extends B implements C, D<number> {
 *
 * or
 *
 *   interface A<T> extends B<T> {
 *
 * extracts the names of the extended and implemented objects.
 * The first example would return ['B', 'C', 'D'] and the second
 * would return ['B'].
 */
function parseImplements(line: string): string[] {
  if (!line.endsWith('{')) {
    console.warn(
      `skipping object declaration "${line}". Expected it to end with "{"'`,
    )
    return []
  }

  // Remove { from the end.
  line = line.substring(0, line.length - 1)

  // Strip generics. We need to do this in a loop to strip nested generics.
  while (line.includes('<')) {
    const strippedLine = line.replace(GENERIC_ARGUMENTS_REGEX, '')

    if (strippedLine === line) {
      console.warn(`unable to strip generics from "${line}"`)
      return []
    }

    line = strippedLine
  }

  if (line.includes('extends')) {
    line = line.split('extends')[1].replace('implements', ',')
  } else if (line.includes('implements')) {
    line = line.split('implements')[1]
  } else {
    return []
  }

  return line.split(',').map((it) => it.trim())
}

/**
 * Given the line index of a property (method, getter) declaration
 * extracts the jsdoc comment above it if one exists.
 */
function parseDocumentation(
  lines: string[],
  propertyLineIdx: number,
): string[] | undefined {
  const doc: string[] = []
  let lineIdx = propertyLineIdx - 1

  if (JSDOC_END_REGEX.test(lines[lineIdx])) {
    doc.push(lines[lineIdx])
    --lineIdx

    while (!JSDOC_START_REGEX.test(lines[lineIdx])) {
      doc.push(lines[lineIdx])
      --lineIdx
    }

    doc.push(lines[lineIdx])
    return doc.reverse()
  }

  return undefined
}

function copyDocumentation(files: DeclarationFile[]): void {
  for (const file of files) {
    for (const object of file.objects) {
      const undocumentedProperties = new Set<string>()

      // Only keep one undocumented property by same name.
      object.properties = object.properties.filter((it) => {
        if (it.doc) {
          return true
        }

        if (undocumentedProperties.has(it.name)) {
          return false
        }

        undocumentedProperties.add(it.name)
        return true
      })
    }
  }

  for (const file of files) {
    for (const object of file.objects.toReversed()) {
      for (const property of object.properties.toReversed()) {
        if (!property.doc) {
          const docProperty = findDocProperty(files, object, property.name)

          if (docProperty?.doc) {
            file.lines.splice(property.lineIdx, 0, ...docProperty.doc)
          }
        }
      }
    }

    writeFileSync(file.path, file.lines.join('\n'))
  }
}

function findDocProperty(
  files: DeclarationFile[],
  object: ObjectDeclaration,
  propertyName: string,
): PropertyDeclaration | undefined {
  for (const interfaceName of object.implements) {
    const interfaceObject = findObject(files, interfaceName)

    if (!interfaceObject) {
      continue
    }

    const interfaceProperty = interfaceObject.properties.find(
      (it) => it.name === propertyName,
    )

    if (interfaceProperty?.doc) {
      return interfaceProperty
    }

    // Search all parents even if this object didn't have the
    // proprty. It may be defined and documented in an ancestor.
    const doc = findDocProperty(files, interfaceObject, propertyName)

    if (doc) {
      return doc
    }
  }

  return undefined
}

function findObject(
  files: DeclarationFile[],
  objectName: string,
): ObjectDeclaration | undefined {
  for (const file of files) {
    for (const object of file.objects) {
      if (object.name === objectName) {
        return object
      }
    }
  }

  return undefined
}

main()
