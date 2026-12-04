/**
 * A stand-in for `contentClient` that answers the site's GROQ from a JSON file.
 *
 * Used only when `CONTENT_FIXTURE` is `full` or `empty` (see `./client.ts`),
 * so layout tests can build the site against known content: the real dataset
 * has two jobs and no posts. Nothing here is reached in a normal or Vercel
 * build.
 *
 * `groq-js` and `node:fs` are imported inside `fetch`, never at the top of the
 * module, so a build that never calls it does not load either.
 */

export type FixtureName = 'full' | 'empty'

type FixtureDocument = { _id?: unknown } & Record<string, unknown>
type FixtureParams = Record<string, unknown>

export function createFixtureClient(name: FixtureName) {
  let dataset: Promise<FixtureDocument[]> | undefined

  // Read once. A rejected read is kept too, so every fetcher sees the same
  // error instead of a half-loaded dataset.
  const load = () =>
    (dataset ??= (async () => {
      const { readFile } = await import('node:fs/promises')
      const path = `${process.cwd()}/e2e/fixtures/${name}.json`
      const documents: FixtureDocument[] = JSON.parse(await readFile(path, 'utf8'))
      // What `perspective: 'published'` does: a draft never reaches a page.
      return documents.filter(
        document => !(typeof document._id === 'string' && document._id.startsWith('drafts.')),
      )
    })())

  return {
    // The third argument carries Next's cache options; there is no cache here.
    async fetch(query: string, params: FixtureParams = {}, _options?: unknown) {
      void _options
      const { parse, evaluate } = await import('groq-js')
      const tree = parse(query, { params })
      const value = await evaluate(tree, { dataset: await load(), params })
      return await value.get()
    },
  }
}
