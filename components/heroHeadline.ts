/**
 * The site's one headline, as two lines (D30): a greeting that is plain text,
 * and a role that is typed.
 *
 * Lifted out of `Hero.tsx` so the social card can render the same sentence the
 * page renders rather than a second, drifting copy of it (Decision 1 — no new
 * copy where the author has already written it). `Hero.tsx` is a client
 * component and the OG route is a server one, which is the other reason this
 * is a plain function in its own module.
 */
export function heroHeadline(name: string | null | undefined): {
  greeting: string
  role: string
} {
  return {
    greeting: `Hi, I'm ${name ?? 'Moses'}.`,
    role: 'A Full-Stack <Developer/>',
  }
}
