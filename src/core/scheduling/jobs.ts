/**
 * Inventaire des tâches planifiées de la plateforme (H10). Fréquences en UTC.
 * Ajouter une route sous `src/pages/api/cron/` impose de la déclarer ici (test de contrat).
 */
import { registerCronJob } from "./registry";

const JOBS = [
  { key: "notifications", schedule: "* * * * *", module: "notifications", description: { fr: "Envoie l’outbox e-mail (verrou de ligne, backoff, file morte).", en: "Sends the email outbox (row lock, backoff, dead letters)." } },
  { key: "webhooks", schedule: "* * * * *", module: "webhooks", description: { fr: "Relance les livraisons de webhooks dues et reprend l’outbox d’événements.", en: "Retries due webhook deliveries and resumes the event outbox." } },
  { key: "exports", schedule: "* * * * *", module: "exports", description: { fr: "Traite les exports et imports asynchrones, planifications d’exports.", en: "Processes asynchronous exports/imports and scheduled exports." } },
  { key: "privacy", schedule: "* * * * *", module: "core", ops: true, description: { fr: "Prépare les exports RGPD volumineux (fichier privé, lien signé).", en: "Builds large GDPR data exports (private file, signed link)." } },
  { key: "search", schedule: "*/5 * * * *", module: "search", description: { fr: "Indexation incrémentale de la recherche (balayage des entrées modifiées).", en: "Incremental search indexing (sweep of changed entries)." } },
  { key: "publish", schedule: "*/5 * * * *", module: "cms", description: { fr: "Publication / dépublication programmées, purge de la corbeille, exports FEC mensuels.", en: "Scheduled publish/unpublish, trash purge, monthly FEC exports." } },
  { key: "payments-expire", schedule: "*/10 * * * *", module: "payments", description: { fr: "Expire les paiements abandonnés et rejoue les remboursements incertains.", en: "Expires abandoned payments and replays uncertain refunds." } },
  { key: "backup", schedule: "*/15 * * * *", module: "core", ops: true, maxDurationSeconds: 3600, description: { fr: "Sauvegarde chiffrée quotidienne à l’heure locale réglée (défaut 02:30 Europe/Paris), copie externe, rotation.", en: "Daily encrypted backup at the configured local time (default 02:30 Europe/Paris), offsite copy, rotation." } },
  { key: "housekeeping", schedule: "17 * * * *", module: "core", ops: true, description: { fr: "Ménage : limites de débit expirées, journal d’invalidation, rétention (e-mails, webhooks, formulaires, crons, CSP, consentements).", en: "Housekeeping: expired rate limits, invalidation journal, retention (emails, webhooks, forms, crons, CSP, consents)." } },
  { key: "banking", schedule: "5 * * * *", module: "banking", description: { fr: "Banque : chaque organisation à son heure (flux, rapprochement, résumé quotidien).", en: "Banking: each organization at its hour (feeds, reconciliation, daily summary)." } },
  { key: "purchasing", schedule: "10 * * * *", module: "purchasing", description: { fr: "Réapprovisionnement automatique à l’heure réglée par tenant.", en: "Automatic reordering at each tenant’s configured hour." } },
  { key: "einvoicing", schedule: "20 * * * *", module: "einvoicing", description: { fr: "Facturation électronique : statuts AFNOR des transmissions ouvertes et relève des factures entrantes, par organisation activée.", en: "E-invoicing: AFNOR statuses of open transmissions and incoming invoice pull, per enabled organization." } },
  { key: "classifieds", schedule: "25 * * * *", module: "classifieds", description: { fr: "Expiration des petites annonces et relances avant échéance.", en: "Classified ads expiry and pre-expiry reminders." } },
  { key: "reminders", schedule: "0 7 * * *", module: "notifications", description: { fr: "Relances quotidiennes (factures échues…), idempotentes.", en: "Daily reminders (overdue invoices…), idempotent." } },
  { key: "fx-rates", schedule: "30 15 * * 1-5", module: "multi-currency", description: { fr: "Import des taux de change BCE (jours ouvrés).", en: "ECB exchange rates import (business days)." } },
  { key: "audit-retention", schedule: "40 2 * * *", module: "audit", ops: true, description: { fr: "Purge du journal d’audit au-delà de la rétention.", en: "Purges the audit log beyond retention." } },
  { key: "search-reindex", schedule: "0 3 * * 0", module: "search", maxDurationSeconds: 1800, description: { fr: "Réindexation complète hebdomadaire.", en: "Weekly full reindex." } },
] as const;

let registered = false;
export function ensureCronJobsRegistered(): void {
  if (registered) return;
  registered = true;
  for (const job of JOBS) registerCronJob(job);
}
ensureCronJobsRegistered();
