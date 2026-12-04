'use client'

import { useSyncExternalStore } from 'react'
import { PauseIcon, PlayIcon } from '@heroicons/react/24/solid'
import { tile } from '@/components/ui/tile'

const STORAGE_KEY = 'motion'
const CLASS = 'motion-paused'

/**
 * Same shape as `ThemeToggle`: the class on <html> is the one source of truth.
 * `ThemeScript` writes it before first paint from `localStorage.motion`, this
 * button is the only other writer, and the label, icon and fill read it back through
 * `useSyncExternalStore` so the two can never disagree (and nothing is set in
 * an effect, which would paint the wrong state first).
 */
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  return () => observer.disconnect()
}

const readPaused = () => document.documentElement.classList.contains(CLASS)

// The server has no <html> to read. `false` is what the markup ships with; if
// the visitor had paused motion, `ThemeScript` has already classed <html> and
// the client's first read corrects the label, icon and fill before the visitor
// can act on them.
const readPausedOnServer = () => false

/**
 * The "Pause motion" switch (D35; WCAG 2.2.2, Level A: anything that starts on
 * its own and lasts more than five seconds needs a way to pause it, and the
 * smoke and the tool band cannot be made to play once). It puts
 * `motion-paused` on <html>, where one rule in `globals.css` pauses every CSS
 * animation, and remembers the choice in `localStorage` under `motion`.
 *
 * The name changes with the state, "Pause motion" while it plays and "Play
 * motion" while it is paused, so it is a plain button with no `aria-pressed`:
 * a changing label beside a pressed state reads as a contradiction. The tile
 * is icon-only at every width (bars while it plays, a triangle while it is
 * paused); `aria-label` and `title` carry the name, so there is no visible
 * text for the name to disagree with (WCAG 2.5.3). The icon is `aria-hidden`.
 */
export default function MotionSwitch() {
  const paused = useSyncExternalStore(subscribe, readPaused, readPausedOnServer)

  const toggle = () => {
    const next = !document.documentElement.classList.contains(CLASS)
    document.documentElement.classList.toggle(CLASS, next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'paused' : '')
    } catch {
      // Private-mode Safari. Motion still pauses for this page view.
    }
  }

  const label = paused ? 'Play motion' : 'Pause motion'

  return (
    <button
      type='button'
      onClick={toggle}
      aria-label={label}
      title={label}
      data-paused={paused}
      // Paused is a filled tile, the way the theme switch shows its half plate.
      // Smaller on phones, in non-overlapping ranges (two overlapping ones are
      // decided by stylesheet order), so the header row (logo, this, the theme
      // switch, Contact me, Menu) still fits from 320px.
      className={`${tile} cursor-pointer data-[paused=true]:bg-letter data-[paused=true]:text-ground min-[420px]:max-sm:h-9 min-[420px]:max-sm:w-9 min-[380px]:max-[420px]:h-8 min-[380px]:max-[420px]:w-8 max-[380px]:h-[30px] max-[380px]:w-[30px]`}
    >
      {paused ? (
        <PlayIcon aria-hidden='true' className='h-5 w-5' />
      ) : (
        <PauseIcon aria-hidden='true' className='h-5 w-5' />
      )}
    </button>
  )
}
