import { Color, ShaderMaterial, Vector4 } from 'three'
import { IRIS_GLSL, type Iris } from './iris'
import { STUDIO_GLSL, type JewelLight } from './light'

/** Room for the most detailed cut. One size for all means one shader for all. */
const MOST_FACETS = 64

const vertexShader = /* glsl */ `
  varying vec3 vLocal;
  varying float vNear;
  flat varying vec3 vFacet;
  flat varying vec3 vEye;
  flat varying vec3 vAxisX;
  flat varying vec3 vAxisY;
  flat varying vec3 vAxisZ;

  void main() {
    #ifdef USE_INSTANCING
      mat4 world = modelMatrix * instanceMatrix;
    #else
      mat4 world = modelMatrix;
    #endif
    float size = length(world[0].xyz);
    vAxisX = world[0].xyz / size;
    vAxisY = world[1].xyz / size;
    vAxisZ = world[2].xyz / size;
    vLocal = position;
    vFacet = normal;
    // The eye as seen from inside this stone.
    vec3 toEye = (cameraPosition - world[3].xyz) / size;
    vEye = vec3(dot(vAxisX, toEye), dot(vAxisY, toEye), dot(vAxisZ, toEye));
    vec4 seen = viewMatrix * world * vec4(position, 1.0);
    vNear = -seen.z;
    gl_Position = projectionMatrix * seen;
  }
`

const fragmentShader = /* glsl */ `
  uniform vec4 uFacets[MOST_FACETS];
  uniform int uFacetCount;
  uniform int uBounces;
  uniform int uMostBounces;
  uniform samplerCube uStudio;
  uniform vec3 uTorch;
  uniform float uTorchPower;
  uniform vec3 uColor;
  uniform float uDensity;
  uniform float uIor;
  uniform float uFire;

  varying vec3 vLocal;
  varying float vNear;
  flat varying vec3 vFacet;
  flat varying vec3 vEye;
  flat varying vec3 vAxisX;
  flat varying vec3 vAxisY;
  flat varying vec3 vAxisZ;

  ${STUDIO_GLSL}
  ${IRIS_GLSL}

  vec3 toWorld(vec3 d) { return vAxisX * d.x + vAxisY * d.y + vAxisZ * d.z; }

  vec3 surroundings(vec3 local) {
    vec3 d = toWorld(local);
    vec3 light = textureCube(uStudio, d).rgb + room(d);
    light += vec3(1.0, 0.96, 0.9) * 8.0 * uTorchPower * smoothstep(0.988, 0.997, dot(d, uTorch));
    return light;
  }

  float fresnel(float cosine, float f0) {
    return f0 + (1.0 - f0) * pow(1.0 - clamp(cosine, 0.0, 1.0), 5.0);
  }

  void main() {
    float outside = uIris.z > 0.0 ? outsideIris() : 1.0;
    if (outside < 0.0) discard;

    vec3 facet = normalize(vFacet);
    vec3 view = normalize(vLocal - vEye);
    float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
    float mirrored = fresnel(-dot(view, facet), f0);
    // Dimmed, so glare never hides the colour of the stone, and gone when the
    // eye is about to pass through the surface.
    vec3 color = surroundings(reflect(view, facet)) * mirrored * 0.7 * smoothstep(0.35, 2.0, vNear);

    vec3 ray = refract(view, facet, 1.0 / uIor);
    vec3 at = vLocal;
    float left = 1.0 - mirrored;
    float travelled = 0.0;

    for (int bounce = 0; bounce < 6; bounce++) {
      if (bounce >= uBounces || bounce >= uMostBounces) break;
      // The stone is convex, so the first face ahead is the one light hits.
      float nearest = 1e5;
      vec3 wall = facet;
      for (int i = 0; i < MOST_FACETS; i++) {
        if (i >= uFacetCount) break;
        float toward = dot(uFacets[i].xyz, ray);
        if (toward > 1e-4) {
          float far = (uFacets[i].w - dot(uFacets[i].xyz, at)) / toward;
          if (far < nearest) { nearest = far; wall = uFacets[i].xyz; }
        }
      }
      nearest = clamp(nearest, 0.0, 4.0);
      at += ray * nearest;
      travelled += nearest;
      vec3 tint = pow(uColor, vec3(travelled * uDensity));

      float cosine = dot(ray, wall);
      if (1.0 - uIor * uIor * (1.0 - cosine * cosine) > 0.0) {
        // Each colour bends a little differently. That is a diamond's fire.
        vec3 red = refract(ray, -wall, uIor - uFire);
        vec3 green = refract(ray, -wall, uIor);
        vec3 blue = refract(ray, -wall, uIor + uFire);
        if (blue == vec3(0.0)) blue = green;
        vec3 beyond = uFire > 0.0
          ? vec3(surroundings(red).r, surroundings(green).g, surroundings(blue).b)
          : surroundings(green);
        float kept = fresnel(dot(green, wall), f0);
        color += left * (1.0 - kept) * tint * beyond;
        left *= kept;
      }
      ray = reflect(ray, wall);
    }
    // Light still trapped after the last bounce leaves in some direction.
    color += left * pow(uColor, vec3(travelled * uDensity)) * surroundings(ray) * 0.65;

    // The freshly cut edge of the opening glows.
    if (uIris.z > 0.0) color += vec3(1.0, 0.95, 0.88) * 2.5 * exp(-outside * 42.0);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

type Options = {
  /** Every face as a plane: normal x, y, z and distance from the middle. */
  facets: number[]
  color: Color
  bounces: number
  light: JewelLight
  iris: Iris
}

/**
 * Follows light through the real shape of the stone. Ordinary transparent
 * materials only bend the picture behind them, which looks like glass: a gem
 * shines because light bounces around inside and comes back out of the top.
 */
export class GemMaterial extends ShaderMaterial {
  constructor({ facets, color, bounces, light, iris }: Options) {
    const planes: Vector4[] = []
    for (let i = 0; i < facets.length; i += 4) {
      planes.push(new Vector4(facets[i], facets[i + 1], facets[i + 2], facets[i + 3]))
    }
    const count = planes.length
    if (count > MOST_FACETS) throw new Error(`A stone has ${count} facets, but the shader has room for ${MOST_FACETS}.`)
    while (planes.length < MOST_FACETS) planes.push(new Vector4())
    super({
      vertexShader,
      fragmentShader,
      defines: { MOST_FACETS },
      uniforms: {
        ...light,
        uIris: iris,
        uFacets: { value: planes },
        uFacetCount: { value: count },
        uBounces: { value: bounces },
        uColor: { value: color.clone() },
        uDensity: { value: 0.55 },
        uIor: { value: 2.2 },
        uFire: { value: 0.045 },
      },
    })
  }

  get color(): Color {
    return this.uniforms.uColor!.value as Color
  }
}
