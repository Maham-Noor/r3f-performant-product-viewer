# 3D performance budget

Every number was measured on 25 December 2026 with the scripts in this repository,
on a laptop with an Intel UHD Graphics 620 and Chrome. "Phone" means phone
emulation on that laptop, not a real phone.

## Loading

| Check | Budget | Measured | |
| --- | --- | --- | --- |
| First JavaScript, gzip | 100 kB | 89.2 kB | ✅ |
| three.js in the first JavaScript | none | none | ✅ |
| CSS, gzip | 8 kB | 4.6 kB | ✅ |
| 3D code, gzip, loaded later | 320 kB | 279.1 kB | ✅ |
| Largest paint, mobile / desktop | 2.5 s | 1.83 s / 0.27 s | ✅ |
| Layout shift | 0.1 | 0.0000 | ✅ |
| Transfer, photos only, mobile / desktop | 700 kB | 405 / 579 kB | ✅ |
| Transfer with 3D, mobile / desktop | 2,000 kB | 1,490 / 1,664 kB | ✅ |
| Blocking time, photos, mobile / desktop | 600 ms | 548 / 10 ms | ✅ |
| Blocking time, 3D, mobile / desktop | 600 ms | 2,025 / 870 ms | ❌ |

## Assets

| Check | Budget | Measured | |
| --- | --- | --- | --- |
| Ring model | 250 kB | 194.2 kB | ✅ |
| Necklace model | 250 kB | 212.3 kB | ✅ |
| Bracelet model | 400 kB | 364.6 kB | ✅ |
| Studio light | 60 kB | 39.2 kB | ✅ |
| Opening photo, 1200 px AVIF | 70 kB | 59.1 kB | ✅ |

## Rendering

Frames per second while scrolling through the whole story in 16 seconds. The
goal is 45, and 30 at the very least.

| Scene | Desktop | Phone | Draw calls | Triangles |
| --- | --- | --- | --- | --- |
| Ring | 44 | 48 | 6 | 127,074 |
| Dive through the ruby | 32 ⚠️ | 43 | 13 | 260,138 |
| Necklace and its dive | 50 | 50 | 12 | 302,528 |
| Bracelet and all three | 51 | 53 | 18 | 429,602 |
| Vitrine, spinning | 60 | 60 | 6 | 127,074 |

- [x] At most 20 draw calls, 18 geometries, 5 textures and 6 shader programs
- [x] No frames drawn at rest: 0 in 2 seconds, in both scenes
- [x] Resolution drops while frames are late (to 0.60 in the ruby) and returns to
      full when still
- [ ] 45 frames per second everywhere: the ring and the ruby dive stay below it

## Accessibility and fallback

- [x] Lighthouse accessibility 100, and no axe-core problems in any scene
- [x] Everything the 3D shows is also in text and photos
- [x] Every viewer control works with the keyboard
- [x] Photos without WebGL, with reduced motion or data saver, on weak devices, and
      after a failed model, blocked code or lost graphics context
- [x] Complete page without JavaScript
- [x] Vertical swipes always scroll the page

## Validation

| Lighthouse, middle of 3 | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Mobile, photos | 86 | 100 | 100 | 100 |
| Mobile, 3D | 72 | 100 | 100 | 100 |
| Desktop, photos | 100 | 100 | 100 | 100 |
| Desktop, 3D | 71 | 100 | 100 | 100 |

73 unit tests and 57 browser tests pass. To repeat the measurements:
`npm run build`, then `npm run check:bundle`, `npm run measure:3d` and
`RUNS=3 npm run lighthouse`. Keep the computer idle: one desktop run overlapped
with other work, showed 11 frames per second for the bracelet, and was repeated.

**The two misses.** Starting 3D blocks the page for a while because three.js has to
be read and the shaders prepared. That happens after the page is loaded and
usable, and weak devices skip it. The ruby fills the whole screen during the dive,
so every pixel traces light through the stone.
