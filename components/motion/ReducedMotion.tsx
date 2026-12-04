'use client'

import { MotionConfig } from 'framer-motion'

/**
 * Honour `prefers-reduced-motion` for the JavaScript animations too.
 *
 * `globals.css` already collapses CSS animations, transitions and smooth
 * scrolling under the media query, and the smoke has its own
 * reduced-motion path that creates no context and attaches no listener at all. None of that reaches
 * framer-motion: its `initial`/`animate`/`whileInView` values are written to
 * inline styles from JavaScript on every frame, so a reduced-motion visitor
 * was still getting the header flying in from 500px off-screen and every
 * section sliding up the page — which is precisely the class of movement the
 * preference exists to switch off.
 *
 * `reducedMotion="user"` is the setting rather than `"always"`: it suppresses
 * transform and layout animations while leaving opacity and colour, so content
 * still fades in and nothing ends up stuck invisible. Elements jump straight to
 * their target transform instead of travelling to it.
 *
 * A client component purely to own that boundary — `app/layout.tsx` is a
 * server component and `MotionConfig` is context.
 */
export default function ReducedMotion({
  children,
}: {
  children: React.ReactNode
}) {
  return <MotionConfig reducedMotion='user'>{children}</MotionConfig>
}
