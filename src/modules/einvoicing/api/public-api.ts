import { desc, eq } from "drizzle-orm";
import { getDrizzle } from "@database/drizzle";
import type { ApiResourceDefinition, ModuleApiDeclaration } from "@/core/api/contract";
import { iso, tableReader } from "@/core/api/table";
import { EINVOICE_LIFECYCLE_STATUSES } from "@/core/einvoice";
import { EINVOICE_DIRECTIONS, einvoiceTransmissions } from "../schema";

type Row = typeof einvoiceTransmissions.$inferSelect;

export const serializeTransmission = (r: Row) => ({
  id: r.id,
  direction: r.direction,
  sourceModule: r.sourceModule,
  sourceDocumentId: r.sourceDocumentId,
  documentNumber: r.documentNumber,
  documentType: r.documentType,
  provider: r.provider,
  format: r.format,
  profile: r.profile,
  lifecycleStatus: r.lifecycleStatus,
  externalId: r.externalId,
  counterpartyName: r.counterpartyName,
  counterpartySiren: r.counterpartySiren,
  currency: r.currency,
  netMinor: r.netMinor,
  taxMinor: r.taxMinor,
  grossMinor: r.grossMinor,
  issueDate: r.issueDate,
  dueDate: r.dueDate,
  payloadSha256: r.payloadSha256,
  transmittedAt: iso(r.transmittedAt),
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const reader = tableReader<Row, ReturnType<typeof serializeTransmission>>(
  {
    name: "einvoice-transmissions",
    columns: { id: einvoiceTransmissions.id, createdAt: einvoiceTransmissions.createdAt, organizationId: einvoiceTransmissions.organizationId },
    select: (where, limit) =>
      getDrizzle().select().from(einvoiceTransmissions).where(where).orderBy(desc(einvoiceTransmissions.createdAt), desc(einvoiceTransmissions.id)).limit(limit),
    filters: [
      { name: "status", description: "Statut AFNOR XP Z12-012.", values: EINVOICE_LIFECYCLE_STATUSES, where: (v) => eq(einvoiceTransmissions.lifecycleStatus, v as Row["lifecycleStatus"]) },
      { name: "direction", description: "Sens (outbound / inbound).", values: EINVOICE_DIRECTIONS, where: (v) => eq(einvoiceTransmissions.direction, v as Row["direction"]) },
    ],
  },
  serializeTransmission,
);

const resource: ApiResourceDefinition<ReturnType<typeof serializeTransmission>> = {
  name: "einvoice-transmissions",
  module: "einvoicing",
  description: "Transmissions de factures électroniques France 2026 (Factur-X / UBL 2.1 / CII).",
  scope: "einvoicing:read",
  filters: reader.filters,
  schema: {
    properties: {
      id: { type: "string" }, direction: { type: "string" }, sourceModule: { type: "string" },
      sourceDocumentId: { type: "string", nullable: true }, documentNumber: { type: "string" },
      documentType: { type: "string" }, provider: { type: "string" }, format: { type: "string" },
      profile: { type: "string" }, lifecycleStatus: { type: "string" }, externalId: { type: "string", nullable: true },
      counterpartyName: { type: "string" }, counterpartySiren: { type: "string", nullable: true },
      currency: { type: "string" }, netMinor: { type: "integer" }, taxMinor: { type: "integer" }, grossMinor: { type: "integer" },
      issueDate: { type: "string" }, dueDate: { type: "string", nullable: true },
      payloadSha256: { type: "string", nullable: true }, transmittedAt: { type: "string", format: "date-time", nullable: true },
      createdAt: { type: "string", format: "date-time" }, updatedAt: { type: "string", format: "date-time" },
    },
    required: ["id", "direction", "documentNumber", "provider", "format", "lifecycleStatus", "createdAt"],
  },
  list: reader.list,
  get: reader.get,
};

export const einvoicingApi: ModuleApiDeclaration = {
  module: "einvoicing",
  resources: [resource as ApiResourceDefinition<unknown>],
  events: [
    { name: "einvoicing.submitted", description: "Facture électronique déposée auprès de la PA." },
    { name: "einvoicing.status_changed", description: "Changement de statut AFNOR XP Z12-012." },
    { name: "einvoicing.incoming_received", description: "Facture fournisseur entrante reçue et importée en brouillon." },
    { name: "einvoicing.ereporting_submitted", description: "Lot e-reporting transmis à la PA." },
  ],
};
