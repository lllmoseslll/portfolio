'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'

/**
 * The distance between two snap points on a rail.
 *
 * Pitch, not width: both rails put a gap between cards, so measuring the first
 * card alone would drift a little further out of alignment on every step. Two
 * cards give the real distance.
 */
function railPitch(rail: HTMLElement) {
  const first = rail.children[0] as HTMLElement | undefined
  const second = rail.children[1] as HTMLElement | undefined
  if (first && second) return second.offsetLeft - first.offsetLeft
  return first?.offsetWidth ?? rail.clientWidth
}

/**
 * How a rail should travel: smoothly, unless the visitor asked for less.
 *
 * `scrollTo` with an explicit `behavior: 'smooth'` is not touched by the
 * `scroll-behavior: auto !important` that `globals.css` sets under
 * `prefers-reduced-motion` (only `behavior: 'auto'` defers to the CSS), so the
 * preference has to be read here. `.motion-paused` on `<html>` is the "Pause
 * motion" switch (D35) and means the same.
 */
export function railBehavior(): ScrollBehavior {
  if (typeof window === 'undefined') return 'auto'
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const paused = document.documentElement.classList.contains('motion-paused')
  return reduced || paused ? 'auto' : 'smooth'
}

/**
 * Move a rail by exactly one card.
 *
 * The one place a step is defined. The arrow keys and the slider's side buttons
 * both come through here, which is the point — two implementations of "one card
 * forward" is two chances to disagree about what a card is, and the pitch is
 * measured from the DOM rather than assumed.
 */
export function stepRail(rail: HTMLElement, direction: 1 | -1) {
  rail.scrollTo({
    left: rail.scrollLeft + railPitch(rail) * direction,
    behavior: railBehavior(),
  })
}

/**
 * Move a rail to a card by number.
 *
 * The dots need to jump rather than step, and they measure the same pitch the
 * arrow keys and the side buttons do — a second idea of where card three starts
 * is a second chance to be wrong about it.
 */
export function scrollRailTo(rail: HTMLElement, index: number) {
  rail.scrollTo({ left: railPitch(rail) * index, behavior: railBehavior() })
}

/**
 * Which card the rail is currently showing.
 *
 * Rounded, not floored: the rail is snapped almost all of the time, and while a
 * drag is in flight the honest answer is the card nearest the viewport rather
 * than the one it has not finished leaving.
 */
function railIndex(rail: HTMLElement) {
  const pitch = railPitch(rail)
  if (pitch <= 0) return 0
  const last = Math.max(rail.children.length - 1, 0)
  return Math.min(Math.max(Math.round(rail.scrollLeft / pitch), 0), last)
}

/**
 * Keyboard scrolling for a horizontal snap rail.
 *
 * A focusable scroll container gets arrow keys for free — but not one with
 * `scroll-snap-type: x mandatory`. The browser's arrow step is around 40px,
 * which is far inside the snap threshold, so mandatory snapping drags the rail
 * straight back to the card it started on and every press appears to do
 * nothing.
 *
 * Stepping by exactly one card is also the right granularity rather than a
 * workaround: the rail's content is a sequence of discrete cards, so that is
 * the unit a reader moves in.
 */
export function useRailKeys() {
  return useCallback((event: KeyboardEvent<HTMLDivElement>) => {
    const rail = event.currentTarget

    switch (event.key) {
      case 'ArrowRight':
        stepRail(rail, 1)
        break
      case 'ArrowLeft':
        stepRail(rail, -1)
        break
      case 'Home':
        rail.scrollTo({ left: 0, behavior: railBehavior() })
        break
      case 'End':
        rail.scrollTo({ left: rail.scrollWidth, behavior: railBehavior() })
        break
      default:
        return
    }

    // Only once a key is actually handled, so Tab and Escape still behave and
    // the page does not lose its own scrolling to this element.
    event.preventDefault()
  }, [])
}

/**
 * A rail with visible controls beside it.
 *
 * Everything `useRailKeys` gives, plus the two things a button needs that a key
 * press does not: a ref to drive, and whether there is anywhere left to go in
 * each direction.
 */
export function useRail<T extends HTMLElement>(): {
  ref: RefObject<T | null>
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
  atStart: boolean
  atEnd: boolean
  index: number
  step: (direction: 1 | -1) => void
  goTo: (index: number) => void
} {
  const ref = useRef<T>(null)
  const onKeyDown = useRailKeys()
  // One piece of state, not three. Every one of these is read off the same
  // scroll event, and separate `useState` calls would be separate renders of a
  // rail that can fire scroll events by the dozen.
  const [position, setPosition] = useState({
    atStart: true,
    atEnd: false,
    index: 0,
  })

  useEffect(() => {
    const rail = ref.current
    if (!rail) return

    const measure = () => {
      // A pixel of slack at each end. Fractional scroll offsets are ordinary —
      // a device pixel ratio of 1.25 or a centred snap point both produce them
      // — and an exact comparison leaves the last button live with nothing to
      // scroll to, which is a control that lies about what it does.
      const max = rail.scrollWidth - rail.clientWidth
      const next = {
        atStart: rail.scrollLeft <= 1,
        atEnd: rail.scrollLeft >= max - 1,
        index: railIndex(rail),
      }
      // Scrolling one card fires a scroll event per frame and the answer only
      // changes on two of them, so the rest would be renders that produce an
      // identical tree. The dots made this worth doing: the edges flip twice per
      // rail, but the index is read continuously.
      setPosition((current) =>
        current.atStart === next.atStart &&
        current.atEnd === next.atEnd &&
        current.index === next.index
          ? current
          : next,
      )
    }

    measure()
    rail.addEventListener('scroll', measure, { passive: true })

    // Resizing changes the pitch and therefore both edges, and a slide is as
    // wide as the rail, so a window resize moves the last snap point. Observing
    // the rail rather than the window catches the layout changing underneath it
    // as well — a font loading, an image settling.
    const observer = new ResizeObserver(measure)
    observer.observe(rail)

    return () => {
      rail.removeEventListener('scroll', measure)
      observer.disconnect()
    }
  }, [])

  const step = useCallback((direction: 1 | -1) => {
    if (ref.current) stepRail(ref.current, direction)
  }, [])

  const goTo = useCallback((index: number) => {
    if (ref.current) scrollRailTo(ref.current, index)
  }, [])

  return { ref, onKeyDown, ...position, step, goTo }
}
