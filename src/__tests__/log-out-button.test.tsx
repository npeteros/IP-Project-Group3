import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LogOutButton } from '@/components/LogOutButton'
import { signOut } from '@/src/lib/auth-client'

vi.mock('@/src/lib/auth-client', () => ({ signOut: vi.fn() }))

const assign = vi.fn()

beforeEach(() => {
  vi.stubGlobal('location', { ...window.location, assign })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

const button = () => screen.getByRole('button', { name: 'Log out' }) as HTMLButtonElement

describe('LogOutButton', () => {
  it('signs out, then does a full page load to /login so no cached data survives', async () => {
    vi.mocked(signOut).mockResolvedValue({ data: { success: true }, error: null })
    render(<LogOutButton />)

    fireEvent.click(button())

    await waitFor(() => expect(assign).toHaveBeenCalledWith('/login'))
    expect(signOut).toHaveBeenCalledOnce()
  })

  it.each([
    [
      'returns an error',
      () =>
        vi.mocked(signOut).mockResolvedValue({
          data: null,
          error: { status: 500, statusText: 'Server Error' },
        }),
    ],
    ['throws', () => vi.mocked(signOut).mockRejectedValue(new Error('offline'))],
  ])('stays on the page and can be retried when sign-out %s', async (_, arrange) => {
    arrange()
    render(<LogOutButton />)

    fireEvent.click(button())

    await waitFor(() => expect(button().disabled).toBe(false))
    expect(assign).not.toHaveBeenCalled()
  })
})
