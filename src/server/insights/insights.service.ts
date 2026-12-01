import type { Prisma, PrismaClient } from '@/src/generated/prisma/client'
import prisma from '@/src/lib/prisma'
import {
  addCalendarDays,
  calendarDateToDbDate,
  dbDateToCalendarDate,
  toCalendarDate,
} from '@/src/lib/timezone'
import {
  INSIGHTS_HEADLINE_AGENT_ID,
  WEEKDAYS,
  buildInsightsHeadlinePrompt,
  insightsHeadlineModelSchema,
  normalizeInsightsHeadline,
  type InsightsHeadlineStats,
} from '@/src/mastra/agents/insights-headline-agent'
import { isAiRateLimited, type TripwireInfo } from '@/src/mastra/guardrails/AiUsageProcessor'
import { createUserRequestContext } from '@/src/mastra/guardrails/requestContext'
import { isUniqueViolation } from '@/src/server/api/errors'
import type { Mood } from '@/src/server/entry/schemas'
import {
  HEADLINE_MIN_ANALYZED_ENTRIES,
  INSIGHTS_DEFAULT_RANGE_DAYS,
  INSIGHTS_TOP_TAGS_LIMIT,
  type Insights,
  type InsightsHeadline,
  type InsightsQueryOutput,
  type InsightsTagCount,
} from '@/src/server/insights/schemas'
import { StatsService } from '@/src/server/stats/stats.service'

export type HeadlineAgentResult = { object?: unknown; tripwire?: TripwireInfo }

/** Runs the headline agent for one prompt on behalf of `userId`. Injected in tests. */
export type HeadlineAgentCall = (prompt: string, userId: string) => Promise<HeadlineAgentResult>

// Imported lazily so loading this service (e.g. in tests) doesn't build the Mastra instance.
const callInsightsHeadlineAgent: HeadlineAgentCall = async (prompt, userId) => {
  const { mastra } = await import('@/src/mastra')
  const result = await mastra.getAgentById(INSIGHTS_HEADLINE_AGENT_ID).generate(prompt, {
    requestContext: createUserRequestContext(userId),
    structuredOutput: { schema: insightsHeadlineModelSchema },
  })
  return { object: result.object, tripwire: result.tripwire }
}

/**
 * `InsightHeadline.headline` while a request is generating that day's headline. A real headline is
 * never empty (`normalizeInsightsHeadline` rejects it), so this can't clash with one.
 */
const HEADLINE_PENDING = ''

/** A claim older than this is treated as abandoned (the request died mid-call) and taken over. */
const HEADLINE_CLAIM_TTL_MS = 2 * 60 * 1000

type DateRange = { entryStartDate: string; entryEndDate: string }

/**
 * Fills in a missing end of the range with a 30-day window anchored on the end that was given,
 * or ending today (Manila) when neither was.
 */
export function resolveInsightsRange(
  { entryStartDate, entryEndDate }: InsightsQueryOutput,
  today: string,
): DateRange {
  const span = INSIGHTS_DEFAULT_RANGE_DAYS - 1
  const end = entryEndDate ?? (entryStartDate ? addCalendarDays(entryStartDate, span) : today)
  return { entryStartDate: entryStartDate ?? addCalendarDays(end, -span), entryEndDate: end }
}

/** Aggregated insights over a user's live entries, plus the daily AI headline. */
export class InsightsService {
  constructor(
    private readonly userId: string,
    private readonly db: PrismaClient = prisma,
    private readonly callAgent: HeadlineAgentCall = callInsightsHeadlineAgent,
  ) {}

  async getInsights(input: InsightsQueryOutput): Promise<Insights> {
    const range = resolveInsightsRange(input, toCalendarDate(new Date()))
    const where = this.entriesIn(range)

    const [moodGroups, topTags, stats] = await Promise.all([
      this.db.entry.groupBy({ by: ['mood'], where, _count: { _all: true } }),
      this.findTopTags(where),
      new StatsService(this.userId, this.db).getStats(),
    ])

    let entryCount = 0
    let unanalyzedCount = 0
    const moodMix: Insights['moodMix'] = []
    for (const group of moodGroups) {
      const count = group._count._all
      entryCount += count
      if (group.mood === null) unanalyzedCount += count
      else moodMix.push({ mood: group.mood, count })
    }
    moodMix.sort((a, b) => b.count - a.count || a.mood.localeCompare(b.mood))

    return {
      ...range,
      moodMix,
      unanalyzedCount,
      topTags,
      entryCount,
      currentStreak: stats.currentStreak,
    }
  }

  /**
   * One short AI observation about the last 30 days, stored per user per Manila day so page views
   * don't each make an AI call. Returns `headline: null`, and stores nothing, when there are too
   * few analyzed entries, when the user is rate-limited or when generation fails. Never throws.
   *
   * A request claims the day's row before calling the agent, so concurrent requests (two tabs, a
   * refetch) make one AI call between them: the others get `null` until the headline is stored.
   */
  async getHeadline(): Promise<InsightsHeadline> {
    const generatedFor = toCalendarDate(new Date())
    const day = calendarDateToDbDate(generatedFor)
    const empty = { headline: null, generatedFor }

    let claimed = false
    try {
      const row = await this.db.insightHeadline.findUnique({
        where: { userId: this.userId },
        select: { generatedFor: true, headline: true, updatedAt: true },
      })
      if (row && dbDateToCalendarDate(row.generatedFor) === generatedFor) {
        if (row.headline !== HEADLINE_PENDING) return { headline: row.headline, generatedFor }
        if (Date.now() - row.updatedAt.getTime() < HEADLINE_CLAIM_TTL_MS) return empty
        // Otherwise the request that claimed it died mid-call: take the claim over
      }

      const stats = await this.getHeadlineStats(generatedFor)
      if (!stats) return empty

      claimed = await this.claimHeadline(row, day)
      if (!claimed) return empty

      const result = await this.callAgent(buildInsightsHeadlinePrompt(stats), this.userId)
      if (isAiRateLimited(result.tripwire)) {
        await this.releaseHeadlineClaim()
        return empty
      }
      if (result.tripwire) throw new Error('Insights headline tripwire', { cause: result.tripwire })

      const headline = normalizeInsightsHeadline(result.object)
      if (!headline) throw new Error('Insights headline agent returned unusable output.')

      await this.db.insightHeadline.updateMany({
        where: { userId: this.userId, generatedFor: day, headline: HEADLINE_PENDING },
        data: { headline },
      })
      return { headline, generatedFor }
    } catch (error) {
      console.error(error)
      if (claimed) await this.releaseHeadlineClaim().catch(() => {})
      return empty
    }
  }

