import type { CSSProperties } from 'react'
import { barHeightCss, climbCss } from './climbCss'

type Props = {
  /** One entry per job, newest first, as the rows are. */
  jobs: Array<{ current: boolean }>
  /** The row that is lit, if any: the bar of the same number lights with it. */
  lit: number | null
  /** The accessible name: the whole picture is one image. */
  label: string
  nowLabel: string
}

/**
 * The climb (`mk_d.py:65-97`, `:534`; D14): a bar for each job, the oldest the
 * shortest, the current job's bar labelled "Now", and a ball that climbs from
 * the first bar to the last and rests there. See `climbCss.ts` for the timing.
 *
 * It repeats what the rows say, so it is one `role="img"` with a name, and its
 * insides are not read separately. `data-climb-bar` is the row's index, which is
 * what a lit row names; `data-climb-step` is the bar's place from the left, which
 * is what the animation names.
 */
export default function Climb({ jobs, lit, label, nowLabel }: Props) {
  const count = jobs.length
  if (count === 0) return null

  return (
    <div
      role='img'
      aria-label={label}
      data-climb={count}
      className='climb'
      style={
        {
          '--n': count,
          '--last-h': barHeightCss(count - 1, count),
        } as CSSProperties
      }
    >
      <style>{climbCss(count)}</style>
      {jobs.map((_, step) => {
        // Left to right is oldest to newest, and rows run newest first.
        const row = count - 1 - step
        return (
          <div
            key={row}
            data-climb-bar={row}
            data-climb-step={step}
            data-lit={lit === row ? '' : undefined}
            className='climb__bar'
            style={
              {
                height: barHeightCss(step, count),
                left: `calc(${step} * (var(--w) + var(--gap)))`,
              } as CSSProperties
            }
          >
            {jobs[row].current && <em>{nowLabel}</em>}
            <span>{String(row + 1).padStart(2, '0')}</span>
          </div>
        )
      })}
      <div data-climb-ball='' className='climb__ball'>
        <div data-climb-lift='' className='climb__lift'>
          <b />
        </div>
      </div>
    </div>
  )
}
