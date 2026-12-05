# The Picture Newspaper — Friday 4 December 2026

A program-drawn picture newspaper for Friday 4 December 2026: a single 1024x1024 PNG front page, drawn entirely by code (no photos, no external assets), carrying 58 stories. Every panel carries a status chip — CONFIRMED (the wires agree), OFFICIAL (an authority says it), CLAIM (one side says it) or TODAY (due today).

- The three hero stories: Papua unrest toll rises to 64; a blast at the Sarov nuclear weapons institute; Iran's Guards claim three tankers hit mines in the Strait of Hormuz.
- Also on the page: fifteen mid panels, an eighteen-pin map across six continents, forty one-line briefs, a "Friday in numbers" stat strip, a UTC timeline and a DATE CHECK band listing items dated 3 December that were excluded.
- The program uses only the Node standard library, needs no network at runtime, is fully deterministic (two runs are byte-identical), and writes only entry.png into the folder named by the MAKEFUN_OUTPUT_DIR environment variable.

This is an entry for the make.fun bounty named news-image-20261204.

[![Bounty](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204) [![Rank](https://make.fun/badge/news-image-20261204/Tienne0809/news-image-20261204-entry/rank.svg)](https://make.fun/bounty/news-image-20261204) [![Reward](https://make.fun/badge/news-image-20261204/Tienne0809/news-image-20261204-entry/reward.svg)](https://make.fun/bounty/news-image-20261204)

## Run

```sh
export MAKEFUN_OUTPUT_DIR=/path/to/output
node main.ts
```

entry.png appears in that folder.

Licensed under the MIT License.
