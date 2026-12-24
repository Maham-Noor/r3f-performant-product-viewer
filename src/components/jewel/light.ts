import {
  BackSide,
  Color,
  CubeCamera,
  HalfFloatType,
  LinearFilter,
  Mesh,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  WebGLCubeRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three'

/**
 * Small, very bright lamps. Jewellers hang dozens of them, because a facet only
 * flashes when it lines up one lamp with your eye.
 */
export const LAMPS = [
  [0.1, 0.95, 0.3], [-0.55, 0.75, 0.35], [0.62, 0.7, 0.35], [-0.85, 0.35, 0.4],
  [0.9, 0.25, 0.35], [0.25, 0.35, 0.9], [-0.3, 0.2, 0.93], [0.05, 0.65, 0.76],
  [-0.2, 0.8, -0.56], [0.5, 0.45, -0.74], [-0.7, 0.15, -0.7], [0.45, -0.35, 0.82],
].map(([x, y, z]) => new Vector3(x, y, z).normalize())

export type JewelLight = ReturnType<typeof createLight>

/** Shared by every stone in a scene: change it once and they all follow. */
export const createLight = () => ({
  uLamps: { value: LAMPS },
  /** The studio and its lamps, drawn once by `drawStudio`. */
  uStudio: { value: null as Texture | null },
  /** Lowered for a moment when a stone fills the screen. */
  uMostBounces: { value: 6 },
  /** A lamp the visitor holds: it follows the pointer. */
  uTorch: { value: new Vector3(0.3, 0.6, 0.8).normalize() },
  uTorchPower: { value: 1 },
  /** The colour of the room, which every stone picks up a little. */
  uRoom: { value: new Color('#6b1d3a') },
})

/** The photo studio as a formula: no picture to download. */
export const STUDIO_GLSL = /* glsl */ `
  uniform vec3 uRoom;

  float panel(vec3 d, vec3 center, vec3 side, vec2 size, float soft) {
    float facing = dot(d, center);
    if (facing <= 0.02) return 0.0;
    vec3 p = d / facing;
    vec3 top = cross(center, side);
    vec2 q = abs(vec2(dot(p, side), dot(p, top)));
    vec2 edge = 1.0 - smoothstep(size - soft, size + soft, q);
    return edge.x * edge.y;
  }

  /** A dark room: brilliance is contrast, so most of it must stay black. */
  vec3 room(vec3 d) { return uRoom * (0.10 + 0.34 * smoothstep(-0.5, 1.0, d.y)); }

  vec3 panels(vec3 d) {
    vec3 light = vec3(0.0);
    // Overhead, a window of four panes instead of one flat box.
    float above = panel(d, vec3(0.0, 1.0, 0.0), vec3(1.0, 0.0, 0.0), vec2(0.95, 0.62), 0.03);
    if (above > 0.0) {
      vec2 pane = abs(d.xz / d.y);
      above *= smoothstep(0.03, 0.06, pane.x) * smoothstep(0.03, 0.06, pane.y);
      // Brighter toward one corner: an even panel turns facets into flat grey.
      above *= mix(0.35, 1.35, smoothstep(-1.0, 1.0, d.x / d.y * 0.8 - d.z / d.y));
    }
    light += vec3(1.0, 0.98, 0.95) * 2.7 * above;
    light += vec3(0.86, 0.93, 1.0) * 2.4 * panel(d, normalize(vec3(-1.0, 0.25, 0.25)), vec3(0.0, 1.0, 0.0), vec2(0.75, 0.16), 0.03);
    light += vec3(1.0, 0.9, 0.8) * 2.1 * panel(d, normalize(vec3(1.0, 0.3, 0.1)), vec3(0.0, 1.0, 0.0), vec2(0.7, 0.2), 0.03);
    light += vec3(1.0) * 1.5 * panel(d, normalize(vec3(0.15, 0.5, 1.0)), vec3(1.0, 0.0, 0.0), vec2(0.42, 0.13), 0.03);
    light += vec3(0.9, 0.95, 1.0) * 1.6 * panel(d, normalize(vec3(-0.2, 0.25, -1.0)), vec3(1.0, 0.0, 0.0), vec2(0.8, 0.12), 0.04);
    light += vec3(1.0) * 0.55 * panel(d, normalize(vec3(0.0, -1.0, 0.35)), vec3(1.0, 0.0, 0.0), vec2(0.5, 0.3), 0.15);
    return light;
  }
`

/** Everything around the stones as one mesh, seen from the inside. */
export const studioMesh = (fragment: string, room = new Color(0)) =>
  new Mesh(
    new SphereGeometry(20, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      defines: { LAMPS: LAMPS.length },
      uniforms: { uRoom: { value: room }, uLamps: { value: LAMPS } },
      vertexShader:
        'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vDirection; uniform vec3 uLamps[LAMPS]; ${STUDIO_GLSL} void main() { vec3 d = normalize(vDirection); ${fragment} }`,
    }),
  )

/**
 * Draws the studio into a cube, once. A stone looks around some fifteen times
 * per pixel, and one look at a texture is far cheaper than the formula.
 */
export function drawStudio(gl: WebGLRenderer) {
  const target = new WebGLCubeRenderTarget(256, { type: HalfFloatType, minFilter: LinearFilter })
  const mesh = studioMesh(`
    vec3 light = panels(d);
    for (int i = 0; i < LAMPS; i++) {
      light += vec3(1.0, 0.97, 0.92) * 7.0 * smoothstep(0.9955, 0.9985, dot(d, uLamps[i]));
    }
    gl_FragColor = vec4(light, 1.0);`)
  const scene = new Scene()
  scene.add(mesh)
  new CubeCamera(0.1, 100, target).update(gl, scene)
  mesh.geometry.dispose()
  mesh.material.dispose()
  return target
}
