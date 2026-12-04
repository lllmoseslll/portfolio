'use client'

import { useEffect } from 'react'

/**
 * The pointer's three effects (D35; `mk_d.py:112`, `:115-118`, `:405`), all
 * from one `pointermove` listener on `document` that does no work itself: it
 * remembers where the pointer is and asks for one animation frame. That frame
 * does every read, then every write, once, however many events arrived.
 *
 *  1. A 44px ring that trails the pointer and grows over a link (`.pointer-ring`).
 *  2. A soft light, 720px across, that trails it more slowly (`.pointer-glow`).
 *     It sits at `z-index: -1` with the smoke, after it, so it lights the
 *     pattern and the smoke and never the text.
 *  3. Parallax: `--px` and `--py` (the pointer's place in the window, -0.5 to
 *     0.5) on <html>, which `.pattern` turns into a translate of at most 13px
 *     (`mk_d.py:110`: the variable times -26px), and, on the card, button or tile
 *     under the pointer, `--cx` and `--cy` (its place in that box, in percent,
 *     for the hover light) and `--tx` and `--ty` (-1 to 1, for the nudge).
 *
 * **Nothing exists** on a coarse pointer, under reduced motion or while the
 * Pause motion switch is on: the ring and the light are created only while none
 * of the three holds, and are removed, with every listener and every variable,
 * the moment one does. They are added to <body> by hand and not rendered by
 * React, so a server render never has anything to disagree with.
 *
 * **No layout.** The ring and the light are `position: fixed` and move with
 * `transform`; the only measurement is one `getBoundingClientRect` of the hovered
 * element per frame, taken before the first write, so the frame never reads after
 * it has written.
 */

const TARGETS = '.surface-hover, .btn, .btn-outline, .btn-crane, .tile'
const SURFACE_VARS = ['--cx', '--cy', '--tx', '--ty'] as const

// The last place the pointer was, kept across page changes: a client-side
// navigation mounts a new header, and the ring should not vanish until the
// pointer next moves.
let lastX = -1
let lastY = -1

function start(): () => void {
  const html = document.documentElement
  const glow = document.createElement('div')
  glow.className = 'pointer-glow'
  const ring = document.createElement('div')
  ring.className = 'pointer-ring'
  for (const el of [glow, ring]) el.setAttribute('aria-hidden', 'true')
  document.body.append(glow, ring)

  let x = lastX
  let y = lastY
  let target: Element | null = null
  let over: HTMLElement | null = null
  let link = false
  let placed = false
  let frame = 0
  let shown = 0

  const clear = (el: HTMLElement | null) => {
    if (el) for (const name of SURFACE_VARS) el.style.removeProperty(name)
  }

  const flush = () => {
    frame = 0
    // Reads first: the window's size and the hovered element's box.
    const w = window.innerWidth
    const h = window.innerHeight
    const hovered = target?.closest<HTMLElement>(TARGETS) ?? null
    const box = hovered?.getBoundingClientRect() ?? null
    const onLink = target?.closest('a[href]') != null

    // Then writes, all of them in this one frame.
    const at = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`
    glow.style.setProperty('transform', at)
    ring.style.setProperty('transform', at)
    html.style.setProperty('--px', (x / w - 0.5).toFixed(3))
    html.style.setProperty('--py', (y / h - 0.5).toFixed(3))
    if (hovered !== over) {
      clear(over)
      over = hovered
    }
    if (hovered && box && box.width > 0 && box.height > 0) {
      const ux = (x - box.left) / box.width
      const uy = (y - box.top) / box.height
      hovered.style.setProperty('--cx', `${(ux * 100).toFixed(1)}%`)
      hovered.style.setProperty('--cy', `${(uy * 100).toFixed(1)}%`)
      hovered.style.setProperty('--tx', (ux * 2 - 1).toFixed(3))
      hovered.style.setProperty('--ty', (uy * 2 - 1).toFixed(3))
    }
    if (onLink !== link) {
      link = onLink
      ring.toggleAttribute('data-link', link)
    }
    if (!placed) {
      // The first position is written with no transition running, so the ring
      // does not fly in from the corner; it is shown one frame later.
      placed = true
      shown = requestAnimationFrame(() => {
        shown = 0
        glow.setAttribute('data-on', '')
        ring.setAttribute('data-on', '')
      })
    }
  }

  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(flush)
  }

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return
    x = lastX = event.clientX
    y = lastY = event.clientY
    target = event.target instanceof Element ? event.target : null
    schedule()
  }
  const onDown = () => ring.setAttribute('data-down', '')
  const onUp = () => ring.removeAttribute('data-down')
  const onLeave = () => {
    glow.removeAttribute('data-on')
    ring.removeAttribute('data-on')
    placed = false
  }

  document.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerdown', onDown, { passive: true })
  document.addEventListener('pointerup', onUp, { passive: true })
  document.addEventListener('pointercancel', onUp, { passive: true })
  html.addEventListener('pointerleave', onLeave)
  if (x >= 0) schedule()

  return () => {
    document.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerdown', onDown)
    document.removeEventListener('pointerup', onUp)
    document.removeEventListener('pointercancel', onUp)
    html.removeEventListener('pointerleave', onLeave)
    cancelAnimationFrame(frame)
    cancelAnimationFrame(shown)
    clear(over)
    html.style.removeProperty('--px')
    html.style.removeProperty('--py')
    glow.remove()
    ring.remove()
  }
}

export default function Pointer() {
  useEffect(() => {
    const html = document.documentElement
    const coarse = window.matchMedia('(pointer: coarse)')
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let stop: (() => void) | null = null

    const sync = () => {
      const allowed =
        !coarse.matches &&
        !reduced.matches &&
        !html.classList.contains('motion-paused')
      if (allowed && !stop) stop = start()
      else if (!allowed && stop) {
        stop()
        stop = null
      }
    }

    sync()
    coarse.addEventListener('change', sync)
    reduced.addEventListener('change', sync)
    // The Pause motion switch is a class on <html>.
    const watch = new MutationObserver(sync)
    watch.observe(html, { attributes: true, attributeFilter: ['class'] })
    return () => {
      coarse.removeEventListener('change', sync)
      reduced.removeEventListener('change', sync)
      watch.disconnect()
      stop?.()
    }
  }, [])

  return null
}
