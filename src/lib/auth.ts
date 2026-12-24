import { betterAuth } from "better-auth";
import { createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { getLazyDrizzle, getDrizzle, schema } from "@database/drizzle";
import { session as sessionTable } from "@database/schemas";
import { eq } from "drizzle-orm";
import { username, admin, organization, testUtils, twoFactor, emailOTP } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import {
  getSocialProvidersConfig, getPasskeyConfig, getTwoFactorIssuer, isEmailOtpEnabled,
  EMAIL_OTP_EXPIRES_IN_SECONDS, rememberOtpForTests,
} from "@/lib/auth-providers";
import { signInOtpTemplate } from "@smtp/templates/sign-in-otp";
import { ac, adminRole, editorRole, userRole, orgOwnerRole, orgAdminRole, orgMemberRole } from "@/lib/permissions";

const isTest = process.env.NODE_ENV === 'test';
import { type Locale, LOCALES, DEFAULT_LOCALE } from "@i18n/config";
import { verifyEmailTemplate } from "@smtp/templates/verify-email";
import { resetPasswordTemplate } from "@smtp/templates/reset-password";
import { deleteAccountTemplate } from "@smtp/templates/delete-account";
import { organizationInvitationTemplate } from "@smtp/templates/organization-invitation";
import { deleteUpload } from "@/media/delete";
import { logAuditEvent, extractIp, type AuditAction } from "@/lib/audit";
import { authSecurityConfig, emailFailureCode } from "@/lib/auth-security";

/**
 * H6 : échec d'envoi d'un e-mail d'authentification — on n'écrit ni l'adresse ni le message
 * d'erreur brut (souvent porteur de l'adresse) : seulement le modèle, un code et l'utilisateur.
 */
function reportEmailFailure(template: string, userId: string | null, err: unknown): void {
  const code = emailFailureCode(err);
  console.error(`[SMTP] ${template} email failed (${code})`);
  void logAuditEvent({ userId, action: "EMAIL_SEND_FAILED", resource: "email", resourceId: userId, metadata: { template, code } });
}

/** Extract locale from a callback URL like https://…/{locale}/auth/… */
function extractLocale(url: string): Locale {
  try {
    const { pathname } = new URL(url);
    const segment = pathname.split("/").filter(Boolean)[0];
    if (segment && (LOCALES as readonly string[]).includes(segment)) {
      return segment as Locale;
    }
  } catch { /* malformed url – fall through */ }
  return DEFAULT_LOCALE;
}

export const auth = betterAuth({
  // H4 : cookies explicites (httpOnly, Secure en https, SameSite=Lax), durée de session, origines de confiance.
  ...authSecurityConfig(process.env),
  database: drizzleAdapter(getLazyDrizzle(), {
    provider: "pg",
    schema,
  }),
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 10, max: 5 },
      "/sign-up/email": { window: 60, max: 3 },
      "/forget-password": { window: 60, max: 3 },
      "/reset-password/*": { window: 60, max: 5 },
      "/change-password": { window: 60, max: 5 },
      "/delete-user/*": { window: 60, max: 2 },
      "/organization/create": { window: 60, max: 5 },
    },
  },
  // OAuth (brique h) — GitHub / Google activés uniquement si configurés.
  socialProviders: getSocialProvidersConfig(),
  account: {
    accountLinking: { enabled: true, trustedProviders: ["github", "google"] },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      const locale = extractLocale(url);
      const { subject, html, text } = resetPasswordTemplate({
        locale,
        userName: user.name,
        resetUrl: url,
      });
      if (!isTest) import("@smtp/send").then(m => m.sendEmail({ to: user.email, subject, html, text })).catch(err => reportEmailFailure('reset-password', user.id, err));
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: false,
    sendVerificationEmail: async ({ user, url }) => {
      const locale = extractLocale(url);
      const { subject, html, text } = verifyEmailTemplate({
        locale,
        userName: user.name,
        verificationUrl: url,
      });
      if (!isTest) import("@smtp/send").then(m => m.sendEmail({ to: user.email, subject, html, text })).catch(err => reportEmailFailure('verify-email', user.id, err));
    },
    // Portail client : e-mail vérifié (inscription ou changement) → rattachement des documents invités à ce compte.
    afterEmailVerification: async (user) => {
      await Promise.all([import('@/lib/effect/http'), import('@/modules/portal/services/portal.service')])
        .then(([{ runApp }, { attachVerifiedRecords }]) => runApp(attachVerifiedRecords(user.id)))
        .catch((err: unknown) => console.error('[portal] attach after verification failed:', err));
    },
  },
  user: {
    deleteUser: {
      enabled: true,
      sendDeleteAccountVerification: async ({ user, url }) => {
        const locale = extractLocale(url);
        const { subject, html, text } = deleteAccountTemplate({
          locale,
          userName: user.name,
          deleteUrl: url,
        });
        if (!isTest) import("@smtp/send").then(m => m.sendEmail({ to: user.email, subject, html, text })).catch(err => reportEmailFailure('delete-account', user.id, err));
      },
      beforeDelete: async (user) => {
        if (user.image?.startsWith('/uploads/')) {
          try {
            await deleteUpload(user.image);
          } catch { /* file may already be gone */ }
        }
      },
    },
  },
  // H18 / D2 : toute suppression de compte (utilisateur ou admin) efface les données privées et
  // détache le contenu public et les pièces légales avant la cascade.
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          try {
            const { Effect } = await import("effect");
            const { ensurePersonalWorkspaceOnSignUp } = await import("@/core/tenancy/personal");
            await Effect.runPromise(ensurePersonalWorkspaceOnSignUp({ id: createdUser.id, name: createdUser.name, email: createdUser.email }));
          } catch (err) {
            console.error("[tenancy] Failed to ensure personal workspace on sign-up:", err);
          }
        },
      },
      delete: {
        before: async (user) => {
          const { erasePersonalData } = await import("@/core/privacy/server/data");
          const report = await erasePersonalData({ id: user.id, email: user.email });
          void logAuditEvent({ userId: null, action: "USER_DATA_ERASE", resource: "user", resourceId: user.id, metadata: { deleted: report.deleted, anonymized: report.anonymized, retained: report.retained } });
        },
      },
    },
  },
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      // Map better-auth paths to audit actions
      const pathActionMap: Record<string, { action: AuditAction; resource: string }> = {
        "/sign-in/email": { action: "SIGN_IN", resource: "session" },
        "/sign-up/email": { action: "SIGN_UP", resource: "user" },
        "/sign-out": { action: "SIGN_OUT", resource: "session" },
        "/change-password": { action: "PASSWORD_CHANGE", resource: "user" },
        "/forget-password": { action: "PASSWORD_RESET_REQUEST", resource: "user" },
        "/reset-password": { action: "PASSWORD_RESET_COMPLETE", resource: "user" },
        "/update-user": { action: "USER_UPDATE", resource: "user" },
        "/delete-user": { action: "USER_DELETE", resource: "user" },
        "/admin/ban-user": { action: "USER_BAN", resource: "user" },
        "/admin/unban-user": { action: "USER_UNBAN", resource: "user" },
        "/admin/set-role": { action: "USER_ROLE_CHANGE", resource: "user" },
        "/admin/impersonate-user": { action: "IMPERSONATION_START", resource: "session" },
        "/admin/stop-impersonating": { action: "IMPERSONATION_STOP", resource: "session" },
        "/admin/remove-user": { action: "USER_DELETE", resource: "user" },
        "/organization/create": { action: "ORG_CREATE", resource: "organization" },
        "/organization/update": { action: "ORG_UPDATE", resource: "organization" },
        "/organization/delete": { action: "ORG_DELETE", resource: "organization" },
        "/organization/invite-member": { action: "ORG_INVITATION_SEND", resource: "invitation" },
        "/organization/accept-invitation": { action: "ORG_INVITATION_ACCEPT", resource: "invitation" },
        "/organization/reject-invitation": { action: "ORG_INVITATION_REJECT", resource: "invitation" },
        "/organization/cancel-invitation": { action: "ORG_INVITATION_CANCEL", resource: "invitation" },
        "/organization/remove-member": { action: "ORG_MEMBER_REMOVE", resource: "member" },
        "/organization/update-member-role": { action: "ORG_MEMBER_ROLE_CHANGE", resource: "member" },
        "/revoke-session": { action: "SESSION_REVOKED", resource: "session" },
        "/revoke-sessions": { action: "SESSION_REVOKED", resource: "session" },
        "/revoke-other-sessions": { action: "SESSION_REVOKED", resource: "session" },
        "/admin/revoke-user-session": { action: "SESSION_REVOKED", resource: "session" },
        "/admin/revoke-user-sessions": { action: "SESSION_REVOKED", resource: "session" },
      };

      const mapping = pathActionMap[ctx.path];
      if (!mapping) return;

      // Log both successful and failed attempts for security visibility
      const returned = ctx.context.returned;
      const isFailed = returned instanceof Error
        || (returned && typeof returned === 'object' && 'status' in returned && (returned as { status: number }).status >= 400);

      // For failed auth attempts, log with limited info
      if (isFailed) {
        const failPaths = new Set(['/sign-in/email', '/sign-up/email', '/change-password', '/reset-password']);
        if (failPaths.has(ctx.path)) {
          const ip = ctx.headers ? extractIp(ctx.headers) : null;
          const ua = ctx.headers?.get('user-agent') ?? null;
          ctx.context.runInBackground(
            logAuditEvent({
              userId: null,
              action: (mapping.action + '_FAILED') as AuditAction,
              resource: mapping.resource,
              resourceId: null,
              metadata: { path: ctx.path },
              ipAddress: ip,
              userAgent: ua,
            }),
          );
        }
        return;
      }

      const userId = ctx.context.newSession?.user?.id
        ?? ctx.context.session?.user?.id
        ?? null;

      const ip = ctx.headers ? extractIp(ctx.headers) : null;
      const ua = ctx.headers?.get("user-agent") ?? null;

      // Build metadata from body — whitelist safe fields only (IDs and roles, no PII)
      const SAFE_FIELDS = new Set(['userId', 'organizationId', 'memberId', 'invitationId', 'role', 'slug']);
      const body: Record<string, string> = {};
      if (ctx.body) {
        for (const [key, value] of Object.entries(ctx.body)) {
          if (SAFE_FIELDS.has(key) && typeof value === 'string' && value.length <= 255) {
            body[key] = value;
          }
        }
      }

      ctx.context.runInBackground(
        logAuditEvent({
          userId,
          action: mapping.action,
          resource: mapping.resource,
          resourceId: (body.organizationId ?? body.memberId ?? body.invitationId ?? body.userId ?? null) as string | null,
          metadata: Object.keys(body).length > 0 ? body : null,
          ipAddress: ip,
          userAgent: ua,
        }),
      );

      // Revoke all sessions for the target user after ban or role change
      const SESSION_REVOKE_PATHS = new Set(['/admin/ban-user', '/admin/set-role']);
      if (SESSION_REVOKE_PATHS.has(ctx.path) && body.userId) {
        ctx.context.runInBackground(
          getDrizzle()
            .delete(sessionTable)
            .where(eq(sessionTable.userId, body.userId))
            .then(() => { /* sessions revoked */ })
            .catch((err) => console.error('[AUTH] Failed to revoke sessions after', ctx.path, err)),
        );
      }
    }),
  },
  plugins: [
    username(),
    admin({
      ac,
      roles: {
        admin: adminRole,
        editor: editorRole,
        user: userRole,
      },
    }),
    organization({
      ac,
      roles: {
        owner: orgOwnerRole,
        admin: orgAdminRole,
        member: orgMemberRole,
      },
      dynamicAccessControl: { enabled: true },
      async sendInvitationEmail(data) {
        const rawBaseUrl = process.env.BETTER_AUTH_URL;
        if (!rawBaseUrl) {
          throw new Error('[AUTH] BETTER_AUTH_URL is required — set it in your environment variables.');
        }
        let baseUrl: string;
        try {
          const parsed = new URL(rawBaseUrl);
          if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid protocol');
          baseUrl = parsed.origin;
        } catch {
          throw new Error(`[AUTH] BETTER_AUTH_URL is invalid: "${rawBaseUrl}". Must be a valid http(s) URL.`);
        }
        const inviterLocale = (data.inviter.user as Record<string, unknown>).locale as Locale | undefined ?? DEFAULT_LOCALE;
        const inviteUrl = `${baseUrl}/${inviterLocale}/auth/${inviterLocale === 'fr' ? 'organisations' : 'organizations'}?org=${encodeURIComponent(data.organization.slug)}&invitation=${encodeURIComponent(data.id)}`;
        const { subject, html, text } = organizationInvitationTemplate({
          locale: inviterLocale,
          inviterName: data.inviter.user.name,
          orgName: data.organization.name,
          role: data.role ?? 'member',
          inviteUrl,
        });
        if (!isTest) import("@smtp/send").then(m => m.sendEmail({ to: data.email, subject, html, text })).catch(err => reportEmailFailure('org-invitation', data.inviter.user.id, err));
      },
      organizationHooks: {
        beforeDeleteOrganization: async (data) => {
          const org = data.organization;
          if (org.logo?.startsWith('/uploads/')) {
            try {
              await deleteUpload(org.logo);
            } catch { /* file may already be gone */ }
          }
        },
      },
    }),
    // ─── Brique h : 2FA TOTP, passkeys, connexion par code e-mail ───
    twoFactor({
      issuer: getTwoFactorIssuer(),
      // Codes de secours générés à l'activation ; TOTP 6 chiffres / 30 s (défaut).
    }),
    passkey(getPasskeyConfig()),
    ...(isEmailOtpEnabled()
      ? [emailOTP({
          expiresIn: EMAIL_OTP_EXPIRES_IN_SECONDS,
          // Pas de création de compte implicite via OTP : seuls les comptes existants.
          disableSignUp: true,
          async sendVerificationOTP({ email, otp, type }, ctx) {
            rememberOtpForTests(email, otp);
            const referer = ctx?.request?.headers.get("referer") ?? "";
            const locale = extractLocale(referer || "http://x/");
            const base = (process.env.BETTER_AUTH_URL || process.env.SITE_URL || "http://localhost:4321").replace(/\/$/, "");
            const { subject, html, text } = signInOtpTemplate({
              locale,
              code: otp,
              purpose: type,
              signInUrl: `${base}/${locale}/auth/${locale === "fr" ? "connexion" : "sign-in"}`,
              expiresInMinutes: Math.round(EMAIL_OTP_EXPIRES_IN_SECONDS / 60),
            });
            if (!isTest) import("@smtp/send").then(m => m.sendEmail({ to: email, subject, html, text })).catch(err => reportEmailFailure('sign-in-otp', null, err));
          },
        })]
      : []),
    ...(isTest ? [testUtils()] : []),
  ],
});
