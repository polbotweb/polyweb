# Bascule en maintenance

## Quand
- Intervention planifiée (migration lourde, restauration), ou incident où le public ne doit plus écrire.

## Activer
1. Écran d'exploitation plateforme (`/fr/admin/operations`) → section **Maintenance** : message (fr/en/es/ar) et
   délai `Retry-After` (minutes) → Enregistrer.
2. **Interrupteurs** → `maintenance` = Activé → Enregistrer. Pour une seule organisation : même écran dans
   `/fr/organizations/<slug>/operations` (ses pages publiques seulement).
3. Vérifier : une page publique renvoie **503** avec `Retry-After` et la page localisée ; `/api/health/ready`
   est en 503 (le répartiteur retire les instances du trafic public si c'est sa règle) ; l'administration reste
   accessible ; les crons non « exploitation » passent leur tour (`skipped: maintenance` dans `cron_runs`).

## Désactiver
- Drapeau `maintenance` = Hériter (ou Désactivé) → Enregistrer ; vérifier 200 sur une page publique et `/ready`.
- Les crons reprennent au tick suivant ; contrôler les files (e-mails différés).

## Sans accès à l'administration
- En base, sur décision explicite : mettre `flags.maintenance = true` dans `ops_settings.config` de la portée
  plateforme ; l'invalidation de cache prend effet en quelques secondes (`CACHE_SYNC_MS`).

## Après-coup
- Les bascules sont auditées (`ops.settings.update`) ; consigner la fenêtre dans le journal des incidents.
