import type { MetadataRoute } from 'next'
import {
  getAllPostSlugs,
  getAllProjectSlugs,
  getTags,
} from '@/sanity/lib/FetchData/FetchData'

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

/**
 * Regenerated on the same hourly cadence as the pages it lists, so a published
 * post reaches the sitemap through the same revalidation that puts it on /blog
 * rather than waiting for a redeploy.
 */
export const revalidate = 3600

/**
 * Only URLs a crawler should actually index.
 *
 * Deliberately absent:
 *   - /blog/page/[n], which is `noindex` — the posts it links to are what should
 *     rank, and listing paginated duplicates dilutes that.
 *   - /studio and /api, which robots.ts disallows.
 *
 * The fetchers already gate on `publishedAt <= now()`, so a scheduled post stays
 * out of the sitemap until it is genuinely live. Announcing a URL that 404s is
 * worse than announcing it late.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, tags, projects] = await Promise.all([
    getAllPostSlugs(),
    getTags(),
    getAllProjectSlugs(),
  ])

  const postEntries: MetadataRoute.Sitemap = posts
    .filter(post => post.slug)
    .map(post => ({
      url: `${siteUrl}/blog/${post.slug}`,
      // A revision date is the honest signal here; falling back to publishedAt
      // rather than to `new Date()` matters, because a lastModified that moves
      // on every build teaches a crawler the value means nothing.
      lastModified: new Date(post.updatedAt ?? post.publishedAt ?? Date.now()),
      changeFrequency: 'yearly',
      priority: 0.8,
    }))

  const tagEntries: MetadataRoute.Sitemap = tags
    .filter(tag => tag.slug)
    .map(tag => ({
      url: `${siteUrl}/blog/tag/${tag.slug}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.4,
    }))

  const projectEntries: MetadataRoute.Sitemap = projects
    .filter(project => project.slug)
    .map(project => ({
      url: `${siteUrl}/projects/${project.slug}`,
      // `_updatedAt` is Sanity's own revision stamp, which is the honest
      // signal — a lastModified that moves on every build teaches a crawler
      // the value means nothing.
      lastModified: new Date(project._updatedAt ?? Date.now()),
      changeFrequency: 'yearly',
      priority: 0.7,
    }))

  // The blog index is only worth announcing once it has something on it — it
  // serves `noindex` while empty, so listing it then would contradict the page.
  const blogEntries: MetadataRoute.Sitemap =
    postEntries.length > 0
      ? [
          {
            url: `${siteUrl}/blog`,
            lastModified: postEntries.reduce<Date>((latest, entry) => {
              const date = new Date(entry.lastModified as Date)
              return date > latest ? date : latest
            }, new Date(0)),
            changeFrequency: 'weekly',
            priority: 0.9,
          },
        ]
      : []

  // The projects page lists every project, so it was last changed when the
  // most recently revised one was.
  const projectsIndex: MetadataRoute.Sitemap[number] = {
    url: `${siteUrl}/projects`,
    lastModified: projectEntries.reduce<Date>((latest, entry) => {
      const date = new Date(entry.lastModified as Date)
      return date > latest ? date : latest
    }, new Date(0)),
    changeFrequency: 'monthly',
    priority: 0.9,
  }

  return [
    {
      url: siteUrl,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
    projectsIndex,
    ...projectEntries,
    ...blogEntries,
    ...postEntries,
    ...tagEntries,
  ]
}
