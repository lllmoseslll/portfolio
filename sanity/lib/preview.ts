import { defineQuery } from 'next-sanity'
import { sanityFetch } from './live'

/**
 * Draft-mode reads.
 *
 * Separate from FetchData.ts on purpose. Those fetchers run on `contentClient`
 * with `perspective: 'published'` and land in Next's Data Cache under a tag —
 * they are what makes the site static, and they must never see a draft. These go
 * through `sanityFetch` from `defineLive`, which is the *only* consumer of
 * sanity/lib/live.ts and which resolves the drafts perspective itself when the
 * draft-mode cookie is present.
 *
 * Anything in here is therefore uncacheable by construction, which is correct:
 * a preview that could be served from cache is not a preview.
 */

/**
 * One post including unpublished edits.
 *
 * The projection is duplicated from `getPost` rather than shared, for the reason
 * given in FetchData.ts: `defineQuery` needs a literal for `sanity typegen` to
 * type the result, and interpolating a shared constant would silently drop this
 * back to an untyped result.
 */
export async function getPostPreview(slug: string) {
  const POST_PREVIEW_QUERY = defineQuery(
    `*[_type == "post" && slug.current == $slug][0]{
      _id,
      title,
      "slug": slug.current,
      excerpt,
      coverImage,
      publishedAt,
      updatedAt,
      featured,
      body,
      seo,
      tags[]->{_id, title, "slug": slug.current}
    }`
  )

  try {
    const { data } = await sanityFetch({
      query: POST_PREVIEW_QUERY,
      params: { slug },
    })
    return data
  } catch (error) {
    console.error(`error fetching draft post "${slug}"`, error)
    return null
  }
}
