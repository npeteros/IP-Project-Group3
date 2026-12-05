import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ComingSoon, LineChart } from '@/components/insights'
import { InsightsOverview } from '@/components/InsightsOverview'
import { StoryTimeline, groupByMonth } from '@/components/StoryTimeline'
import type { Entry, EntryList, Insights, InsightsHeadline } from '@/src/lib/api'
import { INSIGHTS_TABS } from '@/src/lib/constants'
import { addCalendarDays, toCalendarDate } from '@/src/lib/timezone'

const fetchMock = vi.fn<typeof fetch>()
vi.stubGlobal('fetch', fetchMock)

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
const serverError = () => json(500, { error: { code: 'INTERNAL_ERROR', message: 'Boom.' } })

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

const INSIGHTS: Insights = {
  entryStartDate: '2026-05-12',
  entryEndDate: '2026-06-10',
  moodMix: [
    { mood: 'STRESSED', count: 4 },
    { mood: 'CALM', count: 2 },
  ],
  unanalyzedCount: 3,
  topTags: [{ id: uuid(50), name: 'Work', count: 5 }],
  entryCount: 9,
  currentStreak: 4,
}

const NO_HEADLINE: InsightsHeadline = { headline: null, generatedFor: '2026-06-10' }

type Routes = {
  insights?: (params: URLSearchParams) => Response | Promise<Response>
  headline?: () => Response | Promise<Response>
  entries?: (params: URLSearchParams) => Response
}

/** Routes requests by path. */
function mockApi({
  insights = () => json(200, INSIGHTS),
  headline = () => json(200, NO_HEADLINE),
  entries = () => json(200, { entries: [], total: 0 } satisfies EntryList),
}: Routes = {}) {
  fetchMock.mockImplementation(async (input) => {
    const url = new URL(String(input), 'http://localhost')
    if (url.pathname === '/api/v1/insights') return insights(url.searchParams)
    if (url.pathname === '/api/v1/insights/headline') return headline()
    if (url.pathname === '/api/v1/entries') return entries(url.searchParams)
    throw new Error(`Unexpected request: ${url.pathname}`)
  })
}

/** Query strings of every request to `path`, in order. */
const requests = (path: string) =>
  fetchMock.mock.calls
    .map(([input]) => new URL(String(input), 'http://localhost'))
    .filter((url) => url.pathname === path)
    .map((url) => Object.fromEntries(url.searchParams))

function renderWithClient(ui: React.ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

afterEach(() => {
  cleanup()
  fetchMock.mockReset()
})

describe('InsightsOverview', () => {
  it('shows the stats, mood mix and top tags for the last 30 days', async () => {
    mockApi()
    renderWithClient(<InsightsOverview />)

    expect(await screen.findByText('Stressed · 4')).toBeTruthy()
    expect(screen.getByText('Calm · 2')).toBeTruthy()
    expect(screen.getByText('3 entries haven’t been analyzed yet.')).toBeTruthy()
    expect(screen.getByText('Work')).toBeTruthy()
    expect(screen.getByText('entries in the last 30 days')).toBeTruthy()
    expect(screen.getByText('9')).toBeTruthy()
    expect(screen.getByText('4')).toBeTruthy()

    const today = toCalendarDate(new Date())
    expect(requests('/api/v1/insights')).toEqual([
      { entryStartDate: addCalendarDays(today, -29), entryEndDate: today },
    ])
  })

  it('refetches for a new range', async () => {
    mockApi()
    renderWithClient(<InsightsOverview />)
    await screen.findByText('Stressed · 4')

    fireEvent.click(screen.getByRole('radio', { name: '7 days' }))

    const today = toCalendarDate(new Date())
    await waitFor(() =>
      expect(requests('/api/v1/insights').at(-1)).toEqual({
        entryStartDate: addCalendarDays(today, -6),
        entryEndDate: today,
      }),
    )
    expect(await screen.findByText('entries in the last 7 days')).toBeTruthy()
  })

  it('shows the headline when there is one', async () => {
    mockApi({
      headline: () =>
        json(200, { ...NO_HEADLINE, headline: 'Work stress shows up most on Mondays.' }),
    })
    renderWithClient(<InsightsOverview />)

    expect(await screen.findByText('Work stress shows up most on Mondays.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Today’s insight' })).toBeTruthy()
  })

  it('shows the stats while the headline is still loading', async () => {
    mockApi({ headline: () => new Promise<Response>(() => {}) })
    renderWithClient(<InsightsOverview />)

    expect(await screen.findByText('Stressed · 4')).toBeTruthy()
    expect(screen.getByText('Looking for a pattern…')).toBeTruthy()
  })

  it.each([
    ['there is no headline', () => json(200, NO_HEADLINE)],
    ['the headline request fails', serverError],
  ])('hides the headline card when %s', async (_, headline) => {
    mockApi({ headline })
    renderWithClient(<InsightsOverview />)

    await screen.findByText('Stressed · 4')
    await waitFor(() => expect(screen.queryByText('Looking for a pattern…')).toBeNull())
    expect(screen.queryByRole('heading', { name: 'Today’s insight' })).toBeNull()
  })

  it('says when no entries have been analyzed yet', async () => {
    mockApi({
      insights: () => json(200, { ...INSIGHTS, moodMix: [], unanalyzedCount: 1, entryCount: 1 }),
    })
    renderWithClient(<InsightsOverview />)

    expect(
      await screen.findByText('No moods yet. Moods appear here once your entries are analyzed.'),
    ).toBeTruthy()
    expect(screen.getByText('1 entry hasn’t been analyzed yet.')).toBeTruthy()
  })

  it('shows an empty state with no entries in the range', async () => {
    mockApi({
      insights: () =>
        json(200, {
          ...INSIGHTS,
          moodMix: [],
          unanalyzedCount: 0,
          topTags: [],
          entryCount: 0,
          currentStreak: 0,
        }),
    })
    renderWithClient(<InsightsOverview />)

    expect(await screen.findByText('No entries in the last 30 days.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Write an entry' }).getAttribute('href')).toBe(
      '/journal/new',
    )
    expect(screen.queryByRole('heading', { name: 'Mood mix' })).toBeNull()
  })

  it('offers a retry when the insights fail to load', async () => {
    let fail = true
    mockApi({ insights: () => (fail ? serverError() : json(200, INSIGHTS)) })
    renderWithClient(<InsightsOverview />)

    expect(await screen.findByRole('alert')).toBeTruthy()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Stressed · 4')).toBeTruthy()
  })
})

