/**
 * The WhatsApp contact, read from the socials in Sanity (D13).
 *
 * No number is written anywhere in code. The WhatsApp social in the dataset
 * (a `social` whose URL is on `wa.me`) is the single place the number lives, so
 * it cannot go stale in a second place.
 *
 * The host test is the one `components/ui/icons/iconFor.ts` uses for the
 * WhatsApp mark, so a social that draws the WhatsApp icon is the one that
 * counts here.
 */
type Social = { url?: string | null }

const HOSTS = ['wa.me', 'whatsapp.com', 'api.whatsapp.com']

function parse(url: string | null | undefined): URL | null {
  if (!url) return null
  try {
    return new URL(url)
  } catch {
    return null
  }
}

const isWhatsApp = (url: URL) => {
  const host = url.hostname.replace(/^www\./, '')
  return HOSTS.some(known => host === known || host.endsWith(`.${known}`))
}

/** Whether a social is on a WhatsApp host: the test `whatsappFrom` uses. */
export function isWhatsAppSocial(social: Social): boolean {
  const url = parse(social.url)
  return url !== null && isWhatsApp(url)
}

/**
 * `{ href, display }` for the first WhatsApp social, or `null` when there is
 * none. `display` is the number's digits with a leading `+`.
 */
export function whatsappFrom(
  socials: readonly Social[] | null | undefined
): { href: string; display: string } | null {
  for (const social of socials ?? []) {
    const url = parse(social.url)
    if (!url || !isWhatsApp(url)) continue
    const digits = (
      url.searchParams.get('phone') ?? url.pathname
    ).replace(/\D/g, '')
    return { href: url.toString(), display: digits ? `+${digits}` : url.host }
  }
  return null
}

/**
 * The `tel:` link for a phone number as it was typed in Studio, or `null` when
 * it has no digits. The number is shown as entered; the link
 * keeps its digits and a leading `+`, so spaces, dashes and brackets do not
 * reach the dialler. `pageInfo.phoneNumber` is the only source: it is not the
 * WhatsApp number (D13).
 */
export function telHref(phone: string | null | undefined): string | null {
  const text = phone?.trim() ?? ''
  const digits = text.replace(/\D/g, '')
  if (!digits) return null
  return `tel:${text.startsWith('+') ? '+' : ''}${digits}`
}
