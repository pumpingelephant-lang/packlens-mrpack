# Release guide for maintainers

Build and verify locally. The only supplied GitHub workflow is manual and read-only.

## Validate locally

Use Node.js 22.16+ or later. From the kit directory run the following commands.

```sh
node build.mjs
node --test tests/core.test.mjs tests/app.test.mjs tests/release.test.mjs
node cli.mjs examples/QuietRidge.mrpack --format json
node cli.mjs examples/CopperVale-1.3.mrpack --previous examples/CopperVale-1.2.mrpack --catalog examples/versions.json --mods-dir examples --fail-on never
```

The quiet fixture should have zero findings. The paired example should have one client-only version error, four review items and two notes. Without `--fail-on never` this intentional error yields exit code 1.

## Manual checks before a public release

- Try the standalone file from disk in current Chrome, Firefox and Safari. Repeat at phone width. Verify language, dark mode, keyboard focus, selection and drag-and-drop. A file previewer that blocks JavaScript cannot run the program.
- Activate the synthetic demo. Check client filtering, file details, release comparison, JSON, Markdown and print. Check that a subsequent input change clears stale results.
- Use a real pack you can share plus both sides of a known update. Compare the output with the manual review. Test client and server startup separately and record false positives. Do not redistribute the test pack or a private report without permission.
- The optional version helper is separately invoked. Verify against live public IDs only when authorized. Core test runs use mocked responses. Check malformed input and rate limiting without sending excessive traffic.
- Confirm the release tag matches package.json and src/engine.mjs. Rebuild once with a clean working directory. Review the license, AI disclosure, example files, release notes and third-party rights.

## Package the preview

- Run `node validation/verify.mjs` and `git diff --exit-code -- dist examples` after rebuilding. Compare the SHA-256 of the standalone HTML with [build.json](../validation/build.json).
- Keep the synthetic fixtures in the release. Exclude downloaded packs, reports, credentials and any pilot contact details.
- Set the tag to `v0.2.0` on the verified commit. Use [the changelog](../CHANGELOG.md) as release notes. Mark this build as a preview. The browser attachment should contain the unchanged bytes from `dist/PackLens.html`.
- The optional workflow uses a standard Linux runner. Review [account usage](https://docs.github.com/en/billing/concepts/product-billing/github-actions) before dispatching it. Publishing does not depend on this workflow.
