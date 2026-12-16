/**
 * GET /api/health/live — liveness (H7) : le processus répond. Aucune E/S (ni base, ni disque), pour
 * qu'un incident Postgres ne fasse pas redémarrer les conteneurs en boucle. Cible du HEALTHCHECK.
 */
export const prerender = false;

export const GET = () => new Response(JSON.stringify({ status: 'ok' }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
