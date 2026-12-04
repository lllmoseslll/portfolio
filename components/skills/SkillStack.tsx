import type { CSSProperties } from 'react'
import type { SkillGroup } from './groupSkills'

/** The design draws five tones, bottom to top (`mk_d.py:504`). */
const TONES = 5

/** Each layer is a face on seven thin plates, 3px apart (`mk_d.py:507`). */
const EDGE = Array.from({ length: 7 }, (_, k) => 7 - k)

/**
 * The isometric stack beside the list (`mk_d.py:267-280`, `:504-509`): one
 * layer for each group, drawn with CSS transforms, the first group on top.
 *
 * It repeats what the list says, so it is hidden from assistive technology
 * (D16) and takes no pointer. `groups` are the categorised groups in list order;
 * `data-skill-layer` is the group's index in that order, which is the number
 * `data-skill-row` carries on its row, and globals.css lights the layer whose
 * number the hovered or focused row has.
 *
 * The tones are dealt from the top: the top layer is always the darkest in
 * light and the lightest in dark, the way the design's five are, so a Studio
 * with three categories still ends in the strongest layer.
 *
 * Nothing is drawn for an empty list, and the caller passes only categorised
 * groups, so a list of "More tools" alone gets no stack (D16).
 */
export default function SkillStack({ groups }: { groups: SkillGroup[] }) {
  if (groups.length === 0) return null

  const count = groups.length

  return (
    <div data-skill-stack='' aria-hidden='true' className='skill-stack'>
      <div className='skill-stack__iso'>
        <div className='skill-stack__shadow' />
        {groups
          .map((group, index) => ({ group, index }))
          .reverse()
          .map(({ group, index }, fromBottom) => (
            <div
              key={group.name}
              data-skill-layer={index}
              data-tone={Math.max(0, fromBottom + TONES - count)}
              className='skill-stack__layer'
              style={{ '--i': fromBottom } as CSSProperties}
            >
              {EDGE.map(k => (
                <i key={k} style={{ transform: `translateZ(${-3 * k}px)` }} />
              ))}
              <b>
                {group.name}
                <em>{String(group.titles.length).padStart(2, '0')}</em>
              </b>
            </div>
          ))}
      </div>
    </div>
  )
}