describe('groupByMonth', () => {
  it('groups entries by the month of their entryDate, keeping newest-first order', () => {
    const months = groupByMonth([
      makeEntry(1, { entryDate: '2026-08-02' }),
      makeEntry(2, { entryDate: '2026-08-01' }),
      makeEntry(3, { entryDate: '2026-07-31' }),
      makeEntry(4, { entryDate: '2025-12-31' }),
    ])

    expect(months.map((m) => [m.label, m.entries.map((e) => e.id)])).toEqual([
      ['August 2026', [uuid(1), uuid(2)]],
      ['July 2026', [uuid(3)]],
      ['December 2025', [uuid(4)]],
    ])
  })
})

describe('StoryTimeline', () => {
  it('shows entries grouped by month with their mood and summary', async () => {
    mockApi({
      entries: () =>
        json(200, {
          entries: [
            makeEntry(1, {
              title: 'Deadline',
              entryDate: '2026-08-02',
              mood: 'STRESSED',
              summary: 'I worked late on the launch.',
            }),
            makeEntry(2, { title: null, entryDate: '2026-07-30', body: 'A quiet day.' }),
          ],
          total: 2,
        } satisfies EntryList),
    })
    renderWithClient(<StoryTimeline />)

    const heading = await screen.findByRole('heading', { name: 'August 2026' })
    const august = within(heading.closest('section') as HTMLElement)
    expect(august.getByText('Deadline')).toBeTruthy()
    expect(august.getByText('Stressed')).toBeTruthy()
    expect(august.getByText('I worked late on the launch.')).toBeTruthy()
    expect(august.getByRole('link').getAttribute('href')).toBe(`/journal/${uuid(1)}`)

    const july = within(
      screen.getByRole('heading', { name: 'July 2026' }).closest('section') as HTMLElement,
    )
    // No summary yet: falls back to the body
    expect(july.getByText('A quiet day.')).toBeTruthy()
    expect(july.getByText('Untitled')).toBeTruthy()
  })

  it('loads more entries a page at a time', async () => {
    mockApi({
      entries: (params) =>
        params.get('skip') === '0'
          ? json(200, { entries: [makeEntry(1, { entryDate: '2026-08-02' })], total: 2 })
          : json(200, { entries: [makeEntry(2, { entryDate: '2026-06-01' })], total: 2 }),
    })
    renderWithClient(<StoryTimeline />)

    await screen.findByRole('heading', { name: 'August 2026' })
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }))

    expect(await screen.findByRole('heading', { name: 'June 2026' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  })

  it('shows an empty state for a user with no entries', async () => {
    mockApi()
    renderWithClient(<StoryTimeline />)

    expect(await screen.findByText('Your story starts with your first entry.')).toBeTruthy()
  })
})

describe('Insights sections out of scope for this release', () => {
  it('are left out of the tabs', () => {
    expect(INSIGHTS_TABS.map((tab) => tab.href)).toEqual(['/insights', '/insights/story'])
  })

  it('show "Coming soon" when opened directly', () => {
    render(<ComingSoon />)
    expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeTruthy()
  })
})

describe('LineChart', () => {
  const points = [
    { label: 'Mon', score: 0 },
    { label: 'Tue', score: 50 },
    { label: 'Wed', score: 100 },
  ]

  it('labels the chart for screen readers', () => {
    render(<LineChart id="t" label="Mood this week" points={points} color="sage" />)
    expect(screen.getByLabelText('Mood this week')).toBeTruthy()
  })

  it('draws one dot per point, spread across the width', () => {
    const { container } = render(
      <LineChart id="t" label="Mood" points={points} color="sage" dots />,
    )
    const dots = [
      ...container.querySelectorAll<HTMLElement>('span[aria-hidden="true"].rounded-full'),
    ]
    expect(dots).toHaveLength(3)
    const lefts = dots.map((dot) => Number.parseFloat(dot.style.left))
    expect(lefts[0]).toBeLessThan(lefts[1])
    expect(lefts[1]).toBeLessThan(lefts[2])
    // A higher score sits higher on the chart.
    const tops = dots.map((dot) => Number.parseFloat(dot.style.top))
    expect(tops[2]).toBeLessThan(tops[1])
    expect(tops[1]).toBeLessThan(tops[0])
  })
})
