# Certificat TLS

## Symptômes
- Erreurs de certificat dans les navigateurs, HSTS bloquant l'accès, échecs des webhooks entrants
  (fournisseurs de paiement), supervision « expire dans < 14 jours ».

## Vérifications
1. `echo | openssl s_client -servername <domaine> -connect <domaine>:443 2>/dev/null | openssl x509 -noout -dates -issuer`.
2. Caddy (`Caddyfile`) : journaux ACME (`journalctl -u caddy`), port 80 joignable pour le défi HTTP-01, DNS
   pointant vers le bon hôte. Vercel : Domaines du projet.
3. Multi-site : chaque hôte servi doit être dans `ALLOWED_HOSTS` **et** couvert par un certificat.

## Actions
- Caddy : `systemctl reload caddy` (renouvellement forcé au besoin en supprimant le certificat en cache),
  corriger DNS / pare-feu, limites de Let's Encrypt (attendre ou basculer sur ZeroSSL).
- Certificat manuel : installer chaîne complète + clé, recharger le proxy.
- **Ne jamais** désactiver HSTS pour contourner : `max-age=63072000` reste en cache chez les clients.

## Après-coup
- Alerte d'expiration à J-21 dans la supervision ; journal des incidents.
