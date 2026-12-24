import { Mesh, type Material, type Object3D } from 'three'

/** The parts of a loaded glTF file that variants need. */
type Gltf = {
  userData: Record<string, unknown>
  parser: {
    getDependency: (type: 'material', index: number) => Promise<Material>
    assignFinalMaterial: (mesh: Mesh) => void
  }
}
type Extensions = { gltfExtensions?: { KHR_materials_variants?: unknown } }
type VariantList = { variants: { name: string }[] }
type Mappings = { mappings: { material: number; variants: number[] }[] }

const extension = (userData: Extensions) => userData.gltfExtensions?.KHR_materials_variants

/**
 * Switches every part of the model to a named variant. Three.js loads the
 * KHR_materials_variants data but leaves applying it to us. A model without
 * variants, or without this one, keeps the materials it has.
 */
export async function applyVariant(root: Object3D, gltf: Gltf, name: string, isCurrent = () => true) {
  const list = extension(gltf.userData as Extensions) as VariantList | undefined
  const index = list?.variants.findIndex((variant) => variant.name === name) ?? -1
  if (index < 0) return false

  const swaps: Promise<[Mesh, Material]>[] = []
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const data = extension(object.userData as Extensions) as Mappings | undefined
    const mapping = data?.mappings.find(({ variants }) => variants.includes(index))
    if (!mapping) return
    // Cached by the parser: switching back and forth reuses the same textures.
    swaps.push(
      gltf.parser.getDependency('material', mapping.material).then((material) => [object, material]),
    )
  })

  const ready = await Promise.all(swaps)
  // Someone may have picked another colour in the meantime.
  if (!isCurrent()) return false
  for (const [mesh, material] of ready) {
    mesh.material = material
    gltf.parser.assignFinalMaterial(mesh)
  }
  return ready.length > 0
}
