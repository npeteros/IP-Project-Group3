import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { JournalFeed } from '@/components/JournalFeed'
import type { Entry, EntryList, Tag } from '@/src/lib/api'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const WORK = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const UNUSED = '16fd2706-8baf-433b-82eb-8c7fada847da'

const TAGS: Tag[] = [
  { id: WORK, name: 'Work', entryCount: 1 },
  { id: UNUSED, name: 'Unused', entryCount: 0 },
]

function makeEntry(n: number, overrides: Partial<Entry> = {}): Entry {
  return {
    id: uuid(n),
    title: `Entry ${n}`,
    body: `Body ${n}`,
    mood: null,
    summary: null,
    frameworkId: null,
    writtenAt: '2025-08-24T00:14:00.000Z',
    entryDate: '2025-08-24',
    createdAt: '2025-08-24T00:14:00.000Z',
    updatedAt: '2025-08-24T00:14:00.000Z',
    tags: [],
    ...overrides,
  }
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const list = (entries: Entry[], total = entries.length) =>
  json(200, { entries, total } satisfies EntryList)

/** Routes requests by path. `entries` gets the list query string. */
function mockApi(entries: (params: URLSearchParams) => Response) {
  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input), 'http://localhost')
    if (url.pathname === '/api/v1/entries') return entries(url.searchParams)
    if (url.pathname === '/api/v1/tags') return json(200, { tags: TAGS })
    if (url.pathname === '/api/v1/stats')
      return json(200, { currentStreak: 4, lastEntryDate: null })
    throw new Error(`Unexpected request: ${url.pathname}`)
  })
}

/** Query strings of every entry list request, in order. */
const entryRequests = () =>
  fetchMock.mock.calls
    .map(([input]) => new URL(String(input), 'http://localhost'))
    .filter((url) => url.pathname === '/api/v1/entries')
    .map((url) => Object.fromEntries(url.searchParams))

function renderFeed() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <JournalFeed />
    </QueryClientProvider>,
  )
}

const titles = () => screen.queryAllByRole('heading', { level: 3 }).map((h) => h.textContent)

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
})

describe('JournalFeed', () => {
  it('shows the first page of entries in the order the API returns them', async () => {
    mockApi(() =>
      list([
        makeEntry(1, { title: 'Deadline stress', tags: [{ id: WORK, name: 'Work' }] }),
        makeEntry(2, { title: null, entryDate: '2025-08-23' }),
      ]),
    )
    renderFeed()

    expect(await screen.findByText('Deadline stress')).toBeTruthy()
    expect(titles()).toEqual(['Deadline stress', 'Untitled'])

    const card = screen.getByRole('link', { name: /Deadline stress/ })
    expect(card.getAttribute('href')).toBe(`/journal/${uuid(1)}`)
    expect(within(card).getByText('Sun, Aug 24, 2025')).toBeTruthy()
    expect(within(card).getByText('Work')).toBeTruthy()
    expect(screen.getByText('Sat, Aug 23, 2025')).toBeTruthy()

    expect(entryRequests()).toEqual([{ skip: '0', take: '20' }])
  })

  it('loads more entries until it has them all', async () => {
    const all = Array.from({ length: 25 }, (_, i) => makeEntry(i + 1))
    mockApi((params) => {
      const skip = Number(params.get('skip'))
      return list(all.slice(skip, skip + Number(params.get('take'))), all.length)
    })
    renderFeed()

    // Text queries rather than role queries: role queries are slow on a page of 25 cards
    const cardTitles = () => screen.getAllByText(/^Entry \d+$/)
    await screen.findByText('Entry 20')
    expect(cardTitles()).toHaveLength(20)

    fireEvent.click(screen.getByText('Load more'))

    await screen.findByText('Entry 25')
    expect(cardTitles()).toHaveLength(25)
    expect(entryRequests().at(-1)).toEqual({ skip: '20', take: '20' })
    expect(screen.queryByText('Load more')).toBeNull()
  })

  it('hides "Load more" when everything fits on one page', async () => {
    mockApi(() => list([makeEntry(1)]))
    renderFeed()

    await screen.findByText('Entry 1')
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  })

  it('filters by tag chips loaded from the API, with "All" first', async () => {
    mockApi(() => list([makeEntry(1)]))
    renderFeed()

    const work = await screen.findByRole('button', { name: 'Work' })
    const chips = screen.getAllByRole('button').map((b) => b.textContent)
    expect(chips).toEqual(['All', 'Work']) // tags with no entries aren't offered
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(work)
    await waitFor(() =>
      expect(entryRequests().at(-1)).toEqual({ skip: '0', take: '20', tagId: WORK }),
    )
    expect(work.getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(work.getAttribute('aria-pressed')).toBe('false')
    // Back to the unfiltered list, which is already cached
    expect(await screen.findByText('Entry 1')).toBeTruthy()
  })

  it('debounces search and combines it with the tag filter', async () => {
    mockApi(() => list([makeEntry(1)]))
    renderFeed()

    fireEvent.click(await screen.findByRole('button', { name: 'Work' }))
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: 'g' } })
    fireEvent.change(search, { target: { value: 'ga' } })
    fireEvent.change(search, { target: { value: ' garden ' } })

    await waitFor(() =>
      expect(entryRequests().at(-1)).toEqual({
        skip: '0',
        take: '20',
        tagId: WORK,
        searchText: 'garden',
      }),
    )
    const searches = entryRequests().flatMap((query) => query.searchText ?? [])
    expect(searches).toEqual(['garden'])
  })

  it('says the journal is empty when there are no entries at all', async () => {
    mockApi(() => list([]))
    renderFeed()

    expect(screen.getByText('Loading entries…')).toBeTruthy()
    expect(await screen.findByText('No entries yet.')).toBeTruthy()
  })

  it('says nothing matches when a search has no results', async () => {
    mockApi((params) => (params.has('searchText') ? list([]) : list([makeEntry(1)])))
    renderFeed()

    await screen.findByText('Entry 1')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing' } })

    expect(await screen.findByText('No entries match.')).toBeTruthy()
    expect(screen.queryByText('No entries yet.')).toBeNull()
  })

  it('offers a retry when the entries fail to load', async () => {
    let fail = true
    mockApi(() =>
      fail
        ? json(500, { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } })
        : list([makeEntry(1)]),
    )
    renderFeed()

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Couldn’t load your entries.')

    fail = false
    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Entry 1')).toBeTruthy()
  })
})
