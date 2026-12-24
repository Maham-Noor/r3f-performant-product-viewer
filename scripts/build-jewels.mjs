// Makes the three jewellery models: npm run jewels
// Every facet, claw and wire is generated here, so there is no third-party
// model to license, and a different size or stone is a one-line change.
import { mkdir, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshGPUInstancing, KHRMaterialsVariants } from '@gltf-transform/extensions'
import { dedup, draco, meshopt, prune, weld } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { seat } from './jewels/metal.mjs'
import { bracelet, necklace, ring } from './jewels/pieces.mjs'

/** Linear colours. A stone's colour is what is left of light that crossed it. */
const metals = { rose: [0.95, 0.5, 0.34], yellow: [1, 0.66, 0.24], platinum: [0.83, 0.83, 0.86] }
const stones = {
  ruby: [0.86, 0.035, 0.1],
  emerald: [0.03, 0.6, 0.27],
  sapphire: [0.05, 0.14, 0.86],
  morganite: [0.98, 0.56, 0.5],
  aquamarine: [0.4, 0.83, 0.92],
  amethyst: [0.45, 0.13, 0.82],
}
const catalogue = {
  braise: { make: ring, variants: [['ruby', 'rose'], ['morganite', 'platinum'], ['sapphire', 'platinum']] },
  seve: { make: necklace, variants: [['emerald', 'yellow'], ['aquamarine', 'platinum'], ['ruby', 'yellow']] },
  onde: { make: bracelet, variants: [['sapphire', 'platinum'], ['amethyst', 'rose'], ['emerald', 'yellow']] },
}

/** The distinct faces of a stone, which the gem shader follows light between. */
function facetsOf({ positions, normals }) {
  const faces = new Map()
  for (let i = 0; i < normals.length; i += 9) {
    const normal = normals.slice(i, i + 3)
    // The girdle is a hair-thin edge: light that reaches it changes nothing.
    if (Math.abs(normal[1]) < 0.05) continue
    const offset = normal.reduce((sum, value, axis) => sum + value * positions[i + axis], 0)
    const face = [...normal, offset].map((value) => Number(value.toFixed(5)))
    faces.set(face.join(), face)
  }
  return [...faces.values()].flat()
}

function toDocument({ make, variants }) {
  const piece = make()
  const document = new Document()
  const buffer = document.createBuffer()
  const scene = document.createScene('jewel')
  const instancing = document.createExtension(EXTMeshGPUInstancing).setRequired(true)
  const variantsExtension = document.createExtension(KHRMaterialsVariants)
  const accessor = (type, data) => document.createAccessor().setType(type).setArray(data).setBuffer(buffer)

  const metalMaterials = variants.map(([, name]) =>
    document.createMaterial(`metal ${name}`).setBaseColorFactor([...metals[name], 1]).setMetallicFactor(1).setRoughnessFactor(0.16),
  )
  const colourMaterials = variants.map(([name]) =>
    document.createMaterial(`gem ${name}`).setBaseColorFactor([...stones[name], 1]).setMetallicFactor(0).setRoughnessFactor(0),
  )
  const diamond = document.createMaterial('gem diamond').setBaseColorFactor([0.97, 0.98, 1, 1]).setMetallicFactor(0).setRoughnessFactor(0)
  const choices = variants.map(([name]) => variantsExtension.createVariant(name))

  const primitive = (geometry, materials) => {
    const part = document
      .createPrimitive()
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(geometry.positions)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(geometry.normals)))
      .setMaterial(materials[0])
    if (geometry.indices) part.setIndices(accessor('SCALAR', new Uint32Array(geometry.indices)))
    if (materials.length > 1) {
      const list = variantsExtension.createMappingList()
      materials.forEach((material, i) =>
        list.addMapping(variantsExtension.createMapping().setMaterial(material).addVariant(choices[i])),
      )
      part.setExtension('KHR_materials_variants', list)
    }
    return part
  }
  const instanced = (name, geometry, materials, instances, extras) => {
    const mesh = document.createMesh(name).addPrimitive(primitive(geometry, materials))
    if (extras) mesh.setExtras(extras)
    const batch = instancing
      .createInstancedMesh()
      .setAttribute('TRANSLATION', accessor('VEC3', new Float32Array(instances.flatMap(({ position }) => position.toArray()))))
      .setAttribute('ROTATION', accessor('VEC4', new Float32Array(instances.flatMap(({ rotation }) => rotation.toArray()))))
      .setAttribute('SCALE', accessor('VEC3', new Float32Array(instances.flatMap(({ scale }) => [scale, scale, scale]))))
    scene.addChild(document.createNode(name).setMesh(mesh).setExtension('EXT_mesh_gpu_instancing', batch))
  }

  const body = document.createMesh('metalwork').addPrimitive(primitive(piece.metal, metalMaterials))
  scene.addChild(document.createNode('metalwork').setMesh(body))
  instanced('seats', seat(), metalMaterials, piece.seats)
  for (const [name, { geometry, stone, instances }] of piece.cuts) {
    instanced(name, geometry, stone === 'colour' ? colourMaterials : [diamond], instances, { facets: facetsOf(geometry) })
  }

  const count = [...piece.cuts.values()].reduce((sum, { instances }) => sum + instances.length, 0)
  const drawn =
    piece.metal.indices.length / 3 +
    (seat().indices.length / 3) * piece.seats.length +
    [...piece.cuts.values()].reduce((sum, { geometry, instances }) => sum + (geometry.positions.length / 9) * instances.length, 0)
  return { document, count, drawn }
}

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
})
const compressions = {
  none: [],
  draco: [draco({ quantizePosition: 16, quantizeNormal: 12 })],
  meshopt: [meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12 })],
}

await Promise.all(['public/models', 'docs'].map((dir) => mkdir(dir, { recursive: true })))
const report = []
for (const [name, entry] of Object.entries(catalogue)) {
  const { count, drawn } = toDocument(entry)
  const sizes = {}
  for (const [method, steps] of Object.entries(compressions)) {
    const { document } = toDocument(entry)
    await document.transform(dedup(), prune(), weld(), ...steps)
    const bytes = await io.writeBinary(document)
    sizes[method] = bytes.byteLength
    sizes[`${method}Gzip`] = gzipSync(bytes).byteLength
    if (method === 'meshopt') await writeFile(`public/models/${name}.glb`, bytes)
  }
  report.push({ name, stones: count, triangles: Math.round(drawn), ...sizes })
}
await writeFile('docs/jewel-report.json', `${JSON.stringify({ shipped: 'meshopt', pieces: report }, null, 2)}\n`)
console.table(report)
