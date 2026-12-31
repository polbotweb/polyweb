/**
 * Client interactif du module Comptabilité générale (back-office uniquement) :
 * - Soumission de formulaires `[data-acc-form]` vers `actions.accounting.*`
 * - Boutons d'action unitaire `[data-acc-action]`
 * - Saisie multi-lignes d'écritures manuelles (OD) avec calcul temps réel Débit / Crédit / Écart
 * - Sélection multi-lignes pour le lettrage manuel avec calcul temps réel de l'écart
 */
import { actions } from "astro:actions";

const accActions = (actions as unknown as Record<string, Record<string, (input: Record<string, unknown>) => Promise<{ data?: unknown; error?: { message: string } }>>>).accounting ?? {};

function showFeedback(el: HTMLElement | null, message: string, isError = false) {
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  el.className = isError ? "text-sm font-medium text-destructive" : "text-sm font-medium text-emerald-700 dark:text-emerald-400";
}

function parseFormPayload(form: HTMLFormElement): Record<string, unknown> {
  const fd = new FormData(form);
  const out: Record<string, unknown> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("line_")) continue;
    const input = form.elements.namedItem(k) as HTMLInputElement | null;
    if (input?.type === "checkbox") continue;
    if (input?.dataset.type === "int") out[k] = Number.parseInt(String(v), 10) || 0;
    else if (input?.dataset.type === "eur") out[k] = Math.round((Number.parseFloat(String(v).replace(",", ".")) || 0) * 100);
    else if (input?.dataset.type === "nullable") out[k] = String(v).trim() || null;
    else out[k] = String(v);
  }
  for (const cb of form.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name]')) {
    out[cb.name] = cb.checked;
  }
  // Lignes d'écriture dynamique si présentes
  const lineRows = form.querySelectorAll<HTMLElement>("[data-entry-line]");
  if (lineRows.length > 0) {
    const lines: Record<string, unknown>[] = [];
    for (const row of lineRows) {
      const code = row.querySelector<HTMLInputElement>('[name="line_account"]')?.value.trim() ?? "";
      const aux = row.querySelector<HTMLInputElement>('[name="line_aux"]')?.value.trim() || null;
      const label = row.querySelector<HTMLInputElement>('[name="line_label"]')?.value.trim() ?? "";
      const debit = Math.round((Number.parseFloat((row.querySelector<HTMLInputElement>('[name="line_debit"]')?.value ?? "0").replace(",", ".")) || 0) * 100);
      const credit = Math.round((Number.parseFloat((row.querySelector<HTMLInputElement>('[name="line_credit"]')?.value ?? "0").replace(",", ".")) || 0) * 100);
      if (code && (debit > 0 || credit > 0)) {
        lines.push({ accountCode: code, auxAccount: aux, label, debitMinor: debit, creditMinor: credit });
      }
    }
    out.lines = lines;
  }
  const orgId = form.dataset.orgId ?? "";
  out.organizationId = orgId || null;
  return out;
}

