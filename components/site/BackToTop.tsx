'use client'

import Image from 'next/image'
import { useCallback, useRef, useSyncExternalStore } from 'react'
import { ArrowUpIcon } from '@heroicons/react/24/solid'

/**
 * Whether the button should show: the page has been scrolled past its first
 * screen, and the button is not over the contact section's own controls (the
 * Send button, WhatsApp, the links). A boolean snapshot, so the button
 * re-renders only when that changes and not on every pixel of scroll. The
 * server has no scroll position; the button ships hidden.
 */
const subscribe = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true })
  window.addEventListener('resize', onChange)
  return () => {
    window.removeEventListener('scroll', onChange)
    window.removeEventListener('resize', onChange)
  }
}

// A little less than one screen: the home page rests its second section exactly
// one screen down, and the snap lands there to the pixel.
const past = () => window.scrollY > window.innerHeight * 0.75

/** True when `button` is drawn over a control of the contact section. */
const coversControl = (button: HTMLElement | null) => {
  if (!button) return false
  const mine = button.getBoundingClientRect()
  for (const control of document.querySelectorAll('#contact :is(button, a)')) {
    const other = control.getBoundingClientRect()
    if (
      mine.left < other.right &&
      mine.right > other.left &&
      mine.top < other.bottom &&
      mine.bottom > other.top
    ) {
      return true
    }
  }
  return false
}

const readOnServer = () => false

/**
 * The floating way back up: the owner's face in a round button at the bottom
 * right, with a small up-arrow badge. It is on `/`, `/blog` and `/projects`
 * (the three shells mount it) and never on `/studio`.
 *
 * It is hidden at the top and fades in once the first screen has gone
 * (`.back-to-top` in globals.css; there is no fade under reduced motion or
 * `.motion-paused`). Hidden is `visibility: hidden`, so it is also out of the
 * tab order and the accessibility tree while it cannot be used. The face is
 * decorative (`alt=""`); the name is `aria-label`, with a matching `title`.
 *
 * On a phone the contact form runs the full width of the screen, so the button
 * would sit on the Send button; while it would cover any control of that
 * section it stays hidden, and the footer's own link is the way back there.
 *
 * A click scrolls to the top, smoothly unless the visitor prefers reduced
 * motion or has paused motion, and then moves focus to the top of `<main>`:
 * the button is about to hide, and focus on a hidden element is lost.
 */
export default function BackToTop() {
  const button = useRef<HTMLButtonElement>(null)
  const read = useCallback(
    () => past() && !coversControl(button.current),
    []
  )
  const shown = useSyncExternalStore(subscribe, read, readOnServer)

  const toTop = () => {
    const still =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.classList.contains('motion-paused')
    window.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' })
    const main = document.querySelector<HTMLElement>('main')
    if (main) {
      if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1')
      main.focus({ preventScroll: true })
    }
  }

  return (
    <button
      ref={button}
      type='button'
      onClick={toTop}
      aria-label='Back to top'
      title='Back to top'
      data-shown={shown}
      className='back-to-top'
    >
      <span className='back-to-top__face'>
        <Image
          src='/brand/face-180.png'
          alt=''
          width={112}
          height={112}
          unoptimized
          draggable={false}
        />
      </span>
      <span className='back-to-top__badge' aria-hidden='true'>
        <ArrowUpIcon className='h-3 w-3' />
      </span>
    </button>
  )
}
