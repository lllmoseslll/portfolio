import { DocumentTextIcon } from '@sanity/icons'
import { defineArrayMember, defineField, defineType } from 'sanity'
import { apiVersion } from '../env'

/**
 * A project.
 *
 * `Title` keeps its capital because renaming a field in Sanity orphans the
 * content already stored under the old name. The fields added below use the
 * lowercase convention `post` established, so this type is deliberately
 * inconsistent with itself — which is cheaper than a migration and is the same
 * call recorded on `post`.
 */
export const Project = defineType({
  name: 'project',
  title: 'Project',
  type: 'document',
  icon: DocumentTextIcon,
  fields: [
    defineField({
      name: 'Title',
      title: 'Title',
      description: 'Title of the project',
      type: 'string',
    }),

    defineField({
      name: 'slug',
      title: 'Slug',
      description:
        'The project URL: /projects/<slug>. Generate it from the title. Changing it later breaks every link anyone already has.',
      type: 'slug',
      options: {
        source: 'Title',
        maxLength: 96,
        // The same uniqueness check as `post`, for the same reason: Sanity's
        // default compares against every document including this one's own
        // draft, so a draft and its published version report a collision with
        // each other. Excluding both ids of the document being edited leaves
        // only genuine conflicts against a different project.
        isUnique: async (value, context) => {
          const { document, getClient } = context
          if (!value || !document) return true
          const client = getClient({ apiVersion })
          const id = document._id.replace(/^drafts\./, '')
          const conflict = await client.fetch<string | null>(
            `*[_type == "project" && slug.current == $slug && !(_id in [$draft, $published])][0]._id`,
            { slug: value, draft: `drafts.${id}`, published: id },
          )
          return !conflict
        },
      },
      validation: rule => rule.required(),
    }),

    defineField({
      name: 'image',
      title: 'Image',
      type: 'image',
      options: {
        hotspot: true,
      },
    }),

    defineField({
      name: 'summary',
      title: 'Summary',
      description:
        'Shown in full on the project page, and clamped to a few lines on the card on the front page.',
      type: 'text',
    }),

    defineField({
      name: 'body',
      title: 'Body',
      description:
        'Optional. A longer write-up, shown under the summary on the project page. A project without one still gets a complete page.',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'block',
          // No h1, exactly as on `post`: the project page renders the title as
          // its only h1, so a body heading above h2 would give the document a
          // second top-level heading.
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
                      rule.required().uri({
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
      name: 'technologies',
      title: 'Technologies',
      type: 'array',
      of: [{ type: 'reference', to: { type: 'skill' } }],
    }),

    defineField({
      name: 'linkToBuild',
      title: 'LinkToBuild',
      description:
        'The deployed site. Shown on the project page as an external link.',
      type: 'url',
    }),
    defineField({
      name: 'kind',
      title: 'Kind of work',
      description:
        'What sort of work this was. Shown on the card. Practice builds sit in their own group on /projects and are left off the home carousel.',
      type: 'string',
      options: {
        list: [
          { title: 'Product', value: 'product' },
          { title: 'Client work', value: 'client' },
          { title: 'Company work', value: 'company' },
          { title: 'Practice build', value: 'practice' },
        ],
        layout: 'radio',
      },
    }),
    defineField({
      name: 'role',
      title: 'Role',
      description: 'Your part in it, for example "CTO". Shown on the card.',
      type: 'string',
    }),
    defineField({
      name: 'order',
      title: 'Order',
      description:
        'Lower comes first. Projects without one follow, featured first and then newest.',
      type: 'number',
    }),
    defineField({
      name: 'featured',
      title: 'Featured',
      description:
        'Breaks ties among projects with the same order (or none): a featured one comes before the rest, which follow newest first.',
      type: 'boolean',
    }),
  ],
})
