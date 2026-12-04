'use client'
import { useSyncExternalStore } from 'react'
import { Cursor, Typewriter } from 'react-simple-typewriter'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const PAUSED_CLASS = 'motion-paused'

/**
 * Whether the line should be shown whole instead of typed (D35): the "Pause
 * motion" switch has put `motion-paused` on <html>, or the visitor's system asks
 * for reduced motion. The typewriter is script, so the CSS rules that stop every
 * other loop cannot reach it; this is its own rule.
 *
 * `useSyncExternalStore`, the shape `MotionSwitch` and `ThemeToggle` use: the
 * class on <html> is the one source of truth and nothing is set in an effect.
 * The class is watched with a `MutationObserver`, so switching motion off or on
 * takes effect at once, without a reload.
 */
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener('change', onChange)
  return () => {
    observer.disconnect()
    query.removeEventListener('change', onChange)
  }
}

const readStill = () =>
  document.documentElement.classList.contains(PAUSED_CLASS) ||
  window.matchMedia(REDUCED_MOTION).matches

// The server cannot know. It ships the typed version, and the client's first
// read corrects it before the typewriter has typed a letter; the CSS rules in
// globals.css cover the paint before that.
const readStillOnServer = () => false

/**
 * The role line of the headline: `A Full-Stack <Developer/>`, typed over a
 * transparent copy of itself (D30).
 *
 * The real text is always in the page, at full size and in the accessibility
 * tree: it reserves the exact space the typewriter will fill, so nothing
 * reflows as the line grows, and it is what a crawler, a screen reader and a
 * visitor with scripting off read. The typed copy is layered over it and
 * `aria-hidden`. When motion is paused or reduced the typed copy is not rendered
 * at all and the real text is simply visible.
 */
export default function TypedLine({ text }: { text: string }) {
  const still = useSyncExternalStore(subscribe, readStill, readStillOnServer)

  return (
    <span className='relative block'>
      {/* `text-transparent` is also what the no-script rule in app/layout.tsx
          turns visible. */}
      <span className={still ? undefined : 'text-transparent'}>{text}</span>
      {!still && (
        <span
          aria-hidden='true'
          data-typewriter=''
          className='absolute inset-0'
        >
          <Typewriter words={[text]} loop delaySpeed={2000} />
          {/* Was a hardcoded 'black', invisible against the ink ground in
              dark mode. */}
          <Cursor cursorColor='var(--letter)' />
        </span>
      )}
    </span>
  )
}
