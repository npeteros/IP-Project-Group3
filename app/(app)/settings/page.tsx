import { ConnectedAccountsRow } from '@/components/ConnectedAccounts'
import { LogOutButton } from '@/components/LogOutButton'
import { ChangePasswordRow, LanguageGroup, RemindersGroup } from '@/components/settings'
import { ThemeSwitch } from '@/components/ThemeSwitch'
import { SettingsGroup, SettingsRow } from '@/components/ui'
import { googleAuthErrorMessage } from '@/src/lib/constants'
import { NO_TRAINING_NOTE } from '@/src/lib/placeholders/settings'
import { getTheme } from '@/src/lib/theme-server'
import { typography } from '@/src/lib/typography'

export default async function GeneralSettingsPage(props: PageProps<'/settings'>) {
  const theme = await getTheme()
  // Set by Better Auth when connecting Google fails.
  const { error } = await props.searchParams

  return (
    <div className="flex max-w-[632px] flex-col gap-7 pt-2 lg:pt-0">
      <h2 className={`${typography.sectionTitle} hidden lg:block`}>General</h2>

      <SettingsGroup label="Appearance">
        <SettingsRow icon="sun" label="Theme">
          <ThemeSwitch initialTheme={theme} />
        </SettingsRow>
      </SettingsGroup>

      <LanguageGroup />

      <SettingsGroup label="Security" id="security">
        <ConnectedAccountsRow initialError={googleAuthErrorMessage(error)} />
        <ChangePasswordRow />
        <LogOutButton />
      </SettingsGroup>

      <RemindersGroup />

      <p className="mt-1 text-center text-xs leading-[1.4] text-neutral-400">{NO_TRAINING_NOTE}</p>
    </div>
  )
}
