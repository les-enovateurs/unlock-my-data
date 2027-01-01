# Contributions worker

This Cloudflare worker receives the site's forms on `/api/contributions` and opens a pull request
for each one. It holds the GitHub token, because visitors can read anything shipped to the browser.

## What the worker trusts

Anyone can call this endpoint without the forms, so the worker treats the whole request as untrusted.
Keep these rules when you change the code:

| Rule | Reason |
|------|--------|
| Accept only the files listed in `ALLOWED_PATHS`. | A form has no reason to touch code or workflows. |
| Check every field of a suggestion. | Its values end up in `missions.json`, and its link becomes clickable on the site. |
| Open a new branch and a new pull request for each submission. | The worker cannot tell who sends a review. On a shared branch, one sender could replace the work of another. |
| Write the commit messages in the worker. | `[skip ci]` or `chore(release):` in a commit message skips CI jobs. |
| Pass the title and the description through `inert()`. | They can reach the merge commit, where `feat:` or `BEGIN_COMMIT_OVERRIDE` changes the release, `[skip ci]` skips the CI and `Closes #12` closes an issue. `@name` notifies people. |
| Write the Mattermost text in the worker. | A sender could post a false message or a harmful link in the team channel. |

## Reviewing the pull requests

- A volunteer who saves a review twice opens two pull requests. The second one gives the number of the
  first: compare them before you merge.
- The author name comes from the form. Nobody has verified it.
- Mattermost announces the reviews of fiches already on `master`, by slug. A visitor can trigger an
  announcement by sending a review, but cannot choose its text. Check the pull request before you act on it.

## Tests

```bash
node --test workers/contributions/src/*.test.mjs
```

The CI runs them too.

## Deployment

Merging does not deploy the worker. After a merge that changes `src/index.js` or `wrangler.toml`:

```bash
cd workers/contributions
npx wrangler deploy
```

When a form needs a new `kind`, deploy the worker from the up-to-date branch just before the merge:
the merge puts the form online, and the old worker would refuse what it sends.

Deploy a security fix right after the merge: the repository is public, so the diff shows the flaw.

`wrangler.toml` lists the two secrets, `GITHUB_TOKEN` and `MATTERMOST_WEBHOOK_URL`, and the rights the
token needs.
