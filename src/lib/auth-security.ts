/**
 * Réglages de sécurité de Better Auth (H4), purs et testables :
 * - cookies : `httpOnly`, `SameSite=Lax`, `Secure` (et préfixe `__Secure-`) dès que l'URL publique
 *   est en https ;
 * - session : 7 jours d'inactivité maximum, prolongée au plus une fois par jour (`updateAge`) ; la
 *   durée **absolue** est plafonnée par le middleware selon les réglages d'exploitation (1–30 j) ;
 * - origines de confiance : BETTER_AUTH_URL, SITE_URL et ALLOWED_HOSTS (https) — rien d'autre.
 */
const DAY = 60 * 60 * 24;
export const SESSION_IDLE_SECONDS = 7 * DAY;
export const SESSION_UPDATE_AGE_SECONDS = DAY;

type Env = Readonly<Record<string, string | undefined>>;

const originOf = (value: string | undefined): string | null => {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin : null;
  } catch {
    return null;
  }
};

export function trustedOriginsFrom(env: Env): string[] {
  const out = new Set<string>();
  for (const v of [env.BETTER_AUTH_URL, env.SITE_URL]) {
    const o = originOf(v);
    if (o) out.add(o);
  }
  for (const host of (env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean)) {
    if (/^[a-z0-9.-]+(:\d+)?$/.test(host)) out.add(`https://${host}`);
  }
  return [...out];
}

export const usesSecureCookies = (env: Env) => (originOf(env.BETTER_AUTH_URL) ?? originOf(env.SITE_URL) ?? '').startsWith('https://');

export function authSecurityConfig(env: Env) {
  const secure = usesSecureCookies(env);
  return {
    trustedOrigins: trustedOriginsFrom(env),
    session: {
      expiresIn: SESSION_IDLE_SECONDS,
      updateAge: SESSION_UPDATE_AGE_SECONDS,
    },
    advanced: {
      useSecureCookies: secure,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax' as const, secure, path: '/' },
    },
  };
}

/** Code d'erreur d'envoi d'e-mail sans donnée personnelle (H6). */
export function emailFailureCode(err: unknown): string {
  const e = err as { code?: unknown; responseCode?: unknown; name?: unknown } | null;
  const raw = e && typeof e === 'object' ? (e.code ?? (e.responseCode != null ? `SMTP_${String(e.responseCode)}` : e.name)) : null;
  const code = String(raw ?? 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 40);
  return code || 'UNKNOWN';
}
