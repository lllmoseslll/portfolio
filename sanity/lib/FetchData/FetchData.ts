import { defineQuery } from "next-sanity";
import { contentClient } from "../client";

/**
 * Published-content fetchers.
 *
 * Each result is held in Next's Data Cache for `REVALIDATE` seconds and tagged
 * with the Sanity document types it depends on. The webhook at
 * `app/api/revalidate/route.ts` purges a tag when a document of that type is
 * published, so edits go live without a redeploy and without per-request
 * rendering.
 *
 * Queries that dereference (`technologies[]->`) carry the referenced type's tag
 * too — otherwise renaming a skill would leave stale copies on the project and
 * experience cards until the hourly window expired.
 */
const REVALIDATE = 3600;

type Tag =
  | "social"
  | "skill"
  | "pageInfo"
  | "project"
  | "experience"
  | "post"
  | "tag";

const cacheOptions = (tags: Tag[]) => ({
  next: { revalidate: REVALIDATE, tags },
});

export const getSocials = async () => {
  const ALL_SOCIALS_QUERY = defineQuery(
    `*[_type == "social"]{_id, Title, url}`
  );

  try {
    return await contentClient.fetch(
      ALL_SOCIALS_QUERY,
      {},
      cacheOptions(["social"])
    );
  } catch (error) {
    console.error("error fetching socials", error);
    return [];
  }
};

export const getSkills = async () => {
  const ALL_SKILLS_QUERY = defineQuery(`*[_type == "skill"]{...}`);

  try {
    return await contentClient.fetch(
      ALL_SKILLS_QUERY,
      {},
      cacheOptions(["skill"])
    );
  } catch (error) {
    console.error("error fetching skills", error);
    return [];
  }
};

export const getPageInfo = async () => {
  const PAGE_INFO_QUERY = defineQuery(`*[_type == "pageInfo"][0]{..., "resumeUrl": resume.asset->url}`);

  try {
    return await contentClient.fetch(
      PAGE_INFO_QUERY,
      {},
      cacheOptions(["pageInfo"])
    );
  } catch (error) {
    console.error("error fetching pageInfo", error);
    // Single-document query: the caller guards with `if (!pageInfo)`, so the
    // failure value has to be null. Returning [] made that guard pass and the
    // page crash on the first property access.
    return null;
  }
};

/**
 * The projects on `/`, projected down to what a card actually paints.
 *
 * It was `{...,technologies[]->{...}}`, and the spread had to go the moment
 * `body` existed. `Projects.tsx` is a client component, so everything this
 * returns is serialised into the RSC payload and shipped to the browser — a
 * spread would have put a project's entire portable-text write-up in front of
 * every visitor to the front page to render a four-line summary. The same trap
 * as fetching `body` for reading time, except that one never leaves the server.
 *
 * `slug` comes back as a string rather than the `Slug` object a spread yields,
 * so the card links with `project.slug` rather than `project.slug?.current`.
 * A project with no slug yet returns null here and the card renders without a
 * link — see `getAllProjectSlugs`.
 */
export const getProjects = async () => {
  const ALL_PROJECTS_QUERY = defineQuery(
    `*[_type == "project"] | order(coalesce(order, 999) asc, coalesce(featured, false) desc, _createdAt desc){
      _id,
      Title,
      featured,
      kind,
      role,
      order,
      "slug": slug.current,
      summary,
      image,
      linkToBuild,
      technologies[]->{_id, Title, image}
    }`
  );

  try {
    return await contentClient.fetch(
      ALL_PROJECTS_QUERY,
      {},
      cacheOptions(["project", "skill"])
    );
  } catch (error) {
    console.error("error fetching projects", error);
    return [];
  }
};

/**
 * One project by slug, for `/projects/[slug]`.
 *
 * Returns null on a miss rather than throwing, so the page can call
 * `notFound()` and get a real 404 instead of a 500 — the same contract as
 * `getPost`.
 *
 * `body` is fetched here and only here: this is the one surface that renders
 * it, and it is a server component.
 */
export const getProject = async (slug: string) => {
  const PROJECT_QUERY = defineQuery(
    `*[_type == "project" && slug.current == $slug][0]{
      _id,
      Title,
      kind,
      role,
      "slug": slug.current,
      summary,
      body,
      image,
      linkToBuild,
      technologies[]->{_id, Title, image}
    }`
  );

  try {
    return await contentClient.fetch(
      PROJECT_QUERY,
      { slug },
      cacheOptions(["project", "skill"])
    );
  } catch (error) {
    console.error(`error fetching project "${slug}"`, error);
    return null;
  }
};

/**
 * Slugs for `generateStaticParams` and the sitemap.
 *
 * `defined(slug.current)` is doing real work rather than being defensive: slug
 * is required on new projects but the three that predate the field have none,
 * so this returns an empty list until someone generates them in Studio. A
 * project without a slug simply has no page, which is the correct outcome
 * rather than a build failure.
 */
