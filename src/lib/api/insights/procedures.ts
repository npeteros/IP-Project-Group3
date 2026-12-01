import { defineQuery, request } from '@/src/lib/api/client'
import type { Insights, InsightsHeadline, InsightsQueryInput } from '@/src/server/insights/schemas'

const INSIGHTS = '/api/v1/insights'

export const insights = {
  get: defineQuery(['insights', 'get'], (input: InsightsQueryInput, signal) =>
    request<Insights>(INSIGHTS, { query: input, signal }),
  ),
  // Generated at most once per user per Manila day on the server, so there's no need to refetch it
  // on every mount or entry change.
  headline: defineQuery(['insights', 'headline'], (_input: void, signal) =>
    request<InsightsHeadline>(`${INSIGHTS}/headline`, { signal }),
  ),
}