export function initAccountingAdmin(): void {
  // 1. Formulaires génériques [data-acc-form]
  for (const form of document.querySelectorAll<HTMLFormElement>("form[data-acc-form]")) {
    if (form.dataset.bound) continue;
    form.dataset.bound = "1";
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const actionName = form.dataset.accForm ?? "";
      const fn = accActions[actionName];
      const feedback = form.querySelector<HTMLElement>("[data-acc-feedback]");
      if (!fn) return showFeedback(feedback, `Action introuvable : ${actionName}`, true);
      const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      try {
        const payload = parseFormPayload(form);
        const res = await fn(payload);
        if (res.error) {
          showFeedback(feedback, res.error.message, true);
        } else {
          showFeedback(feedback, form.dataset.done || "OK", false);
          if (form.dataset.reload !== "false") window.location.reload();
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  // 2. Boutons d'action [data-acc-action]
  for (const btn of document.querySelectorAll<HTMLButtonElement>("button[data-acc-action]")) {
    if (btn.dataset.bound) continue;
    btn.dataset.bound = "1";
    btn.addEventListener("click", async () => {
      if (btn.dataset.confirm && !window.confirm(btn.dataset.confirm)) return;
      const actionName = btn.dataset.accAction ?? "";
      const fn = accActions[actionName];
      if (!fn) return;
      btn.disabled = true;
      const feedback = document.querySelector<HTMLElement>("[data-acc-global-feedback]");
      try {
        const payload = JSON.parse(btn.dataset.payload ?? "{}") as Record<string, unknown>;
        const res = await fn(payload);
        if (res.error) {
          showFeedback(feedback, res.error.message, true);
        } else {
          showFeedback(feedback, btn.dataset.done || "OK", false);
          if (btn.dataset.reload !== "false") window.location.reload();
        }
      } finally {
        btn.disabled = false;
      }
    });
  }

  // 3. Ajout dynamique de lignes d'écriture OD + balance live
  const addLineBtn = document.querySelector<HTMLButtonElement>("[data-add-entry-line]");
  const linesBody = document.querySelector<HTMLElement>("[data-entry-lines]");
  if (addLineBtn && linesBody) {
    const updateTotals = () => {
      let d = 0; let c = 0;
      for (const row of linesBody.querySelectorAll<HTMLElement>("[data-entry-line]")) {
        d += Math.round((Number.parseFloat((row.querySelector<HTMLInputElement>('[name="line_debit"]')?.value ?? "0").replace(",", ".")) || 0) * 100);
        c += Math.round((Number.parseFloat((row.querySelector<HTMLInputElement>('[name="line_credit"]')?.value ?? "0").replace(",", ".")) || 0) * 100);
      }
      const el = document.querySelector<HTMLElement>("[data-entry-balance]");
      if (el) {
        const diff = d - c;
        el.textContent = `${(d / 100).toFixed(2)} € / ${(c / 100).toFixed(2)} € (Δ ${(diff / 100).toFixed(2)} €)`;
      }
    };
    linesBody.addEventListener("input", updateTotals);
    addLineBtn.addEventListener("click", () => {
      const first = linesBody.querySelector<HTMLElement>("[data-entry-line]");
      if (!first) return;
      const clone = first.cloneNode(true) as HTMLElement;
      for (const inp of clone.querySelectorAll<HTMLInputElement>("input")) inp.value = "";
      linesBody.appendChild(clone);
      updateTotals();
    });
    updateTotals();
  }

  // 4. Lettrage manuel : sélection multiple + écart temps réel
  const letterBtn = document.querySelector<HTMLButtonElement>("[data-manual-letter-btn]");
  const letterDelta = document.querySelector<HTMLElement>("[data-letter-delta]");
  if (letterBtn) {
    const checks = () => [...document.querySelectorAll<HTMLInputElement>('input[data-letter-check]:checked')];
    const refresh = () => {
      const selected = checks();
      let delta = 0;
      for (const cb of selected) delta += Number(cb.dataset.debit || 0) - Number(cb.dataset.credit || 0);
      if (letterDelta) letterDelta.textContent = `${(delta / 100).toFixed(2)} €`;
      letterBtn.disabled = selected.length < 2 || delta !== 0;
    };
    document.addEventListener("change", (ev) => {
      if ((ev.target as HTMLElement)?.matches?.("input[data-letter-check]")) refresh();
    });
    letterBtn.addEventListener("click", async () => {
      const lineIds = checks().map((cb) => cb.value);
      const orgId = letterBtn.dataset.orgId || null;
      const fn = accActions.letterLines;
      if (!fn || lineIds.length < 2) return;
      letterBtn.disabled = true;
      const res = await fn({ organizationId: orgId, lineIds });
      if (res.error) {
        showFeedback(document.querySelector<HTMLElement>("[data-acc-global-feedback]"), res.error.message, true);
        refresh();
      } else {
        window.location.reload();
      }
    });
    refresh();
  }
}

if (typeof window !== "undefined") {
  initAccountingAdmin();
}
