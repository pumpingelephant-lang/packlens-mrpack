# Release notes

## v0.2.0 · Preview

Review a Modrinth update before distributing it. Download the single HTML file and open it locally, or use the Node CLI. Select **Try example** to see a client-side mismatch, then compare your own releases.

- Filter structural findings by change status and see items that were present only in the older input.
- Check common Forge and NeoForge dependency declarations. Choose a local mods folder where supported, or select individual files. Matches use SHA-512.
- Diagnose an extra parent folder, a misnamed index, missing versions and unexpanded templates. See path-based reminders about possible personal files.
- Review grouped shader and resource folders. Export a counts-only summary. Use `--only-new` to exclude carried structural findings from CLI exit thresholds.

All 37 archive snapshots and 18 standalone indexes in the [main sample](validation/README.md) yielded reports. Three archives still required packaging corrections. Testing was static. Missing metadata, advanced version rules, runtime conflicts and actual startup need separate verification. The optional online catalog helper was tested with mocks. This preview was developed with substantial AI assistance.

## v0.1.0 · Local prototype

Introduced the offline page, CLI, Fabric metadata checks, version catalog input, baseline comparisons and synthetic examples.
