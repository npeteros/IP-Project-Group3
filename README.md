This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Database

Apply migrations, then seed the built-in frameworks (First Principles, Ikigai, and so on):

```bash
npx prisma migrate deploy --config prisma7.config.ts
npx prisma db seed --config prisma7.config.ts
```

Run the seed in every environment, production included: the Frameworks page lists nothing until
it has run. It is safe to run again, since each built-in is upserted by a fixed id, so re-running
it after editing `prisma/frameworks.ts` updates the built-ins in place.

## Google sign-in

"Continue with Google" needs a Google Cloud OAuth client (type: Web application). Set these in
`.env` locally and in the deployed environment:

```bash
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
BETTER_AUTH_URL=http://localhost:3000 # https://moodiary-ip.dcism.org when deployed
```

In the OAuth client, allow these:

- **Authorized redirect URIs:** `http://localhost:3000/api/auth/callback/google` and
  `https://moodiary-ip.dcism.org/api/auth/callback/google`
- **Authorized JavaScript origins:** `http://localhost:3000` and `https://moodiary-ip.dcism.org`

Without both variables, Google isn't registered, and the button shows a generic error.

A Google sign-in is not linked automatically to an existing password account with the same email,
because Moodiary doesn't verify emails. Those users sign in with their password and connect Google
from Settings > Security.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
