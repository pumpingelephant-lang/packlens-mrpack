# PackLens · Compare Modrinth releases offline

[简体中文](docs/zh.md) · [Deutsch](docs/de.md) · [Release guide](docs/release.md) · [Checks and limits](docs/rules.md) · [Field tests](validation/README.md) · [Changes](CHANGELOG.md)

Drop in two `.mrpack` exports. See which files changed, which warnings are new, and what a dedicated server would receive. Your packs stay on your device.

**[Open PackLens in your browser](https://pumpingelephant-lang.github.io/packlens-mrpack/)** · **[Download PackLens-0.2.0.html](https://github.com/pumpingelephant-lang/packlens-mrpack/releases/download/v0.2.0/PackLens-0.2.0.html)** · [View the source](src/) · [Join the pilot](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/1) · [Give feedback](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/new?template=pilot.yml)

Open the web version and select **Try example** to compare two releases without installing Minecraft. GitHub Pages serves the app. All checks run locally in your browser. For offline use, download the HTML file and open it directly. [Release notes and checksums](https://github.com/pumpingelephant-lang/packlens-mrpack/releases/tag/v0.2.0) are available for this preview.

**v0.2.0 preview** · One offline HTML file and a Node CLI. English, Simplified Chinese and German.

When reviewing an update, start with **New findings**. Check **Current scan only** separately for JAR evidence. **Carried over** shows matching structural findings. **No longer seen** can also mean a path changed or evidence disappeared.

## What the example catches

Copper Vale is a fictional pack. The example includes local metadata that a bare archive may lack.

| What changed | What to check before shipping |
| --- | --- |
| Two versions of Lanterns share one project ID | Confirm you intended to include both files. |
| The server is set to install a shader pack | Check the server flag on `shaderpacks/dawn.zip`. |
| The client compass needs `vale_base >=2.0.0` | The supplied JAR declares 1.9.0. Verify the mismatch in a separate instance. |

## Open the app

1. Open `dist/PackLens.html` in a current browser. There is no server, sign-in, package install, telemetry or remote font.
2. Click **Try example** for a synthetic comparison, or choose a current `.mrpack`, standard ZIP with a root `modrinth.index.json`, or that JSON file itself.
3. Add the previous release to see changes. For deeper checks on the current release, choose the local mods folder (where supported) or select individual JARs. Optionally add a version catalog and Java target.
4. Check the coverage count before sharing a report. The export includes all findings regardless of UI filters. Choose **Share summary (counts only)** for feedback without input names or paths. Review any export before sharing.

The example contains one deliberate client dependency mismatch, four review items and two notes. Its JARs hold JSON metadata only. **Do not install the example packs.**

## [Join the five-maintainer pilot](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/1)

We’re looking for five Modrinth pack maintainers. Choose two consecutive exports for the same Minecraft version and loader. Compare the file changes to your own release notes. Was something missing or unexpectedly useful? [Tell us what changed your decision](https://github.com/pumpingelephant-lang/packlens-mrpack/issues/new?template=pilot.yml). One sentence is enough. Please keep your archives, private paths, logs and full reports local.

## What is checked

- Index fields, hash format, destination paths, duplicate IDs, conflicting loaders and environment flags.
- Server and client override layers. Common overrides apply first. Side-specific files can replace them.
- SHA-512 matching for selected JARs. Embedded override JARs are inspected directly. Fabric schema 1 support includes nested libraries, provides, dependency ranges, conflicts and breaks.
- Common Forge and NeoForge TOML mod IDs, numeric dependency intervals and declared side restrictions. Partial descriptors and unresolved ranges need review.
- Warnings for packaging mistakes and potentially private paths. Counts for unpacked resource and shader packs are grouped by top-level asset folder.
- Optional Modrinth v2 metadata for declared project and version dependencies, loaders and game versions.
- Differences in project, path, version, digest, size, environment and game / loader dependencies. Export Markdown reports, release notes and machine-readable JSON.

A pack normally references external files. A scan with 0 / 100 JARs covered cannot clear those 100 mods for compatibility. Quilt checks focus on manifest, loader markers and optional catalog data. The tool does not support CurseForge packs or verify game startup. See the [rules](docs/rules.md).

## Field checks

We tested 37 public archive snapshots and 18 standalone indexes from 38 repositories. All 55 produced diagnostic reports. Three archives required recovery and still raised blocking findings. Only 21 of 2,403 top-level JAR entries had usable descriptor evidence without extra inputs. Supply local JARs for more coverage. See [the test design](validation/README.md) for the loader breakdown, rejected stress case, 12 version pairs, reproducible inputs and limitations.

## Command line

Requires Node.js 22.16+ or a newer stable release. No npm dependencies. Run from the extracted project directory.

```sh
node cli.mjs examples/QuietRidge.mrpack
node cli.mjs examples/CopperVale-1.3.mrpack --previous examples/CopperVale-1.2.mrpack --catalog examples/versions.json --mods-dir examples --lang en --fail-on never
node cli.mjs current.mrpack --java 21 --mods-dir ./mods --format json > check.json
node cli.mjs current.mrpack --previous previous.mrpack --format log > changes.md
node cli.mjs current.mrpack --previous previous.mrpack --format summary --only-new --fail-on warn
```

| Option | Meaning |
| --- | --- |
| `--lang zh/en/de` | Choose one language code. Default CLI language is English. |
| `--previous FILE` | Old baseline. Required for `--format log` and `--only-new`. |
| `--mods-dir DIR` | Top-level local JARs, regular files only. No recursion. |
| `--jar FILE` | Local JAR. Repeat for several files. |
| `--catalog FILE` | Modrinth v2 version object, array or hash-keyed map. |
| `--java N` | Java target such as 17 or 21. Omit to skip Java rules. |
| `--only-new` | Ignore only carried structural findings for the exit threshold. All current-only checks still count and exports are unfiltered. |
| `--format report/json/log/summary` | Choose one output format. A report is the default. JSON keys stay stable across UI languages. |
| `--fail-on error/warn/never` | Default error. Warn also fails on review items. Never still reports invalid inputs. |

Exit status 0 means no selected threshold was reached, 1 means it was reached, 2 means usage, input or read failure. Output goes to standard output and diagnostics to standard error. Use UTF-8 when redirecting. Never redirect over an input file.

## Optional version catalog

The HTML and scanner CLI are offline. A separate Node helper can prepare a catalog when local JARs are unavailable. The first command only lists candidate IDs. The second makes HTTPS requests and creates a new file.

```sh
node versions.mjs current.mrpack
node versions.mjs current.mrpack --online --out versions.json
node cli.mjs current.mrpack --catalog versions.json
```

Use the online command only if the selected version IDs may be shared with Modrinth. Requests contain batches of eight-character candidate version IDs and the application identifier. The API also sees network metadata such as your IP. No packs, JAR contents, file paths, cookies or account tokens are submitted. No requests go to URLs in the manifest. Older or custom download links may not supply IDs. Check the final match count. The importer will not overwrite an existing catalog.

## Build and test

```sh
node build.mjs
node --test tests/core.test.mjs tests/app.test.mjs tests/release.test.mjs
```

The builder combines the shared source modules and original SVG artwork, and creates the synthetic examples. Tests use the Node standard library, an event harness for the built page and mocked network responses. They do not exercise a real browser renderer, remote API, Minecraft or a dedicated server. See [manual checks](docs/release.md).

## License and project status

MIT. Independent utility. Unaffiliated with Mojang, Microsoft, Modrinth or Fabric. No Minecraft binaries, official artwork or third-party mods are distributed. This preview was developed with substantial generative AI assistance. Verify the rules against your own release process before making them blocking.
