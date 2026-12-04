import { ImageResponse } from 'next/og'
import {
  OG_CONTENT_TYPE,
  OG_SIZE,
  SignwriterCard,
  loadOgFonts,
  ogDomain,
} from '@/components/og/card'
import { heroHeadline } from '@/components/heroHeadline'
import { getPageInfo } from '@/sanity/lib/FetchData/FetchData'

/**
 * The home card, and — by the App Router's segment inheritance — the card for
 * every route that does not supply its own. `/blog`, the paginated pages and
 * the tag pages all land here deliberately: they are the same site presenting
 * the same sign, and only an individual post has a headline of its own.
 */

export const alt = 'Moses Peter — full-stack developer in Kampala, Uganda'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default async function OpengraphImage() {
  // The card carries the page's own h1 and the author's own role string, both
  // straight from Sanity — no new copy is written for the card, and editing the
  // role in the Studio changes what gets shared (Decision 1). `heroHeadline`
  // is the same function Hero.tsx renders from, so the two cannot diverge.
  const pageInfo = await getPageInfo()
  const { greeting, role } = heroHeadline(pageInfo?.name)

  return new ImageResponse(
    (
      <SignwriterCard
        kicker='Portfolio'
        title={`${greeting}
${role}`}
        meta={[pageInfo?.role, 'Kampala, Uganda']}
        domain={ogDomain()}
      />
    ),
    { ...size, fonts: await loadOgFonts() },
  )
}
