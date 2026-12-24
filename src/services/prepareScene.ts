import { Mesh, MeshStandardMaterial, type Camera, type Scene, type WebGLRenderer } from 'three'

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 0))

/**
 * Does the slow work before the first drawing, in pieces that leave the page
 * free to scroll. Drawing right away would make the browser wait for each
 * shader in turn; this lets the graphics driver compile them in the background.
 */
export async function prepareScene(gl: WebGLRenderer, scene: Scene, camera: Camera) {
  await gl.compileAsync(scene, camera)
  const textures = new Set<NonNullable<MeshStandardMaterial['map']>>()
  scene.traverse((object) => {
    if (!(object instanceof Mesh) || !(object.material instanceof MeshStandardMaterial)) return
    const { map, normalMap, roughnessMap } = object.material
    for (const texture of [map, normalMap, roughnessMap]) if (texture) textures.add(texture)
  })
  for (const texture of textures) {
    gl.initTexture(texture)
    await nextFrame()
  }
}
