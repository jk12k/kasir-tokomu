import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { writeAuditLog } from "@/lib/audit-log";
import {
  createInternalSessionWindow,
  formatSessionTimestamp,
  INTERNAL_SESSION_MAX_AGE_SECONDS,
  isInternalSessionExpired
} from "@/lib/internal-session";
import { prisma } from "@/lib/prisma";

const authSecret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;

if (process.env.NODE_ENV === "production" && (!authSecret || authSecret.length < 32)) {
  throw new Error("AUTH_SECRET production wajib diisi dan minimal 32 karakter.");
}

export const authOptions: NextAuthOptions = {
  secret: authSecret,
  session: {
    strategy: "jwt",
    maxAge: INTERNAL_SESSION_MAX_AGE_SECONDS
  },
  jwt: {
    maxAge: INTERNAL_SESSION_MAX_AGE_SECONDS
  },
  pages: {
    signIn: "/login"
  },
  providers: [
    CredentialsProvider({
      name: "Email dan password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";

        if (!email || !password.trim()) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
          include: {
            memberships: {
              where: { isActive: true },
              include: { outlet: true },
              take: 1
            }
          }
        });

        if (!user || !user.isActive || !user.memberships.length) {
          return null;
        }

        const validPassword = await bcrypt.compare(password, user.passwordHash);
        if (!validPassword) {
          await writeAuditLog({
            outletId: user.memberships[0].outletId,
            userId: user.id,
            action: "LOGIN_FAILED",
            entityType: "User",
            entityId: user.id,
            metadata: { email, reason: "INVALID_PASSWORD" }
          });
          return null;
        }

        const membership = user.memberships[0];

        await writeAuditLog({
          outletId: membership.outletId,
          userId: user.id,
          action: "LOGIN_SUCCESS",
          entityType: "User",
          entityId: user.id,
          metadata: { email }
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: membership.role,
          isSystemAdmin: user.isSystemAdmin,
          outletId: membership.outletId,
          outletSlug: membership.outlet.slug
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const sessionWindow = createInternalSessionWindow();
        token.userId = user.id;
        token.role = user.role;
        token.isSystemAdmin = user.isSystemAdmin;
        token.outletId = user.outletId;
        token.outletSlug = user.outletSlug;
        token.sessionStartedAt = sessionWindow.sessionStartedAt;
        token.sessionExpiresAt = sessionWindow.sessionExpiresAt;
        token.sessionExpired = false;
        return token;
      }

      if (isInternalSessionExpired(token.sessionExpiresAt)) {
        token.sessionExpired = true;
      }

      return token;
    },
    async session({ session, token }) {
      session.sessionStartedAt = formatSessionTimestamp(token.sessionStartedAt);
      session.sessionExpiresAt = formatSessionTimestamp(token.sessionExpiresAt);
      session.sessionExpired = Boolean(token.sessionExpired) || isInternalSessionExpired(token.sessionExpiresAt);

      if (session.user && token.userId && token.outletId && token.outletSlug && token.role) {
        session.user.id = String(token.userId);
        session.user.role = token.role;
        session.user.isSystemAdmin = Boolean(token.isSystemAdmin);
        session.user.outletId = String(token.outletId);
        session.user.outletSlug = String(token.outletSlug);
      }
      return session;
    }
  }
};
