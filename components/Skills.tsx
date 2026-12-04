'use client'
import React from 'react'
import { motion } from 'framer-motion'
import Section from './ui/Section'
import { fadeIn, revealSection } from './motion/reveal'
import { SKILLS_COPY } from './site/copy'
import { groupSkills } from './skills/groupSkills'
import SkillStack from './skills/SkillStack'
import { ALL_SKILLS_QUERY_RESULT } from '@/sanity.types'

type Props = {
  skills: ALL_SKILLS_QUERY_RESULT
  /** Standfirst and place in the page (`02 / 06`), both set by app/page.tsx. */
  standfirst: string
  number: string
}

const section = fadeIn(1.6)

/**
 * The Skills section (`mk_d.py:512-517`; D16, D29): the headline and a list of
 * groups on the left, the isometric stack on the right.
 *
 * The list is a real list. One `<li>` per group in `SKILL_CATEGORIES` order,
 * each holding its number, its name and its skills joined by commas, then a last
 * "More tools" row for the skills with no category, so a Studio that has not
 * categorised anything still shows every skill. Empty groups have no row. The
 * stack has a layer for every row that is a category and none for "More tools",
 * and with no category anywhere it is not drawn at all.
 *
 * Nothing here reads a skill's picture: the rolling band under the hero is the
 * one place the pictures are drawn (D15), and it copes with a skill that has
 * none. A skill with no `image` used to throw at prerender from `Skill.tsx`.
 *
 * A row lights the stack's layer when the pointer is over it (globals.css reads
 * `:hover`). The rows are not tab stops: the stack is decorative and
 * `aria-hidden`, so a keyboard user loses nothing, and ten Tab stops that did
 * nothing were an accessibility regression the Step 24 audit found.
 *
 * Under 900px the columns stack (list first, then the stack) and the section
 * grows with them: the stack is 400px tall and the shell's fixed height would
 * clip it, the same lifted height About and Contact use.
 */
function Skills({ skills, standfirst, number }: Props) {
  const groups = skills?.length ? groupSkills(skills) : []

  if (groups.length === 0) {
    return (
      <div className='flex min-h-[100svh] items-center justify-center'>
        <p className='text-letter-muted'>No skills found.</p>
      </div>
    )
  }

  const layers = groups.filter(group => group.categorised)

  return (
    <div className='relative'>
      <motion.div variants={section} {...revealSection}>
        {/* The standfirst is a slot on the shell now. It was a second <h3>
            beside the section label until Step 4 of the first plan, then a
            paragraph inside a hand-positioned block. Every section has one now,
            and the words come from app/page.tsx. */}
        <Section
          headingId='skills-heading'
          word='Skills'
          standfirst={standfirst}
          number={number}
          className='max-[900px]:!h-auto'
        >
          <div
            data-skills=''
            className={`grid w-full items-center gap-x-12 gap-y-8 ${
              layers.length ? 'min-[900px]:grid-cols-[minmax(0,1fr)_23rem]' : ''
            }`}
          >
            <div className='min-w-0'>
              <h3 className='font-display text-[clamp(1.75rem,3.2vw,2.5rem)] leading-[1.05] font-black tracking-[-0.02em]'>
                {SKILLS_COPY.headline}
              </h3>

              <ul role='list' data-skill-list='' className='surface mt-[22px]'>
                {groups.map((group, index) => (
                  <li
                    key={group.name}
                    data-skill-row={
                      group.categorised ? layers.indexOf(group) : undefined
                    }
                    className='skill-row surface-hover grid grid-cols-[30px_minmax(0,1fr)] items-baseline gap-x-3 border-t border-letter/20 p-3.5 first:border-t-0 min-[900px]:grid-cols-[44px_190px_minmax(0,1fr)] min-[900px]:px-[18px] min-[900px]:py-3'
                  >
                    <span
                      aria-hidden='true'
                      className='font-mono text-data text-letter-muted'
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <b className='font-display text-[1.25rem] leading-[1.1] font-black tracking-[-0.02em] text-letter min-[900px]:text-[1.5rem]'>
                      {group.name}
                    </b>
                    <span className='col-start-2 font-display text-base leading-normal text-letter-muted min-[900px]:col-start-3'>
                      {group.titles.join(', ')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <SkillStack groups={layers} />
          </div>
        </Section>
      </motion.div>
    </div>
  )
}

export default Skills
