/**
 * The site card again, declared at the `blog` segment.
 *
 * Not redundant with the root file, and the reason is a merge rule worth
 * writing down. Next merges metadata shallowly per top-level field, so a page
 * that sets its own `openGraph` block replaces the resolved parent block
 * outright — including the `images` the parent's `opengraph-image` file was
 * injected into. `/blog` sets `openGraph` for its own title and url, which
 * silently dropped the root card and left the blog index sharing with no image
 * at all. This is the same failure Step 17 hit with `alternates` and the RSS
 * link, in a different field.
 *
 * A file in the same segment as the page that sets the block is injected after
 * it, so the image survives — verified on `/` and again here.
 * `/blog/page/[page]` needs no copy: it never sets `openGraph`.
 */
export { default, alt, size, contentType } from '../opengraph-image'