  /**
   * Marks the user's row as generating `day`'s headline. True if this request won the claim.
   * With no row, a concurrent insert fails on the primary key. With a row, the write only matches
   * if `updatedAt` is unchanged since it was read, and Postgres re-checks that after a concurrent
   * update commits, so only one request can claim it.
   */
  private async claimHeadline(row: { updatedAt: Date } | null, day: Date): Promise<boolean> {
    if (!row) {
      try {
        await this.db.insightHeadline.create({
          data: { userId: this.userId, generatedFor: day, headline: HEADLINE_PENDING },
        })
        return true
      } catch (error) {
        if (isUniqueViolation(error)) return false
        throw error
      }
    }

    const { count } = await this.db.insightHeadline.updateMany({
      where: { userId: this.userId, updatedAt: row.updatedAt },
      data: { generatedFor: day, headline: HEADLINE_PENDING },
    })
    return count === 1
  }

  /** Drops an unfinished claim so a later request can try again: failures aren't cached. */
  private async releaseHeadlineClaim() {
    await this.db.insightHeadline.deleteMany({
      where: { userId: this.userId, headline: HEADLINE_PENDING },
    })
  }

  /** Stats for the 30 days ending `today`, or null with too few analyzed entries for a headline. */
  private async getHeadlineStats(today: string): Promise<InsightsHeadlineStats | null> {
    const where = this.entriesIn(resolveInsightsRange({}, today))

    const dayGroups = await this.db.entry.groupBy({
      by: ['entryDate', 'mood'],
      where,
      _count: { _all: true },
    })

    let entryCount = 0
    let analyzedCount = 0
    const moods: InsightsHeadlineStats['moods'] = {}
    const moodsByWeekday: InsightsHeadlineStats['moodsByWeekday'] = {}
    for (const group of dayGroups) {
      const count = group._count._all
      entryCount += count
      if (group.mood === null) continue

      analyzedCount += count
      // A `DATE` is stored as UTC midnight, so its UTC weekday is the calendar day's weekday
      const weekday = WEEKDAYS[group.entryDate.getUTCDay()]
      moods[group.mood] = (moods[group.mood] ?? 0) + count
      const byMood = (moodsByWeekday[weekday] ??= {})
      byMood[group.mood] = (byMood[group.mood] ?? 0) + count
    }
    if (analyzedCount < HEADLINE_MIN_ANALYZED_ENTRIES) return null

    const tags = await this.findTopTags(where)
    const links = await this.db.entryTag.findMany({
      where: { tagId: { in: tags.map((tag) => tag.id) }, entry: { ...where, mood: { not: null } } },
      select: { tagId: true, entry: { select: { mood: true } } },
    })
    const tagMoods = new Map<string, Partial<Record<Mood, number>>>()
    for (const { tagId, entry } of links) {
      if (!entry.mood) continue
      const byMood = tagMoods.get(tagId) ?? {}
      byMood[entry.mood] = (byMood[entry.mood] ?? 0) + 1
      tagMoods.set(tagId, byMood)
    }

    return {
      days: INSIGHTS_DEFAULT_RANGE_DAYS,
      entryCount,
      analyzedCount,
      moods,
      moodsByWeekday,
      topTags: tags.map(({ id, name, count }) => ({ name, count, moods: tagMoods.get(id) ?? {} })),
    }
  }

  /** The tags on the most entries matching `where`, most used first. */
  private async findTopTags(where: Prisma.EntryWhereInput): Promise<InsightsTagCount[]> {
    const groups = await this.db.entryTag.groupBy({
      by: ['tagId'],
      where: { entry: where },
      _count: { tagId: true },
      orderBy: [{ _count: { tagId: 'desc' } }, { tagId: 'asc' }],
      take: INSIGHTS_TOP_TAGS_LIMIT,
    })
    if (groups.length === 0) return []

    const tags = await this.db.tag.findMany({
      where: { userId: this.userId, id: { in: groups.map((group) => group.tagId) } },
      select: { id: true, name: true },
    })
    const names = new Map(tags.map((tag) => [tag.id, tag.name]))

    return groups.flatMap((group) => {
      const name = names.get(group.tagId)
      return name === undefined ? [] : [{ id: group.tagId, name, count: group._count.tagId }]
    })
  }

  private entriesIn({ entryStartDate, entryEndDate }: DateRange): Prisma.EntryWhereInput {
    return {
      userId: this.userId,
      deletedAt: null,
      entryDate: {
        gte: calendarDateToDbDate(entryStartDate),
        lte: calendarDateToDbDate(entryEndDate),
      },
    }
  }
}
