# r3f-performant-product-viewer

**Live: [r3f-performant-product-viewer.vercel.app](https://r3f-performant-product-viewer.vercel.app/)**
([3D](https://r3f-performant-product-viewer.vercel.app/?viewer=3d) or
[photos](https://r3f-performant-product-viewer.vercel.app/?viewer=photos) without the automatic choice)

A reusable 3D product viewer and a scroll-driven 3D story, built with React Three
Fiber around a performance budget. The demo product is Isaure, an invented
jewellery house with three pieces: a ring (Braise), a necklace (Sève) and a
bracelet (Onde). The brand, prices and copy are demonstration data.

- **Story**: one fixed canvas behind ordinary HTML. Scrolling moves the camera
  through the centre stone of one piece into the next chapter. Moving the
  pointer moves a lamp, dragging turns the jewel, and a stone picker changes the
  gem and metal.
- **Passage**: links to distant sections close and open an aperture shaped like a
  cut stone, so the page never races through every scene.
- **Vitrine**: the product viewer. Orbit, zoom, preset angles, slow spin, reset,
  photo mode, all with buttons and the keyboard.
- **Photos first**: the page is complete, prerendered HTML with photos. 3D loads
  after the page has finished, and only on devices that can draw it.

## Performance note

3D is heavy, so visitors never wait for it. The first load is 89 kB of gzipped
JavaScript with no three.js in it; the 279 kB of 3D code follows after the page has
finished loading, and only on devices that can draw it. The three models are 194,
212 and 365 kB, down from 519, 537 and 1,057 kB:

- every repeated stone is stored once and drawn as instances,
- there are no textures, because the gem shader computes each facet,
- Meshopt compresses what is left, and its decoder adds no extra download.

`npm run check:bundle` fails when any of these outgrow their budget. All
measurements are in [3D-PERFORMANCE-BUDGET.md](3D-PERFORMANCE-BUDGET.md).

## Technologies

React 19, TypeScript, Vite, three.js r188, React Three Fiber 9, Drei 10, Motion,
detect-gpu. Tooling: glTF-Transform, meshoptimizer, DRACO, sharp, Vitest,
Playwright, axe-core, Lighthouse, r3f-perf.

## Install and run

Needs Node 24. The browser scripts use an installed copy of Google Chrome.

```bash
npm install
npm run dev            # http://localhost:5180
npm run build          # type-check, bundle, prerender
npm run preview
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit and component tests |
| `npm run test:e2e` | Browser tests against the built site (build first) |
| `npm run lint`, `npm run typecheck` | Static checks |
| `npm run check:bundle` | Fails when a file outgrows its budget (build first) |
| `npm run measure:3d` | Frame rate, draw calls, memory. `PROFILE=desktop` or `PROFILE=phone` for one |
| `npm run lighthouse` | Lighthouse for photos and 3D (build first). `RUNS=3` takes the median |
| `npm run jewels` | Rebuilds the three models |
| `npm run bake:light` | Rebuilds the reflection map |
| `npm run posters` | Re-renders all photos. `-- --preview` makes a contact sheet |
| `npm run vendor` | Copies the DRACO decoder and GPU benchmarks out of `node_modules` |

Add `?viewer=3d` or `?viewer=photos` to skip the automatic choice, and `?perf` in
development for the r3f-perf overlay.

## Architecture

```
src/
  components/
    viewer/     The reusable viewer. ProductViewer is the entry and has no three.js in it.
    jewel/      Gem shader, sparkle, studio light, the iris transition
    story/      The scroll story: HTML (Story) and its lazy scene (StoryCanvas)
    vitrine/    The viewer with its product text and pickers
  story/        Choreography as plain functions and a clock. No three.js.
  services/     Device check, model loading, variants, light loading
  hooks/  utils/  data/  types/
scripts/        Asset pipeline and measurements
scripts/jewels/ Gem cuts, metalwork and the three designs
```

`src/utils/viewerMode.ts` is the only place that decides between 3D and photos.
The story and the viewer both use it.

### Use the viewer for another product

```tsx
import { ProductViewer } from '@/components/viewer'

const chair: ViewerProduct = {
  id: 'chair',
  name: 'Chair',
  model: { url: '/models/chair.glb', bytes: 412_000 },
  rests: 'floor',            // adds a contact shadow; 'nowhere' floats
  room: '#444444',
  variants: [{ id: 'oak', label: 'Oak', gltfName: 'oak' }],
  views: [{ id: 'front', label: 'Front', azimuth: 20, polar: 70, distance: 5 }],
  posters: '/images/chair',  // <variant>-<view>-<640|1200|1800>.<avif|webp>
  describe: (variant, view) => `Chair in ${variant.label}, ${view.label}`,
}

<ProductViewer product={chair} variantId="oak" />
```

Any GLB works. The model is centred and scaled to a standard length. Only meshes
with `facets` in their extras get the gem shader; everything else keeps its own
materials. Variants come from the file's `KHR_materials_variants` extension.

## Models

### Where these come from

There is no third-party model here. `scripts/jewels` cuts each gem by grinding
planes off a block, as a cutter would, and bends the metal from wires.
`npm run jewels` writes GLB files with instanced stones
(`EXT_mesh_gpu_instancing`) and three stone and metal combinations each
(`KHR_materials_variants`). The unit tests check the facet and stone counts that
the page mentions.

### Loading

`useModel` wraps Drei's `useGLTF`. It decodes DRACO and Meshopt, reports
progress, caches each file, and forgets failed ones so "Try 3D again" really
tries. The DRACO decoder is served from `public/draco`, not from Drei's default
CDN, and is only fetched for DRACO files.

### Compression

`npm run jewels` writes every size to `docs/jewel-report.json`:

| Model | Triangles drawn | Plain GLB | DRACO | Meshopt (shipped) | Meshopt, gzip |
| --- | --- | --- | --- | --- | --- |
| Braise | 125,832 | 519 kB | 98 kB | 194 kB | 74 kB |
| Sève | 131,758 | 537 kB | 107 kB | 212 kB | 102 kB |
| Onde | 168,504 | 1,057 kB | 180 kB | 365 kB | 139 kB |

DRACO files are smaller, but need a decoder of their own (about 75 kB gzip) that
has to start up first. Meshopt's decoder is already part of the loader, and with
gzip or Brotli on the server the gap nearly closes. The live site
sends the ring as 77 kB with Brotli. **Check that your host compresses `.glb`**;
many don't.

For models with textures, the usual steps with the glTF-Transform CLI are:

```bash
npx @gltf-transform/cli inspect model.glb
npx @gltf-transform/cli optimize model.glb out.glb --compress meshopt --texture-compress webp --texture-size 1024
```

[gltf.report](https://gltf.report) shows the same information in the browser.
`npx gltfjsx model.glb --types` turns a file into a typed component, which is
handy when single parts need their own behaviour. This project doesn't use its
output: one generic `Model` keeps the viewer reusable.

### Licences

Before using a model from Sketchfab, Poly Haven or the Khronos sample
assets, check that its licence allows commercial use and changes, credit the
author where asked (CC BY), and keep a copy of the terms. "Free download" is not
a licence. The fonts, Italiana and Alegreya Sans, are under the SIL Open Font
License.

## Lazy loading

1. The prerendered HTML shows text and the opening photo. No script is needed.
2. After the `load` event and an idle moment, a WebGL probe and detect-gpu decide.
3. If 3D is right for the device, the scene code and the first model load.
4. Shaders compile in the background (`compileAsync`) while the photo stays up.
5. The other two models follow once the first is on screen.
6. The vitrine opens its own scene only when it scrolls into view.

A canvas draws nothing while off screen, or at rest.

## Fallbacks

| Situation | What visitors get |
| --- | --- |
| No JavaScript | The full page with photos |
| No WebGL | Photos from every angle, and a note |
| Reduced motion | Photos and no gliding. 3D on request in the vitrine |
| Data saver, slow network, weak GPU, under 4 GB memory | Photos. 3D on request in the vitrine |
| Missing or broken model, blocked code, lost context | Photos, and "Try 3D again" in the vitrine |

## Performance decisions

- **Gems trace light analytically.** A transmission material renders the scene
  again for every stone. This shader follows a ray between the stone's own facet
  planes instead, up to five bounces, with one program for every cut.
- **The studio is drawn into a cube once.** The shader first worked out every
  lamp per bounce by formula. One texture read replaced it.
- **Reflections for the metal are baked** into a 39 kB image, because three.js
  otherwise blurs them on the visitor's device.
- **Resolution follows the frame rate**, down and back up, and a still scene is
  always redrawn at full sharpness.
- **Scroll effects on text** are CSS scroll-driven animations. The very large
  names only fade and move, which needs no repainting.

## Working with generated code

This project was built with an AI assistant. These parts were wrong at first and
were corrected after checking the source or measuring:

- The baked reflections used the flat layout older three.js versions had. r188
  stores a cube with one level per roughness, so the first bake was black.
- Mounting `useFrame` doesn't request a frame with `frameloop="demand"`, so the
  viewer sometimes never became ready.
- Drei's `PerformanceMonitor` reads every pause as a slowdown in demand mode.
  `AdaptiveQuality` replaces it.
- Drei's DRACO decoder and detect-gpu's benchmarks load from CDNs by default.
  Both are served from this site instead.

## With more time

- Test on real phones, and tune the automatic choice between 3D and photos with
  what they show.
- Let visitors place a piece on their hand or neck with AR (WebXR, and USDZ for
  iPhones).
- Let stones reflect the metal and the stones around them.
- Add a configurator with ring sizes and engraving, and a link that keeps the
  choice.
- Collect frame rates and load times from real visits, with their consent.
- Run the checks on every push with GitHub Actions.

## Known limitations

- Dispersion is approximated with three wavelengths, and stones don't show the
  metal behind them.
- Changing the scroll choreography, models or light means running
  `npm run posters` again where the photos should match.
- Firefox shows chapter text without the opening effect until it supports
  scroll-driven animations by default.
- Phone results come from phone emulation on a laptop. No physical phone was
  tested.
- "Isaure" has not been checked against existing trademarks.
