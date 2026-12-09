type DrizzleDatabase<Statement> =
  | { execute(statement: Statement): PromiseLike<unknown> }
  | { all(statement: Statement): PromiseLike<unknown> | unknown[] }

/** Creates a server-side probe. Pass a fixed Drizzle SQL expression such as `SELECT 1`. */
export function createDrizzleQueryProbe<Statement>(
  database: DrizzleDatabase<Statement>,
  statement: Statement,
): () => Promise<{ ok: boolean; durationMs: number }> {
  return async () => {
    const start = performance.now()
    let ok = false

    try {
      await ('execute' in database
        ? database.execute(statement)
        : database.all(statement))

      ok = true
    } catch {
      // Database errors can include SQL, parameters, and credentials.
    }

    return { ok, durationMs: performance.now() - start }
  }
}
