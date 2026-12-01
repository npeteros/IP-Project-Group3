'use client'

import { keepPreviousData } from '@tanstack/react-query'
import Link from 'next/link'
import { useState } from 'react'
import { api, type Insights } from '@/src/lib/api'
import {
  INSIGHTS_DEFAULT_RANGE,
  INSIGHTS_PAGE,
  INSIGHTS_RANGES,
  NEW_ENTRY_HREF,
  type InsightsRange,
} from '@/src/lib/constants'
import { MOOD_COLORS, MOOD_LABELS } from '@/src/lib/entry-analysis'
import { addCalendarDays, toCalendarDate } from '@/src/lib/timezone'
import { typography } from '@/src/lib/typography'
import { SegmentedControl } from './controls'
import { Icon } from './Icon'
import { AiDisclosure, InsightCard } from './insights'
import { ProgressBar, StatCard } from './ui'

const BUTTON = `rounded-xl border border-neutral-200 bg-surface px-5 py-3 text-neutral-900 hover:border-neutral-400 hover:text-neutral-900 disabled:opacity-60 ${typography.label}`

/** The last `days` Manila calendar days, ending today. */
function lastDays(days: InsightsRange) {
  const entryEndDate = toCalendarDate(new Date())
  return { entryStartDate: addCalendarDays(entryEndDate, 1 - Number(days)), entryEndDate }
}

/**
 * Today's AI headline. Loads on its own so a slow AI call never holds up the stats, and renders
 * nothing when there's no headline (too little data, rate-limited or failed).
 */
function HeadlineCard() {
  const { data, isPending } = api.insights.headline.useQuery(undefined, {
    // A headline is fixed for the day. A null one (not enough data yet, or another tab is still
    // generating it) is checked again the next time the page is opened or focused.
    staleTime: (query) => (query.state.data?.headline ? 60 * 60 * 1000 : 0),
  })

  if (!isPending && !data?.headline) return null

  return (
    <InsightCard title={INSIGHTS_PAGE.headlineLabel} className="gap-3 md:p-6">
      {isPending ? (
        <output className={typography.body}>{INSIGHTS_PAGE.loadingHeadline}</output>
      ) : (
        <>
          <p className="font-serif text-[19px] leading-normal font-medium lg:text-[21px]">
            {data?.headline}
          </p>
          <AiDisclosure />
        </>
      )}
    </InsightCard>
  )
}

function MoodMix({ insights }: { insights: Insights }) {
  return (
    <InsightCard title={INSIGHTS_PAGE.moodMixTitle}>
      {insights.moodMix.length === 0 ? (
        <p className={typography.bodySmall}>{INSIGHTS_PAGE.noMoods}</p>
      ) : (
        <ul className="flex flex-wrap gap-2.5">
          {insights.moodMix.map(({ mood, count }) => (
            <li
              key={mood}
              className="flex items-center gap-1.5 rounded-full bg-neutral-100 px-3.5 py-[7px]"
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${MOOD_COLORS[mood]}`} />
              <span className="text-[13px] leading-none font-semibold text-neutral-600">
                {MOOD_LABELS[mood]} · {count}
              </span>
            </li>
          ))}
        </ul>
      )}
      {insights.unanalyzedCount > 0 && (
        <p className="text-xs leading-normal text-neutral-400">
          {INSIGHTS_PAGE.unanalyzed(insights.unanalyzedCount)}
        </p>
      )}
    </InsightCard>
  )
}

function TopTags({ insights }: { insights: Insights }) {
  return (
    <InsightCard title={INSIGHTS_PAGE.topTagsTitle}>
      {insights.topTags.length === 0 ? (
        <p className={typography.bodySmall}>{INSIGHTS_PAGE.noTags}</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {insights.topTags.map((tag) => (
            <li key={tag.id} className="flex items-center gap-2.5">
              <span className="w-[90px] flex-none truncate text-[13px] leading-none font-medium text-neutral-600">
                {tag.name}
              </span>
              <ProgressBar
                value={Math.round((tag.count / Math.max(insights.entryCount, 1)) * 100)}
                label={tag.name}
              />
              <span className="w-6 flex-none text-right text-xs leading-none text-neutral-400">
                {tag.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </InsightCard>
  )
}

/** Insights overview: AI headline, entry count, streak, mood mix and top tags for a range. */
export function InsightsOverview() {
  const [range, setRange] = useState<InsightsRange>(INSIGHTS_DEFAULT_RANGE)
  const query = api.insights.get.useQuery(lastDays(range), {
    placeholderData: keepPreviousData,
  })
  const insights = query.data

  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <SegmentedControl
        label={INSIGHTS_PAGE.rangeLabel}
        options={[...INSIGHTS_RANGES]}
        value={range}
        onChange={setRange}
        className="self-start"
      />

      <HeadlineCard />

      {insights === undefined ? (
        query.isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-12">
            <p className={typography.body}>
              {INSIGHTS_PAGE.loadError} {query.error.message}
            </p>
            <button type="button" onClick={() => void query.refetch()} className={BUTTON}>
              {INSIGHTS_PAGE.retryLabel}
            </button>
          </div>
        ) : (
          <output className={`${typography.body} py-12 text-center`}>
            {INSIGHTS_PAGE.loading}
          </output>
        )
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 md:gap-5">
            <StatCard value={insights.entryCount} label={INSIGHTS_PAGE.entriesLabel(range)} />
            <StatCard
              value={insights.currentStreak}
              label={INSIGHTS_PAGE.streakLabel}
              icon={<Icon name="flame" size={22} className="self-center text-amber-500" />}
            />
          </div>

          {insights.entryCount === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <p className={typography.body}>{INSIGHTS_PAGE.empty(range)}</p>
              <Link href={NEW_ENTRY_HREF} className={BUTTON}>
                {INSIGHTS_PAGE.emptyCta}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
              <MoodMix insights={insights} />
              <TopTags insights={insights} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
