import type { CSSProperties } from 'react'
import Image from 'next/image'
import type { ALL_SKILLS_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'
import { TOOL_BAND_LABEL } from '@/components/site/copy'

/**
 * A list shorter than this is repeated inside each track until it is not. The
 * loop slides a track by its own width onto the next copy, which only has no gap
 * if one track is wider than the window, and a Studio with four skills in it is
 * four logos wide.
 */
const MIN_ITEMS = 24

/** 70s for the design's 29 tools (`.mq>div`, mk_d.py:253), the same speed after. */
const SECONDS_PER_ITEM = 70 / 29

type Skills = NonNullable<ALL_SKILLS_QUERY_RESULT>

function Tool({ skill }: { skill: Skills[number] }) {
  const name = skill.Title ?? ''
  return (
    <span className='tool-band__item group'>
      {/* The tile holds the skill's picture, in grey until the pointer is on
          it, the design's own rule (D15). A skill with no picture shows its name
          there instead (`mk_d.py:501`). */}
      <span className='tool-band__tile'>
        {skill.image?.asset ? (
          <Image
            src={urlFor(skill.image).url()}
            alt=''
            width={60}
            height={60}
            sizes='30px'
            className='plate-img-group h-[30px] w-[30px] object-contain'
          />
        ) : (
          name
        )}
      </span>
      {name}
    </span>
  )
}

/**
 * The band of tools under the hero (`mk_d.py:252-259`, `:575`): an ink band
 * tilted -1.6 degrees with the skills' pictures and names rolling left (D15).
 *
 * It is one picture to assistive technology: the wrapper is `role="img"` with
 * the label below, and nothing inside it is a tab stop or a read-out. The list
 * is drawn twice so the loop has no seam, and the second copy is `aria-hidden`.
 *
 * The wrapper is what takes part in the layout. The band itself is rotated and
 * scaled by 1.03, which would push the page sideways and the first screen's
 * bottom edge off the window; the wrapper is a plain block with room for the
 * tilt (each corner swings about 1.4% of the window's width, 20px at 1440, 27px
 * at 1920, so its padding is `1.6vw` with a floor of 1.25rem), and it clips the
 * band horizontally with `overflow-x: clip` so nothing reaches the page's width.
 * Nothing is drawn when there are no skills.
 */
export default function ToolBand({ skills }: { skills: Skills }) {
  const list = skills.filter(skill => skill.Title)
  if (list.length === 0) return null

  const repeat = Math.max(1, Math.ceil(MIN_ITEMS / list.length))
  const track = Array.from({ length: repeat }, () => list).flat()
  const duration = `${Math.round(track.length * SECONDS_PER_ITEM)}s`

  return (
    <div data-tool-band='' className='relative z-10 overflow-x-clip py-[max(1.25rem,1.6vw)]'>
      <div
        role='img'
        aria-label={TOOL_BAND_LABEL}
        className='tool-band'
        style={{ '--band-duration': duration } as CSSProperties}
      >
        {[false, true].map(copy => (
          <div
            key={String(copy)}
            aria-hidden={copy ? 'true' : undefined}
            className='tool-band__track'
          >
            {track.map((skill, index) => (
              <Tool key={`${skill._id}-${index}`} skill={skill} />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
