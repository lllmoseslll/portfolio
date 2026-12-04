'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { MoonIcon, SunIcon } from '@heroicons/react/24/solid'

const STORAGE_KEY = 'theme'

function apply(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
}

/**
 * The `dark` class on <html> is the source of truth — ThemeScript writes it
 * before first paint, and `apply` below is the only other writer. Reading it
 * through `useSyncExternalStore` rather than mirroring it into `useState`
 * inside an effect is what `react-hooks/set-state-in-effect` is asking for,
 * and it means the two can never disagree.
 */
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  return () => observer.disconnect()
}

const readIsDark = () => document.documentElement.classList.contains('dark')

// The server has no <html> to read. `false` matches what the old `useState(false)`
// rendered, so the server HTML is unchanged and hydration still matches.
const readIsDarkOnServer = () => false

/**
 * A square toggle switch, 44 by 24: the sun on the light side, the moon on the
 * dark side, and a square thumb that slides over the side in force and carries
 * its icon, so the current theme is plain to see and not only announced.
 *
 * It is a `role="switch"` button, so Space and Enter work as they do on any
 * button, and `aria-checked` is true for dark. The thumb's place and icon are
 * driven entirely by the `dark:` variant rather than React state, so they are
 * already correct in the HTML ThemeScript has just classed: no hydration
 * mismatch and no wrong-side flash. State exists only to report `aria-checked`,
 * which cannot be expressed in CSS.
 *
 * The slide is a 200ms transition that is dropped under the system's reduced
 * motion setting and under the "Pause motion" switch (`.motion-paused`), where
 * the thumb just jumps to the other side.
 */
export default function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, readIsDark, readIsDarkOnServer)

  useEffect(() => {
    // Only follow the OS while the visitor has not made a choice of their own.
    // `apply` writes the class, which the store above is already watching.
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (localStorage.getItem(STORAGE_KEY)) return
      apply(event.matches)
    }
    media.addEventListener('change', onSystemChange)
    return () => media.removeEventListener('change', onSystemChange)
  }, [])

  const toggle = () => {
    const next = !document.documentElement.classList.contains('dark')
    apply(next)
    try {
      localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
    } catch {
      // Private-mode Safari. The theme still applies for this page view.
    }
  }

  return (
    <button
      type='button'
      role='switch'
      onClick={toggle}
      aria-checked={isDark}
      aria-label='Dark mode'
      title='Dark mode'
      className='relative grid h-6 w-11 shrink-0 cursor-pointer grid-cols-2 place-items-center rounded-plate border-[1.5px] border-letter bg-surface/76 text-letter backdrop-blur-[7px] transition-colors duration-200 hover:bg-letter/10'
    >
      {/* Both marks sit on the track; the thumb covers the one in force. */}
      <SunIcon aria-hidden='true' className='h-3 w-3' />
      <MoonIcon aria-hidden='true' className='h-3 w-3' />
      <span
        aria-hidden='true'
        className='absolute inset-y-0.5 left-0.5 grid w-[calc(50%-3px)] place-items-center rounded-[1px] bg-letter text-ground transition-transform duration-200 ease-out motion-reduce:transition-none dark:translate-x-[calc(100%+2px)] [.motion-paused_&]:transition-none'
      >
        <SunIcon className='h-3 w-3 dark:hidden' />
        <MoonIcon className='hidden h-3 w-3 dark:block' />
      </span>
    </button>
  )
}
