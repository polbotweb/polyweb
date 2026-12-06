/** H10 — registre des tâches planifiées : chaque route cron est déclarée et réciproquement. */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { cronLockKey, isCronExpression, listCronJobs } from '@/core/scheduling/registry';
import '@/core/scheduling/jobs';

const routes = readdirSync(join(process.cwd(), 'src/pages/api/cron')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)).sort();

describe('cron registry (H10)', () => {
  it('every cron route is declared, every declared job has a route', () => {
    expect(listCronJobs().map((j) => j.key).sort()).toEqual(routes);
  });
  it('valid schedules, distinct lock keys, ops jobs flagged', () => {
    const keys = new Set<number>();
    for (const j of listCronJobs()) {
      expect(isCronExpression(j.schedule), j.key).toBe(true);
      keys.add(cronLockKey(j.key));
      expect(j.description.fr && j.description.en).toBeTruthy();
    }
    expect(keys.size).toBe(listCronJobs().length);
    expect(listCronJobs().filter((j) => j.ops).map((j) => j.key)).toEqual(expect.arrayContaining(['backup', 'housekeeping']));
    expect(isCronExpression('*/5 * * * *')).toBe(true);
    expect(isCronExpression('every minute')).toBe(false);
  });
  it('every cron route uses cronRoute (auth + lock + journal) and exposes GET for Vercel', async () => {
    const { readFileSync } = await import('node:fs');
    for (const r of routes) {
      const src = readFileSync(join(process.cwd(), 'src/pages/api/cron', `${r}.ts`), 'utf8');
      expect(src, r).toContain(`cronRoute("${r}"`);
      expect(src, r).toContain('export const GET = POST');
    }
  });
});
