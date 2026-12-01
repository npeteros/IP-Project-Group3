import { z } from 'zod'
import { EntryListDateRangeSchema, MoodSchema } from '@/src/server/entry/schemas'

// Shared by the API routes, the client hooks and the OpenAPI spec.
// Keep this file free of server-only imports (Prisma, `next/headers`, `auth`).

/** Days covered when the client sends no range: today and the 29 days before it (Manila). */
export const INSIGHTS_DEFAULT_RANGE_DAYS = 30
/** The longest range `GET /api/v1/insights` accepts, inclusive of both ends. */
export const INSIGHTS_MAX_RANGE_DAYS = 366
export const INSIGHTS_TOP_TAGS_LIMIT = 5
/** Analyzed entries needed in the last 30 days before a headline is generated. */
export const HEADLINE_MIN_ANALYZED_ENTRIES = 3
export const HEADLINE_MAX_LENGTH = 140

const DAY_MS = 24 * 60 * 60 * 1000

/** Number of calendar days from `start` to `end`, counting both. */
export function countRangeDays(start: string, end: string) {
  return (Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS + 1
}

// --- Requests ---------------------------------------------------------------

/**
 * `GET /api/v1/insights` query string. Either date may be left out: the service fills in the last
 * 30 Manila days, ending today.
 */
export const InsightsQuerySchema = EntryListDateRangeSchema.refine(
  ({ entryStartDate, entryEndDate }) =>
    !entryStartDate ||
    !entryEndDate ||
    countRangeDays(entryStartDate, entryEndDate) <= INSIGHTS_MAX_RANGE_DAYS,
  {
    message: `The range can be at most ${INSIGHTS_MAX_RANGE_DAYS} days.`,
    path: ['entryStartDate'],
  },
)

export type InsightsQueryInput = z.input<typeof InsightsQuerySchema>
export type InsightsQueryOutput = z.infer<typeof InsightsQuerySchema>

// --- Responses --------------------------------------------------------------

export const InsightsMoodCountSchema = z.object({
  mood: MoodSchema,
  count: z.number().int().min(1),
})

export const InsightsTagCountSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  count: z.number().int().min(1),
})

export const InsightsSchema = z
  .object({
    entryStartDate: z.iso.date().meta({ description: 'First day of the range (`YYYY-MM-DD`).' }),
    entryEndDate: z.iso.date().meta({ description: 'Last day of the range (`YYYY-MM-DD`).' }),
    moodMix: z.array(InsightsMoodCountSchema).meta({
      description: 'Analyzed live entries in the range per mood, most common first.',
    }),
    unanalyzedCount: z.number().int().min(0).meta({
      description: 'Live entries in the range that have no mood yet.',
    }),
    topTags: z
      .array(InsightsTagCountSchema)
      .max(INSIGHTS_TOP_TAGS_LIMIT)
      .meta({
        description: `The ${INSIGHTS_TOP_TAGS_LIMIT} tags on the most live entries in the range, most used first.`,
      }),
    entryCount: z.number().int().min(0).meta({ description: 'Live entries in the range.' }),
    currentStreak: z.number().int().min(0).meta({
      description: 'The current writing streak, as in `GET /stats`. Not limited to the range.',
    }),
  })
  .meta({ id: 'Insights' })

export const InsightsHeadlineSchema = z
  .object({
    headline: z.string().max(HEADLINE_MAX_LENGTH).nullable().meta({
      description:
        'One short AI observation about the last 30 days of moods and tags, or null when there is not enough data or it could not be generated.',
    }),
    generatedFor: z.iso.date().meta({
      description: 'The Manila day (`YYYY-MM-DD`) the headline is for.',
    }),
  })
  .meta({ id: 'InsightsHeadline' })

export type InsightsMoodCount = z.infer<typeof InsightsMoodCountSchema>
export type InsightsTagCount = z.infer<typeof InsightsTagCountSchema>
export type Insights = z.infer<typeof InsightsSchema>
export type InsightsHeadline = z.infer<typeof InsightsHeadlineSchema>
