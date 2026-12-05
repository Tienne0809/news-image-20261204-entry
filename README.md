# The World in One Day — Friday 4 December 2026

A picture newspaper drawn entirely by a program: `main.ts` (Node, standard
library only) renders one 1024x1024 PNG that sums up the world news of
Friday 4 December 2026 — 58 stories, every one dated that day, each with a
source and a status chip (CONFIRMED / OFFICIAL / CLAIM / TODAY).

- 3 illustrated hero stories: the Papua riots toll (64 dead), the Sarov
  nuclear-centre explosion (5 dead, radiation normal), and the IRGC claim
  of three tankers mined in the Strait of Hormuz.
- 15 illustrated mid panels, a numbered world map with 18 pins, 40 one-line
  briefs, a "Friday in numbers" stat strip, a UTC timeline, and a red
  DATE CHECK band listing the stories excluded for not being 4 December.
- No network, no external assets, deterministic: the program draws the
  image with its own rasteriser, bitmap font and PNG encoder, and writes
  only to `MAKEFUN_OUTPUT_DIR`.

Entry for the make.fun bounty **news-image-20261204**:

[![Competition](https://make.fun/badge/news-image-20261204.svg)](https://make.fun/bounty/news-image-20261204)
[![Rank](https://make.fun/badge/news-image-20261204/Tienne0809/news-image-20261204-entry/rank.svg)](https://make.fun/bounty/news-image-20261204)
[![Reward](https://make.fun/badge/news-image-20261204/Tienne0809/news-image-20261204-entry/reward.svg)](https://make.fun/bounty/news-image-20261204)

## Run

```
MAKEFUN_OUTPUT_DIR=/output node main.ts   # writes /output/entry.png
```

Licensed under the MIT License.
