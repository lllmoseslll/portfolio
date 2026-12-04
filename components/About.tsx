'use client'
import React from 'react'
import { motion } from 'framer-motion'
import Image from 'next/image'
import Section from './ui/Section'
import { fadeIn, revealSection, revealElement, slideIn } from './motion/reveal'
import { ABOUT_COPY } from './site/copy'
import { urlFor } from '@/sanity/lib/sanityImage'
import { PAGE_INFO_QUERY_RESULT } from '@/sanity.types'

type props = {
  pageInfo: PAGE_INFO_QUERY_RESULT
  /** Standfirst and place in the page (`01 / 06`), both set by app/page.tsx. */
  standfirst: string
  number: string
}

const section = fadeIn(1.5)
const portrait = slideIn('left', 200)

/**
 * The About section (`mk_d.py:579-590`; D12, D25, D29): the portrait on the left
 * in the same 3D card as the hero's, and on the right the headline, the
 * paragraph and one card per credential.
 *
 * The statistics are not repeated here: they are in the hero (Step 13).
 *
 * Every part that comes from Sanity draws nothing when it is empty: no portrait
 * column without a picture, no paragraph without `backgroundInformation`, no
 * credential grid without a credential that has anything to say.
 */
function About({ pageInfo, standfirst, number }: props) {
  if (!pageInfo) {
    return <div>No page info available</div> // Handle missing pageInfo
  }

  // Ensure pageInfo.profilePic exists before calling urlFor()
  const profilePicUrl = pageInfo.profilePic?.asset?._ref
    ? urlFor(pageInfo.profilePic).url()
    : ''
  const hotspot = pageInfo.profilePic?.hotspot

  // A credential with no title has nothing to put on its card, so it is not
  // drawn; with none left there is no grid.
  const credentials = (pageInfo.credentials ?? []).filter(c => c.title?.trim())

  return (
    <div className='relative'>
      <motion.div variants={section} {...revealSection}>
        <Section
          headingId='about-heading'
          word='About'
          standfirst={standfirst}
          number={number}
          className='max-[899px]:!h-auto'
        >
          {/* Below 900px the portrait stacks over the text and three credential
              cards stack under it, which is taller than a phone's screen, so
              the fixed section height is lifted there and the section grows
              (the one-screen `min-h` stays). The same override as Contact's. */}
          {/* Two columns from 900px: 360px for the portrait and the rest for the
              text, with an 80px gap (`mk_d.py:580`). Below that it is one
              column, the portrait first. Without a picture it is one column at
              every width.

              Nothing here has a height of its own: the right column is as tall
              as its words, and in a window under the 720px gate the section
              grows with it (Section.tsx). */}
          <div
            className={`grid w-full items-center gap-x-20 gap-y-8 ${
              profilePicUrl ? 'min-[900px]:grid-cols-[24.25rem_minmax(0,1fr)]' : ''
            }`}
          >
            {profilePicUrl && (
              <motion.div
                variants={portrait}
                {...revealElement}
                className='flex justify-center pt-1.5 pr-[26px] pb-[26px] max-[899px]:pl-[26px]'
              >
                {/* The hero's card (`.hero-card`, Step 13) at the design's 310 by
                    400 and with no ball (`p3(310, 400, …, False)`,
                    `mk_d.py:366`). `.plate-img` is on the image itself and on
                    nothing around it: on a container `filter` would grey the
                    text too and make the container a containing block for
                    fixed descendants. */}
                <div
                  className='hero-card [--hero-card-ratio:1/1] [--hero-card-w:clamp(11rem,72vw,22.5rem)]'
                  data-about-card=''
                >
                  <div className='hero-card__tilt'>
                    <div className='hero-card__back' />
                    <div className='hero-card__mid' />
                    <div className='hero-card__img'>
                      <Image
                        src={profilePicUrl}
                        alt={`${pageInfo.name ?? 'Profile'} portrait`}
                        fill
                        // The card is 310 by 400 and the picture, a landscape
                        // 2560 by 2134 with no crop, is scaled by `cover` to the
                        // card's height: 480px wide on a desktop, and 1.2 times
                        // the card's 62vw (about 96vw) on a phone.
                        sizes='(max-width: 619px) 100vw, 540px'
                        style={{
                          objectPosition: hotspot
                            ? `${(hotspot.x ?? 0.5) * 100}% ${(hotspot.y ?? 0.5) * 100}%`
                            : '78% center',
                        }}
                        className='plate-img object-cover'
                      />
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            <div className='flex min-w-0 flex-col items-start gap-8'>
              <div>
                {/* `leading-[1.2]` overrides --text-banner's line-height of 1.
                    That tightness is right for a headline of one line, but this
                    one wraps and carries a 4px underline at a 6px offset, 10px
                    below the baseline, which at line-height 1 lands directly on
                    top of "background" and strikes through it. The underline
                    is `currentColor`, so it shows on the ink ground in dark. */}
                <h3 className='font-display text-banner text-[clamp(1.5rem,3.4vw,2.5rem)] leading-[1.2]'>
                  {ABOUT_COPY.lead}{' '}
                  <span className='underline decoration-4 underline-offset-[6px]'>
                    {ABOUT_COPY.emphasis}
                  </span>{' '}
                  {ABOUT_COPY.tail}
                </h3>
                {/* The one long paragraph on the page, so it gets the body serif
                    and a measure. It is `backgroundInformation` straight from
                    Sanity and nothing limits how long that is. */}
                {pageInfo.backgroundInformation && (
                  <p className='mt-[22px] w-full max-w-[58ch] text-start font-body text-note md:text-body'>
                    {pageInfo.backgroundInformation}
                  </p>
                )}
              </div>

              {credentials.length > 0 && (
                <ul
                  role='list'
                  data-credentials=''
                  className='grid w-full grid-cols-1 gap-3 min-[560px]:grid-cols-3'
                >
                  {credentials.map(credential => (
                    <li
                      key={credential._key}
                      data-credential=''
                      className='surface surface-hover p-3'
                    >
                      {credential.kind && (
                        <p className='m-0 font-mono text-data text-letter-muted uppercase'>
                          {credential.kind}
                        </p>
                      )}
                      <p className='mt-1.5 mb-0 font-display text-[0.875rem] leading-[1.3] font-bold text-letter'>
                        {credential.title}
                      </p>
                      {credential.issuer && (
                        <p className='mt-1 mb-0 font-display text-[0.75rem] leading-[1.4] text-letter-muted'>
                          {credential.issuer}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Section>
      </motion.div>
    </div>
  )
}

export default About
