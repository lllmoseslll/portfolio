type Props = {
  icon?: 'football' | 'banking' | 'hospitality' | 'other' | null
  className?: string
}

/**
 * The industry icons the design draws (`mk_d.py:535-537`; D36), chosen by
 * `industries[].icon`: a ball, a bank and a building. `other`, and a missing
 * value, draw a plain square. Stroked in `currentColor` with square caps, as the
 * design's `sv()` does (`mk_d.py:348`); `aria-hidden` because the card's label
 * and line say what it is.
 */
export default function IndustryIcon({ icon, className }: Props) {
  return (
    <svg
      aria-hidden='true'
      width={18}
      height={18}
      viewBox='0 0 24 24'
      fill='none'
      stroke='currentColor'
      strokeWidth={2}
      strokeLinecap='square'
      className={className}
    >
      {icon === 'football' ? (
        <>
          <circle cx='12' cy='12' r='9' />
          <path d='m12 7.5 4 3-1.5 4.5h-5L8 10.5z' />
        </>
      ) : icon === 'banking' ? (
        <path d='M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18' />
      ) : icon === 'hospitality' ? (
        <path d='M4 20V10h16v10M4 14h16M7 10V7h4v3M2 20h20' />
      ) : (
        <rect x='6' y='6' width='12' height='12' />
      )}
    </svg>
  )
}
