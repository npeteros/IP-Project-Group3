// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { getSession } from '@/src/lib/auth'
import { InsightsService } from '@/src/server/insights/insights.service'
import { InsightsQuerySchema } from '@/src/server/insights/schemas'

vi.mock('@/src/lib/auth', () => ({ getSession: vi.fn() }))

const service = vi.hoisted(() => ({ getInsights: vi.fn(), getHeadline: vi.fn() }))
vi.mock('@/src/server/insights/insights.service', () => ({
  InsightsService: vi.fn(function () {
    return service
  }),
}))

import { GET } from '@/app/api/v1/insights/route'
import { GET as GET_HEADLINE } from '@/app/api/v1/insights/headline/route'

const USER_ID = '3f2b1c4e-8a9d-4e7f-9b1a-2c3d4e5f6a7b'
const req = (path: string) => new NextRequest(`http://localhost/api/v1${path}`)

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getSession).mockResolvedValue({ user: { id: USER_ID } } as Awaited<
    ReturnType<typeof getSession>
  >)
})

describe('InsightsQuerySchema', () => {
  it('accepts no dates, so the service can default the range', () => {
    expect(InsightsQuerySchema.parse({})).toEqual({})
  })

  it('rejects an end date before the start date', () => {
    expect(
      InsightsQuerySchema.safeParse({ entryStartDate: '2026-06-10', entryEndDate: '2026-06-09' })
        .success,
    ).toBe(false)
  })

  it('accepts up to 366 days and rejects longer ranges', () => {
    const range = (entryEndDate: string) =>
      InsightsQuerySchema.safeParse({ entryStartDate: '2025-06-10', entryEndDate }).success
    expect(range('2026-06-10')).toBe(true)
    expect(range('2026-06-11')).toBe(false)
  })

  it('rejects a malformed date', () => {
    expect(InsightsQuerySchema.safeParse({ entryStartDate: '06/10/2026' }).success).toBe(false)
  })
})

describe('GET /api/v1/insights', () => {
  it('parses the range and returns the insights with 200', async () => {
    const body = { entryCount: 3 }
    service.getInsights.mockResolvedValue(body)

    const res = await GET(
      req('/insights?entryStartDate=2026-06-01&entryEndDate=2026-06-07'),
      undefined as never,
    )

    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual(body)
    expect(InsightsService).toHaveBeenCalledWith(USER_ID)
    expect(service.getInsights).toHaveBeenCalledWith({
      entryStartDate: '2026-06-01',
      entryEndDate: '2026-06-07',
    })
  })

  it('responds 400 for an invalid range', async () => {
    const res = await GET(
      req('/insights?entryStartDate=2026-06-07&entryEndDate=2026-06-01'),
      undefined as never,
    )

    expect(res.status).toBe(400)
    expect(service.getInsights).not.toHaveBeenCalled()
  })

  it('responds 401 without a session', async () => {
    vi.mocked(getSession).mockResolvedValue(null)

    const res = await GET(req('/insights'), undefined as never)

    expect(res.status).toBe(401)
    expect(service.getInsights).not.toHaveBeenCalled()
  })
})

describe('GET /api/v1/insights/headline', () => {
  it('returns the headline with 200, including a null one', async () => {
    const body = { headline: null, generatedFor: '2026-06-10' }
    service.getHeadline.mockResolvedValue(body)

    const res = await GET_HEADLINE(req('/insights/headline'), undefined as never)

    expect(res.status).toBe(200)
    await expect(res.json()).resolves.toEqual(body)
    expect(InsightsService).toHaveBeenCalledWith(USER_ID)
  })

  it('responds 401 without a session', async () => {
    vi.mocked(getSession).mockResolvedValue(null)

    const res = await GET_HEADLINE(req('/insights/headline'), undefined as never)

    expect(res.status).toBe(401)
    expect(service.getHeadline).not.toHaveBeenCalled()
  })
})
