# Escalade

Le contact d'escalade est **réglable** : Exploitation → Contact d'astreinte (nom, e-mail, téléphone), au
niveau plateforme et, si besoin, par organisation (hérité sinon). Il est affiché sur l'écran
d'exploitation (section « Contact d'astreinte »).

## Ordre
1. **Opérateur d'astreinte** (contact d'escalade plateforme) — tout incident.
2. **Responsable technique** — indisponibilité > 30 min, perte de données, restauration.
3. **Responsable de traitement / DPO** — toute violation de données personnelles (notification CNIL sous 72 h,
   information des personnes si risque élevé).
4. **Fournisseurs** : hébergeur, base managée, SMTP, paiement (pages de statut et support).
5. **Organisation cliente** concernée (contact d'escalade de l'organisation).

## Gravité
| Niveau | Exemple | Délai de prise en charge |
|:--|:--|:--|
| Critique | site indisponible, fuite de données, compromission admin | immédiat |
| Majeur | paiements ou e-mails bloqués, dégradation forte | < 1 h |
| Mineur | file morte limitée, lenteur ponctuelle | jour ouvré |
