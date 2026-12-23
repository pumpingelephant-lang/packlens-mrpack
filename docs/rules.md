# Interpreting PackLens v0.2.0

## Trust model

PackLens reads untrusted input as data. It does not extract archives onto disk, follow manifest URLs or execute any JAR. The HTML bundle has no network client, external dependencies or storage for selected packs. Refreshing or clearing drops the active session. Full reports can contain pack names, mod IDs, paths, version information and file digests. Review them before sharing. A scanner cannot tell whether a mod is trustworthy.

A ZIP's central directory identifies relevant files. The reader supports standard single-disk ZIP with stored and raw Deflate entries. It validates the local header name, compression flags, calculated length and CRC32 when reading an entry. It does not read every override payload. The index check validates the format of SHA-1 and SHA-512 strings. Only explicitly attached JARs are matched against a computed SHA-512. A matching digest ties the input to the supplied manifest, which is not a trusted publisher signature.

## Scope

| Input | Available evidence |
| --- | --- |
| Index JSON | Declared fields, client/server policy, SHA format, loader keys, version references and duplicate destinations. |
| Archive | All of the above plus three override layers and metadata of top-level override JARs. |
| Installed JARs | SHA-512 matched JARs, supported descriptors, nested Fabric libraries and dependency predicates. Extra files outside the index are not implicitly added to the pack. |
| Version data | API v2 record or array, or hash-keyed map of records. Exact CDN version IDs or SHA-512 are used. Conflicting explicit project IDs or supplied hashes prevent the match. |
| Baseline | Comparison only. The old pack is parsed but its findings are not added to the current report. The old pack is not rescanned against current JARs or catalog. |

A top-level mod is a direct `mods/*.jar` destination. The numerator includes current JAR entries with matched API records or usable metadata for the selected Fabric, Forge or NeoForge loader. It counts a file once even when both sources match. Server and client subtotals consider effective layer order. Missing sides in an absent env object are treated as potentially enabled. An invalid partial env is reported. Optional entries are candidates. A required mod relying only on optional providers gets a warning. Incomplete nested metadata warrants review even when the outer descriptor is counted.

- A known project is identified only from a standard Modrinth CDN path. IDs are case-sensitive. Old version labels can still supply project identity. Multiple distinct mirror identities are flagged. Nonstandard files have no inferred project ID.
- Each side applies index, common overrides and then its own overrides. Conflicting top-level Fabric IDs in one effective side are distinct from a manual review for multiple files from one Modrinth project. A shader pack on a dedicated server may be intentional.
- Pairing uses exact entries, stable layer/path, unique index SHA-512 and finally a unique project ID. Contradictory project IDs prevent matching. Ambiguous many-to-many changes stay as additions and removals. Creation timestamps, mirror query strings, descriptions and entry order are ignored. Override changes rely on size and ZIP CRC32, which can collide. Mixed formats compare index entries only.
- Runtime libraries are inspected via Fabric v1 `fabric.mod.json`, including declared nested JARs and `provides`. Common exact, inequality, caret, tilde, trailing wildcard, array OR and space-separated AND predicates are supported, including common numeric pre-releases. An unresolved range is marked for manual review. Fabric's full solver, nested candidate selection, custom remapping and loader plugins are not emulated.
- A missing required Fabric provider in an incomplete view is unverified. A complete readable archive can produce a missing dependency error. Java is checked only if a target is specified. Dedicated-server and client-only declarations are applied independently. Missing recommendations and matching soft conflicts are non-blocking. Quilt checks cover manifest flags, marker files and optional version records.
- The Forge-family reader handles common scalar fields in `[[mods]]` and `[[dependencies.owner]]` sections. It checks required, optional, incompatible and discouraged edges when available. It compares simple numeric Maven intervals, including exact bracket pins. Qualifiers, unions and bare recommendations stay unresolved. A jarVersion placeholder can use the main manifest's Implementation-Version. Legacy mods.toml fallback on NeoForge is limited to 1.20.1–1.20.4. This reader cannot evaluate the full TOML grammar, Java code or JarJar provider selection. A partially readable descriptor may count toward coverage even when some rules are unknown.
- Version data checks published loaders, game versions, required project references, explicit version pins and declared incompatibilities. Optional and embedded references are not treated as missing. The absence of an index project is a review item because bundled or replacement providers may exist.
- No scan can prove a clean startup. Test patches, mixins, scripts, world data and networking in separate instances.

## Reviewing a release

A misplaced single wrapper or an unambiguous Modrinth-shaped manifest.json can be read for diagnostics. Both are errors. A blank or missing version is also an error. An ambiguous root or object-shaped files field stops the scan. This does not add support for CurseForge exports.

With the same input type on both sides, structural findings are matched by rule, severity, normalized display path, side and display detail. Differences in context can produce a new finding and a no-longer-seen one. A cleared finding is not proof of repair. Current JAR and catalog evidence is never retroactively applied to a baseline. Mixed input types and truncated findings disable structural suppression. File-level side changes, version reuse and pack renames are direct comparison notices. `--only-new` affects the exit threshold, never the content of the export.

Visual assets in common overrides are grouped as information. Explicit required server flags and dedicated server visual overrides warrant review. Path labels such as logs, saves and usercache.json are flagged by name. A server list may be intentional. File contents are not inspected for personal data. The counts-only summary omits user-provided fields. It still reveals aggregate counts and rule categories.

## Bounds

| Resource | Limit |
| --- | --- |
| Archive / index / catalog | 2 GiB / 8 MiB / 16 MiB |
| Central directory | 12 MiB and 20,000 entries per archive |
| Index files / overrides / selected JARs | 5,000 each |
| JAR / Fabric descriptor | 64 MiB / 1 MiB |
| Nested JAR depth / archives opened | 4 / 4,000 |
| Combined processing budget | 512 MiB of charged directory bytes, selected JARs and decoded entries |
| Findings before combining matching sides | 12,000 plus a truncation notice |

These are processing limits, not a peak-memory guarantee. Use smaller batches on constrained devices. ZIP64, encrypted, split, non-UTF-8 and unsupported compression inputs can be rejected. The browser needs raw Deflate support for compressed entries, and Web Crypto for additional local JAR matching.

## Reference documents

- [Modrinth format and override ordering](https://support.modrinth.com/en/articles/8802351-modrinth-modpack-format-mrpack)
- [Modrinth version fields](https://docs.modrinth.com/api/operations/getversion/) and [batch endpoint](https://docs.modrinth.com/api/operations/getversions/)
- [Modrinth API usage](https://docs.modrinth.com/api/)
- [Fabric descriptor specification and version ranges](https://wiki.fabricmc.net/documentation:fabric_mod_json_spec)
- [Fabric loader metadata](https://docs.fabricmc.net/develop/loader/fabric-mod-json)
- [Forge mod files](https://docs.minecraftforge.net/en/latest/gettingstarted/modfiles/) and [NeoForge mod files](https://docs.neoforged.net/docs/gettingstarted/modfiles/)
- [DecompressionStream support](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream/DecompressionStream)
