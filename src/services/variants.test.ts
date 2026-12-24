import { Group, Mesh, MeshStandardMaterial } from 'three'
import { describe, expect, it, vi } from 'vitest'
import { applyVariant } from './variants'

function ring() {
  const materials = [new MeshStandardMaterial(), new MeshStandardMaterial()]
  const mesh = new Mesh(undefined, materials[0])
  mesh.userData.gltfExtensions = {
    KHR_materials_variants: {
      mappings: [
        { material: 0, variants: [0] },
        { material: 1, variants: [1] },
      ],
    },
  }
  const root = new Group().add(mesh)
  const gltf = {
    userData: {
      gltfExtensions: { KHR_materials_variants: { variants: [{ name: 'ruby' }, { name: 'sapphire' }] } },
    },
    parser: {
      getDependency: vi.fn(async (_: 'material', index: number) => materials[index]!),
      assignFinalMaterial: vi.fn(),
    },
  }
  return { root, mesh, gltf, materials }
}

describe('applyVariant', () => {
  it('swaps in the material of the named variant', async () => {
    const { root, mesh, gltf, materials } = ring()
    expect(await applyVariant(root, gltf, 'sapphire')).toBe(true)
    expect(mesh.material).toBe(materials[1])
  })

  it('leaves the model alone when it has no such variant', async () => {
    const { root, mesh, gltf, materials } = ring()
    expect(await applyVariant(root, gltf, 'neon')).toBe(false)
    expect(await applyVariant(root, { ...gltf, userData: {} }, 'sapphire')).toBe(false)
    expect(mesh.material).toBe(materials[0])
  })

  it('ignores an answer that arrives after another choice', async () => {
    const { root, mesh, gltf, materials } = ring()
    expect(await applyVariant(root, gltf, 'sapphire', () => false)).toBe(false)
    expect(mesh.material).toBe(materials[0])
  })
})
