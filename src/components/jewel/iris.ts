import { Vector4, type Material } from 'three'

/** Opening in the middle of a piece: screen width, height, size (0 to 1), turn. */
export type Iris = { value: Vector4 }
export const createIris = (): Iris => ({ value: new Vector4(1, 1, 0, 0) })

/**
 * An eight-sided hole, like the table of a cut stone, that opens from the middle
 * of the screen. Whatever is behind the piece shows through it.
 */
export const IRIS_GLSL = /* glsl */ `
  uniform vec4 uIris;
  /** How far outside the opening this pixel is. Negative is inside. */
  float outsideIris() {
    vec2 p = (gl_FragCoord.xy * 2.0 - uIris.xy) / max(uIris.x, uIris.y);
    float c = cos(uIris.w), s = sin(uIris.w);
    p = abs(mat2(c, -s, s, c) * p);
    return max(max(p.x, p.y), (p.x + p.y) * 0.7071) - uIris.z * 1.45;
  }
`

/** Teaches one of three's own materials, here the metal, to open the same way. */
export function addIris(material: Material, iris: Iris) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uIris = iris
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${IRIS_GLSL}\nvoid main() {\nif (uIris.z > 0.0 && outsideIris() < 0.0) discard;`)
  }
  material.customProgramCacheKey = () => 'iris'
}
