import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'

export const runtime = 'nodejs'

/**
 * Disables draft mode.
 *
 *   GET /api/draft/disable?redirect=/blog
 *
 * No secret. Turning your own preview off is not a privileged action, and
 * requiring a secret here would mean anyone who lost the link stayed stuck
 * seeing unpublished content. The redirect target is still reduced to a
 * same-origin path for the same reason as the enable route.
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
  const target = safeRedirectPath(request.nextUrl.searchParams.get('redirect'))

  ;(await draftMode()).disable()

  redirect(target)
}
