import type { Compilable } from '../util/compilable.js'
import type {
  ReturningAllRow,
  ReturningCallbackRow,
  ReturningRow,
} from '../parser/returning-parser.js'
import type {
  SelectCallback,
  SelectExpression,
} from '../parser/select-parser.js'
import type { Selectable } from '../util/column-type.js'

export interface ReturningInterface<
  DB,
  TB extends keyof DB,
  O,
> extends Compilable<O> {
  /**
   * Allows you to return data from modified rows.
   *
   * On supported databases like PostgreSQL, this method can be chained to
   * `insert`, `update`, `delete` and `merge` queries to return data.
   *
   * Also see the {@link returningAll} method.
   *
   * ### Examples
   *
   * Return one column:
   *
   * ```ts
   * const { id } = await db
   *   .insertInto('person')
   *   .values({
   *     first_name: 'Jennifer',
   *     last_name: 'Aniston'
   *   })
   *   .returning('id')
   *   .executeTakeFirstOrThrow()
   * ```
   *
   * Return multiple columns:
   *
   * ```ts
   * const { id, last_name } = await db
   *   .insertInto('person')
   *   .values({
   *     first_name: 'Jennifer',
   *     last_name: 'Aniston'
   *   })
   *   .returning(['id', 'last_name'])
   *   .executeTakeFirstOrThrow()
   * ```
   *
   * Return arbitrary expressions:
   *
   * ```ts
   * import { sql } from 'kysely'
   *
   * const { id, full_name, first_pet_id } = await db
   *   .insertInto('person')
   *   .values({
   *     first_name: 'Jennifer',
   *     last_name: 'Aniston'
   *   })
   *   .returning((eb) => [
   *     'id as id',
   *     sql<string>`concat(first_name, ' ', last_name)`.as('full_name'),
   *     eb.selectFrom('pet').select('pet.id').limit(1).as('first_pet_id')
   *   ])
   *   .executeTakeFirstOrThrow()
   * ```
   */
  returning<R, SE extends SelectExpression<DB, TB>>(
    this: Compilable<R>,
    selections: ReadonlyArray<SE>,
  ): ReturningInterface<DB, TB, ReturningRow<DB, TB, R, SE>>

  returning<R, const CB extends SelectCallback<DB, TB>>(
    this: Compilable<R>,
    callback: CB,
  ): ReturningInterface<DB, TB, ReturningCallbackRow<DB, TB, R, CB>>

  returning<R, SE extends SelectExpression<DB, TB>>(
    this: Compilable<R>,
    selection: SE,
  ): ReturningInterface<DB, TB, ReturningRow<DB, TB, R, SE>>

  /**
   * Adds a `returning *` to an insert/update/delete/merge query on databases
   * that support `returning` such as PostgreSQL.
   *
   * Also see the {@link returning} method.
   */
  returningAll(): ReturningInterface<DB, TB, Selectable<DB[TB]>>
}

export interface MultiTableReturningInterface<
  DB,
  TB extends keyof DB,
  O,
> extends ReturningInterface<DB, TB, O> {
  /**
   * Adds a `returning *` or `returning table.*` to an insert/update/delete/merge
   * query on databases that support `returning` such as PostgreSQL.
   *
   * Also see the {@link returning} method.
   */
  returningAll<R, T extends TB>(
    this: Compilable<R>,
    tables: ReadonlyArray<T>,
  ): MultiTableReturningInterface<DB, TB, ReturningAllRow<DB, T, R>>

  returningAll<R, T extends TB>(
    this: Compilable<R>,
    table: T,
  ): MultiTableReturningInterface<DB, TB, ReturningAllRow<DB, T, R>>

  returningAll(): ReturningInterface<DB, TB, Selectable<DB[TB]>>
}
