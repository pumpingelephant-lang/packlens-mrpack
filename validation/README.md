# Public sample replay · 23 December 2026

This is a static file compatibility study. No samples were installed. There was no Minecraft launch, server run, mod download via the supplied manifests or live Modrinth API query during measurement. Only public source pointers, hashes and compact results are included.

## What was measured

A convenience sample of public GitHub files located by archive extension or index filename. We retained distinct byte streams and included repeated releases for comparisons. Repository snapshots may be work in progress. The selection favors small, publicly accessible files, with no random draw or assurance that an author published the same bytes on Modrinth. Samples informed development. This is not a blind accuracy estimate.

| Cohort | Sources | 0.1.0 reports | 0.2.0 reports | Notes |
| --- | ---: | ---: | ---: | --- |
| A and B, original .mrpack files | 37 | 34 | 37 | 22 repositories, including repeated versions |
| C, standalone indexes | 18 | 18 | 18 | 16 repositories, includes an empty file list |
| D, extra challenges | 15 | 13 | 14 | Build templates, empty lists and fixtures, including D015 |
| All single inputs | 70 | 65 | 69 | D005 rejected with fileMap |
| Selected pairs drawn from the main sample | 12 | 11 | 12 | 11 archive pairs and one index pair |

The 55 main samples came from 38 repositories. They declared Fabric (28 archives + 5 indexes), NeoForge (6 + 5), Forge (3 + 5) and Quilt (0 + 3). No Quilt archive was tested. The C cohort includes source indexes for Fabulously Optimized, Hermitcraft Server and Xisuma’s Hermitcraft Pack. A report means the input could be inspected, even if it contained blocking errors.

- Five main inputs had at least one error finding. Archive A023 had a Modrinth-shaped index named manifest.json, B001 had one extra folder above the index and B008 had a blank version. All three are still errors. C005 had malformed digest fields and C013 had invalid environment flags.
- B013 had 1,406 visual-asset warnings in 0.1.0. The same files map to 11 shared asset groups in 0.2.0, each informational. No files were deleted. There is a separate coverage note.
- Two archives had potentially private path categories and seven had a server list. Filenames indicate possible review needs only. No personal content was inspected to classify these cases.
- Without extra inputs, 21 out of 2,403 top-level JAR entries had applicable descriptor evidence, 12 Fabric and 9 Forge. Only seven main inputs contributed these 21 entries. Repeated entries across snapshots count repeatedly. Index-only scans cannot read external JARs. This fraction is neither game compatibility nor predictive accuracy.
- Across 12 comparisons the tool labeled 13 findings new, 23 carried, 27 current-only and 2 no longer seen. Labels include informational items and are relative to the selected ordering. Counts are per pair, not unique defects. B006 to B007 gives 3, 4, 1 and 2 respectively.

## Cross-checks

**Observable fields.** [audit.py](audit.py) uses a separate Python reader based on zipfile, json and tomllib. It checks index and override row counts, then tests the presence of ten properties for each of the 55 main inputs. See [per-rule counts](audit.json). The 550 binary decisions had 47 matching positives and 503 matching negatives. Zero extra or missed flags here describes those properties on these inputs only. For example, finding a server list is measurable, deciding that it is confidential is not. The script also counted 9 Forge TOML descriptors with 63 dependency records. This does not validate every dependency verdict.

**Local JAR experiment.** [supplement.mjs](supplement.mjs) re-indexes all 22 embedded top-level JAR entries from eight archives in memory. It constructs synthetic external references with the source loader and independently computed hashes. There are 18 distinct byte streams. Without attached files no entry had a usable descriptor. With renamed copies of the original bytes, all 22 matched and 21 had applicable metadata. The remaining file in A012 has a Forge marker in a Fabric pack. With one byte changed in each file and the expected names restored, zero matched. This controlled test checks the matching path and does not imply a coverage rate for installations in the wild.

**Built page.** [ui-replay.mjs](ui-replay.mjs) runs the actual bundled script in a Node VM with simulated DOM events and rotates through three languages. All 81 exported JSON reports, including pairs, matched the source engine. One rejection matched the expected error. This does not test browser rendering, file pickers or device behavior.

**Peer comparison.** For the 12 pairs, the reviewed [Modpack Changelogger module](https://github.com/TheBossMagnus/modpack-changelogger/blob/7292093073d5df2094880008725057cddc3c55e4/src/modpack_changelogger/extract_pack_data.py) was run separately. Only its pure `mr_get_pack_data` function was exercised on the two decoded indexes. For the returned ID sets X and Y we counted Y minus X, X minus Y and their intersection. [The first two numbers](comparison.json) equaled the PackLens project counts in every pair (29 additions and 16 removals summed across pairs). The intersection measures projects with changed URLs in that function. Do not compare it to PackLens file changes. The full competing application, runtime and other tools were not benchmarked.

For an additional controlled case we copied the A008 index in memory and changed only the first required server flag under mods/ to unsupported. Project and URL deltas remained zero. PackLens showed one server-side change. This tests the usefulness of a side-level comparison beyond counts. It makes no claim about every feature of the other application.

## Reproduce

[Samples and links](samples.csv) give the per-file results. [Source pins](sources.json) contain repository, Git reference, repository path, Git blob object ID, size and SHA-256. Upstream access and continued availability are outside this project. Treat all files as untrusted. Do not upload private packs, run the JARs or commit the raw sources. Use any authorized copy of the original bytes and name it by key under a separate directory, such as `../raw/A001.mrpack` or `../raw/C001.json`. A and B are archives. C and D are JSON. All replays check their inputs against the recorded digests.

Use Node 24.24.0 for parity with this run. The optional Python audit needs Python 3.11 or later with assertions enabled.

```sh
node build.mjs
node validation/verify.mjs
node validation/replay.mjs ../raw > replay.json
python3 validation/audit.py ../raw replay.json > audit-run.json
node validation/supplement.mjs ../raw > supplement-run.json
node validation/ui-replay.mjs ../raw > ui-run.json
```

The quick verification reads only the shipped result files and checks the HTML hash. The remaining four commands require the original samples. Compare the resulting objects with [v0.2.0.json](v0.2.0.json), [audit.json](audit.json), [supplement.json](supplement.json) and [ui-replay.json](ui-replay.json). To reproduce [v0.1.0.json](v0.1.0.json), pass an extracted 0.1.0 project root after the input directory to replay.mjs. No other project code, public sample bytes or downloaded mod files are shipped in this directory.
