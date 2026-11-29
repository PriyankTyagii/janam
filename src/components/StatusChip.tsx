import type { Status } from '../lib/alerts'

const LABEL: Record<Status, string> = {
  green: 'On track',
  amber: 'Watch closely',
  red: 'Needs review',
  closed: 'Delivered',
}

const STYLE: Record<Status, string> = {
  green: 'bg-ok-tint text-ok',
  amber: 'bg-watch-tint text-watch',
  red: 'bg-crit text-white dark:text-[#2a0b0d]',
  closed: 'bg-raised text-ink-2',
}

function Icon({ status }: { status: Status }) {
  if (status === 'green')
    return (
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
        <circle cx="10" cy="10" r="8" fill="currentColor" opacity=".18" />
        <path d="M6 10.5l2.6 2.6L14.5 7" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  if (status === 'closed')
    return (
      <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
        <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="2" fill="none" />
        <path d="M7 10h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    )
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
      <path d="M10 2.5L18.5 17H1.5z" fill="currentColor" opacity={status === 'red' ? 0.25 : 0.2} />
      <path d="M10 2.5L18.5 17H1.5z" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
      <path d="M10 8v4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="10" cy="14.6" r="1.2" fill="currentColor" />
    </svg>
  )
}

export function StatusChip({ status, size = 'md' }: { status: Status; size?: 'md' | 'lg' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold ${STYLE[status]} ${size === 'lg' ? 'px-4 py-2 text-lg' : 'px-3 py-1 text-[15px]'}`}
    >
      <Icon status={status} />
      {LABEL[status]}
    </span>
  )
}
