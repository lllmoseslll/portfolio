import type { Variants } from 'framer-motion'

/**
 * The shared scroll-reveal contract for every section on `/`.
 *
 * Two things were wrong before this module existed. Four call sites carried
 * `viewport={{ once: true }}` (About, Skills, Projects, ExperienceCard), so a
 * visitor who scrolled back up found a page that had already finished moving —
 * the animations played once per page load and never again. The other three
 * carried no `viewport` at all, which is framer's default of `amount: 'some'`:
 * a threshold of 0, firing on the first intersecting pixel.
 *
 * That default is the more interesting bug, because `<html>` carries
 * `scroll-snap-type: y mandatory` (globals.css). Snapping parks a section
 * boundary *exactly* on the viewport edge and holds it there, which is the worst
 * possible resting place for a 0-threshold observer: a one-pixel scroll, a
 * rubber-band, or the snap animation's own overshoot flips the element in and
 * out of view repeatedly, and the element visibly stutters between its two
 * states.
 *
 * `revealViewport` is the fix, and the mechanism is worth stating precisely,
 * because "add a margin" on its own would not do it:
 *
 *   - `margin: '-8% 0px'` shrinks the observation box to the middle 84% of the
 *     viewport, so the intersection is measured against a root whose edges are
 *     nowhere near where the scroller likes to rest.
 *   - `amount: 0.3` then asks for 30% of the *element* inside that box.
 *
 * Together those put the threshold a long way from the resting state rather than
 * on top of it. A full-height section at rest sits at roughly 0.84 of itself
 * inside the shrunk root — nearly three times the 0.3 it would have to fall
 * below to count as gone. Wobble at the snap boundary is measured in pixels; the
 * gap between 0.84 and 0.30 is measured in hundreds of them.
 *
 * `once: false` is written out rather than left to the default. It is the
 * behaviour this module exists to deliver, and a future reader deleting a line
 * that "does nothing" should have to read this comment first.
 *
 * Accessibility is not handled here and must not be: `<MotionConfig
 * reducedMotion='user'>` in components/motion/ReducedMotion.tsx wraps the whole
 * app and suppresses transform animation while leaving opacity, so a
 * reduced-motion visitor gets a fade with no travel. Replaying a fade is not a
 * vestibular problem; replaying a 200px slide would be. Anything in this file
 * that moves must keep travelling via `x`/`y` (which that config can suppress)
 * rather than via a transform written by hand.
 */
export const revealViewport = {
  once: false,
  amount: 0.3,
  margin: '-8% 0px -8% 0px',
} as const

/**
 * Two vocabularies, and the split is load-bearing rather than stylistic.
 *
 * A motion component that animates by variant *label* becomes a variant parent,
 * and framer propagates its active label down to every descendant motion
 * component that defines `variants`. Section containers and the images inside
 * them are exactly that relationship, so a single shared pair of names would
 * silently hand control of the children to their section: all three project
 * shots would drop in when the Projects section scrolled into view rather than
 * as you arrive at each slide, and every experience logo would fire on the
 * section rather than on its own card. That is not a theoretical concern — it is
 * what these components did before this file existed, back when `once: true`
 * made it invisible.
 *
 * Giving the two levels different label names means a propagated `shown` finds
 * no matching key in a child's variants and resolves to nothing, so the child
 * stays governed by its own viewport observer. Step 2 of the plan then opts a
 * grid *into* propagation deliberately, by making the orchestrator speak the
 * element vocabulary.
 *
 * Spread these onto the element rather than re-typing the labels: a typo in a
 * variant label is not a type error and not a runtime error — it is an element
 * that quietly never animates.
 */
export const revealSection = {
  initial: 'hidden',
  whileInView: 'shown',
  viewport: revealViewport,
} as const

export const revealElement = {
  initial: 'parked',
  whileInView: 'placed',
  viewport: revealViewport,
} as const

/**
 * How long an element takes to leave once it is out of view.
 *
 * Shorter than every entrance on purpose. The exit is not choreography — it is
 * a reset, and the only person who sees it is someone scrolling away fast. A
 * symmetrical 1.5s exit means a quick scroll down and back finds the element
 * still on its way out and re-entering from a half state.
 */
const exit = { duration: 0.35 } as const

/**
 * Opacity only, in the section vocabulary. Every section container uses this;
 * the section's own contents carry the movement.
 */
export const fadeIn = (duration = 1.4): Variants => ({
  hidden: { opacity: 0, transition: exit },
  shown: { opacity: 1, transition: { duration } },
})

/**
 * Arrives from above. Named for what it does rather than for the axis, because
 * every existing call site travelled downward into place (`y: -30`, `y: -100`)
 * and the sign was the easiest thing to get backwards.
 */
export const dropIn = (distance = 40, duration = 1.2): Variants => ({
  parked: { y: -distance, opacity: 0, transition: exit },
  placed: { y: 0, opacity: 1, transition: { duration } },
})

/**
 * Arrives from one side. `from: 'left'` means the element starts off to the
 * left and travels right — the same reading as `directionLeft` in Skill.tsx,
 * which is where the convention comes from.
 */
export const slideIn = (
  from: 'left' | 'right',
  distance = 100,
  duration = 1.2,
): Variants => ({
  parked: {
    x: from === 'left' ? -distance : distance,
    opacity: 0,
    transition: exit,
  },
  placed: { x: 0, opacity: 1, transition: { duration } },
})
