import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Box3, Color, Mesh, MeshStandardMaterial, Vector3, type ShaderMaterial } from 'three'
import { GemMaterial } from '@/components/jewel/GemMaterial'
import { createGlints } from '@/components/jewel/glints'
import { addIris, createIris, type Iris } from '@/components/jewel/iris'
import type { JewelLight } from '@/components/jewel/light'
import { useModel } from '@/services/modelLoader'
import { applyVariant } from '@/services/variants'
import type { ModelFile, ViewerProduct } from '@/types/viewer'
import type { QualitySettings } from '@/utils/quality'

/** Every product is scaled to this length, so one set of camera angles fits all. */
const LENGTH = 2

type Props = {
  file: ModelFile
  /** Variant name inside the glTF file. */
  variant: string
  rests: ViewerProduct['rests']
  quality: QualitySettings
  light: JewelLight
  /** Lets a transition open a hole in the product. */
  iris?: Iris
  onVariantReady?: () => void
}

const CLOSED = createIris()

/**
 * Any glTF product. Parts that carry `facets` in their extras are gemstones and
 * get the gem shader; everything else keeps the material from the file.
 */
export function Model({ file, variant, rests, quality, light, iris = CLOSED, onVariantReady }: Props) {
  const gltf = useModel(file)
  const invalidate = useThree((state) => state.invalidate)
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy())
  const { selfShadow, bounces } = quality
  /** The colour every stone is turning into. */
  const goals = useRef(new Map<GemMaterial, Color>())
  const flash = useRef<{ value: number } | null>(null)

  // The loaded scene is shared between viewers, and an object can only be in
  // one place. The copy still shares its geometry and textures.
  const { scene, gems, glints } = useMemo(() => {
    const copy = gltf.scene.clone(true)
    const stones = new Map<Mesh, GemMaterial>()
    copy.traverse((object) => {
      if (!(object instanceof Mesh)) return
      object.castShadow = selfShadow > 0
      object.receiveShadow = selfShadow > 0
      const facets = object.userData.facets as number[] | undefined
      if (!facets) return
      const color = (object.material as MeshStandardMaterial).color
      // Small stones cover a few pixels: extra bounces would never be seen.
      const large = facets.length / 4 > 20
      stones.set(object, new GemMaterial({ facets, color, light, iris, bounces: large ? bounces : 2 }))
    })
    const sparkle = createGlints(copy, light, iris)
    if (sparkle) copy.add(sparkle)
    return { scene: copy, gems: stones, glints: sparkle }
  }, [gltf, selfShadow, bounces, light, iris])

  // Centred, always the same size, and on the floor if the product stands.
  const { scale, position } = useMemo(() => {
    const box = new Box3()
    scene.updateMatrixWorld(true)
    for (const child of scene.children) if (child !== glints) box.expandByObject(child)
    const size = box.getSize(new Vector3())
    const center = box.getCenter(new Vector3())
    const factor = LENGTH / Math.max(size.x, size.y, size.z)
    const bottom = rests === 'floor' ? box.min.y : center.y
    return {
      scale: factor,
      position: [-center.x * factor, -bottom * factor, -center.z * factor] as const,
    }
  }, [scene, glints, rests])

  const first = useRef(true)
  useEffect(() => {
    let current = true
    const show = () => {
      if (!current) return
      scene.traverse((object) => {
        if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return
        const gem = gems.get(object)
        if (gem) {
          goals.current.set(gem, object.material.color.clone())
          if (first.current) gem.color.copy(object.material.color)
          object.material = gem
          return
        }
        if (iris !== CLOSED) addIris(object.material, iris)
        const { map, normalMap } = object.material
        for (const texture of [map, normalMap]) {
          if (texture) texture.anisotropy = Math.min(8, maxAnisotropy)
        }
      })
      // A new stone arrives with a flash.
      flash.current = (glints?.material as ShaderMaterial | undefined)?.uniforms.uStrength as { value: number } | null
      if (flash.current && !first.current) flash.current.value = 2.4
      first.current = false
      onVariantReady?.()
      invalidate()
    }
    // A variant that fails to load keeps the colour already on screen.
    applyVariant(scene, gltf, variant, () => current).then(show, show)
    return () => {
      current = false
    }
  }, [scene, gems, glints, gltf, variant, iris, maxAnisotropy, onVariantReady, invalidate])

  useFrame((_, delta) => {
    const step = 1 - Math.exp(-6 * Math.min(delta, 1 / 20))
    let moving = false
    for (const [gem, goal] of goals.current) {
      const { color } = gem
      if (Math.abs(color.r - goal.r) + Math.abs(color.g - goal.g) + Math.abs(color.b - goal.b) < 0.002) continue
      color.lerp(goal, step)
      moving = true
    }
    const strength = flash.current
    if (strength && strength.value > 1.001) {
      strength.value += (1 - strength.value) * step * 0.6
      moving = true
    }
    if (moving) invalidate()
  })

  return <primitive object={scene} scale={scale} position={position} />
}
