/**
 * Every internal href the shared header and footer use (D28).
 *
 * The same menu stands on three kinds of page, and a link that is right on one
 * is dead on another: `#about` scrolls on `/` and does nothing on `/blog`. So a
 * section link is `#id` on the home page and `/#id` everywhere else, and the
 * only place that decides which is `sectionHref`.
 *
 * `site-design-version-D/source/mk_d.py:372-387` (`top(page)`) is the design's
 * version of the same rule.
 */
export type Page = 'home' | 'projects' | 'blog'

/** `#id` on the home page, `/#id` on every other page. */
export const sectionHref = (id: string, page: Page) =>
  page === 'home' ? `#${id}` : `/#${id}`

/** Where the logo goes: the top of this page, or the home page. */
export const homeHref = (page: Page) => (page === 'home' ? '#top' : '/')

export const LINKS = {
  /** The projects page. Every "Projects" link in the chrome goes here (D18). */
  projects: '/projects',
  blog: '/blog',
  /** The header carries `id="top"` on every page (D21). */
  top: '#top',
  /** `#contact` on the home page, `/#contact` elsewhere. */
  contact: (page: Page) => sectionHref('contact', page),
} as const

/** The five menu items, in the design's order (`mk_d.py:374`). */
export function menuItems(page: Page) {
  return [
    { label: 'About', href: sectionHref('about', page), current: false },
    { label: 'Skills', href: sectionHref('skills', page), current: false },
    {
      label: 'Projects',
      href: LINKS.projects,
      current: page === 'projects',
    },
    {
      label: 'Experience',
      href: sectionHref('experience', page),
      current: false,
    },
    { label: 'Blog', href: LINKS.blog, current: page === 'blog' },
  ]
}
