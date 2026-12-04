import { TagIcon } from '@sanity/icons'
import { defineField, defineType } from 'sanity'

export const Tag = defineType({
  name: 'tag',
  title: 'Tag',
  type: 'document',
  icon: TagIcon,
  fields: [
    defineField({
      name: 'title',
      title: 'Title',
      description: 'How the tag reads on a post and in the filter list.',
      type: 'string',
      validation: rule => rule.required(),
    }),
    defineField({
      name: 'slug',
      title: 'Slug',
      description: 'The URL segment for this tag, e.g. /blog?tag=nextjs',
      type: 'slug',
      options: { source: 'title', maxLength: 96 },
      validation: rule => rule.required(),
    }),
    defineField({
      name: 'description',
      title: 'Description',
      description:
        'One sentence on what this tag covers. Used on tag-filtered listings.',
      type: 'text',
      rows: 2,
    }),
  ],
  preview: {
    select: { title: 'title', subtitle: 'slug.current' },
  },
})
