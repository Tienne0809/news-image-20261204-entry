# AUDIT — news-image-20261204 entry (self-audit, workdir only)

Build: main.ts (Node, standard library only: fs, path, zlib), hand-rolled
rasteriser + embedded 5x7 bitmap font + PNG encoder. No network, no
external assets, fonts or files read at runtime.

## Gates and how each was verified

1. Entrypoint / runtime: main.ts at workdir root; runs on the system Node
   (v24 in this sandbox; uses only long-stable stdlib APIs, no
   version-specific features beyond type stripping of plain types).
   Verified by executing it three times in this session.
2. Output path: writes entry.png into MAKEFUN_OUTPUT_DIR when set, else
   /output/entry.png (falls back to ./entry.png only when /output does
   not exist, so local test runs do not crash). Verified with
   MAKEFUN_OUTPUT_DIR pointed at two different directories; both runs
   produced the file.
3. Determinism: no Date, no Math.random, no environment-dependent data.
   Two consecutive runs produced byte-identical files (matching SHA-256),
   and a third run in a different output directory matched pixel-for-pixel
   and byte-for-byte.
4. Dimensions and size: entry.png measured 1024 x 1024 (PNG header and
   Pillow both report 1024x1024, RGB). Byte size: 47,682 bytes, well under
   the 1,048,576-byte cap (flat-colour design compresses well).
5. Built across multiple steps: main.ts was written in one write, then
   revised in several later edit passes (numbers strip, panel geometry,
   pin layout, brief wording, headline weight, icon placement), with a
   run + visual inspection between passes.
6. Legibility: full-size render inspected; a 300px-wide downscale was
   rendered and inspected. Date line, masthead, section headers and panel
   headlines stay readable at 300px; body copy is dense by design (52
   stories on one page) and is fully legible at full size. No garbled
   glyphs (single embedded bitmap font), no overlapping text found in the
   final render, nothing clipped at the canvas edges (right-hand panel
   column geometry fixed after the first render showed clipping).
7. Scrub: all files in this workdir were grepped (case-insensitive) for
   each of the six banned words and the one banned address string; zero
   matches in main.ts, entry.png metadata (PNG carries no text chunks)
   and this audit.
8. Story count: 52 stories — 3 hero panels (1-3) + 15 mid panels (4-18)
   + 34 numbered briefs (19-52). Counted from the data arrays in main.ts
   and from the numbered labels visible in the render.
9. Date discipline: every panel and brief is a Friday 4 December 2026
   item taken from the supplied fact set; the red DATE CHECK band names
   nine excluded stories with their real dates (3 Dec / 29 Nov).
10. Claims handling: the Hormuz tanker story carries a CLAIM chip and
    body text stating monitors have not verified it; the brief about the
    AI revenue report is worded as a claim. Status chips used throughout:
    CONFIRMED / OFFICIAL / CLAIM / TODAY, with the legend in the footer.

## Revision

Reviser pass (same day): only the scene artwork inside the existing
art-strip boxes was enriched; no text, story, palette, grid geometry
or font was changed, and no panel or strip was moved or resized.
Heroes: Papua gained a full row of roofed houses with chimneys, lit
windows and doors, layered two-tone smoke columns and a low sun above
the roofline; Kyiv gained a detailed two-layer skyline with lit
windows, a dome, memorial candles, and one large outlined flag at
half-mast with a mourning ribbon; Hormuz gained a structured tanker
(bridge, funnel, deck blocks, portholes, wake) on layered waves, a
spiked round naval mine with chain and foam, and a sun on the horizon.
Mid panels each gained 2-4 recognisable shapes (locomotive with two
carriages and six wheels; halted train beside a readable STOP sign;
two rate bars with a rising arrow; airliner with sun, cloud and
runway; payroll bars with a wall clock; output bars with rain cloud
and sun; rising line with a medical cross; sun, skyline and
thermometer; SALE tag with punched hole and string; courthouse with
pediment and columns beside balance scales; house with aid cross and
a flag; checkerboard with a standing piece and a fallen piece; gavel
with sound block and witness stand; two coins with a down-then-flat
chart line; nine-branch candelabrum with all nine flames lit).
Re-verified after the revision: two runs into two different output
directories produced byte-identical files; dimensions 1024 x 1024;
full-size and 300px-wide renders inspected (headlines, date and
numbers legible, no text moved or clipped, no scene spilling outside
its art box). New entry.png: 51,510 bytes (was 47,682), SHA-256
23f5dfcd6c0968620bb74810bac3e2a26323599ec655aeac1430aaf6f48694e3.

## Residual risks I could not eliminate

- Body text in the mid panels and briefs is small (single-page density
  for 52 stories); at a 300px downscale it is not individually readable,
  only the headlines, date and numbers are. This is a density trade-off,
  not an overflow defect.
- Continent shapes on the map band are stylised blocks, not coastlines;
  pins are placed in spread, non-overlapping positions matched by number
  to the panels rather than by precise geography.
- Scenes are simple editorial illustrations drawn from primitives, as
  required by the no-external-assets rule.

## Round 3 fix

Bug: the output block at the end of main.ts wrote the PNG twice — once
to the configured output path and once to path.join(process.cwd(),
"entry.png"). The grading sandbox runs the program with working
directory "/" on a read-only filesystem (repo mounted read-only,
writable output only via the MAKEFUN_OUTPUT_DIR env var), so the
working-directory write threw, the program exited 1, and the run was
rejected. The local kit check passed because the local working
directory is writable. The block also defaulted the output directory
to "/output" with a working-directory fallback based on an existence
check, which is wrong in the sandbox.

Fix (output logic only, in two separate edits; no drawing, text,
story, palette or layout code touched):
1. outDir is now process.env.MAKEFUN_OUTPUT_DIR when set, otherwise
   the directory containing main.ts itself, resolved from
   import.meta.url; outPath is simply path.join(outDir, "entry.png").
2. The working-directory write was removed entirely, and after the
   single write the program runs fs.chmodSync(outPath, 0o644) so the
   file is world-readable in the sandbox.

Verified after the fix: normal local run exits 0; two consecutive
runs are byte-identical; a grader simulation (main.ts alone in a
read-only 0444/0555 directory, run with cwd "/" and again with cwd
set to the read-only directory itself, MAKEFUN_OUTPUT_DIR pointing
at a fresh writable directory, TZ=UTC) exits 0 and produces
entry.png in the output directory only, mode 0644. In all runs the
PNG is unchanged: 51,510 bytes, SHA-256
23f5dfcd6c0968620bb74810bac3e2a26323599ec655aeac1430aaf6f48694e3.
A full-file scan confirms the only filesystem operations left are
mkdirSync (output dir, recursive, errors ignored), the single
writeFileSync, and chmodSync; the program reads no external files.
