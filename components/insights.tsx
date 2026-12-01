import Link from 'next/link'
import { AI_DISCLOSURE, INSIGHTS_PAGE } from '@/src/lib/constants'
import { typography } from '@/src/lib/typography'
import { Card } from './ui'

/** Card with the Insights heading style. `aside` sits on the right of the heading row. */
export function InsightCard({
  title,
  aside,
  className = '',
  children,
}: {
  title?: string
  aside?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card className={`flex flex-col gap-3.5 p-[18px] md:p-[22px] ${className}`}>
      {title && (
        <div className="flex items-center justify-between gap-3">
          <h2 className={typography.cardHeading}>{title}</h2>
          {aside}
        </div>
      )}
      {children}
    </Card>
  )
}

const LINE_COLORS = {
  sage: { text: 'text-sage-500', dot: 'bg-sage-500' },
  cloud: { text: 'text-cloud-500', dot: 'bg-cloud-500' },
}

const VIEW_WIDTH = 600
const PAD_X = 20
const PAD_TOP = 12
const PAD_BOTTOM = 14

/**
 * Area line chart for 0–100 scores. The SVG stretches to the card width; dots are HTML so they
 * stay round. Points are evenly spaced, matching the axis labels underneath.
 */
export function LineChart({
  id,
  label,
  points,
  color,
  height = 160,
  dots = false,
}: {
  /** Unique per page, for the gradient id. */
  id: string
  /** Accessible description of the chart. */
  label: string
  points: { label: string; score: number }[]
  color: keyof typeof LINE_COLORS
  height?: number
  dots?: boolean
}) {
  const plotBottom = height - PAD_BOTTOM
  const xs = points.map(
    (_, i) => PAD_X + (i * (VIEW_WIDTH - 2 * PAD_X)) / Math.max(points.length - 1, 1),
  )
  const ys = points.map(
    (p) => PAD_TOP + ((100 - Math.min(100, Math.max(0, p.score))) / 100) * (plotBottom - PAD_TOP),
  )
  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x},${ys[i]}`).join(' ')
  const area = `${line} L${xs.at(-1)},${plotBottom} L${xs[0]},${plotBottom} Z`
  const gradientId = `${id}-fill`

  return (
    <div className="flex flex-col gap-3">
      <div className={`relative ${LINE_COLORS[color].text}`} style={{ height }}>
        <svg
          viewBox={`0 0 ${VIEW_WIDTH} ${height}`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          aria-label={label}
        >
          <title>{label}</title>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {dots &&
          xs.map((x, i) => (
            <span
              key={points[i].label}
              aria-hidden="true"
              className={`absolute size-[9px] -translate-1/2 rounded-full ${LINE_COLORS[color].dot}`}
              style={{ left: `${(x / VIEW_WIDTH) * 100}%`, top: ys[i] }}
            />
          ))}
      </div>
      <div
        aria-hidden="true"
        className="flex justify-between px-1 text-xs leading-none font-semibold text-neutral-400 md:px-2"
      >
        {points.map((p) => (
          <span key={p.label}>
            <span className="md:hidden">{p.label.slice(0, 1)}</span>
            <span className="hidden md:inline">{p.label}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

/** "Generated via cloud AI" footnote with a link to the Processing Log. */
export function AiDisclosure() {
  return (
    <p className="text-xs leading-normal text-neutral-400">
      {AI_DISCLOSURE}{' '}
      <Link href="/settings/data-privacy/processing-log" className="font-semibold">
        View log
      </Link>
    </p>
  )
}

/** Stand-in for an Insights section that isn't part of this release. */
export function ComingSoon() {
  return (
    <InsightCard title={INSIGHTS_PAGE.comingSoon} className="gap-2">
      <p className={typography.bodySmall}>{INSIGHTS_PAGE.comingSoonDescription}</p>
    </InsightCard>
  )
}
