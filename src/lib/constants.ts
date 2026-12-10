// UI copy and app-wide config. Placeholder data lives in src/lib/placeholders/.

export type IconName =
  | 'book'
  | 'layers'
  | 'chart'
  | 'chat'
  | 'settings'
  | 'globe'
  | 'check'
  | 'cross'
  | 'heart'
  | 'cloud'
  | 'plus'
  | 'search'
  | 'send'
  | 'flame'
  | 'quote'
  | 'eye'
  | 'eye-off'
  | 'log-out'
  | 'chevron-left'
  | 'chevron-right'
  | 'close'
  | 'sun'
  | 'lock'
  | 'bell'
  | 'download'
  | 'trash'
  | 'file-text'
  | 'info'
  | 'grip'
  | 'users'
  | 'frame'

/** Icons a framework can use. The builder offers these, and the API rejects anything else. */
export const FRAMEWORK_ICONS = [
  'layers',
  'globe',
  'check',
  'cross',
  'heart',
  'cloud',
  'flame',
  'sun',
  'book',
  'quote',
  'frame',
  'users',
] as const satisfies readonly IconName[]

export type FrameworkIcon = (typeof FRAMEWORK_ICONS)[number]

/** A stored icon name as something `Icon` can draw; an unknown name falls back to `layers`. */
export function toFrameworkIcon(icon: string): FrameworkIcon {
  return (FRAMEWORK_ICONS as readonly string[]).includes(icon) ? (icon as FrameworkIcon) : 'layers'
}

export type Tone = 'cloud' | 'sage'

export const APP_NAME = 'Moodiary'

// Brand panel shown beside the sign-in and sign-up forms.
export const AUTH_PANEL = {
  quote: `Journaling with ${APP_NAME} feels like having a quiet, honest conversation with yourself — one that actually remembers what you said last month.`,
  quoteAuthor: 'A daily user, 8 months in',
}

export type NavItem = {
  label: string
  href: string
  icon: IconName
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Journal', href: '/journal', icon: 'book' },
  { label: 'Frameworks', href: '/frameworks', icon: 'layers' },
  { label: 'Insights', href: '/insights', icon: 'chart' },
  { label: 'Chat', href: '/chat', icon: 'chat' },
  { label: 'Settings', href: '/settings', icon: 'settings' },
]

export const NEW_ENTRY_LABEL = 'New entry'
export const NEW_ENTRY_HREF = '/journal/new'
export const LOG_OUT_LABEL = 'Log out'

export const SEARCH_PLACEHOLDER = 'Search entries'

export const ONBOARDING = {
  headline: 'Reflect deeper, every day.',
  description: `${APP_NAME} pairs a calm daily journal with frontier AI — richer reflection, pattern detection, and insight than a simple notes app.`,
  badges: [
    {
      label: 'Always disclosed',
      tone: 'cloud',
      description:
        'Every AI request is logged in your Processing Log, and never used to train models.',
    },
    {
      label: 'Always exportable',
      tone: 'sage',
      description: 'One-tap export of every entry and insight, any time.',
    },
  ] satisfies { label: string; tone: Tone; description: string }[],
  totalSteps: 3,
  currentStep: 2,
  primaryCta: 'Get started',
  getStartedHref: '/register',
  primaryCtaDesktop: 'Get started free',
  skipLabel: 'Skip intro',
  signInLabel: 'Sign in',
  preview: {
    entry: {
      date: 'Today, Aug 25',
      title: 'A slower morning',
      excerpt:
        'Woke up before the alarm and just sat with my coffee for a while, no phone, no rush.',
      tag: 'Gratitude',
    },
    moodMix: {
      title: 'Mood mix, this week',
      moods: [
        { label: 'Calm', tone: 'sage' },
        { label: 'Grateful', tone: 'cloud' },
      ] satisfies { label: string; tone: Tone }[],
    },
    insight: 'Deadline pressure keeps coming up on Mondays.',
  },
}

export const JOURNAL_PAGE = {
  allFilterLabel: 'All',
  untitled: 'Untitled',
  loading: 'Loading entries…',
  loadError: 'Couldn’t load your entries.',
  empty: 'No entries yet.',
  noResults: 'No entries match.',
  loadMoreLabel: 'Load more',
  loadingMoreLabel: 'Loading…',
  loadMoreError: 'Couldn’t load more entries.',
  retryLabel: 'Try again',
}

// Deeper insights, Personality and Growth are out of scope for this release: their pages show
// "Coming soon" and they're left out of the tabs.
export const INSIGHTS_TABS = [
  { label: 'Overview', href: '/insights', exact: true },
  { label: 'Story', href: '/insights/story' },
]

export const AI_DISCLOSURE =
  'Generated from your entries via cloud AI. Logged in your Processing Log.'

export const INSIGHTS_RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
] as const

export type InsightsRange = (typeof INSIGHTS_RANGES)[number]['value']

export const INSIGHTS_DEFAULT_RANGE: InsightsRange = '30'

export const INSIGHTS_PAGE = {
  rangeLabel: 'Date range',
  headlineLabel: 'Today’s insight',
  loadingHeadline: 'Looking for a pattern…',
  loading: 'Loading insights…',
  loadError: 'Couldn’t load your insights.',
  retryLabel: 'Try again',
  entriesLabel: (days: string) => `entries in the last ${days} days`,
  streakLabel: 'day streak',
  moodMixTitle: 'Mood mix',
  noMoods: 'No moods yet. Moods appear here once your entries are analyzed.',
  unanalyzed: (count: number) =>
    `${count} ${count === 1 ? 'entry hasn’t' : 'entries haven’t'} been analyzed yet.`,
  topTagsTitle: 'Top tags',
  noTags: 'No tags on entries in this range.',
  empty: (days: string) => `No entries in the last ${days} days.`,
  emptyCta: 'Write an entry',
  comingSoon: 'Coming soon',
  comingSoonDescription: 'This part of Insights isn’t ready yet. Check back in a future update.',
}

