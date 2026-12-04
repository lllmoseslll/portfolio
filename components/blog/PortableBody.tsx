import { PortableText, type PortableTextComponents } from '@portabletext/react'
import Image from 'next/image'
import Link from 'next/link'
import { highlight } from 'sugar-high'
import type { POST_QUERY_RESULT } from '@/sanity.types'
import { urlFor } from '@/sanity/lib/sanityImage'
import type { Heading } from './headings'

type Body = NonNullable<NonNullable<POST_QUERY_RESULT>['body']>

/**
 * An anchored heading.
 *
 * The whole heading is the link, not a separate ¶ affordance that only appears
 * on hover: a hover-only control is unreachable by touch and by keyboard, and
 * the point of the anchor is to be copyable.
 */
function AnchoredHeading({
  as: Tag,
  id,
  children,
  className,
}: {
  as: 'h2' | 'h3' | 'h4'
  id?: string
  children: React.ReactNode
  className: string
}) {
  return (
    <Tag id={id} className={`group scroll-mt-24 ${className}`}>
      {id ? (
        <a
          href={`#${id}`}
          className='inline-block no-underline decoration-2 underline-offset-4 hover:underline hover:decoration-crane'
        >
          {children}
          <span
            aria-hidden='true'
            className='ml-2 align-middle font-mono text-note text-paper-ink/0 transition-colors group-hover:text-crane'
          >
            #
          </span>
        </a>
      ) : (
        children
      )}
    </Tag>
  )
}

/**
 * Portable text renderers for a post body.
 *
 * `headings` carries the ids computed once in the page, matched by block key —
 * see components/blog/headings.ts for why they are not derived here.
 */
export function bodyComponents(
  headings: readonly Heading[],
): PortableTextComponents {
  const idFor = (key?: string) =>
    key ? headings.find(h => h.key === key)?.id : undefined

  return {
    block: {
      normal: ({ children }) => (
        <p className='font-body text-body text-paper-ink/90'>{children}</p>
      ),
      h2: ({ children, value }) => (
        <AnchoredHeading
          as='h2'
          id={idFor(value?._key)}
          className='mt-10 font-display text-2xl font-black leading-tight text-paper-ink md:text-3xl'
        >
          {children}
        </AnchoredHeading>
      ),
      h3: ({ children, value }) => (
        <AnchoredHeading
          as='h3'
          id={idFor(value?._key)}
          className='mt-8 font-display text-xl font-black leading-tight text-paper-ink md:text-2xl'
        >
          {children}
        </AnchoredHeading>
      ),
      // h4 gets no anchor and no TOC entry: it sits below the level the
      // contents list shows, so an id nothing links to is dead weight.
      h4: ({ children }) => (
        <AnchoredHeading
          as='h4'
          className='mt-6 font-display text-lg font-black leading-tight text-paper-ink'
        >
          {children}
        </AnchoredHeading>
      ),
      blockquote: ({ children }) => (
        <blockquote className='my-6 border-l-4 border-crane pl-5 font-body text-body italic text-paper-ink/85'>
          {children}
        </blockquote>
      ),
    },

    list: {
      bullet: ({ children }) => (
        <ul className='my-5 list-disc space-y-2 pl-6 font-body text-body text-paper-ink/90'>
          {children}
        </ul>
      ),
      number: ({ children }) => (
        <ol className='my-5 list-decimal space-y-2 pl-6 font-body text-body text-paper-ink/90'>
          {children}
        </ol>
      ),
    },

    marks: {
      strong: ({ children }) => (
        <strong className='font-semibold text-paper-ink'>{children}</strong>
      ),
      em: ({ children }) => <em>{children}</em>,
      'strike-through': ({ children }) => <s>{children}</s>,
      code: ({ children }) => (
        <code className='rounded-plate bg-paper-ink/10 px-1.5 py-0.5 font-mono text-[0.9em]'>
          {children}
        </code>
      ),
      link: ({ children, value }) => {
        const href: string = value?.href ?? '#'
        const external = /^https?:\/\//i.test(href)
        // Crane on link underlines is one of the two roles the design direction
        // reserves it for.
        const className =
          'underline decoration-2 decoration-crane underline-offset-4 transition-colors hover:text-crane'

        return external ? (
          <a
            href={href}
            target='_blank'
            rel='noopener noreferrer'
            className={className}
          >
            {children}
          </a>
        ) : (
          <Link href={href} className={className}>
            {children}
          </Link>
        )
      },
    },

    types: {
      image: ({ value }) => {
        if (!value?.asset) return null
        return (
          <figure className='my-8'>
            <Image
              src={urlFor(value).width(1400).url()}
              alt={value.alt ?? ''}
              width={1400}
              height={0}
              sizes='(max-width: 768px) 100vw, 640px'
              className='h-auto w-full rounded-plate border-2 border-paper-ink/25'
            />
            {/* No `uppercase`: a caption is a sentence, and shouting it changes
                how it reads. */}
            {value.caption && (
              <figcaption className='mt-2 font-mono text-data text-paper-ink/65'>
                {value.caption}
              </figcaption>
            )}
          </figure>
        )
      },

      code: ({ value }) => {
        const code: string = value?.code ?? ''
        if (!code) return null
        return (
          <figure className='my-7'>
            {/* Emphatically not `uppercase`. This is a real path, paths are
                case-sensitive, and "SANITY/LIB/EXAMPLE.TS" names a different
                file from the one it is labelling. */}
            {value.filename && (
              <figcaption className='rounded-t-plate border-2 border-b-0 border-paper-ink/25 bg-paper-ink/[0.06] px-4 py-2 font-mono text-data text-paper-ink/75'>
                {value.filename}
              </figcaption>
            )}
            {/* `tabIndex={0}` because this box scrolls sideways, and a region
                that scrolls but cannot be focused is unreachable by keyboard —
                a mouse user can drag it, a keyboard user has no way in at all.
                axe flags it as `scrollable-region-focusable`, serious, and it
                was the one violation this round's audit turned up.

                A tab stop needs a name and a role to go with it, or a screen
                reader announces an unlabelled group. `role='region'` with the
                filename when there is one, and "Code" when there is not —
                labelled by what it is rather than by its contents. */}
            <pre
              tabIndex={0}
              role='region'
              aria-label={value.filename ? `Code: ${value.filename}` : 'Code'}
              className={`code-plate overflow-x-auto border-2 border-paper-ink/25 bg-paper-ink/[0.04] p-4 ${
                value.filename ? 'rounded-b-plate' : 'rounded-plate'
              }`}
            >
              {/* sugar-high escapes its input — verified with a <script> payload
                  — and the only author is the site owner via their own Studio. */}
              <code
                className='font-mono text-note leading-relaxed'
                data-language={value.language ?? undefined}
                dangerouslySetInnerHTML={{ __html: highlight(code) }}
              />
            </pre>
          </figure>
        )
      },
    },
  }
}

export default function PortableBody({
  body,
  headings,
}: {
  body: Body
  headings: readonly Heading[]
}) {
  return (
    <div className='flex flex-col gap-4'>
      <PortableText value={body} components={bodyComponents(headings)} />
    </div>
  )
}
