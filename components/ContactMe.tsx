'use client'
import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  EnvelopeIcon,
  MapPinIcon,
  PhoneIcon,
} from '@heroicons/react/24/solid'
import { useForm, SubmitHandler, UseFormRegister, FieldError } from 'react-hook-form'
import Image from 'next/image'
import Section from './ui/Section'
import { tile } from './ui/tile'
import { iconFor } from './ui/icons/iconFor'
import { WhatsAppMark } from './ui/icons/marks'
import { isWhatsAppSocial, telHref, whatsappFrom } from './site/contact'
import { CONTACT_COPY } from './site/copy'
import { revealElement, slideIn } from './motion/reveal'
import { ALL_SOCIALS_QUERY_RESULT, PAGE_INFO_QUERY_RESULT } from '@/sanity.types'

const photograph = slideIn('left', 100, 1)
const formPanel = slideIn('right', 100, 1)
const detailsPanel = slideIn('right', 100, 1)

type FormValues = {
  name: string
  subject: string
  message: string
  email: string
}

type ContactProps = {
  /** Where the owner can be reached: `email`, `phoneNumber` and `address`. */
  pageInfo: PAGE_INFO_QUERY_RESULT
  /** The WhatsApp link and the profile tiles are read from these (D13). */
  socials: ALL_SOCIALS_QUERY_RESULT
  /** Standfirst and place in the page (`06 / 06`), both set by app/page.tsx. */
  standfirst: string
  number: string
}

type FieldProps = {
  name: keyof FormValues
  label: string
  register: UseFormRegister<FormValues>
  error?: FieldError
  /** Validation rules, so each field states its own requirement. */
  rules: Parameters<UseFormRegister<FormValues>>[1]
  type?: string
  multiline?: boolean
  autoComplete?: string
  className?: string
}

/**
 * One labelled field.
 *
 * Every field was previously placeholder-only. A placeholder is not a label: it
 * disappears the moment there is any text in the box, so the person who most
 * needs to know what they are typing into loses that information exactly when
 * they start typing, and some screen readers never announce it at all. The
 * label carries the same word the placeholder used to, so nothing is reworded
 * (Decision 1) — and the placeholder is gone rather than duplicated, because a
 * label labels and nothing should quietly do the job twice.
 *
 * The error wiring is here rather than repeated four times: `aria-invalid`
 * marks the field, `aria-describedby` points at the message, and the message
 * only exists in the DOM when there is one, so it is announced when it appears.
 */
function Field({
  name,
  label,
  register,
  error,
  rules,
  type = 'text',
  multiline = false,
  autoComplete,
  className = '',
}: FieldProps) {
  const id = `contact-${name}`
  const errorId = `${id}-error`
  const shared = {
    id,
    autoComplete,
    // Explicit, because react-hook-form's `required` rule drives validation
    // only — it never reaches the DOM. Without this the field is validated but
    // never *announced* as required, which is the half that matters here. The
    // form is `noValidate`, so this carries semantics without the browser also
    // raising its own bubbles.
    required: !!(rules as { required?: unknown } | undefined)?.required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    className: `contactInput w-full${multiline ? ' resize-none' : ''}`,
    ...register(name, rules),
  }

  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label
        htmlFor={id}
        className='font-display text-data uppercase tracking-[0.2em] text-letter-muted'
      >
        {label}
      </label>
      {multiline ? (
        <textarea {...shared} rows={3} />
      ) : (
        <input {...shared} type={type} />
      )}
      {error && (
        <p id={errorId} className='font-body text-note text-crane'>
          {error.message}
        </p>
      )}
    </div>
  )
}

type DetailProps = {
  icon: React.ReactNode
  label: string
  value: string
  /** No `href`: the row is a card that does not go anywhere (the place). */
  href?: string
  /** `true` for a link that leaves the site (WhatsApp). */
  external?: boolean
}

/**
 * One way to reach the owner (`detail()`, `mk_d.py:549-552`): a tile, a mono
 * label over the value, and an arrow that nudges on hover when it is a link.
 * The tile is ink with lime in light and lime with ink in dark, and swaps on
 * hover so it still reads when the card floods (`mk_d.py:146`).
 */
