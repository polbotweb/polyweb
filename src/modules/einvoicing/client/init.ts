/**
 * Interactions back-office du module einvoicing (100 % module ES, conforme CSP stricte).
 */
import { actions } from "astro:actions";
import { toast } from "@atoms/toast";

const orgIdOf = (root: HTMLElement): string | null => root.dataset.organizationId || null;

export function initEInvoicing(): void {
  const root = document.querySelector<HTMLElement>("[data-einvoicing-root]");
  if (!root || root.dataset.einvoiceBound === "1") return;
  root.dataset.einvoiceBound = "1";

  const organizationId = orgIdOf(root);
  const statusOut = root.querySelector<HTMLOutputElement>("[data-einvoicing-status]");
  const say = (msg: string, isError = false) => {
    if (statusOut) statusOut.textContent = msg;
    if (isError) toast.error(msg);
    else toast.success(msg);
  };

  // Émission d'un brouillon unique
  root.querySelectorAll<HTMLButtonElement>("[data-einvoice-emit]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.einvoiceEmit;
      if (!id) return;
      btn.disabled = true;
      try {
        const { error } = await actions.einvoicing.emit({ organizationId, id });
        if (error) say(error.message, true);
        else { say("Facture électronique déposée auprès de la PA"); window.location.reload(); }
      } finally { btn.disabled = false; }
    });
  });

  // Validation & émission en lot
  const batchBtn = root.querySelector<HTMLButtonElement>("[data-einvoice-emit-batch]");
  batchBtn?.addEventListener("click", async () => {
    const ids = [...root.querySelectorAll<HTMLInputElement>("[data-einvoice-select]:checked")].map((cb) => cb.value);
    if (ids.length === 0) { say("Sélectionnez au moins un brouillon", true); return; }
    batchBtn.disabled = true;
    try {
      const { data, error } = await actions.einvoicing.emitBatch({ organizationId, ids });
      if (error) say(error.message, true);
      else {
        say(`Lot ${data?.batchId ?? ""} : ${data?.succeeded.length ?? 0} émise(s), ${data?.failed.length ?? 0} échec(s)`);
        window.location.reload();
      }
    } finally { batchBtn.disabled = false; }
  });

  // Relever les factures entrantes depuis la PA
  const pullBtn = root.querySelector<HTMLButtonElement>("[data-einvoice-pull]");
  pullBtn?.addEventListener("click", async () => {
    pullBtn.disabled = true;
    try {
      const { data, error } = await actions.einvoicing.pullIncoming({ organizationId });
      if (error) say(error.message, true);
      else { say(`${data?.length ?? 0} facture(s) entrante(s) réceptionnée(s)`); window.location.reload(); }
    } finally { pullBtn.disabled = false; }
  });

  // Synchroniser le statut AFNOR auprès de la PA
  root.querySelectorAll<HTMLButtonElement>("[data-einvoice-sync]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.einvoiceSync;
      if (!id) return;
      btn.disabled = true;
      try {
        const { error } = await actions.einvoicing.syncStatus({ organizationId, id });
        if (error) say(error.message, true);
        else { say("Statut AFNOR mis à jour"); window.location.reload(); }
      } finally { btn.disabled = false; }
    });
  });

  // Transition de cycle de vie AFNOR (Approuvée / Refusée / Encaissée)
  root.querySelectorAll<HTMLButtonElement>("[data-einvoice-transition]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.txId;
      const status = btn.dataset.einvoiceTransition as "APPROVED" | "REFUSED" | "PAID";
      if (!id || !status) return;
      btn.disabled = true;
      try {
        const { error } = await actions.einvoicing.recordStatus({ organizationId, id, status });
        if (error) say(error.message, true);
        else { say(`Statut mis à jour : ${status}`); window.location.reload(); }
      } finally { btn.disabled = false; }
    });
  });

  // Génération d'un lot e-reporting
  const erepForm = root.querySelector<HTMLFormElement>("[data-ereporting-form]");
  erepForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(erepForm);
    const { error } = await actions.einvoicing.generateEReporting({
      organizationId,
      flowType: String(fd.get("flowType")) as "b2c_transactions" | "b2b_international" | "payment_collection",
      periodStart: String(fd.get("periodStart")),
      periodEnd: String(fd.get("periodEnd")),
    });
    if (error) say(error.message, true);
    else { say("Lot e-reporting généré"); window.location.reload(); }
  });

  // Soumission d'un lot e-reporting
  root.querySelectorAll<HTMLButtonElement>("[data-ereporting-submit]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const batchId = btn.dataset.ereportingSubmit;
      if (!batchId) return;
      btn.disabled = true;
      try {
        const { error } = await actions.einvoicing.submitEReporting({ organizationId, batchId });
        if (error) say(error.message, true);
        else { say("Lot e-reporting transmis à la PA"); window.location.reload(); }
      } finally { btn.disabled = false; }
    });
  });

  // Recherche Annuaire PPF
  const dirForm = root.querySelector<HTMLFormElement>("[data-directory-form]");
  const dirResult = root.querySelector<HTMLElement>("[data-directory-result]");
  dirForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(dirForm);
    const sirenOrSiret = String(fd.get("sirenOrSiret") ?? "").trim();
    const forceRefresh = fd.get("forceRefresh") === "on";
    const { data, error } = await actions.einvoicing.lookupDirectory({ organizationId, sirenOrSiret, forceRefresh });
    if (error) { say(error.message, true); return; }
    if (dirResult && data) {
      dirResult.hidden = false;
      dirResult.textContent = `${data.entityName} (SIREN ${data.siren}) : ${data.paName} [${data.routingCode}] — Formats : ${data.acceptedFormats.join(", ")}`;
    }
    say("Entité résolue dans l'annuaire PPF");
    setTimeout(() => window.location.reload(), 600);
  });

  // Enregistrement des réglages PA
  const settingsForm = root.querySelector<HTMLFormElement>("[data-einvoice-settings-form]");
  settingsForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(settingsForm);
    const str = (k: string) => {
      const v = String(fd.get(k) ?? "").trim();
      return v || undefined;
    };
    const { error } = await actions.einvoicing.saveSettings({
      organizationId,
      enabled: fd.get("enabled") === "on",
      defaultProvider: String(fd.get("defaultProvider")) as "sandbox" | "chorus_pro" | "peppol" | "pdp_generic",
      providerPreset: String(fd.get("providerPreset")) as "custom" | "pennylane" | "tiime" | "kolecto" | "esker" | "cegid",
      environment: String(fd.get("environment")) as "sandbox" | "production",
      preferredFormat: String(fd.get("preferredFormat")) as "facturx" | "ubl" | "cii",
      facturxProfile: String(fd.get("facturxProfile")) as "minimum" | "basic" | "en16931" | "extended",
      emissionMode: String(fd.get("emissionMode")) as "draft_batch" | "auto_on_validate",
      ereportingEnabled: fd.get("ereportingEnabled") === "on",
      ereportingFrequency: String(fd.get("ereportingFrequency")) as "decadal" | "monthly",
      paBaseUrl: String(fd.get("paBaseUrl") ?? "").trim() || null,
      paAuthType: String(fd.get("paAuthType")) as "none" | "api_key" | "bearer" | "oauth2_client_credentials",
      paClientId: String(fd.get("paClientId") ?? "").trim() || null,
      paClientSecret: str("paClientSecret"),
      paApiKey: str("paApiKey"),
      paWebhookSecret: str("paWebhookSecret"),
      chorusTechUser: String(fd.get("chorusTechUser") ?? "").trim() || null,
      chorusTechPassword: str("chorusTechPassword"),
      chorusServiceCode: String(fd.get("chorusServiceCode") ?? "").trim() || null,
      peppolParticipantId: String(fd.get("peppolParticipantId") ?? "").trim() || null,
      ppfDirectoryUrl: String(fd.get("ppfDirectoryUrl") ?? "").trim() || null,
      vatExemptionOverrides: {
        E: { code: str("exemptCode_E") ?? null, text: str("exemptText_E") ?? null },
        K: { text: str("exemptText_K") ?? null },
        G: { text: str("exemptText_G") ?? null },
        AE: { text: str("exemptText_AE") ?? null },
        O: { text: str("exemptText_O") ?? null },
      },
    });
    if (error) say(error.message, true);
    else say(settingsForm.dataset.savedLabel ?? "Réglages enregistrés");
  });

  // Test connexion PA
  const testBtn = root.querySelector<HTMLButtonElement>("[data-einvoice-test-conn]");
  testBtn?.addEventListener("click", async () => {
    testBtn.disabled = true;
    try {
      const { data, error } = await actions.einvoicing.testConnection({ organizationId });
      if (error) say(error.message, true);
      else say(`${data?.detail ?? "Connexion OK"} (${data?.latencyMs ?? 0} ms)`);
    } finally { testBtn.disabled = false; }
  });
}
