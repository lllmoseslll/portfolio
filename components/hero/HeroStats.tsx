import type { CSSProperties } from 'react'
import type { PAGE_INFO_QUERY_RESULT } from '@/sanity.types'

type Stats = NonNullable<NonNullable<PAGE_INFO_QUERY_RESULT>['stats']>

/**
 * One figure as it is read aloud: "20% API performance gain, At Supacom
 * Technologies" (`mk_d.py:498`). The cell is `role="img"` with this as its name,
 * because what is drawn is a column of rolling digits, which is no way to read a
 * number.
 */
export function statLabel(stat: Stats[number]): string {
  const figure = `${stat.value ?? ''}${stat.unit ?? ''}`
  return [`${figure} ${stat.label ?? ''}`.trim(), stat.note]
    .filter(Boolean)
    .join(', ')
}

/**
 * Each digit is a column of 0 to 9, one em high, rolled up to its own digit by
 * CSS (`.odo` in globals.css; `mk_d.py:183-188`). Anything that is not a digit
 * ("," or ".") is drawn as it is.
 */
function Digits({ value }: { value: string }) {
  return [...value].map((char, index) =>
    /\d/.test(char) ? (
      <span
        key={index}
        className='odo'
        style={{ '--d': Number(char) } as CSSProperties}
      >
        <span>
          {Array.from({ length: 10 }, (_, digit) => (
            <i key={digit}>{digit}</i>
          ))}
        </span>
      </span>
    ) : (
      <span key={index}>{char}</span>
    )
  )
}

/**
 * The strip along the bottom of the hero (`mk_d.py:176-182`): one cell per stat
 * from Sanity, a column each from 900px up and two to a row below. A stat with
 * no figure or no label is skipped, and with none left nothing is drawn, no
 * strip and no empty box.
 *
 * It is a `div`, not a list: each cell is `role="img"`, and an `li` with that
 * role would stop being a list item.
 */
export default function HeroStats({ stats }: { stats: Stats | undefined }) {
  const cells = (stats ?? []).filter(stat => stat.value && stat.label)
  if (cells.length === 0) return null

  return (
    <div
      data-hero-stats=''
      style={{ '--n': cells.length } as CSSProperties}
      className='mt-[clamp(1.25rem,3.5vh,1.875rem)] grid w-full grid-cols-2 gap-y-4 border-r-2 border-letter min-[900px]:grid-cols-[repeat(var(--n),minmax(0,1fr))] min-[900px]:gap-y-0'
    >
      {cells.map(stat => (
        <div
          key={stat._key}
          role='img'
          aria-label={statLabel(stat)}
          data-hero-stat=''
          className='stat surface-hover flex flex-col items-start gap-1.5 border-l-2 border-letter px-3.5 py-2 text-left min-[900px]:flex-row min-[900px]:items-center min-[900px]:gap-3.5 min-[900px]:px-[18px] min-[900px]:py-[9px]'
        >
          <p className='m-0 flex items-start font-display text-[2.75rem] leading-none font-black tracking-[-0.03em]'>
            <Digits value={stat.value ?? ''} />
            {stat.unit && (
              <em className='mt-[0.12em] ml-[0.08em] text-[0.5em] not-italic'>
                {stat.unit}
              </em>
            )}
          </p>
          <div>
            <p className='m-0 font-display text-[15px] leading-tight font-bold'>
              {stat.label}
            </p>
            {stat.note && (
              <p className='mt-0.5 font-display text-[12.5px] leading-[1.35] text-letter-muted'>
                {stat.note}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
