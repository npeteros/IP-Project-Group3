import { withAuth } from '@/src/server/api/handler'
import { InsightsService } from '@/src/server/insights/insights.service'

export const GET = withAuth(async ({ user }) => {
  return Response.json(await new InsightsService(user.id).getHeadline())
})
