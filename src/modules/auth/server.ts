import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendEmail } from "@/modules/notifications/email";

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      // Not awaited, so response time doesn't reveal whether an email address has an account.
      void sendEmail({
        to: user.email,
        subject: "Reset your Meno Digital Academy password",
        text: `Hi ${user.name},\n\nOpen this link to choose a new password. It expires in 1 hour.\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`,
      }).catch((error) => console.error("Password reset email failed:", error));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendEmail({
        to: user.email,
        subject: "Verify your email for Meno Digital Academy",
        text: `Hi ${user.name},\n\nOpen this link to verify your email address. It expires in 1 hour.\n\n${url}`,
      }).catch((error) => console.error("Verification email failed:", error));
    },
  },
  user: {
    additionalFields: {
      role: {
        type: ["STUDENT", "INSTRUCTOR", "ADMIN"],
        required: false,
        defaultValue: "STUDENT",
        // Security: the browser can never choose or change its own role.
        input: false,
      },
    },
  },
  plugins: [nextCookies()], // must stay last
});
