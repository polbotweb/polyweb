# Révocation massive des sessions

## Quand
- Fuite de `BETTER_AUTH_SECRET` ou de la base, compromission de plusieurs comptes, faille d'authentification corrigée.

## Actions
1. **Écran d'exploitation plateforme** → section **Sessions** → « Révoquer toutes les sessions » (confirmation) :
   supprime toutes les sessions sauf celle de l'opérateur ; audité `ops.sessions.revoke-all` avec le nombre.
2. Si `BETTER_AUTH_SECRET` a fuité : le faire tourner aussi ([fuite de secret](./secret-leak.md)) —
   la rotation invalide de toute façon toutes les sessions et cookies signés.
3. Envisager temporairement : durée maximale de session raccourcie, 2FA exigée pour l'administration
   (Exploitation → Sécurité des comptes), `public_signups` désactivé.
4. Prévenir les utilisateurs (reconnexion nécessaire, recommandation de changer de mot de passe si des
   identifiants ont pu fuiter).

## Ciblé
- Un seul utilisateur : il révoque ses sessions depuis son profil (Sessions actives) ; ou bannissement
  temporaire par un administrateur.

## Après-coup
- Vérifier dans l'audit les connexions qui suivent (`SIGN_IN`), journal des incidents.
