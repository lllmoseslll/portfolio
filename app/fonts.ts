import { Archivo, JetBrains_Mono, Newsreader } from 'next/font/google'

/**
 * All three self-hosted by next/font — the files are served from this origin,
 * so there is no request to fonts.googleapis.com and no third-party round trip
 * on a connection where that round trip is the expensive part (Decision 6).
 *
 * `display: 'swap'` on the two faces that carry prose: text must be readable
 * during the font load rather than invisible. Latin subset only.
 *
 * The mono face is the exception, and round five's audit is why — see below.
 */

/** Display. Poster/sign-painted lettering — Black weight, large sizes only. */
export const archivo = Archivo({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-archivo',
})

/**
 * Body. A serif for long-form is the real contrast move against the poster
 * front page. The optical-size axis lets the same family hold up at both
 * caption and display sizes without a second file.
 */
export const newsreader = Newsreader({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-newsreader',
  axes: ['opsz'],
})

/**
 * Data. Dates, reading time, code blocks — never decorative.
 *
 * `optional`, not `swap`, and it is the fix for a Core Web Vitals failure that
 * had been open and unexplained for two rounds: /blog held a stable CLS around
 * 0.12–0.15 on mobile, over the 0.1 threshold, with no established cause.
 *
 * The cause is this font swapping. The tag filter row on /blog is a wrapping
 * row of mono chips; JetBrains Mono sets narrower than its metric-adjusted
 * fallback, so when it arrives the row collapses from two lines to one and
 * everything below it jumps up 35px in a single shift. next/font's fallback
 * metrics stop a *glyph* from resizing; they cannot stop a wrap from changing
 * how many lines a flex row needs. Proved by blocking the font files: CLS
 * 0.1512 from one shift with them, 0.0000 from zero shifts without.
 *
 * `optional` gives the font roughly 100ms to arrive and then keeps the fallback
 * for the rest of that page load rather than swapping mid-paint. A warm cache
 * or a quick connection still gets JetBrains Mono; a slow first visit gets a
 * stable page instead of a font that arrives by shoving the article down.
 *
 * It is the right trade *here* and would be the wrong one on the other two.
 * This face carries dates, counts, labels and code — text whose job is to be
 * unambiguous rather than to be this particular face. Newsreader sets the
 * long-form body, where losing the intended face for a whole page load would
 * be a real loss, so it keeps `swap`.
 */
export const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  display: 'optional',
  variable: '--font-jetbrains-mono',
})

/** Applied together on <html>. */
export const fontVariables = [
  archivo.variable,
  newsreader.variable,
  jetbrainsMono.variable,
].join(' ')
