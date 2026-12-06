/**
 * Échantillons de latence en mémoire (H15) : fenêtre glissante des 500 dernières mesures par
 * groupe, p50 / p95 calculés à la demande. Aucun service tiers, aucune donnée de requête.
 */
export type LatencyGroup = 'public' | 'api' | 'admin' | 'ready';
const SIZE = 500;
const samples = new Map<LatencyGroup, number[]>();

export function recordLatency(group: LatencyGroup, ms: number): void {
  if (!Number.isFinite(ms) || ms < 0) return;
  const list = samples.get(group) ?? [];
  list.push(ms);
  if (list.length > SIZE) list.splice(0, list.length - SIZE);
  samples.set(group, list);
}

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[index]!);
}

export function latencySummary(): Record<LatencyGroup, { count: number; p50: number | null; p95: number | null }> {
  const out = {} as Record<LatencyGroup, { count: number; p50: number | null; p95: number | null }>;
  for (const group of ['public', 'api', 'admin', 'ready'] as const) {
    const list = samples.get(group) ?? [];
    out[group] = { count: list.length, p50: percentile(list, 50), p95: percentile(list, 95) };
  }
  return out;
}

export function resetLatency(): void {
  samples.clear();
}
