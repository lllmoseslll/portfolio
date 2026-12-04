import { revalidateTag } from 'next/cache'
import { type NextRequest, NextResponse } from 'next/server'
import { parseBody } from 'next-sanity/webhook'

export const runtime = 'nodejs'

/**
 * Sanity webhook receiver.
 *
 * Configure in Sanity (Manage → API → Webhooks):
 *   URL      POST https://<your-domain>/api/revalidate
 *   Trigger  Create, Update, Delete
 *   Filter   _type in ["post","tag","pageInfo","social","skill","project","experience"]
 *   Projection  {_type, _id}
 *   Secret   the value of SANITY_REVALIDATE_SECRET
 *
 * `parseBody` verifies the signature and waits out Content Lake's eventual
 * consistency, so the tag is purged only once the new document is actually
 * readable — purging earlier would just re-cache the old value.
 */

/**
 * Tags the app actually caches under. A webhook cannot purge anything else.
 *
 * This allowlist is closed, so a type missing from it is not a partial failure —
 * publishing that type revalidates nothing at all and the content stays stale
 * until the hourly window expires. `post` and `tag` have to be here and in the
 * Sanity webhook filter above; either one alone is not enough.
 */
const REVALIDATABLE_TAGS = [
  'post',
  'tag',
  'pageInfo',
  'social',
  'skill',
  'project',
  'experience',
] as const

type RevalidatableTag = (typeof REVALIDATABLE_TAGS)[number]

/**
 * Next 16 requires a cacheLife profile alongside the tag. `'max'` is the
 * shortest-lived profile a route handler can ask for — `updateTag`, which
 * expires immediately, is Server Actions only, and this is a webhook.
 */
const PURGE_PROFILE = 'max'

const isRevalidatable = (type: unknown): type is RevalidatableTag =>
  typeof type === 'string' &&
  (REVALIDATABLE_TAGS as readonly string[]).includes(type)

export async function POST(req: NextRequest) {
  const secret = process.env.SANITY_REVALIDATE_SECRET

  if (!secret) {
    console.error('revalidate: SANITY_REVALIDATE_SECRET is not set')
    return NextResponse.json(
      { message: 'Revalidation is not configured on this deployment.' },
      { status: 500 }
    )
  }

  try {
    const { isValidSignature, body } = await parseBody<{ _type?: string }>(
      req,
      secret,
      true
    )

    if (!isValidSignature) {
      return NextResponse.json(
        { message: 'Invalid signature.' },
        { status: 401 }
      )
    }

    if (!isRevalidatable(body?._type)) {
      // Not an error — the webhook filter is just broader than what we cache.
      return NextResponse.json({
        revalidated: false,
        message: `No cache tag for type "${body?._type ?? 'unknown'}".`,
      })
    }

    revalidateTag(body._type, PURGE_PROFILE)

    // Projects and experience embed dereferenced skill data, so a skill edit
    // has to purge those alongside its own tag.
    if (body._type === 'skill') {
      revalidateTag('project', PURGE_PROFILE)
      revalidateTag('experience', PURGE_PROFILE)
    }

    // No equivalent fan-out is needed for post/tag. Posts embed dereferenced tag
    // titles and the tag list carries per-tag post counts, so those two are
    // mutually dependent — which is why every blog query in FetchData.ts is
    // tagged with BOTH 'post' and 'tag'. Either edit therefore purges both
    // already. The one exception is the slug list, tagged 'post' alone on
    // purpose: renaming a tag cannot change a post's URL.

    return NextResponse.json({
      revalidated: true,
      tag: body._type,
      now: Date.now(),
    })
  } catch (error) {
    console.error('revalidate: failed to handle webhook', error)
    return NextResponse.json(
      { message: 'Failed to handle webhook.' },
      { status: 500 }
    )
  }
}