export const getAllProjectSlugs = async () => {
  const PROJECT_SLUGS_QUERY = defineQuery(
    `*[_type == "project" && defined(slug.current)]{
      "slug": slug.current,
      _updatedAt
    }`
  );

  try {
    return await contentClient.fetch(
      PROJECT_SLUGS_QUERY,
      {},
      cacheOptions(["project"])
    );
  } catch (error) {
    console.error("error fetching project slugs", error);
    return [];
  }
};

export const getExperience = async () => {
  const ALL_EXPERIENCE_QUERY = defineQuery(
    `*[_type == "experience"] | order(coalesce(isCurrentlyWorkingHere, false) desc, dateStarted desc){...,technologies[]->{...}}
`
  );

  try {
    return await contentClient.fetch(
      ALL_EXPERIENCE_QUERY,
      {},
      cacheOptions(["experience", "skill"])
    );
  } catch (error) {
    console.error("error fetching experience", error);
    return [];
  }
};

/* ---------------------------------------------------------------------------
   Blog

   Two conventions hold across every query below.

   `defined(publishedAt) && publishedAt <= now()` gates the *listings* and the
   slug list, so a post dated in the future stays out of /blog, out of
   generateStaticParams and out of the sitemap until its time. `getPost` is
   deliberately NOT gated: someone holding the URL of a scheduled post should
   get the post rather than a 404, and nothing here is secret. Because results
   sit in the Data Cache, `now()` is evaluated per fetch, so a scheduled post
   surfaces within one revalidation window rather than at the exact minute.

   The list projection is written out in full in both the all-posts and
   by-tag queries rather than shared through a constant. `defineQuery` has to
   receive a literal for `sanity typegen` to parse it — interpolating a shared
   string would silently drop these results back to `any`, which Risk 9 exists
   to prevent.
   --------------------------------------------------------------------------- */

/** Posts per page on /blog. */
export const POSTS_PER_PAGE = 6;

type PostsArgs = {
  limit?: number;
  offset?: number;
  /** Tag *slug*, not id — it arrives from a crawlable ?tag= link. */
  tag?: string;
};

/**
 * Featured first, then newest.
 *
 * `coalesce(featured, false)` rather than bare `featured`: posts created before
 * the field existed hold null, and null does not order predictably against
 * booleans.
 *
 * `body` is fetched for the cards purely to measure reading time. It costs a
 * few KB per card at build time and never reaches the browser — the card is a
 * server component and only the rendered "N min read" survives into the HTML.
 * Counting words here rather than in GROQ keeps one implementation of the count,
 * so the index and the post page cannot disagree about the same post.
 */
export const getPosts = async ({
  limit = POSTS_PER_PAGE,
  offset = 0,
  tag,
}: PostsArgs = {}) => {
  const POSTS_QUERY = defineQuery(
    `*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now()]
      | order(coalesce(featured, false) desc, publishedAt desc)
      [$from...$to]{
        _id,
        title,
        "slug": slug.current,
        excerpt,
        coverImage,
        publishedAt,
        updatedAt,
        featured,
        body,
        tags[]->{_id, title, "slug": slug.current}
      }`
  );

  const POSTS_BY_TAG_QUERY = defineQuery(
    `*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now() && $tagSlug in tags[]->slug.current]
      | order(coalesce(featured, false) desc, publishedAt desc)
      [$from...$to]{
        _id,
        title,
        "slug": slug.current,
        excerpt,
        coverImage,
        publishedAt,
        updatedAt,
        featured,
        body,
        tags[]->{_id, title, "slug": slug.current}
      }`
  );

  const from = Math.max(0, offset);
  const to = from + Math.max(1, limit);

  try {
    return tag
      ? await contentClient.fetch(
          POSTS_BY_TAG_QUERY,
          // Named `tagSlug`, not `tag`. `tag` is a reserved key in the client's
          // QueryParams — Sanity uses it as a request-tagging fetch *option* and
          // types it `never` to catch it being passed as a GROQ parameter. The
          // resulting error ("string is not assignable to undefined") points at
          // the value rather than the name, so it is worth naming here.
          { from, to, tagSlug: tag },
          cacheOptions(["post", "tag"])
        )
      : await contentClient.fetch(
          POSTS_QUERY,
          { from, to },
          cacheOptions(["post", "tag"])
        );
  } catch (error) {
    console.error("error fetching posts", error);
    return [];
  }
};

/**
 * The newest posts, for the Writing entry point on `/`.
 *
 * Strictly reverse-chronological, and that is the difference from `getPosts`:
 * the listing puts featured posts first because that is the author's editorial
 * order for a page someone came to read, but the front page is showing what is
 * new. A pinned `featured` post would hold the highest-authority page on the
 * site at whatever was interesting last year, which is the opposite of what an
 * entry point is for.
 *
 * `body` comes along only so reading time can be measured from the same word
 * count the blog uses; it never reaches the browser.
 */
