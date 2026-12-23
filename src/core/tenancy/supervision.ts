/**
 * Mode supervision Super-Admin multi-organisations (Phase 0A).
 *
 * Lorsqu'un administrateur global entre dans le back-office d'une organisation dont il n'est pas
 * membre (ou via la console Super-Admin), le mode supervision est activé, affiché via un bandeau
 * visible et systématiquement tracé dans audit_log.
 */
import { Effect } from 'effect';
import { extractIp, logAuditEventEffect } from '@/lib/audit';

export const SUPERVISION_COOKIE = 'pw_supervision_org';
const SUPERVISION_MAX_AGE_SECONDS = 60 * 60; // 1 heure
const ACCESS_THROTTLE_MS = 60_000;

const lastLogged = new Map<string, number>();

/** Parse le slug d'organisation supervisée depuis l'en-tête Cookie. */
export function readSupervisionCookie(headers: Headers): string | null {
  const raw = headers.get('cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === SUPERVISION_COOKIE) {
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      return val || null;
    }
  }
  return null;
}

/** Construit l'en-tête Set-Cookie pour démarrer la supervision d'une organisation. */
export function buildSupervisionSetCookie(orgSlug: string, secure: boolean): string {
  const parts = [
    `${SUPERVISION_COOKIE}=${encodeURIComponent(orgSlug)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SUPERVISION_MAX_AGE_SECONDS}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

/** Construit l'en-tête Set-Cookie pour quitter le mode supervision. */
export function buildSupervisionClearCookie(secure: boolean): string {
  const parts = [
    `${SUPERVISION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

/** Journalise l'accès en mode supervision (dédoublonné par utilisateur/org/chemin sur 60 s). */
export const recordSupervisionAccess = (input: {
  userId: string;
  organizationId: string;
  organizationSlug: string;
  path: string;
  headers: Headers;
  clientAddress?: string | null;
}) => {
  const key = `${input.userId}:${input.organizationId}:${input.path}`;
  const now = Date.now();
  const prev = lastLogged.get(key);
  if (prev && now - prev < ACCESS_THROTTLE_MS) {
    return Effect.void;
  }
  lastLogged.set(key, now);
  if (lastLogged.size > 500) {
    for (const [k, ts] of lastLogged) {
      if (now - ts >= ACCESS_THROTTLE_MS) lastLogged.delete(k);
    }
  }
  return logAuditEventEffect({
    userId: input.userId,
    action: 'tenancy.supervision.access',
    organizationId: input.organizationId,
    module: 'tenancy',
    resource: 'organization',
    resourceId: input.organizationId,
    metadata: { organizationSlug: input.organizationSlug, path: input.path },
    ipAddress: extractIp(input.headers, input.clientAddress ?? null),
    userAgent: input.headers.get('user-agent'),
  });
};

/** Journalise l'entrée explicite en mode supervision depuis la console Super-Admin. */
export const logSupervisionStart = (input: {
  userId: string;
  organizationId: string;
  organizationSlug: string;
  headers: Headers;
  clientAddress?: string | null;
}) =>
  logAuditEventEffect({
    userId: input.userId,
    action: 'tenancy.supervision.start',
    organizationId: input.organizationId,
    module: 'tenancy',
    resource: 'organization',
    resourceId: input.organizationId,
    metadata: { organizationSlug: input.organizationSlug },
    ipAddress: extractIp(input.headers, input.clientAddress ?? null),
    userAgent: input.headers.get('user-agent'),
  });

/** Journalise la sortie du mode supervision. */
export const logSupervisionStop = (input: {
  userId: string;
  organizationId?: string | null;
  organizationSlug?: string | null;
  headers: Headers;
  clientAddress?: string | null;
}) =>
  logAuditEventEffect({
    userId: input.userId,
    action: 'tenancy.supervision.stop',
    organizationId: input.organizationId ?? null,
    module: 'tenancy',
    resource: 'organization',
    resourceId: input.organizationId ?? null,
    metadata: { organizationSlug: input.organizationSlug ?? null },
    ipAddress: extractIp(input.headers, input.clientAddress ?? null),
    userAgent: input.headers.get('user-agent'),
  });
