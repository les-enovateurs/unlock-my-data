# Scripts Directory

Build, validation, and automation scripts for Unlock My Data.

## Available Scripts

### `guide-key-quotes.mjs`

Annotated screenshots of the key-quote review (section VII of the contributor
guide) and a 2-page volunteer PDF printed from that section. Replay it after
any change to the review page.

```bash
npm run dev                                          # another terminal
BASE_URL=http://localhost:3000 npm run guide-key-quotes
```

Writes `public/img/guide/citations-{fr,en}-*.webp` (commit them) and
`tmp/guide-citations-cles/citations-cles-{fr,en}.pdf` (share by hand).
Uses the Chromium already in the Playwright cache — do not run
`playwright install`. `SLUG=<service>` changes the example service (it needs
pending key quotes).

### `merge-suggestions.mjs`

Last step of `npm run build`. Adds the app suggestions merged in `public/data/suggestions/`, with
the organisations that asked for them, to `out/data/missions.json`. Merging the pull request of a
suggestion is enough: the next deploy shows the app on the Missions page. Keep the file, deleting
it removes the request from the site. `npm run dev` does not show suggestions.

A file it cannot use fails the build, so the CI of its pull request goes red.

### `validate-data.js`

Comprehensive data validation for the Unlock My Data project.

**Usage:**
```bash
npm run validate
# or
node scripts/validate-data.js
```

**What it validates:**

- **JSON Structure**: Validates all JSON files for correct syntax
- **Service Schema**: Checks required fields in services data:
  - `slug`, `name`, `logo`
  - Validates slug format (lowercase alphanumeric + hyphens)
- **Manual Data Files**: Validates status, dates, and review structures
  - Checks for valid status values: `draft`, `changes_requested`, `published`
  - Validates ISO 8601 date formats
  - Verifies review array structure
- **i18n Files**: Ensures all translation files have `fr` and `en` keys
- **TypeScript Config**: Verifies tsconfig.json validity
- **Logo URLs**: Samples logo URLs to check accessibility (first 10 services)

**Output:**

Detailed report showing:
- ✅ Passed validations
- ❌ Errors (fails CI/CD)
- ⚠️ Warnings (does not fail on master, fails on fiche-* branches)
- 📷 Logo URL accessibility stats

**Exit Codes:**

- `0`: All validations passed
- `1`: One or more validation errors found

### `check-data.mjs`

Strict check of every JSON under `public/data/` and `i18n/`. Prints each broken
rule in red with the files concerned, exits `1` if anything is found.

```bash
npm run check-data
npm run test:check-data   # tests of the FR/EN language detection
```

- **Schemas**: each fiche in `public/data/manual/` must match
  `schemas/service.schema.json`. To cover another JSON, add a schema in
  `schemas/` and one line in the `SCHEMAS` table of the script.
- **FR/EN pairs** (`fr`/`en`, `x`/`x_en`, `x_fr`/`x_en`): same keys on both
  sides, and the text is in the right language (French and English function
  words are counted, no AI). Identical FR and EN text is reported as untranslated.
- **`group`** in a fiche must be a key of `public/data/groups.json`. Two spellings
  of one group are merged by hand, never by name similarity.
- **`manual/slugs.json`** lists exactly the fiches present.

The schema is the reference for service files: it lists every attribute, describes
it, and says which ones are mandatory. Unknown attributes are rejected. An
optional attribute with no value is left out, never written as `null` or `""`.

CI blocks on any finding.

## GitHub Actions Integration

The validation script runs automatically in: `.github/workflows/validate.yml`

### Branch Strategy

#### `master` Branch
- Regular validation runs on push and pull requests
- Allows warnings (non-critical issues marked with ⚠️)
- Stricter requirements for errors (❌)
- Suitable for stable, production code

#### `fiche-*` Branches
- **STRICTER validation** runs on push and pull requests
- **NO warnings allowed** - all warnings must be fixed
- All validation checks must pass completely
- Ensures new contributions meet highest standards
- Suitable for new service inputs and feature branches

### Validation Triggers

Runs on:
- Push to `master` or branches matching `fiche-*` pattern
- Pull requests against `master` or `fiche-*` branches
- Changes to data, config, or code files

### Jobs in Pipeline

1. **Validate** - Data & schema validation
2. **Validate-Strict** - Runs ONLY on `fiche-*` branches, enforces stricter standards
3. **Lint** - ESLint + TypeScript type checking
4. **Build** - Tests Next.js compilation
5. **Test** - Unit tests (if present)
6. **Summary** - Overall status check and PR commenting

