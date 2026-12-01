import { withAuth } from '@/src/server/api/handler'
import { InsightsService } from '@/src/server/insights/insights.service'
import { InsightsQuerySchema } from '@/src/server/insights/schemas'

export const GET = withAuth(async ({ request, user }) => {
  const input = InsightsQuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams))

  return Response.json(await new InsightsService(user.id).getInsights(input))
})
