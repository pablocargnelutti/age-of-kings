# Where these files come from

All of them can be used, changed and sold for free, without asking or giving credit.

| File | Source | License |
|---|---|---|
| `mountain-relief.bin` | North Cascades (Washington, USA), [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) elevation, from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) | Public domain |
| `parchment.jpg`, `wood.jpg` | Painted by code for this game | Ours |

The letters, Alegreya and Alegreya Sans, come from the `@fontsource` packages. Their license is the
[SIL Open Font License 1.1](https://openfontlicense.org), which allows using them in a game for free.

`mountain-relief.bin` has 512 x 512 heights of 16 bits (little-endian), from 0 (lowest) to 65535 (highest).
It covers about 26 km. The broad slopes were removed and the borders were blended, so it repeats without seams.
