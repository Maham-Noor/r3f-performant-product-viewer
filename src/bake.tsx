// Development only: blurs the studio light once, for scripts/bake-light.mjs.
// Polished metal reads its reflections from this map. The stones use the same
// formula directly, so gold and gems always share one room.
import {
  Color,
  DataUtils,
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three'
import { studioMesh } from './components/jewel/light'
import { encodeLight, LEVELS } from './services/studioLight'

const gl = new WebGLRenderer()
const room = new Scene()
room.add(studioMesh('gl_FragColor = vec4(panels(d) + room(d), 1.0);', new Color(0.22, 0.2, 0.22)))
const blurred = new PMREMGenerator(gl).fromScene(room)

const width = LEVELS[0]! * 6
const height = LEVELS.reduce((sum, size) => sum + size, 0)
const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, depthBuffer: false })
const copy = new ShaderMaterial({
  depthTest: false,
  uniforms: { source: { value: blurred.texture }, level: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  // The direction each pixel of a cube face stands for, as WebGL defines it.
  fragmentShader: `
    uniform samplerCube source;
    uniform float level;
    varying vec2 vUv;
    void main() {
      int face = int(floor(vUv.x * 6.0));
      float s = fract(vUv.x * 6.0) * 2.0 - 1.0;
      float t = vUv.y * 2.0 - 1.0;
      vec3 d = face == 0 ? vec3(1.0, -t, -s) : face == 1 ? vec3(-1.0, -t, s)
             : face == 2 ? vec3(s, 1.0, t) : face == 3 ? vec3(s, -1.0, -t)
             : face == 4 ? vec3(s, -t, 1.0) : vec3(-s, -t, -1.0);
      // three.js mirrors loaded cubes, but not ones it drew itself.
      gl_FragColor = vec4(textureLod(source, d * vec3(-1.0, 1.0, 1.0), level).rgb, 1.0);
    }`,
})
const screen = new Mesh(new PlaneGeometry(2, 2), copy)
gl.autoClear = false
let y = 0
LEVELS.forEach((size, i) => {
  copy.uniforms.level!.value = i + 1
  target.viewport.set(0, y, size * 6, size)
  gl.setRenderTarget(target)
  gl.render(screen, new OrthographicCamera())
  y += size
})
const halves = new Uint16Array(width * height * 4)
gl.readRenderTargetPixels(target, 0, 0, width, height, halves)
const colours = Array.from(halves, (half) => DataUtils.fromHalfFloat(half)).filter((_, i) => i % 4 !== 3)
const brightest = colours.reduce((a, b) => Math.max(a, b), 0)
Object.assign(window, { baked: { width, height, pixels: colours.map(encodeLight), brightest } })
