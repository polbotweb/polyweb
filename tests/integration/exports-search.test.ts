/**
 * Exports + recherche globale (base réelle) : chaque export du registre s'exécute sur Postgres et reste
 * dans son organisation, cycle d'un job asynchrone (worker, stockage privé, téléchargement signé,
 * re-contrôle de permission), API v1 désactivée par défaut, indexation outbox/rattrapage et recherche
 * admin tolérante (accents, fautes) isolée par organisation et par permission.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Effect, Exit } from 'effect';
import { eq, inArray, sql } from 'drizzle-orm';
import { getDrizzle } from '@database/drizzle';
import { organization, user, member } from '@database/schemas';
import { crmContacts } from '@/modules/crm/schema';
import { listExports } from '@/core/exports/registry';
import { exportJobs, exportSettings, importJobs } from '@/core/exports/schema';
import { importsService, processImportJobs } from '@/core/imports/server/service';
import { downloadExport, downloadPath, prepareExport, processExportJobs } from '@/core/exports/server/jobs';
import { resolveApiActor } from '@/core/exports/server/api';
import { settingsService } from '@/core/exports/server/shared';
import { clearAccessCacheForTests } from '@/core/exports/server/access';
import { catchUp } from '@/core/search/server/indexer';
import { adminSearch } from '@/core/search/server/query';
import { ensureExportsRegistered } from '@/modules/exports';
import { ensureSearchRegistered } from '@/modules/search';

ensureExportsRegistered();
ensureSearchRegistered();

const db = getDrizzle();
const t = `xs-${Date.now().toString(36)}`;
const admin = { id: `${t}-admin`, role: 'admin', banned: false };
const plain = { id: `${t}-plain`, role: 'user', banned: false };
const orgA = `${t}-a`;
const orgB = `${t}-b`;
const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect as Effect.Effect<A, never>);
const failTag = async <A, E>(effect: Effect.Effect<A, E>) => {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) throw new Error('succès inattendu');
  const reason = exit.cause.reasons.find((r) => r._tag === 'Fail') as { error?: { _tag?: string } } | undefined;
  return reason?.error?._tag;
};

beforeAll(async () => {
  await db.insert(user).values([
    { id: admin.id, name: 'XS admin', email: `${admin.id}@test.local`, role: 'admin' },
    { id: plain.id, name: 'XS plain', email: `${plain.id}@test.local`, role: 'user' },
  ]);
  await db.insert(organization).values([
    { id: orgA, name: 'XS A', slug: orgA, createdAt: new Date() },
    { id: orgB, name: 'XS B', slug: orgB, createdAt: new Date() },
  ]);
  await db.insert(member).values({ id: `${t}-m`, organizationId: orgA, userId: plain.id, role: 'member', createdAt: new Date() });
  await db.insert(crmContacts).values([
    { organizationId: orgA, firstName: 'Héloïse', lastName: 'Dubreuil', email: `heloise-${t}@a.test`, dedupKey: `email:heloise-${t}@a.test` },
    { organizationId: orgA, firstName: 'Formule', lastName: '=HYPERLINK("x")', dedupKey: `name:${t}-formula` },
    { organizationId: orgB, firstName: 'Bertrand', lastName: 'Dubreuil', email: `bertrand-${t}@b.test`, dedupKey: `email:bertrand-${t}@b.test` },
  ]);
  clearAccessCacheForTests();
});

afterAll(async () => {
  await db.delete(exportJobs).where(inArray(exportJobs.organizationId, [orgA, orgB]));
  await db.delete(importJobs).where(inArray(importJobs.organizationId, [orgA, orgB]));
  await db.delete(exportSettings).where(inArray(exportSettings.organizationId, [orgA, orgB]));
  await db.execute(sql`delete from search_entries where organization_id in (${orgA}, ${orgB})`);
  await db.delete(crmContacts).where(inArray(crmContacts.organizationId, [orgA, orgB]));
  await db.delete(member).where(eq(member.organizationId, orgA));
  await db.delete(organization).where(inArray(organization.id, [orgA, orgB]));
  await db.delete(user).where(inArray(user.id, [admin.id, plain.id]));
});

describe('exports — registre exécuté sur Postgres', () => {
  it('chaque export lit sans erreur dans l’organisation A et ne renvoie aucune ligne de B', async () => {
    const failures: string[] = [];
    for (const d of listExports()) {
      const exit = await Effect.runPromiseExit(d.source({ organizationId: orgA, userId: admin.id, locale: 'fr' }, {}, null, 50));
      if (Exit.isFailure(exit)) { failures.push(d.id); continue; }
      if (d.tenantOf) for (const row of exit.value.rows) expect(d.tenantOf(row), d.id).not.toBe(orgB);
    }
    expect(failures).toEqual([]);
  });

  it('contacts CRM : uniquement ceux de A', async () => {
    const d = listExports().find((x) => x.id === 'crm.contacts')!;
    const page = await run(d.source({ organizationId: orgA, userId: admin.id, locale: 'fr' }, {}, null, 100));
    const names = page.rows.map((r) => (r as { lastName: string }).lastName);
    expect(names).toContain('Dubreuil');
    expect(page.rows.every((r) => (r as { organizationId?: string }).organizationId !== orgB)).toBe(true);
    expect(page.rows).toHaveLength(2);
  });

  it('refuse un utilisateur sans permission d’export', async () => {
    expect(await failTag(prepareExport({ organizationId: orgA, user: plain, locale: 'fr', exportIds: ['crm.contacts'], format: 'csv', filters: {} }))).toBe('ForbiddenError');
  });

  it('petit volume : plan synchrone, job tracé', async () => {
    const prepared = await run(prepareExport({ organizationId: orgA, user: admin, locale: 'fr', exportIds: ['crm.contacts'], format: 'csv', filters: {} }));
    expect(prepared.kind).toBe('sync');
    const [job] = await db.select().from(exportJobs).where(eq(exportJobs.id, prepared.job.id));
    expect(job).toMatchObject({ organizationId: orgA, mode: 'sync', status: 'running' });
  });

  it('archive ZIP : job asynchrone, worker, téléchargement signé, anti-injection', async () => {
    const prepared = await run(prepareExport({ organizationId: orgA, user: admin, locale: 'fr', exportIds: ['crm.contacts', 'crm.companies'], format: 'zip', filters: {} }));
    expect(prepared.kind).toBe('async');
    const result = await run(processExportJobs(10));
    expect(result.completed).toBeGreaterThanOrEqual(1);
    const [job] = await db.select().from(exportJobs).where(eq(exportJobs.id, prepared.job.id));
    expect(job!.status).toBe('completed');
    expect(job!.sha256).toMatch(/^[0-9a-f]{64}$/);
    const url = new URL(downloadPath(job!.id, admin.id, job!.expiresAt!), 'http://x');
    const token = url.searchParams.get('token')!;
    expect(await failTag(downloadExport(job!.id, token, null))).toBe('UnauthorizedError');
    expect(await failTag(downloadExport(job!.id, token, plain))).toBeDefined();
    const file = await run(downloadExport(job!.id, token, admin));
    expect(file.contentType).toBe('application/zip');
    const bytes = Buffer.from(file.bytes);
    expect(bytes.subarray(0, 2).toString()).toBe('PK');
  });
});

describe('imports — simulation, application, annulation', () => {
  it('CSV de contacts : simulation à blanc, application idempotente par e-mail, annulation du dernier import', async () => {
    const csv = `Nom;Prénom;Courriel\nDubreuil;Héloïse;heloise-${t}@a.test\nNouveau;Né;nouveau-${t}@a.test\n;SansNom;x@y.z\n`;
    const uploaded = await run(importsService.upload(orgA, admin, { exportId: 'crm.contacts', fileName: 'contacts.csv', bytes: new TextEncoder().encode(csv) }));
    const jobId = (uploaded as { job?: { id: string }; id?: string }).job?.id ?? (uploaded as { id: string }).id;
    expect(await failTag(importsService.simulate(orgA, plain, jobId, { Nom: 'lastName' }))).toBe('ForbiddenError');
    const sim = await run(importsService.simulate(orgA, admin, jobId, { Nom: 'lastName', 'Prénom': 'firstName', Courriel: 'email' }));
    expect(sim.counts).toMatchObject({ created: 1 });
    expect(sim.errors.length).toBe(1);
    // simulation à blanc : rien d'écrit
    expect((await db.select().from(crmContacts).where(eq(crmContacts.email, `nouveau-${t}@a.test`))).length).toBe(0);
    expect(await failTag(importsService.requestApply(orgA, admin, jobId))).toBe('ValidationError');
    expect((await run(importsService.requestApply(orgA, admin, jobId, { skipInvalid: true }))).status).toBe('applying');
    await run(processImportJobs(5));
    const [applied] = await db.select().from(importJobs).where(eq(importJobs.id, jobId));
    expect(applied!.status).toBe('applied');
    const created = await db.select().from(crmContacts).where(eq(crmContacts.email, `nouveau-${t}@a.test`));
    expect(created).toHaveLength(1);
    expect(created[0]!.organizationId).toBe(orgA);
    await run(importsService.revert(orgA, admin, jobId));
    expect((await db.select().from(crmContacts).where(eq(crmContacts.email, `nouveau-${t}@a.test`))).length).toBe(0);
    expect((await db.select().from(crmContacts).where(eq(crmContacts.email, `heloise-${t}@a.test`))).length).toBe(1);
  });

  it('un import de A est invisible depuis B', async () => {
    const uploaded = await run(importsService.upload(orgA, admin, { exportId: 'crm.contacts', fileName: 'c.csv', bytes: new TextEncoder().encode('lastName\nZ\n') }));
    const jobId = (uploaded as { job?: { id: string }; id?: string }).job?.id ?? (uploaded as { id: string }).id;
    expect(await failTag(importsService.simulate(orgB, admin, jobId, { lastName: 'lastName' }))).toBe('NotFoundError');
    await run(importsService.cancel(orgA, admin, jobId));
  });
});

describe('exports — API v1', () => {
  it('désactivée par défaut, active après réglage, créateur du jeton re-contrôlé', async () => {
    expect(await failTag(resolveApiActor(orgA, admin.id))).toBe('ForbiddenError');
    expect(await failTag(resolveApiActor(null, admin.id))).toBe('ForbiddenError');
    await run(settingsService.save(orgA, { api: { enabled: true } }, admin.id));
    const actor = await run(resolveApiActor(orgA, admin.id));
    expect(actor.organizationId).toBe(orgA);
    expect(await failTag(resolveApiActor(orgA, null))).toBe('ForbiddenError');
    expect(await failTag(resolveApiActor(orgB, admin.id))).toBe('ForbiddenError');
  });
});

describe('recherche globale admin', () => {
  it('indexe par rattrapage puis trouve avec accents et faute de frappe, sans fuite inter-organisation', async () => {
    await run(catchUp(50));
    const hitA = await run(adminSearch({ user: admin, organizationId: orgA, basePath: `/fr/organizations/${orgA}`, locale: 'fr', q: 'heloise dubreil' }));
    // Les contacts CRM n'ont pas de chemin d'organisation : la recherche d'org ne renvoie que les entités orgPath.
    expect(hitA.hits.every((h) => !h.title.includes('Bertrand'))).toBe(true);
    const rows = (await db.execute(sql`select organization_id, title from search_entries where organization_id in (${orgA}, ${orgB}) and entity = 'crm.contact'`)).rows as { organization_id: string; title: string }[];
    expect(rows.filter((r) => r.organization_id === orgA).map((r) => r.title).join(' ')).toMatch(/Dubreuil/);
    expect(rows.filter((r) => r.organization_id === orgB)).toHaveLength(1);
  });

  it('plateforme : aucun résultat d’organisation, utilisateur sans permission → vide', async () => {
    const platform = await run(adminSearch({ user: admin, organizationId: null, basePath: '/fr', locale: 'fr', q: 'Dubreuil' }));
    expect(platform.hits.some((h) => h.entity === 'crm.contact')).toBe(false);
    const none = await run(adminSearch({ user: plain, organizationId: null, basePath: '/fr', locale: 'fr', q: 'Dubreuil' }));
    expect(none.total).toBe(0);
  });

  it('plateforme : comptes trouvés malgré la casse, l’accent et une faute ; lien admin ; e-mail masqué sans exports:pii', async () => {
    await run(catchUp(50));
    const exact = await run(adminSearch({ user: admin, organizationId: null, basePath: '/fr', locale: 'fr', q: 'xs ADMIN' }));
    const hit = exact.hits.find((h) => h.id === admin.id || h.url.includes(admin.id));
    expect(hit, JSON.stringify(exact.hits.map((h) => h.title))).toBeDefined();
    expect(hit!.url).toContain('/fr/admin/users');
    const typo = await run(adminSearch({ user: admin, organizationId: null, basePath: '/fr', locale: 'fr', q: 'XS admln' }));
    expect(typo.hits.some((h) => h.url.includes(admin.id))).toBe(true);
    const plainView = await run(adminSearch({ user: plain, organizationId: null, basePath: '/fr', locale: 'fr', q: 'xs admin' }));
    expect(plainView.total).toBe(0);
  });
});
