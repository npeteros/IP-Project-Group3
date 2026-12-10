import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GoogleSignInButton } from '@/components/GoogleSignInButton'
import { signIn } from '@/src/lib/auth-client'
import { GOOGLE_AUTH, googleAuthErrorMessage } from '@/src/lib/constants'

vi.mock('@/src/lib/auth-client', () => ({ signIn: { social: vi.fn() } }))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const button = () =>
  screen.getByRole('button', { name: GOOGLE_AUTH.buttonLabel }) as HTMLButtonElement

describe('googleAuthErrorMessage', () => {
  it('returns null when there is no error', () => {
    expect(googleAuthErrorMessage(undefined)).toBeNull()
    expect(googleAuthErrorMessage('')).toBeNull()
  })

  it('explains an existing password account', () => {
    expect(googleAuthErrorMessage('account_not_linked')).toMatch(/connect Google in Settings/)
  })

  it('uses the first value of a repeated param', () => {
    expect(googleAuthErrorMessage(['email_does_not_match', 'x'])).toMatch(/different email/)
  })

  it('falls back for unknown codes', () => {
    expect(googleAuthErrorMessage('something_else')).toBe(GOOGLE_AUTH.fallbackError)
  })
})

describe('GoogleSignInButton', () => {
  it('starts Google sign-in with the callback URLs and stays disabled while redirecting', async () => {
    vi.mocked(signIn.social).mockResolvedValue({
      data: { url: 'https://accounts.google.com/o/oauth2', redirect: true },
      error: null,
    })
    render(<GoogleSignInButton errorCallbackURL="/login" />)

    fireEvent.click(button())

    await waitFor(() =>
      expect(signIn.social).toHaveBeenCalledWith({
        provider: 'google',
        callbackURL: '/journal',
        newUserCallbackURL: '/journal',
        errorCallbackURL: '/login',
      }),
    )
    expect(button().disabled).toBe(true)
  })

  it('shows an error and re-enables the button when the request fails', async () => {
    vi.mocked(signIn.social).mockResolvedValue({
      data: null,
      error: { status: 500, statusText: 'Server Error' },
    })
    render(<GoogleSignInButton errorCallbackURL="/register" />)

    fireEvent.click(button())

    expect((await screen.findByRole('alert')).textContent).toBe(GOOGLE_AUTH.fallbackError)
    expect(button().disabled).toBe(false)
  })

  it('shows the error the page was opened with', () => {
    render(
      <GoogleSignInButton
        errorCallbackURL="/login"
        initialError={googleAuthErrorMessage('account_not_linked')}
      />,
    )
    expect(screen.getByRole('alert').textContent).toMatch(/already exists/)
  })
})
