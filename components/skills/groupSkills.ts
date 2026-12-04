import type { ALL_SKILLS_QUERY_RESULT } from '@/sanity.types'
import { SKILLS_COPY } from '@/components/site/copy'

type Skills = NonNullable<ALL_SKILLS_QUERY_RESULT>
type SkillCategory = NonNullable<Skills[number]['category']>

/**
 * The groups, in the order the list shows them (`nx.py:88-94`; D16). It is a
 * fixed list because `skill.category` in Studio offers exactly these five
 * (`sanity/schemaTypes/skills.ts`): a free-text field would turn one typo into a
 * sixth layer of the stack.
 */
export const SKILL_CATEGORIES = [
  'UI/UX design',
  'Frontend',
  'Backend',
  'AI',
  'DevOps',
] as const satisfies readonly SkillCategory[]

export type SkillGroup = {
  /** The category name, or "More tools" for the skills that have none. */
  name: string
  /** The titles, in the order the query returned them. */
  titles: string[]
  /**
   * True for the five categories, false for "More tools". A group with no
   * category has a row in the list and no layer in the stack (D16).
   */
  categorised: boolean
}

/**
 * Splits the skills into one group per category (D16), in `SKILL_CATEGORIES`
 * order, then "More tools" for every skill with no category, or with one the
 * list does not know (a value left over from an older schema). Empty groups are
 * left out, and so is a skill with no title: it has nothing to show in a row.
 *
 * Today's live data has no categories at all, so the result there is the single
 * "More tools" group, which is the whole list.
 */
export function groupSkills(skills: Skills): SkillGroup[] {
  const named = skills.filter(skill => skill.Title?.trim())
  const known: readonly string[] = SKILL_CATEGORIES

  const groups: SkillGroup[] = SKILL_CATEGORIES.map(category => ({
    name: category,
    titles: named
      .filter(skill => skill.category === category)
      .map(skill => skill.Title!.trim()),
    categorised: true,
  }))

  groups.push({
    name: SKILLS_COPY.more,
    titles: named
      .filter(skill => !skill.category || !known.includes(skill.category))
      .map(skill => skill.Title!.trim()),
    categorised: false,
  })

  return groups.filter(group => group.titles.length > 0)
}
