'use client'
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowDownTrayIcon } from '@heroicons/react/24/solid'
import Section from './ui/Section'
import Climb from './experience/Climb'
import IndustryIcon from './experience/IndustryIcon'
import { placeLine } from './experience/placeLine'
import { dropIn, fadeIn, revealElement, revealSection } from './motion/reveal'
import { climbLabel, EXPERIENCE_COPY, HERO_COPY } from './site/copy'
import {
  ALL_EXPERIENCE_QUERY_RESULT,
  PAGE_INFO_QUERY_RESULT,
} from '@/sanity.types'
import type { Variants } from 'framer-motion'

type props = {
  experiences: ALL_EXPERIENCE_QUERY_RESULT
  pageInfo: PAGE_INFO_QUERY_RESULT
  /** Standfirst and place in the page (`04 / 06`), both set by app/page.tsx. */
  standfirst: string
  number: string
}

// 0, not 0.5. Every other section starts fully transparent; this one started
// half-lit, which is the only state on the site where real text is legible
// *and* under-contrasted. A scroll-animated section should be either not yet
// shown or fully shown; half-shown is a state no one benefits from and an
// auditor is right to fail. `fadeIn` starts at 0 for every section, which is
// what keeps that fix from being re-broken one component at a time.
const section = fadeIn(1)

/**
 * The list that deals the rows. It animates nothing itself: both variants are
 * empty of properties, and it exists only to be the variant parent that
 * sequences its children (the same arrangement `Skills` used for its tiles). It
 * speaks the *element* vocabulary (`parked`/`placed`) so it does not inherit
 * from the section container above it.
 */
const list: Variants = {
  parked: {},
  placed: { transition: { staggerChildren: 0.08 } },
}

/**
 * One row's arrival: short and shallow, 24px and 0.6s. It declares no
 * `initial`, `whileInView` or `viewport`, because a variant child that names its
 * own state opts out of its parent's sequencing, and the sequencing is the
 * point. Travel is via `y`, so `<MotionConfig reducedMotion='user'>` can
 * suppress the movement and leave the fade.
 */
const row = dropIn(24, 0.6)

/**
 * The Experience section (`mk_d.py:279-294`, `:534-538`, `:611-615`; D12, D14,
 * D29, D31, D36): on the left the headline, the intro sentence, one card for
 * each industry and the climb; on the right one row for each job.
 *
 * A row is the number, the title with a "Now" tag on the current job, the place
 * line (`company · location · workMode`, empty parts left out) and one summary.
 * There are no dates, anywhere. There is nothing to open: every job says what it
 * has to say without a click, which is why the disclosure cards and their
 * `aria-expanded` are gone, and with them the company logo and the technology
 * chips that needed a picture a job or a skill might not have.
 *
 * The only state is which row is lit. Hovering row *n* lights bar *n* of the
 * climb (`data-lit`, which `app/globals.css` reads). The rows are not tab
 * stops: the climb is decorative and `aria-hidden`, so a keyboard user loses
 * nothing (the Step 24 audit removed the stops).
 *
 * Every part that comes from Sanity draws nothing when it is empty: no
 * paragraph without `experienceIntro`, no cards without `industries`, no
 * résumé button without a file. The button is the one crane object in the
 * section, in the header on the right; under 640px the header has no room for
 * it and the hero's button does the same job.
 */
