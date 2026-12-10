'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { linkSocial, listAccounts, unlinkAccount } from '@/src/lib/auth-client'
import { GOOGLE_AUTH } from '@/src/lib/constants'
import { GoogleLogo } from './GoogleSignInButton'

const LABELS = GOOGLE_AUTH.connectedAccounts

const ACTION =
  'h-9 rounded-[10px] border border-neutral-200 px-4 text-[13px] leading-none font-semibold text-neutral-900 hover:bg-neutral-100/60 focus-visible:ring-2 focus-visible:ring-cloud-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60'

const ACCOUNTS_KEY = ['auth', 'accounts']

/** The user's sign-in methods, as Better Auth `Account` rows (`credential`, `google`). */
async function fetchAccounts() {
  const { data, error } = await listAccounts()
  if (error || !data) throw new Error(LABELS.loadError)
  return data.map(({ id, providerId }) => ({ id, providerId }))
}

/**
 * Settings row to connect or disconnect Google. Connecting redirects to Google and back to
 * Settings. On failure Better Auth adds `?error=<code>`, which the page passes in as
 * `initialError`. Disconnecting is blocked when Google is the user's only sign-in method.
 */
export function ConnectedAccountsRow({ initialError = null }: { initialError?: string | null }) {
  const queryClient = useQueryClient()
  const accounts = useQuery({ queryKey: ACCOUNTS_KEY, queryFn: fetchAccounts })
  const [connecting, setConnecting] = useState(false)
  const [error, setError] = useState<string | null>(initialError)

  const google = accounts.data?.find((account) => account.providerId === 'google')
  const onlySignInMethod = Boolean(google) && accounts.data?.length === 1
  const status = accounts.isPending ? 'loading' : accounts.isError ? 'error' : 'ready'

  const disconnect = useMutation({
    mutationFn: async (accountId: string) => {
      const { error: unlinkError } = await unlinkAccount({ accountId })
      if (unlinkError) throw new Error(LABELS.disconnectError)
    },
    onMutate: () => setError(null),
    onError: () => setError(LABELS.disconnectError),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY }),
  })
  const pending = connecting || disconnect.isPending

  async function connect() {
    setConnecting(true)
    setError(null)
    try {
      // On success the browser navigates to Google, so the button stays disabled.
      const { error: linkError } = await linkSocial({
        provider: 'google',
        callbackURL: '/settings#security',
        errorCallbackURL: '/settings',
      })
      if (linkError) throw linkError
    } catch {
      setError(GOOGLE_AUTH.fallbackError)
      setConnecting(false)
    }
  }

  return (
    <section className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
      <div className="flex min-h-[32px] items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <GoogleLogo />
          <div className="flex flex-col gap-1">
            <span className="text-sm leading-none font-medium">{LABELS.label}</span>
            {status === 'ready' && (
              <span className="text-xs leading-none text-neutral-400">
                {google ? LABELS.connected : LABELS.notConnected}
              </span>
            )}
          </div>
        </div>
        {status === 'ready' &&
          (google ? (
            <button
              type="button"
              onClick={() => disconnect.mutate(google.id)}
              disabled={pending || onlySignInMethod}
              aria-describedby={onlySignInMethod ? 'google-only-method' : undefined}
              className={ACTION}
            >
              {LABELS.disconnect}
            </button>
          ) : (
            <button type="button" onClick={connect} disabled={pending} className={ACTION}>
              {LABELS.connect}
            </button>
          ))}
      </div>
      {status === 'ready' && onlySignInMethod && (
        <p id="google-only-method" className="text-xs leading-[1.4] text-neutral-400 sm:pl-[30px]">
          {LABELS.onlySignInMethod}
        </p>
      )}
      {status === 'error' && (
        <p role="alert" className="text-xs leading-[1.4] font-medium text-amber-700 sm:pl-[30px]">
          {LABELS.loadError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs leading-[1.4] font-medium text-amber-700 sm:pl-[30px]">
          {error}
        </p>
      )}
    </section>
  )
}