export const STORY_PAGE = {
  intro: 'Your story, told a month at a time',
  loading: 'Loading your story…',
  loadError: 'Couldn’t load your story.',
  retryLabel: 'Try again',
  empty: 'Your story starts with your first entry.',
  emptyCta: 'Write an entry',
  loadMoreLabel: 'Load more',
  loadingMoreLabel: 'Loading…',
  loadMoreError: 'Couldn’t load more entries.',
  entryCount: (count: number) => `${count} ${count === 1 ? 'entry' : 'entries'}`,
}

export const FRAMEWORKS_PAGE = {
  title: 'Frameworks',
  description: 'Structured prompts for deeper reflection, whenever freeform writing needs a nudge.',
  buildYourOwnLabel: 'Build your own framework',
  empty: 'No frameworks yet.',
}

export const FRAMEWORK_BUILDER = {
  title: 'New framework',
  namePlaceholder: 'Name it, e.g. Sunday Reset',
  descriptionPlaceholder: 'What is it for? e.g. Close out the week',
  promptPlaceholder: 'Add a prompt…',
}

export const CHAT_PAGE = {
  title: 'Chat with your journal',
  disclaimer:
    'Answers are grounded in your own entries. This conversation is sent to cloud AI — see your Processing Log anytime.',
  inputPlaceholder: 'Ask your journal anything…',
}

/** Messages for AI features that are slow, rate limited or down. They're quiet on purpose. */
export const AI_MESSAGES = {
  rateLimited: 'You’ve reached the AI limit for now. Try again in a little while.',
  analysisFailed: 'Analysis isn’t available right now. You can keep writing.',
}

export const AI_PANEL = {
  notAnalyzed:
    'Once you’ve written a few lines, Moodiary detects the mood, suggests tags and summarizes the entry here.',
  savedNotAnalyzed: 'This entry hasn’t been analyzed yet.',
  analyzing: 'Analyzing your entry…',
  companionName: 'Moodiary companion',
  companionIntro: 'Ask about what you’re writing, or for a gentle prompt to keep going.',
  companionPlaceholder: 'Ask about this entry…',
}

export const LOGIN_PAGE = {
  title: 'Welcome back',
  description: 'Sign in to keep your journal private and synced.',
  emailLabel: 'Email',
  emailPlaceholder: 'you@example.com',
  passwordLabel: 'Password',
  passwordPlaceholder: 'Enter your password',
  forgotPasswordLabel: 'Forgot password?',
  submitLabel: 'Sign in',
  newHereLabel: 'New here?',
  createAccountLabel: 'Get started',
  createAccountHref: '/register',
  postLoginHref: '/journal',
  fallbackError: "We couldn't sign you in. Please try again.",
}

const MIN_PASSWORD_LENGTH = 8
const PASSWORD_REQUIREMENT = `at least ${MIN_PASSWORD_LENGTH} characters, including a number.`

export const REGISTER = {
  title: 'Create your account',
  subtitle: 'Start a private journal that grows with you.',
  minPasswordLength: MIN_PASSWORD_LENGTH,
  passwordHint: PASSWORD_REQUIREMENT,
  passwordError: `Use ${PASSWORD_REQUIREMENT}`,
  strengthLabels: ['Weak', 'Fair', 'Good', 'Strong'],
  submitLabel: 'Create account',
  signInPrompt: 'Already have an account?',
  signInLabel: 'Sign in',
  signInHref: '/login',
  postRegisterHref: '/journal',
  fallbackError: "We couldn't create your account. Please try again.",
}

const GOOGLE_FALLBACK_ERROR = "Google sign-in didn't work. Please try again."

/**
 * Messages for the `?error=` codes Better Auth adds to the error callback URL when a Google
 * sign-in or link fails. Unknown codes use the fallback.
 */
const GOOGLE_ERROR_MESSAGES: Record<string, string> = {
  account_not_linked:
    'An account with this email already exists. Sign in with your password, then connect Google in Settings.',
  email_does_not_match: 'That Google account uses a different email from your Moodiary account.',
  account_already_linked_to_different_user:
    'That Google account is already connected to another Moodiary account.',
}

export const GOOGLE_AUTH = {
  buttonLabel: 'Continue with Google',
  dividerLabel: 'or',
  postSignInHref: '/journal',
  fallbackError: GOOGLE_FALLBACK_ERROR,
  connectedAccounts: {
    label: 'Google',
    connected: 'Connected',
    notConnected: 'Not connected',
    connect: 'Connect',
    disconnect: 'Disconnect',
    onlySignInMethod: 'Google is your only way to sign in, so it can’t be disconnected.',
    disconnectError: "We couldn't disconnect Google. Please try again.",
    loadError: "We couldn't load your connected accounts.",
  },
}

/**
 * The message for a Better Auth OAuth `?error=` value, or null when there is none. Accepts the
 * raw search param, which can be missing or repeated.
 */
export function googleAuthErrorMessage(error: string | string[] | undefined): string | null {
  const code = Array.isArray(error) ? error[0] : error
  if (!code) return null
  return GOOGLE_ERROR_MESSAGES[code] ?? GOOGLE_FALLBACK_ERROR
}
