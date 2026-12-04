import type { ComponentType } from 'react'
import {
  GenericLinkMark,
  GitHubMark,
  InstagramMark,
  LinkedInMark,
  WhatsAppMark,
  XMark,
  type MarkProps,
} from './marks'

type Network = {
  /** Normalised `Title` values that mean this network. */
  keys: string[]
  /** Hostnames that mean this network, without `www.`. */
  hosts: string[]
  /** Display name, used only when the author left `Title` empty. */
  name: string
  Mark: ComponentType<MarkProps>
}

/**
 * `twitter` and `x.com` are the same row on purpose: the dataset has a social
 * titled "twitter" whose URL is `https://x.com/…`, and either signal alone
 * would resolve it. Keeping both spellings on one network is what makes the
 * rename a non-event.
 */
const NETWORKS: Network[] = [
  { keys: ['github'], hosts: ['github.com'], name: 'GitHub', Mark: GitHubMark },
  {
    keys: ['linkedin'],
    hosts: ['linkedin.com'],
    name: 'LinkedIn',
    Mark: LinkedInMark,
  },
  { keys: ['x', 'twitter'], hosts: ['x.com', 'twitter.com'], name: 'X', Mark: XMark },
  {
    keys: ['instagram'],
    hosts: ['instagram.com'],
    name: 'Instagram',
    Mark: InstagramMark,
  },
  {
    keys: ['whatsapp'],
    hosts: ['wa.me', 'whatsapp.com', 'api.whatsapp.com'],
    name: 'WhatsApp',
    Mark: WhatsAppMark,
  },
]

type Social = { Title?: string | null; url?: string | null }

export type ResolvedIcon = {
  Mark: ComponentType<MarkProps>
  /** The link's accessible name. Never empty. */
  name: string
}

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    // A `url` field in Sanity is validated, but a document can predate the
    // validation or be edited through the API. A bad URL should cost the icon,
    // not the render.
    return null
  }
}

/**
 * Which mark to draw for a social, and what to call the link.
 *
 * Resolution order is `Title` first, then hostname, then a generic mark. Title
 * first because it is what the author controls: a document titled "github"
 * pointing at a shortener should still show the GitHub mark. Hostname second
 * because it is the ground truth when the title is a nickname or empty.
 *
 * The name matters as much as the mark. It used to come from
 * `label={social.Title}` on `react-social-icons`, which fell back to the
 * network it had parsed out of the URL — so an untitled social still produced a
 * named link. Nothing in this component tree gets that for free, and an icon
 * link with no accessible name is announced as "link" and nothing else. So the
 * fallback chain is explicit and ends somewhere legible: the author's title, the
 * network's own name, the hostname, and finally "Social profile" for a document
 * with neither a usable title nor a parseable URL.
 */
export function iconFor(social: Social): ResolvedIcon {
  const key = (social.Title ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const host = hostOf(social.url)

  const network =
    NETWORKS.find(candidate => candidate.keys.includes(key)) ??
    (host
      ? NETWORKS.find(candidate =>
          candidate.hosts.some(
            known => host === known || host.endsWith(`.${known}`),
          ),
        )
      : undefined)

  const title = social.Title?.trim()

  return {
    Mark: network?.Mark ?? GenericLinkMark,
    name: title || network?.name || host || 'Social profile',
  }
}
