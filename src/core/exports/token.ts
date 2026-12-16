/**
 * Jetons de téléchargement signés (E8) : `<payload base64url>.<HMAC-SHA256 base64url>`, clé dérivée
 * de POLYWEB_SIGNING_SECRET avec le domaine propre `polyweb:export-download:` (un jeton d'aperçu ou
 * de désabonnement n'est jamais accepté ici, et inversement). Claims : job, utilisateur, expiration.
 * Le jeton seul ne suffit pas : la route exige AUSSI la session du même utilisateur et re-contrôle
 * ses permissions (un lien fuité ne sert à rien). Comparaison à temps constant, taille bornée.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { Effect, Schema } from "effect";
import { UnauthorizedError } from "@/lib/effect/errors";
import { decode } from "@/lib/effect/schema";

export const DOWNLOAD_DOMAIN = "polyweb:export-download";
const MAX_TOKEN_LENGTH = 512;

export const DownloadClaims = Schema.Struct({
  j: Schema.String.pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(64))),
  u: Schema.String.pipe(Schema.check(Schema.isMinLength(1), Schema.isMaxLength(64))),
  x: Schema.Number.pipe(Schema.check(Schema.isInt())),
});
export type DownloadClaims = typeof DownloadClaims.Type;

const mac = (secret: string, payload: string, domain: string) => createHmac("sha256", `${domain}:${secret}`).update(payload).digest("base64url");

export const signDownloadToken = (secret: string, claims: DownloadClaims, domain = DOWNLOAD_DOMAIN): string => {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${mac(secret, payload, domain)}`;
};

const invalid = (reason: string) => new UnauthorizedError({ reason });

/** Vérifie signature, forme, expiration et rattachement à l'utilisateur de la session. */
export const verifyDownloadToken = (secret: string, token: string, expected: { readonly jobId: string; readonly userId: string; readonly nowSeconds: number }, domain = DOWNLOAD_DOMAIN) =>
  Effect.gen(function* () {
    if (token.length > MAX_TOKEN_LENGTH) return yield* invalid("Malformed download token");
    const [payload, sig, extra] = token.split(".");
    if (!payload || !sig || extra !== undefined) return yield* invalid("Malformed download token");
    const want = Buffer.from(mac(secret, payload, domain));
    const given = Buffer.from(sig);
    if (want.length !== given.length || !timingSafeEqual(want, given)) return yield* invalid("Bad download signature");
    const raw = yield* Effect.try({ try: () => JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as unknown, catch: () => invalid("Malformed download payload") });
    const claims = yield* decode(DownloadClaims)(raw).pipe(Effect.mapError(() => invalid("Malformed download payload")));
    if (claims.x <= expected.nowSeconds) return yield* invalid("Download link expired");
    if (claims.j !== expected.jobId) return yield* invalid("Download token job mismatch");
    if (claims.u !== expected.userId) return yield* invalid("Download token user mismatch");
    return claims;
  });