function Detail({ icon, label, value, href, external }: DetailProps) {
  const inside = (
    <>
      <span className='grid h-10 w-10 shrink-0 place-items-center rounded-plate bg-ink text-signal group-hover:bg-signal group-hover:text-ink group-focus-visible:bg-signal group-focus-visible:text-ink dark:bg-signal dark:text-ink dark:group-hover:bg-ink dark:group-hover:text-signal dark:group-focus-visible:bg-ink dark:group-focus-visible:text-signal'>
        {icon}
      </span>
      <span className='min-w-0'>
        <span className='block font-mono text-data text-letter-muted'>
          {label}
        </span>
        <span className='block break-words font-display text-base leading-[1.4] font-semibold text-letter'>
          {value}
        </span>
      </span>
    </>
  )

  if (!href) {
    return (
      <li className='surface flex items-center gap-3.5 px-[18px] py-3.5'>
        {inside}
      </li>
    )
  }

  return (
    <li>
      <a
        href={href}
        {...(external
          ? { target: '_blank', rel: 'noopener noreferrer' }
          : undefined)}
        className='surface surface-hover group flex h-full items-center gap-3.5 px-[18px] py-3.5'
      >
        {inside}
        <ArrowUpRightIcon
          aria-hidden='true'
          className='ml-auto h-4 w-4 shrink-0 transition-transform group-hover:translate-x-[3px] group-hover:-translate-y-[3px] group-focus-visible:translate-x-[3px] group-focus-visible:-translate-y-[3px]'
        />
      </a>
    </li>
  )
}

