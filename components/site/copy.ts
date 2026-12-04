/**
 * The design's words that are not content from Sanity (D29): the line under each
 * section word, taken verbatim from `site-design-version-D/source/mk_d.py`
 * (`head(...)` at :579, :595, :602, :611, :626, :634). In-section headlines and
 * button labels join them as the steps that draw them are built.
 *
 * Counts are not copy. Section numbers ("01 / 06") are assigned by app/page.tsx
 * in render order, and the Experience line counts the jobs it is given.
 */
export const STANDFIRST = {
  about: 'A little background',
  skills: 'These are the technologies I’ve worked with',
  projects: 'Selected work, click one to see them all',
  blog: 'Notes on design and code',
  contact: 'Leave a custom message and I’ll get back to you as soon as possible',
} as const

const WORDS = [
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
] as const

/**
 * A count of 1 to 10 spelled in words and capitalised ("Five"), as the design
 * sets it (mk_d.py:611). Anything else stays as digits: "Twelve" is not worth a
 * table for a portfolio with a handful of jobs.
 */
export function roleCount(n: number): string {
  return WORDS[n - 1] ?? String(n)
}

/** "Two roles, most recent first" (mk_d.py:611), and "One role" for one. */
export function experienceStandfirst(n: number): string {
  return `${roleCount(n)} ${n === 1 ? 'role' : 'roles'}, most recent first`
}

/**
 * The `/projects` page's own words (`mk_d.py:680`, `:704`, `:705`; D29). The
 * count is not here: it is `projectCount`.
 */
export const PROJECTS_PAGE = {
  headline: 'Things I’ve designed and built.',
  bandTitle: 'Have a project in mind?',
  bandLine: 'Leave a message and I’ll get back to you as soon as possible.',
  bandButton: 'Contact me',
} as const

/**
 * The two ways out of the home page's project carousel (`mk_d.py:602`, `:605`;
 * D17, D29): the link in the section heading and the button under the carousel.
 * Both go to `LINKS.projects`.
 */
export const PROJECTS_COPY = {
  all: 'All projects',
  seeAll: 'See all projects',
} as const

/**
 * The home page's two ways out of the blog section (`mk_d.py:626`, `:628`; D29):
 * the link in the section heading and the button under the cards. Both go to
 * `LINKS.blog`.
 */
export const BLOG_COPY = {
  viewMore: 'View more',
  seeAll: 'See all posts',
  /** The home section's card while there are no posts yet. */
  emptyTitle: 'First posts are on the way',
  emptyLine: 'Notes on design and code, coming soon.',
} as const

/**
 * `03 projects` (`mk_d.py:681`), padded to two digits the way the section
 * numbers are. One project reads `01 projects`: the design's pattern is a number
 * and a plural, and the step asks for exactly that.
 */
export function projectCount(n: number): string {
  return `${String(n).padStart(2, '0')} ${n === 1 ? 'project' : 'projects'}`
}

/** `01 / 06`: the section's place, as the design sets it (mk_d.py:368-369). */
export function sectionNumber(index: number, total: number): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(index + 1)} / ${pad(total)}`
}

/**
 * The `/blog` index's headline (`mk_d.py:720`; D29). `STANDFIRST.blog` is the
 * same words without the full stop, as the home page's section sets them.
 */
export const BLOG_PAGE = {
  headline: 'Notes on design and code.',
} as const

/** `3 posts` (`mk_d.py:721`): the count the index and a tag listing show. */
export function postCount(n: number): string {
  return `${n} ${n === 1 ? 'post' : 'posts'}`
}

/**
 * The hero's two buttons (`mk_d.py:566`) and the label the tool band carries as
 * one picture (`mk_d.py:575`; D29). The band's reads the owner's first name as
 * the plan sets it; nothing else on the page is spelled from content here.
 */
export const HERO_COPY = {
  projects: 'View projects',
  resume: 'Download résumé',
} as const

export const TOOL_BAND_LABEL = 'The tools Moses works with'

/**
 * The About headline (`mk_d.py:583`; D29), in three parts because the middle
 * word is underlined: "Here is a little background".
 */
export const ABOUT_COPY = {
  lead: 'Here is a',
  emphasis: 'little',
  tail: 'background',
} as const

/**
 * The Skills section's words (`mk_d.py:512`; D29, D16). `more` names the last
 * row, the skills that have no category: it is not in the design, which has
 * five categories and nothing else.
 */
export const SKILLS_COPY = {
  headline: 'Full-stack, from the pixels down.',
  more: 'More tools',
} as const

/**
 * The Experience section's words (`mk_d.py:611`, `:614`; D14, D29). The intro
 * sentence is `pageInfo.experienceIntro`, and the button is the hero's
 * (`HERO_COPY.resume`). `now` tags the current job's row and its bar.
 */
export const EXPERIENCE_COPY = {
  headline: 'Where I’ve worked',
  now: 'Now',
} as const

/**
 * The climb's name (`mk_d.py:421`), which counts the bars the way the standfirst
 * counts the jobs: "A ball climbs five rising bars, one for each role, up to the
 * most recent one".
 */
export function climbLabel(n: number): string {
  return `A ball climbs ${roleCount(n).toLowerCase()} rising ${n === 1 ? 'bar' : 'bars'}, one for each role, up to the most recent one`
}

/**
 * The Contact section's words (`mk_d.py:641-647`; D13, D29, D36). Everything it
 * shows about the owner (the email, the phone number, the place, WhatsApp and
 * the socials) comes from Sanity, not from here: this is only the labels.
 */
export const CONTACT_COPY = {
  send: 'Send message',
  sending: 'Sending...',
  skip: 'Or skip the form',
  whatsapp: 'Chat with me on WhatsApp',
  direct: 'Or reach me directly',
  email: 'Email me',
  whatsappItem: 'WhatsApp, tap to chat',
  call: 'Call me',
  location: 'Location',
} as const
