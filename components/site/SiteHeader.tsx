import { iconFor } from '@/components/ui/icons/iconFor'
import { GitHubMark, LinkedInMark } from '@/components/ui/icons/marks'
import { tile } from '@/components/ui/tile'
import { getSocials } from '@/sanity/lib/FetchData/FetchData'
import HeaderBar from './HeaderBar'
import type { Page } from './links'

/**
 * The one header, on `/`, `/blog/*` and `/projects/*` (D28).
 *
 * It renders with or without socials: the old header returned `null` when the
 * list was empty, which took the theme switch and the contact link down with
 * it (Context 11). The GitHub and LinkedIn tiles are the two the design draws
 * (`mk_d.py:382`); other socials live in the footer's "Elsewhere" column.
 */
export default async function SiteHeader({ page }: { page: Page }) {
  const socials = await getSocials()

  const tiles = socials.flatMap(social => {
    const { Mark, name } = iconFor(social)
    if (Mark !== GitHubMark && Mark !== LinkedInMark) return []
    return [
      <a
        key={social._id}
        href={social.url ?? ''}
        target='_blank'
        // `noopener` is the security half; `noreferrer` is the privacy half.
        rel='noopener noreferrer'
        className={tile}
      >
        <Mark />
        {/* The link's whole accessible name: the mark is aria-hidden. */}
        <span className='sr-only'>{name}</span>
      </a>,
    ]
  })

  return (
    <HeaderBar
      page={page}
      socials={
        tiles.length > 0 ? (
          // Hidden below 900px with the menu bar (D19, mk_d.py:304).
          <div className='hidden items-center gap-2 min-[900px]:flex'>
            {tiles}
          </div>
        ) : null
      }
    />
  )
}