function ContactMe({ pageInfo, socials, standfirst, number }: ContactProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>()
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [showPopup, setShowPopup] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const onSubmit: SubmitHandler<FormValues> = async formdata => {
    if (loading) return
    setLoading(true)
    setSuccessMessage('')
    setErrorMessage('')
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formdata),
      })
      const result = await res.json()
      if (res.ok) {
        setSuccessMessage('Message sent successfully!')
        setShowPopup(true)
        reset()
      } else {
        setErrorMessage('Failed to send message: ' + result.message)
      }
    } catch (error) {
      console.error(error)
      setErrorMessage('An unexpected error occurred.')
    } finally {
      setLoading(false)
    }
  }

  // A native <dialog> opened with showModal() is what makes this a real modal
  // rather than a div that looks like one: the browser supplies the focus trap,
  // Escape, return of focus to whatever was focused before, and — the part no
  // hand-rolled trap can do — it marks the rest of the page inert, so a screen
  // reader's virtual cursor cannot wander out of the dialog into the form
  // behind it. `role="dialog"` and modal semantics are implicit; setting
  // aria-modal by hand on top of showModal() would be wrong.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (showPopup && !dialog.open) dialog.showModal()
    if (!showPopup && dialog.open) dialog.close()
  }, [showPopup])

  const handleClosePopup = () => setShowPopup(false)

  // Only a click on the backdrop itself, which targets the dialog element. The
  // padding lives on the inner panel precisely so this test stays honest.
  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === dialogRef.current) setShowPopup(false)
  }

  // One status line, and it is deliberately not used to announce success.
  // The dialog announces that — it takes focus and is labelled by the success
  // heading — so repeating it here would speak the same sentence twice. Once
  // the dialog closes the message lands here instead, which both leaves a
  // record on screen and gets announced politely with nothing to collide with.
  const status = loading
    ? 'Sending your message…'
    : showPopup
      ? ''
      : errorMessage || successMessage

  // Every contact detail is read from Sanity and drawn only when it is filled
  // in (D13): no number, address or email is written in code. WhatsApp and the
  // phone are two fields, never one standing in for the other.
  const email = pageInfo?.email?.trim()
  const phone = pageInfo?.phoneNumber?.trim()
  const address = pageInfo?.address?.trim()
  const whatsapp = whatsappFrom(socials)
  // The WhatsApp social has its own item and button, so it is not a tile too.
  const profiles = (socials ?? []).filter(
    social => social.url && !isWhatsAppSocial(social)
  )
  const hasDetails = Boolean(
    email || phone || address || whatsapp || profiles.length > 0
  )

  return (
    <div className='relative overflow-hidden'>
      {/* The one section that does not hold to one screen at every width, and
          it says so (Step 19). Three columns need about 1180px: the photograph
          and the details take 17rem and 20rem and the form is the rest. Under
          that the section grows and the page scrolls, which is what Decision 5
          asks for (the content gives, never the box): two columns from 900px
          (the photograph and the form, the details under them) and one column
          below. `!` because the shell's own fixed height is an arbitrary
          variant of equal specificity, and the order Tailwind emits them in
          would decide which one wins.

          Any threshold tuned against the resting form is a fit that breaks the
          first time someone uses it: four fields can each grow an error line
          and the status line fills. Above 1180px that is room the layout has
          (`mk_d.py:244`: `.cg`, three columns, `align-items: center`). */}
      <Section
        headingId='contact-heading'
        word='Contact Me'
        standfirst={standfirst}
        number={number}
        className='max-[1179px]:!h-auto'
      >
        <div
          className={`grid w-full grid-cols-[minmax(0,1fr)] items-center gap-x-10 gap-y-8 min-[900px]:pt-[3.375rem] ${
            hasDetails
              ? 'min-[900px]:grid-cols-[18.875rem_minmax(0,1fr)] min-[1180px]:grid-cols-[18.875rem_minmax(0,1fr)_20rem]'
              : 'min-[900px]:grid-cols-[18.875rem_minmax(0,1fr)]'
          }`}
        >
          {/* The photograph in the hero's 3D card at the design's 250 by 330
              (`p3(250, 330, ...)`, `mk_d.py:636`); the 22px under and beside it
              hold the two plates behind the picture. `.plate-img` is on the
              image alone.

              Below 900px, where the layout is one column, it is a short banner
              straight above the form instead (`.hero-card--banner`): the form's
              own width, 130px tall, `cover`, with no plates and no tilt but the
              form's border and radius. The space for the plates goes with them,
              so the padding is from 900px only. The crop is `object-position`
              on the image, below. */}
          <motion.div
            variants={photograph}
            {...revealElement}
            className='flex justify-center min-[900px]:pr-[22px] min-[900px]:pb-[22px]'
            data-contact-photo=''
          >
            <div className='hero-card hero-card--banner [--hero-card-ratio:250/330] [--hero-card-w:17.5rem]'>
              <div className='hero-card__tilt'>
                <div className='hero-card__back' />
                <div className='hero-card__mid' />
                <div className='hero-card__img'>
                  <Image
                    src='/background.jpg'
                    alt=''
                    aria-hidden='true'
                    fill
                    sizes='(max-width: 899px) 100vw, 280px'
                    className='plate-img object-cover max-[899px]:object-[55%_54%]'
                  />
                </div>
              </div>
            </div>
          </motion.div>

          {/* The form, in a surface card with the bouncing ball over its top
              edge (`mk_d.py:296-298`, :637-642). noValidate: react-hook-form
              owns validation, so the browser must not also raise its own
              bubbles. The native `required` attribute stays on each control,
              because that is what tells assistive technology the field is
              required; it just no longer drives the UI. */}
          <motion.form
            variants={formPanel}
            {...revealElement}
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            aria-labelledby='contact-heading'
            className='contact-form surface relative flex w-full flex-col gap-2.5 p-4 shadow-[8px_8px_0_rgb(11_11_10/0.16)] max-[899px]:-mt-5 min-[900px]:px-5 dark:shadow-[8px_8px_0_rgb(243_247_212/0.16)]'
          >
            <div className='contact-ball max-[899px]:hidden' aria-hidden='true' />
            <div className='grid grid-cols-1 gap-2.5 min-[560px]:grid-cols-2 min-[560px]:gap-4'>
              <Field
                name='name'
                label='Name'
                register={register}
                error={errors.name}
                autoComplete='name'
                rules={{ required: 'Enter your name' }}
              />
              <Field
                name='email'
                label='Email'
                type='email'
                register={register}
                error={errors.email}
                autoComplete='email'
                rules={{
                  required: 'Enter your email address',
                  pattern: {
                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                    message: 'Enter a valid email address, like name@example.com',
                  },
                }}
              />
            </div>

            <Field
              name='subject'
              label='Subject'
              register={register}
              error={errors.subject}
              rules={{ required: 'Enter a subject' }}
            />
            <Field
              name='message'
              label='Message'
              multiline
              register={register}
              error={errors.message}
              rules={{ required: 'Enter a message' }}
            />

            {/* Always in the DOM. A live region inserted at the same moment as
                its text is unreliable: several screen readers only watch
                regions that existed beforehand. Empty, it takes no room
                (`empty:sr-only`: it stays in the DOM and in the accessibility
                tree but is not a row of the form), so the whole form fits the
                laptop window; it takes its line when there is a message. */}
            <p
              role='status'
              aria-live='polite'
              className={`text-center font-body text-note empty:sr-only ${
                errorMessage ? 'text-crane' : 'text-letter-muted'
              }`}
            >
              {status}
            </p>

            {/* aria-disabled rather than disabled: a disabled button leaves the
                tab order, so submitting yanked focus out of the form
                mid-request. The click is already guarded in onSubmit. */}
            <button
              type='submit'
              aria-disabled={loading}
              className={`btn min-h-11 justify-center py-2.5 ${
                loading ? 'cursor-not-allowed opacity-50' : ''
              }`}
            >
              {loading ? CONTACT_COPY.sending : CONTACT_COPY.send}
              <ArrowRightIcon aria-hidden='true' className='h-4 w-4' />
            </button>

            {/* "Or skip the form" and the WhatsApp button are one thing: with
                no WhatsApp social in Sanity neither is drawn (D13). The button
                follows the palette (D36): it hovers to ink on lime like every
                other button, not to WhatsApp's green. */}
            {whatsapp && (
              <>
                <p
                  data-skip-form=''
                  className='flex items-center gap-3.5 font-mono text-data font-medium uppercase tracking-[0.16em] text-letter-muted before:h-px before:flex-1 before:bg-letter/30 after:h-px after:flex-1 after:bg-letter/30'
                >
                  {CONTACT_COPY.skip}
                </p>
                <a
                  href={whatsapp.href}
                  target='_blank'
                  rel='noopener noreferrer'
                  data-whatsapp-button=''
                  className='btn-outline min-h-11 justify-center gap-3 whitespace-normal text-center py-2.5'
                >
                  <WhatsAppMark />
                  {CONTACT_COPY.whatsapp}
                  <ArrowUpRightIcon aria-hidden='true' className='h-4 w-4' />
                </a>
              </>
            )}
          </motion.form>

          {/* Or reach me directly (`mk_d.py:644-648`). Each item is drawn only
              when its field is filled in; with none of them the whole column
              goes, and the grid closes up to two columns. */}
          {hasDetails && (
            <motion.div
              variants={detailsPanel}
              {...revealElement}
              data-contact-details=''
              className='min-w-0 min-[900px]:col-span-2 min-[1180px]:col-span-1'
            >
              <h3
                id='contact-direct-heading'
                className='mb-3 font-mono text-data font-medium uppercase tracking-[0.16em] text-letter-muted'
              >
                {CONTACT_COPY.direct}
              </h3>
              <ul
                role='list'
                aria-labelledby='contact-direct-heading'
                className='grid grid-cols-1 gap-2.5 min-[560px]:grid-cols-2 min-[1180px]:grid-cols-1'
              >
                {email && (
                  <Detail
                    icon={<EnvelopeIcon aria-hidden='true' className='h-5 w-5' />}
                    label={CONTACT_COPY.email}
                    value={email}
                    href={`mailto:${email}`}
                  />
                )}
                {whatsapp && (
                  <Detail
                    icon={<WhatsAppMark />}
                    label={CONTACT_COPY.whatsappItem}
                    value={whatsapp.display}
                    href={whatsapp.href}
                    external
                  />
                )}
                {phone && (
                  <Detail
                    icon={<PhoneIcon aria-hidden='true' className='h-5 w-5' />}
                    label={CONTACT_COPY.call}
                    value={phone}
                    href={telHref(phone) ?? undefined}
                  />
                )}
                {address && (
                  <Detail
                    icon={<MapPinIcon aria-hidden='true' className='h-5 w-5' />}
                    label={CONTACT_COPY.location}
                    value={address}
                  />
                )}
                {profiles.length > 0 && (
                  <li
                    data-contact-profiles=''
                    className='flex items-center gap-2 min-[560px]:col-span-2 min-[1180px]:col-span-1'
                  >
                    {profiles.map(social => {
                      const { Mark, name } = iconFor(social)
                      return (
                        <a
                          key={social._id}
                          href={social.url ?? ''}
                          target='_blank'
                          rel='noopener noreferrer'
                          className={tile}
                        >
                          <Mark />
                          {/* The link's whole accessible name: the mark is
                              aria-hidden. */}
                          <span className='sr-only'>{name}</span>
                        </a>
                      )
                    })}
                  </li>
                )}
              </ul>
            </motion.div>
          )}
        </div>
      </Section>

      {/* The dialog sits outside the section shell rather than inside its
          content column. `showModal()` promotes it to the top layer, so its
          painted position is decided by the browser and not by this tree — but
          leaving it inside a flex column with a gap means an empty, closed
          <dialog> still occupies a row and adds a gap to the layout.

          `onClose` covers Escape as well as the buttons, so the React state can
          never drift out of step with the element's own open state. UA padding
          and border are stripped so the backdrop click test above can rely on
          the target being the dialog itself. */}
      <dialog
        ref={dialogRef}
        onClose={handleClosePopup}
        onClick={handleBackdropClick}
        aria-labelledby='contact-success-heading'
        className='m-auto border-0 bg-transparent p-0 backdrop:bg-ink/70'
      >
        <div className='mx-4 rounded-plate border-2 border-letter bg-paper p-8 text-center text-paper-ink'>
          {/* h3, not h2: the section label above is the h2, and this would
              otherwise open a second same-level section. */}
          <h3
            id='contact-success-heading'
            className='font-display text-xl text-paper-ink md:text-2xl'
          >
            {successMessage}
          </h3>
          <button
            type='button'
            className='mt-4 rounded-plate bg-ink px-6 py-2 font-display text-signal'
            onClick={handleClosePopup}
          >
            Close
          </button>
        </div>
      </dialog>
    </div>
  )
}

export default ContactMe
