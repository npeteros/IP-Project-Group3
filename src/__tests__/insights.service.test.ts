// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/src/lib/prisma', () => ({ default: {} }))
vi.mock('@/src/mastra/observability', () => ({ logger: {} }))

import type { PrismaClient } from '@/src/generated/prisma/client'
import { AI_USAGE_PROCESSOR_ID } from '@/src/mastra/guardrails/AiUsageProcessor'
import {
  InsightsService,
  resolveInsightsRange,
  type HeadlineAgentCall,
} from '@/src/server/insights/insights.service'

const USER_ID = '3f2b1c4e-8a9d-4e7f-9b1a-2c3d4e5f6a7b'
const WORK = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const HOME = '16fd2706-8baf-433b-82eb-8c7fada847da'

// 10:00 on 2026-06-10 (a Wednesday) in Manila (UTC+8)
const NOW = '2026-06-10T02:00:00.000Z'
const day = (date: string) => new Date(`${date}T00:00:00.000Z`)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(NOW))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

type Group = { mood: string | null; entryDate?: Date; _count: { _all: number } }

function setup({
  moodGroups = [] as Group[],
  dayGroups = [] as Group[],
  tagGroups = [] as { tagId: string; _count: { tagId: number } }[],
  tags = [] as { id: string; name: string }[],
  links = [] as { tagId: string; entry: { mood: string | null } }[],
  streakDays = [] as { entryDate: Date }[],
  cached = null as { generatedFor: Date; headline: string; updatedAt?: Date } | null,
  agent = vi.fn<HeadlineAgentCall>().mockResolvedValue({ object: { headline: 'A pattern.' } }),
} = {}) {
  const db = {
    entry: {
      groupBy: vi.fn(async (args: { by: string[]; where?: unknown }) => {
        if (args.by.length === 2) return dayGroups
        if (args.by[0] === 'mood') return moodGroups
        return streakDays // StatsService
      }),
    },
    entryTag: {
      groupBy: vi.fn().mockResolvedValue(tagGroups),
      findMany: vi.fn().mockResolvedValue(links),
    },
    tag: { findMany: vi.fn().mockResolvedValue(tags) },
    insightHeadline: {
      findUnique: vi
        .fn()
        .mockResolvedValue(cached && { updatedAt: new Date('2026-06-09T00:00:00Z'), ...cached }),
      create: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  }
  const service = new InsightsService(USER_ID, db as unknown as PrismaClient, agent)
  return { db, agent, service }
}

const scope = (start: string, end: string) => ({
  userId: USER_ID,
  deletedAt: null,
  entryDate: { gte: day(start), lte: day(end) },
})

describe('resolveInsightsRange', () => {
  it('defaults to the 30 days ending today', () => {
    expect(resolveInsightsRange({}, '2026-06-10')).toEqual({
      entryStartDate: '2026-05-12',
      entryEndDate: '2026-06-10',
    })
  })

  it('anchors a 30-day window on whichever end is given', () => {
    expect(resolveInsightsRange({ entryEndDate: '2026-03-01' }, '2026-06-10')).toEqual({
      entryStartDate: '2026-01-31',
      entryEndDate: '2026-03-01',
    })
    expect(resolveInsightsRange({ entryStartDate: '2026-02-01' }, '2026-06-10')).toEqual({
      entryStartDate: '2026-02-01',
      entryEndDate: '2026-03-02',
    })
  })
})

describe('InsightsService.getInsights', () => {
  it('scopes every query to the user, live entries and the range', async () => {
    const { db, service } = setup({
      tagGroups: [{ tagId: WORK, _count: { tagId: 2 } }],
      tags: [{ id: WORK, name: 'Work' }],
    })

    const result = await service.getInsights({
      entryStartDate: '2026-06-01',
      entryEndDate: '2026-06-07',
    })

    const where = scope('2026-06-01', '2026-06-07')
    expect(db.entry.groupBy).toHaveBeenCalledWith({
      by: ['mood'],
      where,
      _count: { _all: true },
    })
    expect(db.entryTag.groupBy.mock.calls[0][0]).toMatchObject({
      by: ['tagId'],
      where: { entry: where },
      take: 5,
    })
    expect(db.tag.findMany.mock.calls[0][0].where).toEqual({ userId: USER_ID, id: { in: [WORK] } })
    expect(result).toMatchObject({ entryStartDate: '2026-06-01', entryEndDate: '2026-06-07' })
  })

  it('defaults to the last 30 Manila days', async () => {
    const { db, service } = setup()

    await service.getInsights({})

    expect(db.entry.groupBy.mock.calls[0][0].where).toEqual(scope('2026-05-12', '2026-06-10'))
  })

  it('counts unanalyzed entries separately from the mood mix', async () => {
    const { service } = setup({
      moodGroups: [
        { mood: 'CALM', _count: { _all: 2 } },
        { mood: null, _count: { _all: 3 } },
        { mood: 'STRESSED', _count: { _all: 4 } },
      ],
    })

    await expect(service.getInsights({})).resolves.toMatchObject({
      moodMix: [
        { mood: 'STRESSED', count: 4 },
        { mood: 'CALM', count: 2 },
      ],
      unanalyzedCount: 3,
      entryCount: 9,
    })
  })

  it('returns top tags with names, in count order, skipping a tag deleted mid-request', async () => {
    const { service } = setup({
      tagGroups: [
        { tagId: WORK, _count: { tagId: 5 } },
        { tagId: HOME, _count: { tagId: 2 } },
        { tagId: '00000000-0000-4000-8000-000000000009', _count: { tagId: 1 } },
      ],
      tags: [
        { id: HOME, name: 'Home' },
        { id: WORK, name: 'Work' },
      ],
    })

    const { topTags } = await service.getInsights({})

    expect(topTags).toEqual([
      { id: WORK, name: 'Work', count: 5 },
      { id: HOME, name: 'Home', count: 2 },
    ])
  })

  it('takes the streak from StatsService', async () => {
    const { service } = setup({
      streakDays: [{ entryDate: day('2026-06-10') }, { entryDate: day('2026-06-09') }],
    })

    await expect(service.getInsights({})).resolves.toMatchObject({ currentStreak: 2 })
  })
})

describe('InsightsService.getHeadline', () => {
  const enough: Group[] = [
    { entryDate: day('2026-06-08'), mood: 'STRESSED', _count: { _all: 2 } }, // Monday
    { entryDate: day('2026-06-09'), mood: 'CALM', _count: { _all: 1 } },
    { entryDate: day('2026-06-09'), mood: null, _count: { _all: 4 } },
  ]
  const TODAY = day('2026-06-10')

  it('returns null without an AI call or a claim when fewer than 3 entries are analyzed', async () => {
    const { db, agent, service } = setup({
      dayGroups: [
        { entryDate: day('2026-06-08'), mood: 'CALM', _count: { _all: 2 } },
        { entryDate: day('2026-06-09'), mood: null, _count: { _all: 9 } },
      ],
    })

    await expect(service.getHeadline()).resolves.toEqual({
      headline: null,
      generatedFor: '2026-06-10',
    })
    expect(agent).not.toHaveBeenCalled()
    expect(db.insightHeadline.create).not.toHaveBeenCalled()
    expect(db.insightHeadline.updateMany).not.toHaveBeenCalled()
  })

  it('claims the row, sends only aggregates, then stores the headline for today', async () => {
    const { db, agent, service } = setup({
      dayGroups: enough,
      tagGroups: [{ tagId: WORK, _count: { tagId: 2 } }],
      tags: [{ id: WORK, name: 'Work' }],
      links: [
        { tagId: WORK, entry: { mood: 'STRESSED' } },
        { tagId: WORK, entry: { mood: 'STRESSED' } },
      ],
    })

    await expect(service.getHeadline()).resolves.toEqual({
      headline: 'A pattern.',
      generatedFor: '2026-06-10',
    })

    // The claim is made before the AI call
    expect(db.insightHeadline.create).toHaveBeenCalledWith({
      data: { userId: USER_ID, generatedFor: TODAY, headline: '' },
    })
    expect(db.insightHeadline.create.mock.invocationCallOrder[0]).toBeLessThan(
      agent.mock.invocationCallOrder[0],
    )

    const [prompt, userId] = agent.mock.calls[0]
    expect(userId).toBe(USER_ID)
    const stats = JSON.parse(prompt.replace(/<\/?stats>/g, ''))
    expect(stats).toEqual({
      days: 30,
      entryCount: 7,
      analyzedCount: 3,
      moods: { STRESSED: 2, CALM: 1 },
      moodsByWeekday: { Mon: { STRESSED: 2 }, Tue: { CALM: 1 } },
      topTags: [{ name: 'Work', count: 2, moods: { STRESSED: 2 } }],
    })
    expect(db.entry.groupBy.mock.calls[0][0].where).toEqual(scope('2026-05-12', '2026-06-10'))
    expect(db.insightHeadline.updateMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, generatedFor: TODAY, headline: '' },
      data: { headline: 'A pattern.' },
    })
    expect(db.insightHeadline.deleteMany).not.toHaveBeenCalled()
  })

  it("returns today's stored headline without an AI call", async () => {
    const { db, agent, service } = setup({
      cached: { generatedFor: day('2026-06-10'), headline: 'Stored.' },
    })

    await expect(service.getHeadline()).resolves.toEqual({
      headline: 'Stored.',
      generatedFor: '2026-06-10',
    })
    expect(agent).not.toHaveBeenCalled()
    expect(db.entry.groupBy).not.toHaveBeenCalled()
  })

  it("claims an earlier day's row only if it is unchanged since it was read", async () => {
    const updatedAt = new Date('2026-06-09T03:00:00Z')
    const { db, agent, service } = setup({
      dayGroups: enough,
      cached: { generatedFor: day('2026-06-09'), headline: 'Yesterday.', updatedAt },
    })

    await expect(service.getHeadline()).resolves.toMatchObject({ headline: 'A pattern.' })
    expect(db.insightHeadline.updateMany.mock.calls[0][0]).toEqual({
      where: { userId: USER_ID, updatedAt },
      data: { generatedFor: TODAY, headline: '' },
    })
    expect(agent).toHaveBeenCalledOnce()
  })

  it('returns null without an AI call while another request is generating today', async () => {
    const { db, agent, service } = setup({
      dayGroups: enough,
      // Claimed a minute ago
      cached: { generatedFor: TODAY, headline: '', updatedAt: new Date('2026-06-10T01:59:00Z') },
    })

    await expect(service.getHeadline()).resolves.toEqual({
      headline: null,
      generatedFor: '2026-06-10',
    })
    expect(agent).not.toHaveBeenCalled()
    expect(db.insightHeadline.updateMany).not.toHaveBeenCalled()
  })

  it('takes over a claim abandoned for more than 2 minutes', async () => {
    const updatedAt = new Date('2026-06-10T01:57:00Z')
    const { db, agent, service } = setup({
      dayGroups: enough,
      cached: { generatedFor: TODAY, headline: '', updatedAt },
    })

    await expect(service.getHeadline()).resolves.toMatchObject({ headline: 'A pattern.' })
    expect(db.insightHeadline.updateMany.mock.calls[0][0].where).toEqual({
      userId: USER_ID,
      updatedAt,
    })
    expect(agent).toHaveBeenCalledOnce()
  })

  it('returns null without an AI call when a concurrent request inserts the row first', async () => {
    const { db, agent, service } = setup({ dayGroups: enough })
    db.insightHeadline.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    )

    await expect(service.getHeadline()).resolves.toMatchObject({ headline: null })
    expect(agent).not.toHaveBeenCalled()
    expect(db.insightHeadline.deleteMany).not.toHaveBeenCalled()
  })

  it('returns null without an AI call when a concurrent request updates the row first', async () => {
    const { db, agent, service } = setup({
      dayGroups: enough,
      cached: { generatedFor: day('2026-06-09'), headline: 'Yesterday.' },
    })
    db.insightHeadline.updateMany.mockResolvedValue({ count: 0 })

    await expect(service.getHeadline()).resolves.toMatchObject({ headline: null })
    expect(agent).not.toHaveBeenCalled()
    expect(db.insightHeadline.deleteMany).not.toHaveBeenCalled()
  })

  it.each([
    [
      'rate-limited',
      async () => ({
        tripwire: {
          processorId: AI_USAGE_PROCESSOR_ID,
          metadata: { code: 'TOO_MANY_REQUESTS' },
        },
      }),
    ],
    ['tripped by another processor', async () => ({ tripwire: { processorId: 'other' } })],
    ['given unusable output', async () => ({ object: { headline: '   ' } })],
    ['given an over-long headline', async () => ({ object: { headline: 'x'.repeat(141) } })],
    [
      'failing',
      async () => {
        throw new Error('provider down')
      },
    ],
  ])('returns null and releases its claim when the agent is %s', async (_, impl) => {
    const { db, service } = setup({ dayGroups: enough, agent: vi.fn<HeadlineAgentCall>(impl) })

    await expect(service.getHeadline()).resolves.toEqual({
      headline: null,
      generatedFor: '2026-06-10',
    })
    expect(db.insightHeadline.updateMany).not.toHaveBeenCalled()
    expect(db.insightHeadline.deleteMany).toHaveBeenCalledWith({
      where: { userId: USER_ID, headline: '' },
    })
  })

  it('returns null when the database fails', async () => {
    const { db, service } = setup()
    db.insightHeadline.findUnique.mockRejectedValue(new Error('db down'))

    await expect(service.getHeadline()).resolves.toMatchObject({ headline: null })
  })

  it('still returns null when releasing the claim fails', async () => {
    const { db, service } = setup({
      dayGroups: enough,
      agent: vi.fn<HeadlineAgentCall>().mockRejectedValue(new Error('provider down')),
    })
    db.insightHeadline.deleteMany.mockRejectedValue(new Error('db down'))

    await expect(service.getHeadline()).resolves.toMatchObject({ headline: null })
  })
})
