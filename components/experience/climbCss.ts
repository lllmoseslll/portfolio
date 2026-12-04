/**
 * The climb under the Experience headline (`mk_d.py:65-97`, `:534`; D14): one
 * bar for each job, the oldest the shortest, and a ball that hops from the first
 * bar to the last, rests there, and starts again.
 *
 * The design hard-codes five bars and five sets of keyframe percentages. Here
 * the number of bars is the number of jobs, so the keyframes are written for
 * `count` and the stylesheet is built by `climbCss`. The shape is the design's:
 * ten seconds, the ball waits on the first bar, lands on the next at 17%, then
 * one landing every `(62 - 17) / (count - 2)` per cent until the last bar at
 * 62%, bounces twice there, rests to 92% and is hidden while it goes back.
 *
 * Positions are percentages of the stage, so the stage can be any height: the
 * ball's wrapper is as tall as the stage, which makes `translateY(-40%)` mean
 * "forty per cent of the stage". Nothing here is in px except the ball's own
 * size and the hop's height, and both are the design's numbers at its `.62`
 * zoom (`.xg .clw{zoom:.62}`).
 *
 * With fewer than two bars there is nothing to climb and no stylesheet. Without
 * animation (reduced motion, or the Pause motion switch, `.motion-paused`) the
 * ball rests on the last bar and every bar is drawn filled: that is the base
 * style in `app/globals.css`, and the rules below only exist inside
 * `prefers-reduced-motion: no-preference`.
 */

/** One loop, in seconds (`clx 10s`). */
export const CLIMB_SECONDS = 10

/** The ball's diameter in px: the design's 36 at its .62 zoom. */
export const BALL = 22

/** How high the ball rises on a hop above where it lands, in px (46 at .62). */
const HOP = 28

/** The bounce heights at the end, in px (26 and 11 at .62). */
const BOUNCE_BIG = 16
const BOUNCE_SMALL = 7

/**
 * The height of bar `position` (0 is the oldest) as a per cent of the stage:
 * 56 to 216 of the design's 316, so about 18 to 68.
 */
export function barHeight(position: number, count: number): number {
  if (count < 2) return 68
  return 18 + (50 * position) / (count - 1)
}

/**
 * The shortest a bar may be, in px: its number label (12px), the 8px padding
 * under it and the 2px border top and bottom, with room to spare. On a short
 * window the stage is about 88px, so 18% alone would be 16px and the label
 * would spill out of the bar.
 */
export const BAR_MIN_PX = 28

/** Bar `position`'s height as CSS: its share of the stage, never under the floor. */
export const barHeightCss = (position: number, count: number) =>
  `max(${BAR_MIN_PX}px, ${barHeight(position, count).toFixed(2)}%)`

const pct = (n: number) => `${Number(n.toFixed(2))}%`

/** The time the ball lands on bar `k`, as a per cent of the loop. */
function landing(k: number, count: number): number {
  if (k === 0) return 0
  if (count === 2) return 62
  return 17 + ((k - 1) * 45) / (count - 2)
}

/** How long the hop that lands on bar `k` takes, as a per cent of the loop. */
function hop(k: number, count: number): number {
  return Math.min(9, (landing(k, count) - landing(k - 1, count)) * 0.6)
}

const EASE_OUT = 'cubic-bezier(.2,.6,.4,1)'
const EASE_IN = 'cubic-bezier(.6,0,.8,.4)'

/** `translateX` to bar `k`, in units of the ball's own width plus the gap. */
const x = (k: number) => `translateX(calc(${k} * (100% + var(--gap))))`

/** `translateY` onto bar `k`'s top, less `rise` px. */
const y = (k: number, count: number, rise = 0) =>
  `translateY(calc(-1 * ${barHeightCss(k, count)} - ${2 + rise}px))`

/**
 * The stylesheet for a climb of `count` bars. The selectors are
 * `[data-climb="count"]`, the stage, and its `[data-climb-ball]`,
 * `[data-climb-lift]` and `[data-climb-step="k"]` parts (`Climb.tsx`).
 */
export function climbCss(count: number): string {
  if (count < 2) return ''

  const last = count - 1
  const name = `climb-${count}`

  // The ball's sideways travel: holds on a bar, then moves to the next while
  // it hops.
  let kx = `0%,${pct(landing(1, count) - hop(1, count))}{transform:${x(0)}}`
  for (let k = 1; k <= last; k++) {
    const until = k === last ? 92 : landing(k + 1, count) - hop(k + 1, count)
    kx += `${pct(landing(k, count))},${pct(until)}{transform:${x(k)}}`
  }
  kx += `93%,100%{transform:${x(0)}}`

  // Its height: an arc for every hop, two bounces on the last bar.
  let ky = `0%{transform:${y(0, count)}}`
  for (let k = 1; k <= last; k++) {
    const start = landing(k, count) - hop(k, count)
    const apex = landing(k, count) - hop(k, count) / 2
    ky +=
      `${pct(start)}{transform:${y(k - 1, count)};animation-timing-function:${EASE_OUT}}` +
      `${pct(apex)}{transform:${y(k, count, HOP)};animation-timing-function:${EASE_IN}}` +
      `${pct(landing(k, count))}{transform:${y(k, count)}}`
  }
  ky +=
    `64%{transform:${y(last, count)};animation-timing-function:${EASE_OUT}}` +
    `68.5%{transform:${y(last, count, BOUNCE_BIG)};animation-timing-function:${EASE_IN}}` +
    `73%{transform:${y(last, count)};animation-timing-function:${EASE_OUT}}` +
    `76.5%{transform:${y(last, count, BOUNCE_SMALL)};animation-timing-function:${EASE_IN}}` +
    `80%,92%{transform:${y(last, count)}}` +
    `93%,100%{transform:${y(0, count)}}`

  const on = 'background-color:var(--climb-on-bg);color:var(--climb-on-fg)'
  const off = 'background-color:var(--climb-off-bg);color:var(--climb-off-fg)'

  let css = `@media (prefers-reduced-motion: no-preference){`
  css += `@keyframes ${name}-x{${kx}}`
  css += `@keyframes ${name}-y{${ky}}`
  css +=
    `[data-climb="${count}"] [data-climb-ball]{animation:${name}-x ${CLIMB_SECONDS}s linear infinite,climb-fade ${CLIMB_SECONDS}s linear infinite}` +
    `[data-climb="${count}"] [data-climb-lift]{animation:${name}-y ${CLIMB_SECONDS}s linear infinite}`

  // A bar fills when the ball lands on it and empties at the end of the loop;
  // the first is full at the start.
  for (let k = 0; k <= last; k++) {
    const frames =
      k === 0
        ? `0%,93%{${on}}96%,98%{${off}}100%{${on}}`
        : `0%,${pct(landing(k, count) - 1)}{${off}}${pct(landing(k, count))},93%{${on}}96%,100%{${off}}`
    css +=
      `@keyframes ${name}-fill-${k}{${frames}}` +
      `[data-climb="${count}"] [data-climb-step="${k}"]{animation:${name}-fill-${k} ${CLIMB_SECONDS}s linear infinite}`
  }

  return css + '}'
}
