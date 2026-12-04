import { createHash, timingSafeEqual } from 'node:crypto'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { type NextRequest, NextResponse } from 'next/server'
import { isPreviewConfigured } from '@/sanity/lib/live'

export const runtime = 'nodejs'

/**
 * Enables draft mode.
 *
 *   GET /api/draft?secret=<SANITY_DRAFT_SECRET>&redirect=/blog/my-post
 *
 * Setting the cookie is what makes every subsequent request on this browser
 * read unpublished content, so the route is the security boundary for the whole
 * preview feature and is written accordingly.
 */

/**
 * Compares digests rather than the strings themselves.
 *
 * `timingSafeEqual` throws on length mismatch, so comparing raw secrets would
 * either crash or leak the secret's length through the error path. Hashing first
 * makes both sides a fixed 32 bytes, so the comparison is constant-time and
 * says nothing about the real secret's length.
 */
function secretMatches(provided: string, expected: string): boolean {
  const a = createHash('sha256').update(provided).digest()
  const b = createHash('sha256').update(expected).digest()
  return timingSafeEqual(a, b)
}

/**
 * Reduces any target to a same-origin path.
 *
 * Without this the route is an open redirect: `?redirect=https://evil.example`
 * would bounce a visitor off this domain from a URL that looks like ours, which
 * is a phishing primitive. Resolving against a throwaway base and keeping only
 * pathname/search/hash neutralises absolute URLs, protocol-relative `//host`
 * forms and backslash variants in one step, rather than trying to blocklist them.
 */
function safeRedirectPath(raw: string | null): string {
  if (!raw) return '/blog'
  try {
    const url = new URL(raw, 'https://redirect.invalid')
    const path = `${url.pathname}${url.search}${url.hash}`
    return path.startsWith('/') ? path : '/blog'
  } catch {
    return '/blog'
  }
}

export async function GET(request: NextRequest) {
  const secret = process.env.SANITY_DRAFT_SECRET

  if (!secret) {
    console.error('draft: SANITY_DRAFT_SECRET is not set')
    return NextResponse.json(
      { message: 'Draft preview is not configured on this deployment.' },
      { status: 500 },
    )
  }

  // A token is what lets the preview client read unpublished documents. Without
  // one, draft mode would switch on and then show exactly the published page,
  // which looks like a silent failure rather than a missing setting.
  if (!isPreviewConfigured) {
    console.error('draft: no Sanity token, preview would return published data')
    return NextResponse.json(
      { message: 'Draft preview is not configured on this deployment.' },
      { status: 500 },
    )
  }

  const provided = request.nextUrl.searchParams.get('secret')

  if (!provided || !secretMatches(provided, secret)) {
    return NextResponse.json({ message: 'Invalid secret.' }, { status: 401 })
  }

  const target = safeRedirectPath(request.nextUrl.searchParams.get('redirect'))

  ;(await draftMode()).enable()

  // Outside any try/catch: redirect() signals by throwing, and swallowing that
  // would turn a working redirect into a 500.
  redirect(target)
}
