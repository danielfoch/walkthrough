import NextAuth from "next-auth";
import Resend from "next-auth/providers/resend";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { dbClient } from "./db";
import { users, accounts, sessions, verificationTokens } from "./db/schema";
import { env } from "./env";

/**
 * Configured lazily. Next builds by importing every route's module graph, and
 * building the adapter eagerly would make DATABASE_URL a build-time
 * requirement — so the config is constructed on the first request instead.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: DrizzleAdapter(dbClient(), {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: { strategy: "database" },
  pages: { signIn: "/signin", verifyRequest: "/signin/check-email" },
  providers: [
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: env.fromEmail,
      name: "Email",
    }),
  ],
  callbacks: {
    session({ session, user }) {
      if (session.user) session.user.id = user.id;
      return session;
    },
  },
}));

/** Throws to the sign-in page if there is no session. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  return session.user as { id: string; email?: string | null; name?: string | null };
}
