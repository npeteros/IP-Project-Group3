import { defineInfiniteQuery, defineMutation, defineQuery, request } from '@/src/lib/api/client'
import type {
  Entry,
  EntryAnalysis,
  EntryCreateInput,
  EntryIdInput,
  EntryList,
  EntryListQueryInput,
  EntryUpdateInput,
} from '@/src/server/entry/schemas'

const ENTRIES = '/api/v1/entries'

/** Entries per "Load more" page. Matches the list endpoint's default `take`. */
export const ENTRY_PAGE_SIZE = 20

export type EntryPagesInput = Omit<EntryListQueryInput, 'skip' | 'take'>

// Writing an entry can create tags and changes each tag's entry count, so entry writes also
// invalidate the tag list.
export const entry = {
  findManyEntries: defineQuery(['entry', 'findManyEntries'], (input: EntryListQueryInput, signal) =>
    request<EntryList>(ENTRIES, { query: input, signal }),
  ),
  // Pages of the list for "Load more". Each page's `skip` is the number of entries loaded so far,
  // and `total` says when there are no more.
  findManyEntriesPages: defineInfiniteQuery(['entry', 'findManyEntriesPages'], {
    fetcher: (input: EntryPagesInput, skip: number, signal) =>
      request<EntryList>(ENTRIES, { query: { ...input, skip, take: ENTRY_PAGE_SIZE }, signal }),
    initialPageParam: 0,
    getNextPageParam: (lastPage: EntryList, allPages: EntryList[]) => {
      const loaded = allPages.reduce((count, page) => count + page.entries.length, 0)
      return loaded < lastPage.total && lastPage.entries.length > 0 ? loaded : undefined
    },
  }),
  findOneEntry: defineQuery(['entry', 'findOneEntry'], ({ id }: EntryIdInput, signal) =>
    request<Entry>(`${ENTRIES}/${id}`, { signal }),
  ),
  create: defineMutation(
    (input: EntryCreateInput) => request<Entry>(ENTRIES, { method: 'POST', body: input }),
    { invalidates: [['entry'], ['insights', 'get'], ['stats'], ['tag']] },
  ),
  update: defineMutation(
    ({ id, ...input }: EntryIdInput & EntryUpdateInput) =>
      request<Entry>(`${ENTRIES}/${id}`, { method: 'PATCH', body: input }),
    { invalidates: [['entry'], ['insights', 'get'], ['stats'], ['tag']] },
  ),
  delete: defineMutation(
    ({ id }: EntryIdInput) => request<void>(`${ENTRIES}/${id}`, { method: 'DELETE' }),
    { invalidates: [['entry'], ['insights', 'get'], ['stats'], ['tag']] },
  ),
  // Runs the analysis agent on a saved entry. Saves the entry's mood and summary; suggested tags
  // are only returned. Moods feed the stats and insights, so those are invalidated too.
  analyze: defineMutation(
    ({ id }: EntryIdInput) =>
      request<EntryAnalysis>(`${ENTRIES}/${id}/analysis`, { method: 'POST' }),
    { invalidates: [['entry'], ['insights', 'get'], ['stats']] },
  ),
}
