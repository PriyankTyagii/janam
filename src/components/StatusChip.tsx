import type { Status } from '../lib/alerts'

export const STATUS_LABEL: Record<Status, string> = {
  green: 'On track',
  amber: 'Watch closely',
  red: 'Needs review',
  closed: 'Delivered',
}

const STYLE: Record<Status, string> = {
  green: 'bg-ok-tint text-ok',
  amber: 'bg-watch-tint text-watch',
  red: 'bg-crit text-white',
  closed: 'bg-brand-tint text-brand',
}

export function StatusIcon({ status, className = 'size-[18px]' }: { status: Status; className?: string }) {
  if (status === 'green' || status === 'closed')
    return (
      <svg viewBox="0 0 20 20" className={className} aria-hidden>
        <circle cx="10" cy="10" r="8.5" fill="currentColor" opacity=".16" />
        <path d="M6 10.4l2.7 2.7L14.3 7.4" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden>
      <circle cx="10" cy="10" r="8.5" fill="currentColor" opacity={status === 'red' ? 0.28 : 0.18} />
      <path d="M10 5.8v5.2" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="10" cy="14.2" r="1.3" fill="currentColor" />
    </svg>
  )
}

export function StatusChip({ status, size = 'md' }: { status: Status; size?: 'md' | 'lg' }) {
  return (
    <span className={`chip ${STYLE[status]} ${size === 'lg' ? '!px-4 !py-1.5 !text-base' : ''}`}>
      <StatusIcon status={status} />
      {STATUS_LABEL[status]}
    </span>
  )
}
