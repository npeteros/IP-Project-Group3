'use client'

import Link from 'next/link'
import { api, type Entry } from '@/src/lib/api'
import { JOURNAL_PAGE, NEW_ENTRY_HREF, STORY_PAGE } from '@/src/lib/constants'
import { MOOD_COLORS, MOOD_LABELS } from '@/src/lib/entry-analysis'
import { formatCalendarMonth, formatEntryDate } from '@/src/lib/timezone'
import { typography } from '@/src/lib/typography'

const BUTTON = `rounded-xl border border-neutral-200 bg-surface px-5 py-3 text-neutral-900 hover:border-neutral-400 hover:text-neutral-900 disabled:opacity-60 ${typography.label}`

type Month = { key: string; label: string; entries: Entry[] }

/**
 * Groups entries by the Manila month of their `entryDate`. Entries arrive newest first, so the
 * months come out newest first too.
 */
export function groupByMonth(entries: Entry[]): Month[] {
  const months: Month[] = []
  for (const entry of entries) {
    const key = entry.entryDate.slice(0, 7)
    const last = months.at(-1)
    if (last?.key === key) last.entries.push(entry)
    else months.push({ key, label: formatCalendarMonth(entry.entryDate), entries: [entry] })
  }
  return months
}

function StoryEntry({ entry }: { entry: Entry }) {
  return (
    <li>
      <Link
        href={`/journal/${entry.id}`}
        className="flex flex-col gap-1.5 rounded-xl px-3 py-2.5 text-neutral-900 hover:bg-neutral-100 hover:text-neutral-900"
      >
        <span className="flex items-center gap-2">
          <span className={typography.caption}>{formatEntryDate(entry.entryDate)}</span>
          {entry.mood && (
            <span className="flex items-center gap-1 text-xs leading-none text-neutral-400">
              <span
                aria-hidden="true"
                className={`size-[7px] rounded-full ${MOOD_COLORS[entry.mood]}`}
              />
              {MOOD_LABELS[entry.mood]}
            </span>
          )}
        </span>
        <span className="font-serif text-base leading-[1.3] font-semibold">
          {entry.title ?? JOURNAL_PAGE.untitled}
        </span>
        <span className={`${typography.bodySmall} line-clamp-2`}>
          {entry.summary ?? entry.body}
        </span>
      </Link>
    </li>
  )
}

function MonthChapter({ month }: { month: Month }) {
  return (
    <li className="flex gap-4 md:gap-5">
      <div className="flex w-10 flex-none justify-center pt-1">
        <span
          aria-hidden="true"
          className="z-10 size-3.5 rounded-full border-[3px] border-bg bg-sage-500"
        />
      </div>
      <section className="flex flex-1 flex-col gap-2 rounded-2xl border border-neutral-200 bg-surface p-[18px] shadow-sm md:p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base leading-none font-semibold">{month.label}</h2>
          <span className={typography.meta}>{STORY_PAGE.entryCount(month.entries.length)}</span>
        </div>
        <ul className="-mx-3 flex flex-col">
          {month.entries.map((entry) => (
            <StoryEntry key={entry.id} entry={entry} />
          ))}
        </ul>
      </section>
    </li>
  )
}

/** The user's entries as a timeline of Manila months, newest first, loaded a page at a time. */
export function StoryTimeline() {
  const entries = api.entry.findManyEntriesPages.useInfiniteQuery({})
  const list = entries.data?.pages.flatMap((page) => page.entries)

  if (list === undefined) {
    return entries.isError ? (
      <div role="alert" className="flex flex-col items-center gap-3 py-12">
        <p className={typography.body}>
          {STORY_PAGE.loadError} {entries.error.message}
        </p>
        <button type="button" onClick={() => void entries.refetch()} className={BUTTON}>
          {STORY_PAGE.retryLabel}
        </button>
      </div>
    ) : (
      <output className={`${typography.body} py-12 text-center`}>{STORY_PAGE.loading}</output>
    )
  }

  if (list.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-12">
        <p className={typography.body}>{STORY_PAGE.empty}</p>
        <Link href={NEW_ENTRY_HREF} className={BUTTON}>
          {STORY_PAGE.emptyCta}
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <p className="text-[15px] leading-none font-medium text-neutral-600">{STORY_PAGE.intro}</p>

      <div className="relative">
        <span
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-[19px] w-0.5 bg-neutral-200"
        />
        <ol className="relative flex flex-col gap-5 md:gap-6">
          {groupByMonth(list).map((month) => (
            <MonthChapter key={month.key} month={month} />
          ))}
        </ol>
      </div>

      {entries.hasNextPage && (
        <div className="flex flex-col items-center gap-2">
          {entries.isFetchNextPageError && (
            <p role="alert" className={typography.bodySmall}>
              {STORY_PAGE.loadMoreError}
            </p>
          )}
          <button
            type="button"
            disabled={entries.isFetchingNextPage}
            onClick={() => void entries.fetchNextPage()}
            className={BUTTON}
          >
            {entries.isFetchingNextPage ? STORY_PAGE.loadingMoreLabel : STORY_PAGE.loadMoreLabel}
          </button>
        </div>
      )}
    </div>
  )
}
