/**
 * What a project card says about the work, shared by both cards and the
 * project page so the three never word it differently.
 */

const KIND_LABELS: Record<string, string> = {
  product: 'Product',
  client: 'Client work',
  company: 'Company work',
  practice: 'Practice build',
}

/** The words for a project's `kind`, or null when it has none (or an unknown one). */
export function kindLabel(kind: string | null | undefined): string | null {
  return (kind && KIND_LABELS[kind]) || null
}

/**
 * What to call a project's external link. A store page is not a "live site",
 * and calling it one would send a visitor to an app store expecting a website.
 */
export function buildLinkLabel(url: string): string {
  let host = ''
  try {
    host = new URL(url).hostname
  } catch {
    return 'Live site'
  }
  if (host === 'play.google.com') return 'Google Play'
  if (host === 'apps.apple.com') return 'App Store'
  return 'Live site'
}

/** The mono meta line's tail: kind then role, each left out when missing. */
export function metaParts(project: {
  kind?: string | null
  role?: string | null
}): string[] {
  return [kindLabel(project.kind), project.role?.trim() || null].filter(
    (part): part is string => Boolean(part)
  )
}
