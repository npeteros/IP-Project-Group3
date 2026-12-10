import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { headers } from 'next/headers'
import { REGISTER } from '@/src/lib/constants'
import prisma from '@/src/lib/prisma'

const googleClientId = process.env.GOOGLE_CLIENT_ID
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: REGISTER.minPasswordLength,
  },
  // Google is only registered when both credentials are set, so builds and tests run without
  // them. Without it, "Continue with Google" lands back on the page with the generic error.
  //
  // Account linking stays at Better Auth's defaults: a Google sign-in is not linked to an
  // existing password account with the same email, because local emails are unverified. The
  // user signs in with their password and connects Google from Settings instead.
  socialProviders:
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: 'select_account',
          },
        }
      : {},
})

/** The current request's session, or null when signed out. Server-only. */
export async function getSession() {
  return auth.api.getSession({ headers: await headers() })
}
