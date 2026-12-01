import type { ZodOpenApiPathsObject } from 'zod-openapi'
import { errorResponses } from '@/src/server/api/openapi-shared'
import {
  HEADLINE_MIN_ANALYZED_ENTRIES,
  InsightsHeadlineSchema,
  InsightsQuerySchema,
  InsightsSchema,
} from '@/src/server/insights/schemas'

export const insightsPaths: ZodOpenApiPathsObject = {
  '/insights': {
    get: {
      operationId: 'getInsights',
      tags: ['Insights'],
      summary: "Get the user's insights for a date range",
      description:
        'Mood mix, top tags and entry count over live entries whose `entryDate` falls in the range (Manila calendar days), plus the current streak. A missing end of the range is filled in with a 30-day window; with no dates, the range is the last 30 days ending today.',
      requestParams: { query: InsightsQuerySchema },
      responses: {
        200: {
          description: "The user's insights.",
          content: { 'application/json': { schema: InsightsSchema } },
        },
        400: errorResponses[400],
        401: errorResponses[401],
      },
    },
  },
  '/insights/headline': {
    get: {
      operationId: 'getInsightsHeadline',
      tags: ['Insights'],
      summary: "Get today's AI insights headline",
      description: `One short AI observation from the last 30 days of mood and tag counts (entry text is never sent). Generated at most once per user per Manila day. \`headline\` is null with fewer than ${HEADLINE_MIN_ANALYZED_ENTRIES} analyzed entries, when the user is rate-limited or when generation fails; this endpoint never fails because of the AI call.`,
      responses: {
        200: {
          description: "Today's headline, or null.",
          content: { 'application/json': { schema: InsightsHeadlineSchema } },
        },
        401: errorResponses[401],
      },
    },
  },
}
