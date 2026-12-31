[🇬🇧 English](CONTRIBUTING.md) | [🇫🇷 Français](CONTRIBUTING_FR.md)

# Comment contribuer : Mettre à jour ou ajouter une fiche entreprise

Ce guide explique comment mettre à jour une fiche entreprise existante ou en ajouter une nouvelle dans le dépôt, en utilisant l’interface web de GitHub et la branche `update-contributing` (si vous êtes bénévole de l'association et qu'on vous a ajouté à l'équipe). Sinon il faut passer par le système de fork/pull request.

## 1. Comprendre le fichier fiche d’entreprise

Chaque fiche d’entreprise est un fichier JSON situé dans `public/data/manual/[nom].json`, où `[nom]` est le nom de l’entreprise (ex. : `amazon.json`).  
Voici la liste des champs et leur explication :

| Champ                            | Description                                                                                                                         |
|----------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| `name`                           | Nom de l’entreprise.                                                                                                                |
| `logo`                           | URL du logo de l’entreprise.                                                                                                        |
| `nationality`                    | Nationalité de l’entreprise (ex. : `Américaine`).                                                                                   |
| `country_name`                   | Pays où se trouve le siège de l’entreprise.                                                                                         |
| `country_code`                   | Code pays ISO (ex. : `us`).                                                                                                         |
| `belongs_to_group`               | Booléen : l’entreprise appartient-elle à un groupe ? (`true` ou `false`)                                                            |
| `group_name`                     | Nom du groupe parent, si applicable.                                                                                                |
| `permissions`                    | Permissions d’accès aux données demandées ou accordées. NE PAS METTRE A JOUR MANUELLEMENT / SCRIPT D'AUTOMATISATION EXISTANT        |
| `contacts`                       | Liste des contacts RGPD : `type` (`email` ou `postal`), `value`, `purposes` (`export` et/ou `delete`), `comment_fr` / `comment_en` facultatifs. |
| `easy_access_data`               | Infos concernant un accès facilité aux données, si existant.                                                                        |
| `need_id_card`                   | Booléen : une carte d’identité est-elle requise pour les demandes ?                                                                 |
| `details_required_documents_fr`  | Détails sur les documents nécessaires pour l’accès aux données.                                                                     |
| `data_access_via_postal`         | Booléen : l’accès aux données est-il possible par courrier postal ?                                                                 |
| `data_access_via_form`           | Booléen : l’accès aux données est-il possible via un formulaire en ligne ?                                                          |
| `data_access_type_fr`            | Détails sur le type d’accès aux données (si non couvert ci-dessus).                                                                 |
| `data_access_via_email`          | Booléen : l’accès aux données est-il possible par email ?                                                                           |
| `response_format_en`             | Format de la réponse (file, zip, PDF, etc.).                                                                                        |
| `response_format_fr`             | Format de la réponse (fichier, zip, PDF, etc.).                                                                                     |
| `url_export_fr`                  | URL pour demander l'export de vos données (FR).                                                                                     |
| `url_export_en`                  | URL pour demander l'export de vos données (EN).                                                                                     |
| `example_data_export`            | Tableau d'objets (voir par exemple carrefour.json) liste d'éléments contenant url, type, description et date.                       |
| `example_form_export`            | Tableau d'objets (voir par exemple carrefour.json) liste d'éléments contenant url, type, description et date.                       |
| `message_exchange`               | Tableau d'objets (voir par exemple carrefour.json) liste d'éléments contenant url, type, description et date.                       |
| `address_export`                 | Adresse physique pour demander vos données.                                                                                         |
| `response_delay_en`              | Délai de réponse habituel (ex. : `Instant`).                                                                                        |
| `response_delay_fr`              | Délai de réponse habituel (ex. : `Instantané`).                                                                                     |
| `sanctioned_by_cnil`             | Booléen : l’entreprise a-t-elle été sanctionnée par la CNIL ?                                                                       |
| `sanction_details_fr`            | Détails et références aux sanctions de la CNIL.                                                                                     |
| `data_transfer_policy`           | Booléen : l’entreprise a-t-elle une politique de transfert de données ?                                                             |
| `privacy_policy_quote_fr`        | Citation pertinente de la politique de confidentialité.                                                                             |
| `transfer_destination_countries` | Liste des pays vers lesquels les données peuvent être transférées.                                                                  |
| `outside_eu_storage`             | Les données personnelles sont-elles stockées hors UE ?                                                                              |
| `comments_fr`                    | Commentaires supplémentaires.                                                                                                       |
| `privacy_bonus_score`            | Int - Score (0-10) d'impact positif lié aux pratiques d'architecture privacy par le service                                         |
| `privacy_bonus_description`      | String - Explication textuelle de l'impact positif lié aux pratiques privacy                                                        |
| `privacy_bonus_description_en`   | String - Traduction anglaise de l'explication (optionnel)                                                                           |
| `exodus`                         | URL local exodus informations.                                                                                                      |
| `created_at`                     | Date de création de la fiche.                                                                                                       |
| `created_by`                     | Auteur de la fiche.                                                                                                                 |
| `updated_at`                     | Date de la dernière mise à jour.                                                                                                    |
| `updated_by`                     | Auteur de la dernière mise à jour.                                                                                                  |
| `app`                            | (Objet optionnel) Détails de l’application (principale) sinon il faut créer une nouvelle fiche : `{ "name": "...", "link": "..." }` |

---

## 2. Modifier une fiche existante

1. **Aller sur le dépôt sur GitHub**  
   Ouvrez le dépôt puis sélectionnez la branche `update-contributing` grâce au sélecteur de branches.

   <img src="./doc/github-branches.webp" alt="Branches GitHub" width="50%">

2. **Naviguer dans le dossier des fiches**  
   Allez dans `public/data/manual/`.

3. **Trouver et sélectionner le fichier**  
   Cliquez sur le fichier JSON à modifier (par exemple, `amazon.json`).

4. **Modifier le fichier**  
   Cliquez sur l’icône crayon (✏️) (“Modifier ce fichier”).


   <img src="./doc/edit-file.webp" alt="" width="100%">
   
   
   Faites vos modifications en suivant les explications des champs ci-dessus.

5. **Vérifier les modifications**  
   - Cliquer sur le bouton "Preview changes" pour voir un aperçu de vos modifications.

   <img src="./doc/preview-update.webp" alt="" width="100%">

6. **Enregistrer les modifications (commit)**
   - Appuyez sur le bouton "Commit changes".
   - Ajoutez un message de commit bref et descriptif (ex. : "Mise à jour de l’email de contact Amazon").
   - Vérifiez que "Valider directement sur la branche update-contributing" est sélectionné.
   - Cliquez sur "Commit changes".

   <img src="./doc/update-file.webp" alt="" width="100%">


---

## 3. Ajouter une nouvelle fiche entreprise

1. **Aller dans le dossier `public/data/manual/`**  
   Sur la branche `update-contributing`, allez dans ce dossier.

2. **Créer un nouveau fichier**
   - Cliquez sur le bouton “Add file” > “Create new file”.
   - Nommez votre fichier `[nomentreprise].json` (tout en minuscules; ex. : `newcompany.json`).

3. **Utiliser le squelette de fiche**  
   Copiez-collez ce modèle dans votre nouveau fichier et remplissez les champs :

   ```json
   {
     "name": "",
     "logo": "",
     "nationality": "",
     "country_name": "",
     "country_code": "",
     "belongs_to_group": false,
     "group_name": "",
     "permissions": "",
     "contacts": [
       { "type": "email", "value": "dpo@example.com", "purposes": ["export", "delete"] }
     ],
     "easy_access_data": "",
     "need_id_card": false,
     "details_required_documents_fr": "",
     "data_access_via_postal": false,
     "data_access_via_form": false,
     "data_access_type_fr": "",
     "data_access_via_email": false,
     "response_format_en": "",
     "response_format_fr": "",
     "example_data_export": [],
     "example_form_export": [],
     "message_exchange": [],
     "address_export": "",
     "response_delay_en": "",
     "response_delay_fr": "",
     "sanctioned_by_cnil": false,
     "sanction_details_fr": "",
     "data_transfer_policy": false,
     "privacy_policy_quote_fr": "",
     "transfer_destination_countries": "",
     "outside_eu_storage": "",
     "comments_fr": "",
     "privacy_bonus_score": 0,
     "privacy_bonus_description": "",
     "privacy_bonus_description_en": "",
     "exodus": "",
     "created_at": "",
     "created_by": "",
     "updated_at": "",
     "updated_by": "",
     "app": {
       "name": "",
       "link": ""
     }
   }
   ```
   Remplissez chaque champ aussi complètement que possible.

4. **Valider le nouveau fichier (commit)**  
   Comme précédemment, ajoutez un message de commit descriptif et validez directement sur la branche `update-contributing`.

5. **Mettre à jour le fichier `slugs.json`**
   - Allez dans `public/data/manual/slugs.json`.
   - Ajoutez le slug (nom du fichier sans `.json`) de votre nouvelle entreprise à la liste ou à l’objet, selon le format.
   - Validez votre modification.

---

## 4. Mode Avancé : Revue et Mise à jour locale (Mainteneurs)

Pour les mainteneurs ou les contributeurs travaillant en local, une interface de revue optimisée est disponible. Elle permet de sauvegarder les modifications directement sur votre disque sans passer par l'interface GitHub à chaque champ.

1. **Lancer l'environnement de développement**
   ```bash
   npm run dev
   ```

2. **Lancer le serveur de sauvegarde locale** (dans un autre terminal)
   Ce serveur permet à l'interface web d'écrire directement dans vos fichiers JSON.
   ```bash
   npm run review-server
   ```

3. **Accéder à l'interface de revue**
   Allez sur `http://localhost:3000/contributeurs/relecture-fiches/` (ou `/en/contributors/review-forms/`).

4. **Utiliser le bouton "Enregistrer localement"**
   Une fois le `review-server` lancé, un bouton "Enregistrer localement" apparaîtra dans chaque fiche. Il mettra à jour directement :
   - Le fichier de la fiche dans `public/data/manual/[slug].json`
   - Le fichier de suivi dans `public/data/reviews.json`

5. **Finalisation**
   Une fois vos modifications locales terminées et vérifiées, vous pouvez faire un seul commit global et une Pull Request.

### Pull requests ouvertes par les formulaires

Les formulaires envoient leurs contributions à un worker. Lisez [sa documentation](./workers/contributions/README.md) (en anglais) avant de relire ces pull requests ou de modifier le worker.

---

## 5. Étapes finales

- Après vos modifications, vous pouvez créer une Pull Request de la branche `update-contributing` vers la branche principale (main).
- Écrivez un résumé indiquant ce que vous avez mis à jour ou ajouté pour faciliter la revue.

**Merci pour votre contribution !**

---

## Licence de vos contributions

En contribuant, vous acceptez que votre code soit publié sous [licence MIT](LICENSE), et vos apports aux données listées dans [LICENSE-DATA.md](LICENSE-DATA.md) sous CC BY 4.0.