function Experience({ experiences, pageInfo, standfirst, number }: props) {
  const [lit, setLit] = useState<number | null>(null)

  const jobs = (experiences ?? []).filter(job => job.jobTitle || job.company)
  const industries = (pageInfo?.industries ?? []).filter(
    industry => industry.label?.trim() || industry.line?.trim()
  )
  const intro = pageInfo?.experienceIntro?.trim()
  const resumeHref = pageInfo?.resumeUrl ? `${pageInfo.resumeUrl}?dl=` : null

  return (
    <div className='relative'>
      <motion.div variants={section} {...revealSection}>
        <Section
          headingId='experience-heading'
          word='Experience'
          standfirst={standfirst}
          number={number}
          className='max-[899px]:!h-auto short:gap-5'
          action={
            resumeHref && (
              <a
                href={resumeHref}
                className='btn-crane hidden gap-2 px-4 py-[11px] text-[12px] sm:inline-flex'
              >
                {HERO_COPY.resume}
                <ArrowDownTrayIcon aria-hidden='true' className='h-4 w-4' />
              </a>
            )
          }
        >
          {jobs.length === 0 ? (
            <p className='text-letter-muted'>No experience found.</p>
          ) : (
            // Two columns from 900px: 25rem for the headline, the cards and
            // the climb, and the rest for the rows (`mk_d.py:281`). Below that
            // one column, the left part first, and the section grows (the same
            // lifted height as About and Skills).
            <div
              data-experience=''
              className='grid w-full gap-x-12 gap-y-8 min-[900px]:grid-cols-[25rem_minmax(0,1fr)] short:gap-x-8 short:gap-y-5'
            >
              <div className='flex min-w-0 flex-col'>
                <div>
                  <h3 className='font-display text-[clamp(1.75rem,3.2vw,2.5rem)] leading-[1.05] font-black tracking-[-0.02em]'>
                    {EXPERIENCE_COPY.headline}
                  </h3>
                  {intro && (
                    <p
                      data-experience-intro=''
                      className='mt-3.5 mb-0 font-body text-[1.0625rem] leading-[1.55] text-letter short:mt-2 short:text-base short:leading-normal'
                    >
                      {intro}
                    </p>
                  )}
                </div>

                {industries.length > 0 && (
                  <ul
                    role='list'
                    data-industries=''
                    className='mt-[18px] flex flex-col gap-2 short:mt-3 short:gap-1.5'
                  >
                    {industries.map(industry => (
                      <li
                        key={industry._key}
                        data-industry=''
                        className='surface surface-hover flex items-center gap-3 px-3.5 py-[9px] short:py-1.5'
                      >
                        <span className='grid h-[34px] w-[34px] shrink-0 place-items-center rounded-plate bg-ink text-signal short:h-7 short:w-7 dark:bg-signal dark:text-ink'>
                          <IndustryIcon icon={industry.icon} />
                        </span>
                        <span className='min-w-0'>
                          {industry.label && (
                            // On a short window the card is the icon and one
                            // line; the label stays for a screen reader.
                            <span
                              className={`block font-mono text-data text-letter-muted${
                                industry.line ? ' short:sr-only' : ''
                              }`}
                            >
                              {industry.label}
                            </span>
                          )}
                          {industry.line && (
                            <span className='block font-display text-base leading-[1.35] font-bold text-letter'>
                              {industry.line}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className='mt-5 min-[900px]:mt-auto min-[900px]:pt-5 short:mt-3 short:min-[900px]:pt-3'>
                  <Climb
                    jobs={jobs.map(job => ({
                      current: Boolean(job.isCurrentlyWorkingHere),
                    }))}
                    lit={lit}
                    label={climbLabel(jobs.length)}
                    nowLabel={EXPERIENCE_COPY.now}
                  />
                </div>
              </div>

              <motion.ol
                role='list'
                data-jobs=''
                variants={list}
                {...revealElement}
                className='surface @container m-0 min-w-0 list-none self-start p-0'
              >
                {jobs.map((job, index) => {
                  const place = placeLine(job)
                  const summary = job.summary?.trim() || job.points?.[0]
                  return (
                    <motion.li
                      key={job._id}
                      variants={row}
                      data-job-row={index}
                      onPointerEnter={() => setLit(index)}
                      onPointerLeave={() => setLit(null)}
                      className='job-row surface-hover grid grid-cols-[34px_minmax(0,1fr)] items-start gap-x-2.5 gap-y-2 border-t border-letter/20 px-3.5 py-[18px] first:border-t-0 @[40rem]:grid-cols-[30px_18rem_minmax(0,1fr)] @[40rem]:gap-x-4 @[40rem]:gap-y-0 @[40rem]:px-[22px] @[40rem]:py-3.5 short:py-3 short:@[40rem]:gap-x-3 short:@[40rem]:py-3'
                    >
                      <span
                        aria-hidden='true'
                        className='pt-1 font-mono text-data text-letter-muted'
                      >
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div className='min-w-0'>
                        <h3 className='m-0 font-display text-[1.3125rem] leading-[1.15] font-black tracking-[-0.02em] @[40rem]:text-[1.25rem] short:text-[1.125rem] short:@[40rem]:text-[1.0625rem]'>
                          {job.jobTitle ?? job.company}
                          {job.isCurrentlyWorkingHere && (
                            <span
                              data-job-now=''
                              className='ml-1.5 inline-flex items-center gap-1.5 rounded-plate border-[1.5px] border-current px-[7px] py-[3px] align-[3px] font-mono text-[0.625rem] leading-none font-medium tracking-[0.1em] uppercase'
                            >
                              <i aria-hidden='true' className='now-dot' />
                              {EXPERIENCE_COPY.now}
                            </span>
                          )}
                        </h3>
                        {place && (
                          <span
                            data-job-place=''
                            className='mt-[5px] block font-display text-[0.84375rem] leading-[1.4] font-semibold'
                          >
                            {place}
                          </span>
                        )}
                      </div>
                      {summary && (
                        <p
                          data-job-summary=''
                          className='col-start-2 m-0 font-body text-base leading-normal text-letter-muted @[40rem]:col-start-3 @[40rem]:text-[0.96875rem]'
                        >
                          {summary}
                        </p>
                      )}
                    </motion.li>
                  )
                })}
              </motion.ol>
            </div>
          )}
        </Section>
      </motion.div>
    </div>
  )
}

export default Experience
