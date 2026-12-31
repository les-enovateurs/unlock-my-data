[🇬🇧 English](CONTRIBUTING.md) | [🇫🇷 Français](CONTRIBUTING_FR.md)

# How to Contribute: Updating or Adding a Company Fiche

This guide explains how to update an existing company fiche or add a new one in the repository, using the GitHub web interface and the `update-contributing` branch.

## 1. Understanding the Company Fiche File

Each company fiche is a JSON file located in `public/data/manual/[name].json`, where `[name]` is the company name (e.g., `amazon.json`).  
Below are the fields with explanations:

| Field                            | Description                                                                                                     |
|----------------------------------|-----------------------------------------------------------------------------------------------------------------|
| `name`                           | Name of the company.                                                                                            |
| `logo`                           | URL to the company logo.                                                                                        |
| `nationality`                    | Nationality of the company (e.g., `Américaine`).                                                                |
| `country_name`                   | Country where the company is based.                                                                             |
| `country_code`                   | ISO country code (e.g., `us`).                                                                                  |
| `belongs_to_group`               | Boolean: does the company belong to a group? (`true` or `false`)                                                |
| `group_name`                     | Name of the parent group, if applicable.                                                                        |
| `permissions`                    | Data access permissions required or granted. Don't update it manually, we have dedicated script to this         |
| `contacts`                       | List of GDPR contacts: `type` (`email` or `postal`), `value`, `purposes` (`export` and/or `delete`), optional `comment_fr` / `comment_en`. |
| `easy_access_data`               | Information about easy access to data (if any).                                                                 |
| `need_id_card`                   | Boolean: is an ID card required for requests?                                                                   |
| `details_required_documents_fr`  | Details about required documents for data access.                                                               |
| `data_access_via_postal`         | Boolean: is data access possible via postal mail?                                                               |
| `data_access_via_form`           | Boolean: is data access possible via an online form?                                                            |
| `data_access_type_fr`            | Details on data access type (if not covered above).                                                             |
| `data_access_via_email`          | Boolean: is data access possible via email?                                                                     |
| `response_format_en`             | Format of the response (file, zip, PDF, etc.).                                                                  |
| `response_format_fr`             | Format of the response (fichier, zip, PDF, etc.).                                                               |
| `url_export_fr`                  | Url for ask to export your data (FR)                                                                            |
| `url_export_en`                  | Url for ask to export your data (EN)                                                                            |
| `example_data_export`            | Array of object (see for example carrefour.json) list of elements that contains url, type, description and date |
| `example_form_export`            | Array of object (see for example carrefour.json) list of elements that contains url, type, description and date |
| `message_exchange`               | Array of object (see for example carrefour.json) list of elements that contains url, type, description and date |
| `address_export`                 | Physical address to ask for our data                                                                            |
| `response_delay_en`              | Usual response delay (e.g., `Instant`).                                                                         |
| `response_delay_fr`              | Usual response delay (e.g., `Instantané`).                                                                      |
| `sanctioned_by_cnil`             | Boolean: has the CNIL sanctioned the company?                                                                   |
| `sanction_details_fr`            | Details and references to CNIL sanctions.                                                                       |
| `data_transfer_policy`           | Boolean: does the company have a data transfer policy?                                                          |
| `privacy_policy_quote_fr`        | Relevant quote from the privacy policy.                                                                         |
| `transfer_destination_countries` | List of countries data may be transferred to.                                                                   |
| `outside_eu_storage`             | Is personal data stored outside the EU?                                                                         |
| `comments_fr`                    | Additional comments.                                                                                            |
| `privacy_bonus_score`            | Int - Score (0-10) for positive privacy architecture practices                                                  |
| `privacy_bonus_description`      | String - Textual explanation of the positive privacy practices                                                  |
| `privacy_bonus_description_en`   | String - English translation of the explanation                                                                 |
| `exodus`                         | Url Exodus local data.                                                                                          |
| `created_at`                     | Date the fiche was created.                                                                                     |
| `created_by`                     | Author of the fiche.                                                                                            |
| `updated_at`                     | Last update date.                                                                                               |
| `updated_by`                     | Author of last update.                                                                                          |
| `app`                            | (Optional object) Application details the main app: `{ "name": "...", "link": "..." }`                          |

