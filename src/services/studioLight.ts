import {
  CompressedCubeTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Loader,
  RGBAFormat,
  type CompressedTextureImageData,
  type Texture,
} from 'three'

/**
 * three.js keeps reflections in a cube with one level per roughness, 256 pixels
 * down to 8. The image stacks those levels, each a row of six faces. The
 * sharpest one is left out and enlarged from the next, because nothing here is
 * a perfect mirror and it would be three quarters of the download.
 */
export const LEVELS = [128, 64, 32, 16, 8]
const SHARPEST = 256

/**
 * The brightest value the image can hold. Light is stored as its square root,
 * which spends the 256 steps of an image channel where the eye notices them.
 */
export const LIGHT_RANGE = 4

export const encodeLight = (value: number) =>
  Math.round(Math.sqrt(Math.min(Math.max(value, 0), LIGHT_RANGE) / LIGHT_RANGE) * 255)
export const decodeLight = (byte: number) => (byte / 255) ** 2 * LIGHT_RANGE

/**
 * Loads the studio lighting with its reflections already blurred. Three.js
 * would otherwise do that on the visitor's device: compiling the shaders for it
 * froze the page for about 0.9 s on a laptop.
 */
export class StudioLightLoader extends Loader<Texture> {
  load(
    url: string,
    onLoad: (texture: Texture) => void,
    _onProgress?: (event: ProgressEvent) => void,
    onError?: (error: unknown) => void,
  ) {
    read(url).then(onLoad, onError)
  }
}

async function read(url: string): Promise<Texture> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Studio light: ${response.status}`)
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SHARPEST
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Studio light: no 2D canvas')

  const halves = Uint16Array.from({ length: 256 }, (_, byte) => DataUtils.toHalfFloat(decodeLight(byte)))
  const opaque = DataUtils.toHalfFloat(1)
  /** Cuts one face out of the image, at the size it will be used. */
  const cut = (x: number, y: number, from: number, size: number) => {
    context.drawImage(image, x, y, from, from, 0, 0, size, size)
    const bytes = context.getImageData(0, 0, size, size).data
    const data = Uint16Array.from(bytes, (byte, i) => (i % 4 === 3 ? opaque : halves[byte]!))
    return { data, width: size, height: size }
  }

  const faces = Array.from({ length: 6 }, (_, face) => {
    const mipmaps = [cut(face * LEVELS[0]!, 0, LEVELS[0]!, SHARPEST)]
    let y = 0
    for (const size of LEVELS) {
      mipmaps.push(cut(face * size, y, size, size))
      y += size
    }
    return { mipmaps, width: SHARPEST, height: SHARPEST }
  })
  image.close()

  // The name is misleading: this is also three's way to pass ready-made levels.
  const texture = new CompressedCubeTexture(
    faces as unknown as CompressedTextureImageData[],
    RGBAFormat as never,
    HalfFloatType,
  )
  texture.isPMREMTexture = true
  texture.colorSpace = LinearSRGBColorSpace
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
