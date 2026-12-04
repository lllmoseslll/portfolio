import type { StructureResolver } from 'sanity/structure'

/**
 * The list is titled "Blog", and now it actually leads with one.
 *
 * `EXPLICIT` is both the order of the pinned items and the exclusion list for
 * the catch-all below it. Those two must stay in step: `documentTypeListItems()`
 * returns every registered type, so any type pinned above without being named
 * here appears a second time under the divider.
 */
// https://www.sanity.io/docs/structure-builder-cheat-sheet
const EXPLICIT = [
  'post',
  'tag',
  'pageInfo',
  'experience',
  'skill',
  'social',
  'project',
] as const

export const structure: StructureResolver = S =>
  S.list()
    .title('Blog')
    .items([
      S.documentTypeListItem('post').title('Posts'),
      S.documentTypeListItem('tag').title('Tags'),
      S.divider(),
      S.documentTypeListItem('pageInfo').title('PageInfo'),
      S.documentTypeListItem('experience').title('Experience'),
      S.documentTypeListItem('skill').title('Skills'),
      S.documentTypeListItem('social').title('Social'),
      S.documentTypeListItem('project').title('Project'),
      S.divider(),
      ...S.documentTypeListItems().filter(
        item =>
          item.getId() &&
          !(EXPLICIT as readonly string[]).includes(item.getId()!),
      ),
    ])
