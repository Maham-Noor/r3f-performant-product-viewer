// Copies files that libraries would otherwise fetch from a CDN while a visitor
// is waiting: npm run vendor. Run it again after updating three or detect-gpu.
import { cp, mkdir } from 'node:fs/promises'

await mkdir('public/draco', { recursive: true })
for (const file of ['draco_wasm_wrapper.js', 'draco_decoder.wasm', 'draco_decoder.js']) {
  await cp(`node_modules/three/examples/jsm/libs/draco/gltf/${file}`, `public/draco/${file}`)
}
await cp('node_modules/detect-gpu/dist/benchmarks', 'public/gpu-benchmarks', { recursive: true })
console.log('Copied the DRACO decoder and the GPU benchmarks to public/.')
