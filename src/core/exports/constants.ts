/** Énumérations persistées de core/exports et core/imports (CHECK SQL, migration 0059). */
export const EXPORT_JOB_STATUSES = ["queued", "running", "completed", "failed", "cancelled", "expired"] as const;
export type ExportJobStatus = (typeof EXPORT_JOB_STATUSES)[number];
export const EXPORT_JOB_MODES = ["sync", "async", "scheduled", "api"] as const;
export type ExportJobMode = (typeof EXPORT_JOB_MODES)[number];
export const EXPORT_JOB_FORMATS = ["csv", "xlsx", "ods", "json", "ndjson", "zip"] as const;
export const IMPORT_JOB_STATUSES = ["uploaded", "simulated", "pending_approval", "applying", "applied", "failed", "reverted", "cancelled"] as const;
export type ImportJobStatus = (typeof IMPORT_JOB_STATUSES)[number];