---

## 2. Editing an Existing Fiche

1. **Go to the Repository on GitHub**  
   Open the repository and select the `update-contributing` branch using the branch selector.

2. **Navigate to the Fiche Directory**  
   Go to `public/data/manual/`.

3. **Find and Select the File**  
   Click on the JSON file you want to update (for example, `amazon.json`).

4. **Edit the File**  
   Click the pencil (✏️) icon (“Edit this file”).  
   Make your changes following the field explanations above.

5. **Commit the Changes**
    - Scroll to the bottom of the page.
    - Add a brief and descriptive commit message (e.g., "Update Amazon contact email").
    - Make sure "Commit directly to the update-contributing branch" is selected.
    - Click "Commit changes".

---

## 3. Adding a New Company Fiche

1. **Go to `public/data/manual/` Directory**  
   While on the `update-contributing` branch, navigate to this directory.

2. **Create a New File**
    - Click the “Add file” > “Create new file” button.
    - Name your file as `[companyname].json` (all lowercase; e.g., `newcompany.json`).

3. **Use the Fiche Skeleton**  
   Copy and paste this skeleton into the new file, and fill in the fields:

   ```json
   {
     "name": "",
     "logo": "",
     "nationality": "",
     "country_name": "",
     "country_code": "",
     "belongs_to_group": false,
     "group_name": "",
     "Applications": "",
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
   Fill in each field as completely as possible.

4. **Commit the New File**  
   As before, add a descriptive commit message, and commit directly to the `update-contributing` branch.

5. **Update the `slugs.json` File**
    - Go to `public/data/manual/slugs.json`.
    - Edit the file to add your new company's slug (the filename without `.json`) to the list or object as appropriate.
    - Commit your change.

---

## 4. Advanced Mode: Local Review and Update (Maintainers)

For maintainers or advanced contributors working locally, an optimized review interface is available. It allows you to save changes directly to your disk instead of using the GitHub web interface for each field.

1. **Launch the development environment**
   ```bash
   npm run dev
   ```

2. **Launch the local save server** (in another terminal)
   This server enables the web interface to write directly to your JSON files.
   ```bash
   npm run review-server
   ```

3. **Access the review interface**
   Go to `http://localhost:3000/en/contributors/review-forms/` (or `/contributeurs/relecture-fiches/`).

4. **Use the "Save locally" button**
   Once `review-server` is running, a "Save locally" button will appear in each form. It will directly update:
   - The fiche file in `public/data/manual/[slug].json`
   - The status tracking file in `public/data/reviews.json`

5. **Wrapping up**
   Once your local modifications are complete and verified, you can make a single global commit and a Pull Request.

### Review comments are never deleted

A reviewer's comment stays in the fiche `review` array for good: editing the fiche again does not clear it, and publishing keeps it. Published fiches with a history are listed under the "Published (history)" filter of the review interface, read-only.

Closing a comment requires words. If nobody replied in the thread, the person closing it must write why (stored as `resolved_note`, with `resolved_by` and `resolved_at`). Symmetrically, a contributor updating a fiche must answer each open question before submitting.

To lift that requirement, set the flag and rebuild (it is inlined at build time):

```bash
# .env.local
NEXT_PUBLIC_REVIEW_REQUIRE_EXPLANATION=false
```

Only the blocking goes away; comments are preserved either way.

### Pull requests opened by the forms

The forms send their contributions through a worker. Read [its documentation](./workers/contributions/README.md) before you review these pull requests or change the worker.

---

## 5. Final Steps

- After your changes, you can create a Pull Request from the `update-contributing` branch to the main branch.
- Provide a summary of what you updated or added for easy review.

**Thank you for contributing!**

---

## Licence of your contributions

By contributing, you agree that your code is published under the [MIT License](LICENSE), and your contributions to the data listed in [LICENSE-DATA.md](LICENSE-DATA.md) under CC BY 4.0.
