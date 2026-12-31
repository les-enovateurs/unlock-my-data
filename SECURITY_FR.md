# Politique de sécurité

🇬🇧 [English version](./SECURITY.md)

## Signaler une faille

Écrivez à [contact@les-enovateurs.com](mailto:contact@les-enovateurs.com) avec « Sécurité » dans l'objet.
N'ouvrez ni issue ni pull request publique : ce dépôt est public, et les détails exposeraient la faille
avant sa correction.

Indiquez :

- la page, le fichier ou l'adresse concernés ;
- les étapes pour reproduire le problème ;
- ce qu'un attaquant pourrait en faire ;
- ce que vous n'avez pas vérifié.

## Périmètre

Cette politique couvre le code de ce dépôt : le site, les workers Cloudflare de `workers/`, les scripts
et les workflows GitHub.

Pour une faille dans un service présenté sur le site, contactez d'abord ce service. Le formulaire de
vulnérabilité du site publie ce que vous envoyez : ne l'utilisez pas pour une faille encore ouverte.

## Pendant vos tests

- Utilisez vos propres données, et arrêtez-vous dès que vous avez montré le problème.
- N'envoyez pas de contribution d'essai sur le site en ligne : chacune ouvre une pull request publique.
- Ne surchargez pas le site.

## Version suivie

Nous corrigeons le code de `master`, que le site en ligne utilise.
