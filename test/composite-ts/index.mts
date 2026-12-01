import { sql, type Kysely } from 'kysely'

interface DB {
  MyTable: {
    myColumn: string
    anotherColumn: number
  }
}

export function foo<T extends 'myColumn'>(db: Kysely<DB>, field: T) {
  return db
    .selectFrom('MyTable')
    .select(field) // <------- was missing DrainOuterGeneric & ExtractColumnType
    .$narrowType<{}>() // <------- was missing KyselyTypeError
    .executeTakeFirst() // <------- was missing Simplify & children, and NarrowPartial
}

export function bar<T extends keyof DB['MyTable']>(
  db: Kysely<DB>,
  columns: T[],
) {
  return db
    .insertInto('MyTable')
    .values({ myColumn: 'test', anotherColumn: 1 })
    .returning(columns) // <----- was missing Simplify & children, and NarrowPartial
    .execute()
}

export function fizz(db: Kysely<DB>) {
  return db.with(
    // <----- was missing QueryCreatorWithCommonTableExpression
    'cte',
    (db) => db.selectFrom('MyTable').selectAll(),
  )
}

interface MyColumnSchema {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (value: unknown) => {
      readonly value: { myColumn: Date }
      readonly issues?: undefined
    }
    readonly types?: {
      readonly input: { myColumn: string }
      readonly output: { myColumn: Date }
    }
  }
}

export function buzz(db: Kysely<DB>, schema: MyColumnSchema) {
  return db.selectFrom('MyTable').select('myColumn').$parseRows(schema)
}

export function qux(schema: MyColumnSchema) {
  return sql<{ myColumn: string }>`select myColumn from MyTable`.$parseRows(
    schema,
  )
}

export function quux(db: Kysely<DB>, schema: MyColumnSchema) {
  return db.executeQuery(db.selectFrom('MyTable').select('myColumn'), {
    rowSchema: schema,
  })
}
