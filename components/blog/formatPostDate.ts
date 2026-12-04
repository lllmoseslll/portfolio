/**
 * One date format for the whole blog.
 *
 * Locale and time zone are pinned rather than left to the environment. These
 * pages are statically generated on a build machine and then served everywhere,
 * so an unpinned `toLocaleDateString` would bake whatever locale the builder
 * happened to have into the HTML — and the same post would read differently
 * depending on where it was built.
 */
const formatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatPostDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return formatter.format(date)
}
