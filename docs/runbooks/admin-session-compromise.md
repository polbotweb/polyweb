# Compromission d'une session administrateur

## Symptômes
- Action d'administration que personne ne reconnaît, connexion depuis un pays / appareil inhabituel,
  modification de rôles, jetons API créés, export massif.

## Vérifications
1. Audit filtré par l'utilisateur concerné : `SIGN_IN`, `ROLE_CHANGE`, `api-token.*`, `USER_DATA_EXPORT`, `ops.*`.
2. Profil de l'utilisateur → **Sessions actives** (appareil, IP masquée, dates).

## Actions
1. **Révoquer** : l'utilisateur révoque ses autres sessions depuis son profil ; sinon un administrateur
   plateforme bannit temporairement le compte (Administration → Utilisateurs) ou révoque toutes les sessions
   ([révocation massive](./mass-session-revocation.md)).
2. **Réinitialiser** le mot de passe (case « déconnecter les autres sessions ») et **activer la 2FA**.
   Envisager d'exiger la 2FA pour l'administration (Exploitation → Sécurité des comptes, option désactivée par défaut).
3. Révoquer les jetons API et webhooks créés par le compte ; vérifier les rôles et invitations émises.
4. Revenir sur les changements malveillants (révisions de contenu, réglages) à partir de l'audit.

## Après-coup
- Origine (hameçonnage, mot de passe réutilisé, poste compromis) ; réduire la durée maximale de session
  (Exploitation → Sécurité des comptes) si pertinent.
- Notification RGPD si des données personnelles ont été exportées.
- Journal des incidents.