export const getRecentPosts = async (limit = 3) => {
  const RECENT_POSTS_QUERY = defineQuery(
    `*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now()]
      | order(publishedAt desc)
      [0...$limit]{
        _id,
        title,
        "slug": slug.current,
        excerpt,
        publishedAt,
        coverImage,
        body
      }`
  );

  try {
    return await contentClient.fetch(
      RECENT_POSTS_QUERY,
      { limit: Math.max(1, limit) },
      cacheOptions(["post"])
    );
  } catch (error) {
    console.error("error fetching recent posts", error);
    // Empty, not null: the section renders nothing at all when there is
    // nothing to show, so an outage degrades to the same state as "no posts
    // yet" rather than to a broken page.
    return [];
  }
};

/** Total matching posts, for pagination. Same filter as `getPosts`. */
export const getPostCount = async (tag?: string) => {
  const POST_COUNT_QUERY = defineQuery(
    `count(*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now()])`
  );

  const POST_COUNT_BY_TAG_QUERY = defineQuery(
    `count(*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now() && $tagSlug in tags[]->slug.current])`
  );

  try {
    return tag
      ? await contentClient.fetch(
          POST_COUNT_BY_TAG_QUERY,
          { tagSlug: tag },
          cacheOptions(["post", "tag"])
        )
      : await contentClient.fetch(
          POST_COUNT_QUERY,
          {},
          cacheOptions(["post", "tag"])
        );
  } catch (error) {
    console.error("error counting posts", error);
    return 0;
  }
};

/**
 * One post by slug, or null.
 *
 * Null on a miss and null on failure, never a throw: the caller turns that into
 * `notFound()`, and a Sanity outage should render a 404 rather than a 500.
 * `[0]` on an empty result set already yields null, so the miss needs no
 * special handling — only the outage does.
 */
export const getPost = async (slug: string) => {
  const POST_QUERY = defineQuery(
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
  );

  try {
    return await contentClient.fetch(
      POST_QUERY,
      { slug },
      cacheOptions(["post", "tag"])
    );
  } catch (error) {
    console.error(`error fetching post "${slug}"`, error);
    return null;
  }
};

/** Slugs for `generateStaticParams` and the sitemap. Respects the schedule. */
export const getAllPostSlugs = async () => {
  const POST_SLUGS_QUERY = defineQuery(
    `*[_type == "post" && defined(slug.current) && defined(publishedAt) && publishedAt <= now()]
      | order(publishedAt desc){
        "slug": slug.current,
        publishedAt,
        updatedAt
      }`
  );

  try {
    return await contentClient.fetch(
      POST_SLUGS_QUERY,
      {},
      cacheOptions(["post"])
    );
  } catch (error) {
    console.error("error fetching post slugs", error);
    return [];
  }
};

/**
 * Every tag that at least one visible post uses, with its post count.
 *
 * The count is projected with a single `^`, and the "has any posts" test is a
 * JS filter rather than a second nested subquery in the GROQ filter. The
 * obvious-looking `count(*[... references(^.^._id)]) > 0` in the filter position
 * resolves the parent scope one level too far and returns an empty set — it
 * fails silently, so with no tags in the dataset it would have looked correct
 * until the first tag was created. Verified against `skill`/`project`, which
 * have the same one-to-many shape and actual data.
 *
 * A tag with no posts is withheld so the filter row cannot offer a link to an
 * empty listing.
 */
export const getTags = async () => {
  const TAGS_QUERY = defineQuery(
    `*[_type == "tag" && defined(slug.current)]
      | order(title asc){
        _id,
        title,
        "slug": slug.current,
        description,
        "count": count(*[_type == "post" && defined(publishedAt) && publishedAt <= now() && references(^._id)])
      }`
  );

  try {
    const tags = await contentClient.fetch(
      TAGS_QUERY,
      {},
      cacheOptions(["post", "tag"])
    );
    return tags.filter(tag => tag.count > 0);
  } catch (error) {
    console.error("error fetching tags", error);
    return [];
  }
};

/**
 * Posts sharing tags with this one, best match first.
 *
 * Ordered by how many tags they share, then by recency, so a post with two tags
 * in common outranks a newer one with a single overlap. Internal linking is one
 * of the few on-page levers that compounds (Decision 6), which is why this
 * ranks rather than just picking three at random.
 */
export const getRelatedPosts = async (slug: string, tagIds: string[]) => {
  const RELATED_POSTS_QUERY = defineQuery(
    `*[_type == "post"
        && slug.current != $slug
        && defined(slug.current)
        && defined(publishedAt)
        && publishedAt <= now()
        && count(tags[@._ref in $tagIds]) > 0]
      | order(count(tags[@._ref in $tagIds]) desc, publishedAt desc)
      [0...3]{
        _id,
        title,
        "slug": slug.current,
        excerpt,
        coverImage,
        publishedAt,
        body,
        tags[]->{_id, title, "slug": slug.current}
      }`
  );

  // No tags means nothing to relate on, and `@._ref in []` would scan every
  // post to return nothing.
  if (!tagIds.length) return [];

  try {
    return await contentClient.fetch(
      RELATED_POSTS_QUERY,
      { slug, tagIds },
      cacheOptions(["post", "tag"])
    );
  } catch (error) {
    console.error(`error fetching related posts for "${slug}"`, error);
    return [];
  }
};
