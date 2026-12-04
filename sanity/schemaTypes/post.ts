import { DocumentTextIcon } from '@sanity/icons'
import { defineArrayMember, defineField, defineType } from 'sanity'
import { apiVersion } from '../env'

/**
 * A blog post.
 *
 * Field names are lowercase here, unlike the older `Title` on `project` and
 * `skill`. Those are kept as they are because renaming a field in Sanity
 * orphans existing content; new types use the convention rather than inheriting
 * the oddity.
 */
export const Post = defineType({
  name: 'post',
  title: 'Post',
  type: 'document',
  icon: DocumentTextIcon,
  groups: [
    { name: 'content', title: 'Content', default: true },
    { name: 'meta', title: 'Publishing' },
    { name: 'seo', title: 'SEO' },
  ],
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      type: 'string',
      group: 'content',
      validation: rule => rule.required(),
    }),

    defineField({
      name: 'slug',
      title: 'Slug',
      description: 'The post URL: /blog/<slug>. Changing it breaks old links.',
      type: 'slug',
      group: 'content',
      options: {
        source: 'title',
        maxLength: 96,
        // Sanity's default uniqueness check ignores the document's own draft,
        // which means a draft and its published version collide with each
        // other. This excludes both ids of the document being edited, so the
        // only conflict reported is a genuine one against another post.
        isUnique: async (value, context) => {
          const { document, getClient } = context
          if (!value || !document) return true
          const client = getClient({ apiVersion })
          const id = document._id.replace(/^drafts\./, '')
          const conflict = await client.fetch<string | null>(
            `*[_type == "post" && slug.current == $slug && !(_id in [$draft, $published])][0]._id`,
            { slug: value, draft: `drafts.${id}`, published: id },
          )
          return !conflict
        },
      },
      validation: rule => rule.required(),
    }),

    defineField({
      name: 'excerpt',
      title: 'Excerpt',
      description:
        'One or two sentences. Doubles as the meta description and the card summary, so 160 characters is the hard ceiling — Google truncates past roughly that.',
      type: 'text',
      rows: 3,
      group: 'content',
      validation: rule => rule.required().max(160),
    }),

    defineField({
      name: 'coverImage',
      title: 'Cover image',
      type: 'image',
      group: 'content',
      options: { hotspot: true },
      fields: [
        defineField({
          name: 'alt',
          title: 'Alternative text',
          description:
            'What the image shows, for anyone who cannot see it. Required whenever an image is set.',
          type: 'string',
          validation: rule => rule.required(),
        }),
      ],
    }),

    defineField({
      name: 'body',
      title: 'Body',
      type: 'array',
      group: 'content',
      of: [
        defineArrayMember({
          type: 'block',
          // h1 is absent by design: the post page renders the title as the
          // page's only h1, so a body heading has to start at h2 or the
          // document outline gains a second top-level heading.
          styles: [
            { title: 'Normal', value: 'normal' },
            { title: 'Heading 2', value: 'h2' },
            { title: 'Heading 3', value: 'h3' },
            { title: 'Heading 4', value: 'h4' },
            { title: 'Quote', value: 'blockquote' },
          ],
          lists: [
            { title: 'Bulleted', value: 'bullet' },
            { title: 'Numbered', value: 'number' },
          ],
          marks: {
            decorators: [
              { title: 'Strong', value: 'strong' },
              { title: 'Emphasis', value: 'em' },
              { title: 'Code', value: 'code' },
              { title: 'Strike', value: 'strike-through' },
            ],
            annotations: [
              defineArrayMember({
                name: 'link',
                title: 'Link',
                type: 'object',
                fields: [
                  defineField({
                    name: 'href',
                    title: 'URL',
                    type: 'url',
                    validation: rule =>
                      rule
                        .required()
                        .uri({
                          scheme: ['http', 'https', 'mailto', 'tel'],
                        }),
                  }),
                ],
              }),
            ],
          },
        }),

        defineArrayMember({
          type: 'image',
          title: 'Image',
          options: { hotspot: true },
          fields: [
            defineField({
              name: 'alt',
              title: 'Alternative text',
              type: 'string',
              validation: rule => rule.required(),
            }),
            defineField({
              name: 'caption',
              title: 'Caption',
              description: 'Optional. Shown under the image.',
              type: 'string',
            }),
          ],
        }),

        // From @sanity/code-input, registered in sanity.config.ts.
        defineArrayMember({
          type: 'code',
          title: 'Code block',
          options: {
            withFilename: true,
            languageAlternatives: [
              { title: 'TypeScript', value: 'typescript' },
              { title: 'TSX', value: 'tsx' },
              { title: 'JavaScript', value: 'javascript' },
              { title: 'JSX', value: 'jsx' },
              { title: 'JSON', value: 'json' },
              { title: 'CSS', value: 'css' },
              { title: 'HTML', value: 'html' },
              { title: 'Bash', value: 'bash' },
              { title: 'GROQ', value: 'groq' },
              { title: 'SQL', value: 'sql' },
              { title: 'Python', value: 'python' },
              { title: 'Plain text', value: 'text' },
            ],
          },
        }),
      ],
    }),

    defineField({
      name: 'publishedAt',
      title: 'Published at',
      description: 'Drives ordering on /blog and datePublished in the schema.',
      type: 'datetime',
      group: 'meta',
      initialValue: () => new Date().toISOString(),
      validation: rule => rule.required(),
    }),

    defineField({
      name: 'updatedAt',
      title: 'Updated at',
      description:
        'Set this when you materially revise a published post. Leave empty otherwise — the sitemap falls back to Published at.',
      type: 'datetime',
      group: 'meta',
    }),

    defineField({
      name: 'tags',
      title: 'Tags',
      type: 'array',
      group: 'meta',
      of: [
        defineArrayMember({ type: 'reference', to: [{ type: 'tag' }] }),
      ],
      // Two references to the same tag would render a duplicate chip and skew
      // related-post matching.
      validation: rule => rule.unique(),
    }),

    defineField({
      name: 'featured',
      title: 'Featured',
      description: 'Featured posts sort to the top of /blog.',
      type: 'boolean',
      group: 'meta',
      initialValue: false,
    }),

    defineField({
      name: 'seo',
      title: 'SEO overrides',
      description: 'All optional. Leave empty to derive from title and excerpt.',
      type: 'object',
      group: 'seo',
      options: { collapsible: true, collapsed: true },
      fields: [
        defineField({
          name: 'metaTitle',
          title: 'Meta title',
          description: 'Overrides the page title in search results.',
          type: 'string',
          validation: rule => rule.max(70),
        }),
        defineField({
          name: 'metaDescription',
          title: 'Meta description',
          description: 'Overrides the excerpt as the meta description.',
          type: 'text',
          rows: 3,
          validation: rule => rule.max(160),
        }),
        defineField({
          name: 'noIndex',
          title: 'Hide from search engines',
          description:
            'Emits noindex. Use for posts that should be reachable by link but not indexed.',
          type: 'boolean',
          initialValue: false,
        }),
      ],
    }),
  ],

  orderings: [
    {
      title: 'Published, newest first',
      name: 'publishedDesc',
      by: [{ field: 'publishedAt', direction: 'desc' }],
    },
    {
      title: 'Featured first',
      name: 'featuredFirst',
      by: [
        { field: 'featured', direction: 'desc' },
        { field: 'publishedAt', direction: 'desc' },
      ],
    },
  ],

  preview: {
    select: {
      title: 'title',
      publishedAt: 'publishedAt',
      featured: 'featured',
      media: 'coverImage',
    },
    prepare({ title, publishedAt, featured, media }) {
      const date = publishedAt
        ? new Date(publishedAt).toISOString().slice(0, 10)
        : 'unpublished'
      return {
        title,
        subtitle: featured ? `${date} · featured` : date,
        media,
      }
    },
  },
})
