# Bascule SMTP

## Symptômes
- File e-mail qui grossit, erreurs d'authentification ou de quota du fournisseur, rebonds massifs,
  `/ready` en 503 si `health.smtpRequired` est activé.

## Vérifications
1. `pnpm smtp:check` (connexion / authentification) et page de statut du fournisseur.
2. Écran d'exploitation → E-mails en échec → dernière erreur de l'outbox e-mail.

## Actions
1. Basculer vers le fournisseur de secours : variables SMTP (hôte, port, utilisateur, mot de passe, expéditeur)
   ou clé API du fournisseur pris en charge (Brevo / Resend / SMTP générique), puis redéploiement.
2. DNS du domaine d'envoi : SPF incluant le nouveau fournisseur, sélecteur **DKIM** publié, DMARC inchangé.
   Renseigner le sélecteur dans Exploitation → Délivrabilité e-mail.
3. `pnpm smtp:check --email <adresse de test>` : SPF / DKIM / DMARC conformes et `List-Unsubscribe` couvert par DKIM (`h=`).
4. Relancer la file morte e-mail ([files mortes](./dead-queues.md)).

## Après-coup
- Garder les deux fournisseurs déclarés dans SPF tant que la bascule n'est pas définitive ; journal des incidents.
