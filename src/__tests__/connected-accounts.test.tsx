import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConnectedAccountsRow } from '@/components/ConnectedAccounts'
import { linkSocial, listAccounts, unlinkAccount } from '@/src/lib/auth-client'
import { GOOGLE_AUTH } from '@/src/lib/constants'

vi.mock('@/src/lib/auth-client', () => ({
  linkSocial: vi.fn(),
  listAccounts: vi.fn(),
  unlinkAccount: vi.fn(),
}))

const LABELS = GOOGLE_AUTH.connectedAccounts

function render(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return rtlRender(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

const GOOGLE_ACCOUNT_ID = '7b0a3c52-2f4e-4d8a-9c1e-5f6a7b8c9d0e'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function account(providerId: string) {
  const now = new Date()
  return {
    id: providerId === 'google' ? GOOGLE_ACCOUNT_ID : crypto.randomUUID(),
    providerId,
    accountId: crypto.randomUUID(),
    userId: crypto.randomUUID(),
    scopes: [],
    createdAt: now,
    updatedAt: now,
  }
}

function mockAccounts(...providerIds: string[]) {
  vi.mocked(listAccounts).mockResolvedValueOnce({ data: providerIds.map(account), error: null })
}

describe('ConnectedAccountsRow', () => {
  it('connects Google when it is not linked yet', async () => {
    mockAccounts('credential')
    vi.mocked(linkSocial).mockResolvedValue({
      data: { url: 'https://accounts.google.com/o/oauth2', redirect: true },
      error: null,
    })
    render(<ConnectedAccountsRow />)

    expect(await screen.findByText(LABELS.notConnected)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: LABELS.connect }))

    await waitFor(() =>
      expect(linkSocial).toHaveBeenCalledWith({
        provider: 'google',
        callbackURL: '/settings#security',
        errorCallbackURL: '/settings',
      }),
    )
  })

  it('disconnects Google and reloads the accounts', async () => {
    mockAccounts('credential', 'google')
    mockAccounts('credential')
    vi.mocked(unlinkAccount).mockResolvedValue({ data: { status: true }, error: null })
    render(<ConnectedAccountsRow />)

    fireEvent.click(await screen.findByRole('button', { name: LABELS.disconnect }))

    expect(await screen.findByText(LABELS.notConnected)).toBeTruthy()
    expect(unlinkAccount).toHaveBeenCalledWith({ accountId: GOOGLE_ACCOUNT_ID })
    expect(listAccounts).toHaveBeenCalledTimes(2)
  })

  it('blocks disconnecting when Google is the only sign-in method', async () => {
    mockAccounts('google')
    render(<ConnectedAccountsRow />)

    const disconnect = (await screen.findByRole('button', {
      name: LABELS.disconnect,
    })) as HTMLButtonElement
    expect(disconnect.disabled).toBe(true)
    expect(screen.getByText(LABELS.onlySignInMethod)).toBeTruthy()
  })

  it('shows an error when disconnecting fails', async () => {
    // The list is reloaded after the failed attempt, so it must answer more than once.
    vi.mocked(listAccounts).mockResolvedValue({
      data: ['credential', 'google'].map(account),
      error: null,
    })
    vi.mocked(unlinkAccount).mockResolvedValue({
      data: null,
      error: { status: 400, statusText: 'Bad Request' },
    })
    render(<ConnectedAccountsRow />)

    fireEvent.click(await screen.findByRole('button', { name: LABELS.disconnect }))

    expect((await screen.findByRole('alert')).textContent).toBe(LABELS.disconnectError)
    expect(screen.getByText(LABELS.connected)).toBeTruthy()
  })

  it('shows the link error the page was opened with', async () => {
    mockAccounts('credential')
    render(<ConnectedAccountsRow initialError="That Google account uses a different email." />)
    expect(screen.getByRole('alert').textContent).toMatch(/different email/)
    await screen.findByText(LABELS.notConnected)
  })
})
