/**
 * Plafond d'upload média (H13) : réglable par organisation (`media.maxUploadMb`, défaut 2 Mo, 1–20 Mo).
 * Contrôle en deux temps : `Content-Length` déclaré rejeté **avant** lecture du corps (middleware pour le
 * plafond absolu, route pour le plafond de l'organisation), puis taille réelle du fichier dans
 * `prepareUpload` (un client qui ment sur l'en-tête est arrêté au même plafond).
 */
import { Effect } from "effect";
import { OPS_LIMITS } from "../settings";
import { getOpsSettings } from "./settings";

/** Marge pour les en-têtes multipart et champs annexes. */
export const MULTIPART_OVERHEAD_BYTES = 64 * 1024;
/** Plafond absolu (borne haute réglable), appliqué avant toute bufferisation. */
export const MEDIA_HARD_LIMIT_BYTES = OPS_LIMITS.maxUploadMb[1] * 1024 * 1024;
/** Routes d'upload média soumises au rejet précoce. */
export const MEDIA_UPLOAD_PATHS = ["/api/upload", "/_actions/uploadMediaFile", "/_actions/uploadMediaFile/"] as const;

export const mediaUploadMaxBytes = (organizationId: string | null) =>
  getOpsSettings(organizationId).pipe(Effect.map((s) => s.media.maxUploadMb * 1024 * 1024));

/** Vrai si le corps annoncé dépasse le plafond (+ marge multipart). Sans en-tête : décidé plus tard. */
export function declaredBodyTooLarge(headers: Headers, maxBytes: number): boolean {
  const raw = headers.get("content-length");
  if (!raw || !/^\d+$/.test(raw)) return false;
  return Number(raw) > maxBytes + MULTIPART_OVERHEAD_BYTES;
}

export const isMediaUploadPath = (pathname: string) => (MEDIA_UPLOAD_PATHS as readonly string[]).includes(pathname);
