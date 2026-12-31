# Security policy

🇫🇷 [Version française](./SECURITY_FR.md)

## Report a vulnerability

Write to [contact@les-enovateurs.com](mailto:contact@les-enovateurs.com) with "Security" in the subject.
Do not open a public issue or pull request: this repository is public, and the details would expose the
flaw before we fix it.

Tell us:

- the page, file or endpoint concerned;
- the steps to reproduce the problem;
- what an attacker could do with it;
- what you have not checked.

## Scope

This policy covers the code in this repository: the site, the Cloudflare workers in `workers/`, the
scripts and the GitHub workflows.

For a flaw in a service listed on the site, contact that service first. The site's vulnerability form
publishes what you send, so do not use it for a flaw that is still open.

## While you test

- Use your own data, and stop as soon as you have shown the problem.
- Do not send test contributions to the live site: each one opens a public pull request.
- Do not overload the site.

## Supported version

We fix the code on `master`, which the live site uses.
