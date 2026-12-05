'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/src/lib/api'
import { JOURNAL_PAGE, SEARCH_PLACEHOLDER } from '@/src/lib/constants'
import { typography } from '@/src/lib/typography'
import { useDebouncedValue } from '@/src/lib/use-debounced-value'
import { Icon } from './Icon'
import { StreakBadge } from './StreakBadge'
import { EntryCard, FilterChip } from './ui'

const SEARCH_DEBOUNCE_MS = 300

const BUTTON = `rounded-xl border border-neutral-200 bg-surface px-5 py-3 text-neutral-900 hover:border-neutral-400 hover:text-neutral-900 disabled:opacity-60 ${typography.label}`

/** Journal header, tag filters, search and the signed-in user's entries, newest first. */
export function JournalFeed() {
  const [query, setQuery] = useState('')
  const [selectedTagId, setSelectedTagId] = useState<string>()
  const searchText = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS)

  const tagList = api.tag.list.useQuery()
  const tags = tagList.data?.tags.filter((tag) => tag.entryCount > 0) ?? []
  // A tag deleted elsewhere drops out of the list, and the filter falls back to "All"
  const tagId = tags.some((tag) => tag.id === selectedTagId) ? selectedTagId : undefined

  const entries = api.entry.findManyEntriesPages.useInfiniteQuery(
    { searchText: searchText || undefined, tagId },
    // Keep showing the current entries while a new search or filter loads
    { placeholderData: keepPreviousData },
  )
  const list = entries.data?.pages.flatMap((page) => page.entries)
  const isFiltered = Boolean(searchText) || tagId !== undefined

  return (
    <>
      <header className="flex items-center justify-between gap-4 md:items-end">
        <h1 className={typography.pageTitle}>Journal</h1>

        <div className="lg:hidden">
          <StreakBadge compact />
        </div>

        <label className="hidden h-[42px] w-[280px] items-center gap-2 rounded-[11px] border border-neutral-200 bg-surface px-3.5 text-neutral-400 focus-within:border-neutral-400 lg:flex">
          <Icon name="search" size={15} />
          <span className="sr-only">{SEARCH_PLACEHOLDER}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={SEARCH_PLACEHOLDER}
            className="w-full bg-transparent text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400"
          />
        </label>
      </header>

      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0 lg:gap-2.5">
        <FilterChip
          label={JOURNAL_PAGE.allFilterLabel}
          active={tagId === undefined}
          onClick={() => setSelectedTagId(undefined)}
        />
        {tags.map((tag) => (
          <FilterChip
            key={tag.id}
            label={tag.name}
            active={tag.id === tagId}
            onClick={() => setSelectedTagId(tag.id)}
          />
        ))}
      </div>

      {list === undefined ? (
        entries.isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-12">
            <p className={typography.body}>
              {JOURNAL_PAGE.loadError} {entries.error.message}
            </p>
            <button type="button" onClick={() => void entries.refetch()} className={BUTTON}>
              {JOURNAL_PAGE.retryLabel}
            </button>
          </div>
        ) : (
          <output className={`${typography.body} py-12 text-center`}>{JOURNAL_PAGE.loading}</output>
        )
      ) : list.length === 0 ? (
        <p className={`${typography.body} py-12 text-center`}>
          {isFiltered ? JOURNAL_PAGE.noResults : JOURNAL_PAGE.empty}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:gap-5 xl:grid-cols-3">
            {list.map((entry) => (
              <EntryCard key={entry.id} entry={entry} href={`/journal/${entry.id}`} />
            ))}
          </div>

          {entries.hasNextPage && !entries.isPlaceholderData && (
            <div className="flex flex-col items-center gap-2">
              {entries.isFetchNextPageError && (
                <p role="alert" className={typography.bodySmall}>
                  {JOURNAL_PAGE.loadMoreError}
                </p>
              )}
              <button
                type="button"
                disabled={entries.isFetchingNextPage}
                onClick={() => void entries.fetchNextPage()}
                className={BUTTON}
              >
                {entries.isFetchingNextPage
                  ? JOURNAL_PAGE.loadingMoreLabel
                  : JOURNAL_PAGE.loadMoreLabel}
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}
