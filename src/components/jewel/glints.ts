import {
  AddEquation,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  OneFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  ZeroFactor,
  type Object3D,
} from 'three'
import { IRIS_GLSL, type Iris } from './iris'
import { LAMPS, type JewelLight } from './light'

const vertexShader = /* glsl */ `
  attribute vec3 aPoint;
  attribute vec3 aFacing;
  attribute float aSize;
  attribute float aSeed;
  uniform vec3 uLamps[LAMPS];
  uniform vec3 uTorch;
  uniform float uTorchPower;
  uniform float uStrength;
  varying vec2 vUv;
  varying float vPower;
  varying vec3 vTint;

  void main() {
    vec4 world = modelMatrix * vec4(aPoint, 1.0);
    vec3 facing = normalize(mat3(modelMatrix) * aFacing);
    vec3 eye = normalize(cameraPosition - world.xyz);
    vec3 mirrored = reflect(-eye, facing);
    float power = 0.0;
    for (int i = 0; i < LAMPS; i++) power += smoothstep(0.972, 1.0, dot(mirrored, uLamps[i]));
    power += 1.5 * uTorchPower * smoothstep(0.95, 1.0, dot(mirrored, uTorch));
    // A facet seen from behind can't flash.
    // Flashes right in front of the eye would cover everything.
    power *= smoothstep(0.25, 1.6, distance(cameraPosition, world.xyz));
    power = min(power, 1.6) * smoothstep(0.02, 0.2, dot(facing, eye)) * uStrength;

    vUv = uv * 2.0 - 1.0;
    vPower = power;
    // Dispersed light: most flashes are white, some are clearly coloured.
    vec3 rainbow = 0.55 + 0.45 * cos(6.2832 * (aSeed + vec3(0.0, 0.33, 0.67)));
    vTint = mix(vec3(1.0), rainbow, 0.55 * step(0.55, fract(aSeed * 7.31)));

    float size = aSize * (0.35 + 0.65 * power) * step(0.03, power);
    vec4 view = viewMatrix * (world + vec4(eye * 0.07, 0.0));
    view.xy += position.xy * size;
    gl_Position = projectionMatrix * view;
  }
`

const fragmentShader = /* glsl */ `
  varying vec2 vUv;
  varying float vPower;
  varying vec3 vTint;
  ${IRIS_GLSL}

  void main() {
    if (uIris.z > 0.0 && outsideIris() < 0.0) discard;
    float far = length(vUv);
    if (far > 1.0) discard;
    vec2 p = abs(vUv);
    float fade = (1.0 - far) * (1.0 - far);
    float rays = exp(-p.x * 70.0) * exp(-p.y * 3.2) + exp(-p.y * 70.0) * exp(-p.x * 3.2);
    vec2 q = abs(vec2(vUv.x + vUv.y, vUv.x - vUv.y)) * 0.7071;
    rays += 0.32 * (exp(-q.x * 90.0) * exp(-q.y * 7.0) + exp(-q.y * 90.0) * exp(-q.x * 7.0));
    float core = exp(-far * far * 260.0) * 1.6 + exp(-far * 13.0) * 0.32;
    vec3 light = mix(vTint, vec3(1.0), exp(-far * 9.0)) * (rays + core) * fade * vPower;
    // Only adds light: the page behind the canvas shows through unchanged.
    gl_FragColor = vec4(light, 0.0);
  }
`

/** Small, repeatable "random" numbers, so photos and 3D sparkle alike. */
const scatter = (n: number) => {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return value - Math.floor(value)
}

/** Builds one glint for the brightest facets of every stone below `root`. */
export function createGlints(root: Object3D, light: JewelLight, iris: Iris) {
  const points: number[] = []
  const facings: number[] = []
  const sizes: number[] = []
  const seeds: number[] = []
  const instance = new Matrix4()
  const [position, rotation, scale] = [new Vector3(), new Quaternion(), new Vector3()]
  root.updateMatrixWorld(true)
  const toRoot = root.matrixWorld.clone().invert()

  root.traverse((object) => {
    const facets = object.userData.facets as number[] | undefined
    if (!(object instanceof InstancedMesh) || !facets) return
    const crown: Vector3[] = []
    const offsets: number[] = []
    for (let i = 0; i < facets.length; i += 4) {
      if (facets[i + 1]! < 0.3) continue
      crown.push(new Vector3(facets[i], facets[i + 1], facets[i + 2]))
      offsets.push(facets[i + 3]!)
    }
    for (let i = 0; i < object.count; i += 1) {
      object.getMatrixAt(i, instance)
      instance.premultiply(object.matrixWorld).premultiply(toRoot)
      instance.decompose(position, rotation, scale)
      const large = scale.x > 0.15
      const tries = large ? crown.length : 4
      for (let k = 0; k < tries; k += 1) {
        const seed = scatter(seeds.length)
        const pick = large ? k : Math.floor(seed * crown.length)
        const facing = crown[pick]!.clone().applyQuaternion(rotation)
        const point = facing.clone().multiplyScalar(offsets[pick]! * scale.x).add(position)
        points.push(...point.toArray())
        facings.push(...facing.toArray())
        sizes.push(large ? 0.24 + 0.3 * seed : (0.6 + 2.4 * seed ** 3) * Math.min(0.18, 0.06 + scale.x * 1.4))
        seeds.push(seed)
      }
    }
  })
  if (points.length === 0) return null

  const plane = new PlaneGeometry(1, 1)
  const geometry = new InstancedBufferGeometry()
  geometry.index = plane.index
  geometry.setAttribute('position', plane.attributes.position!)
  geometry.setAttribute('uv', plane.attributes.uv!)
  geometry.setAttribute('aPoint', new InstancedBufferAttribute(new Float32Array(points), 3))
  geometry.setAttribute('aFacing', new InstancedBufferAttribute(new Float32Array(facings), 3))
  geometry.setAttribute('aSize', new InstancedBufferAttribute(new Float32Array(sizes), 1))
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(new Float32Array(seeds), 1))
  geometry.instanceCount = sizes.length

  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: { LAMPS: LAMPS.length },
    uniforms: { ...light, uIris: iris, uStrength: { value: 1 } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
  })
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 10
  return mesh
}
