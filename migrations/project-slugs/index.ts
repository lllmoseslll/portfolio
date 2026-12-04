import { at, defineMigration, setIfMissing } from 'sanity/migrate'

/**
 * Give every project a slug.
 *
 * `slug` became required on `project` in round three, but three projects
 * predate the field. Until each has one, `getAllProjectSlugs()` returns an
 * empty list, `/projects/[slug]` prerenders nothing, and the "Learn more"
 * control on every project card points at a 404.
 *
 * This is the scripted alternative to opening each project in Studio and
 * clicking Generate. It exists mainly because a migration runs as a dry run by
 * default and prints exactly what it would change, which is a better way to
 * touch production content than three manual edits.
 *
 * Run it with the Sanity CLI, which authenticates as *you* — there is no token
 * to create, store or leak, and the read token in `.env` cannot write (verified:
 * the API rejects it with `permission "update" required`, which is correct for
 * a NEXT_PUBLIC_ value that ships to browsers):
 *
 *     npx sanity login                              # once, interactive
 *     npx sanity migration run project-slugs        # dry run: prints, changes nothing
 *     npx sanity migration run project-slugs --no-dry-run
 *
 * `setIfMissing` rather than `set`: running this twice must not rewrite a slug
 * someone has since corrected by hand. A slug is a URL, and silently changing
 * one breaks every link to it.
 */

/** The same shape Studio's Generate button produces. */
function slugify(title: string): string {
  return title
    .normalize('NFKD')
    // Strip accents so "Café" becomes "cafe" rather than "caf".
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96)
    // A trailing hyphen can survive the slice above.
    .replace(/-+$/, '')
}

export default defineMigration({
  title: 'Give every project a slug derived from its title',
  documentTypes: ['project'],

  migrate: {
    document(doc) {
      const existing = (doc as { slug?: { current?: string } }).slug?.current
      if (existing) return undefined

      const title = (doc as { Title?: string }).Title
      if (!title?.trim()) {
        // No title to derive from. Left alone deliberately: inventing
        // "project-1" would be inventing a URL, and a human should decide it.
        console.warn(`Skipped ${doc._id}: no Title to derive a slug from.`)
        return undefined
      }

      const current = slugify(title)
      if (!current) {
        console.warn(`Skipped ${doc._id}: "${title}" slugifies to nothing.`)
        return undefined
      }

      return at('slug', setIfMissing({ _type: 'slug', current }))
    },
  },
})
