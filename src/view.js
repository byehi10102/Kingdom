import * as T from 'three'
import { N, X, Z, index, mid, neighbors } from './world.js'

export const cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(0.72, 1, 7),
  stone = new T.DodecahedronGeometry(0.54),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 10)

// Small procedural texture atlas (256-ish canvas, no network): stone blocks, roof shingles, planks, thatch,
// plaster and a plain grain. Every part samples one cell through object-space coordinates, tinted by the
// per-instance colour, so all buildings stay in one draw call per geometry.
const CELL = 256,
  GRID_X = 3,
  GRID_Y = 3
const atlas = (() => {
  const c = document.createElement('canvas')
  c.width = CELL * GRID_X
  c.height = CELL * GRID_Y
  const g = c.getContext('2d')
  let seed = 90210
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const gray = (v) => `rgb(${Math.round(v)},${Math.round(v)},${Math.round(v)})`
  const cell = (cx, cy, fn) => {
    g.save()
    g.beginPath()
    g.rect(cx * CELL, cy * CELL, CELL, CELL)
    g.clip()
    g.translate(cx * CELL, cy * CELL)
    fn()
    g.restore()
  }
  // 0 — cut stone blocks: staggered courses, bright top arrises, weathered lower edges, mortar joints and speckle.
  cell(0, 0, () => {
    g.fillStyle = gray(170)
    g.fillRect(0, 0, CELL, CELL)
    const rows = 4,
      bh = CELL / rows,
      bw = CELL / 4
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2)
      for (let k = -1; k < 5; k++) {
        const x = k * bw + off,
          y = r * bh
        g.fillStyle = gray(228 + rnd() * 24)
        g.fillRect(x + 4, y + 4, bw - 8, bh - 8)
        g.fillStyle = gray(204 + rnd() * 12)
        g.fillRect(x + 4, y + bh - 16, bw - 8, 12)
        g.fillStyle = gray(250 + rnd() * 5)
        g.fillRect(x + 4, y + 4, bw - 8, 7)
        g.fillStyle = gray(240 + rnd() * 10)
        g.fillRect(x + 4, y + 4, 6, bh - 8)
        g.fillStyle = gray(208 + rnd() * 12)
        g.fillRect(x + bw - 12, y + 4, 8, bh - 8)
        for (let n = 0; n < 10; n++) {
          g.fillStyle = gray(212 + rnd() * 30)
          g.fillRect(x + 12 + rnd() * (bw - 28), y + 14 + rnd() * (bh - 30), 2 + rnd() * 7, 2 + rnd() * 4)
        }
      }
    }
  })
  // 1 — terracotta roof shingles: overlapping scalloped tiles with a shadowed lip and a sunlit crown.
  cell(1, 0, () => {
    g.fillStyle = gray(166)
    g.fillRect(0, 0, CELL, CELL)
    const rows = 7,
      rh = CELL / rows,
      sw = CELL / 6
    for (let r = rows; r >= -1; r--) {
      const off = (r & 1) * (sw / 2)
      for (let k = -1; k < 7; k++) {
        const x = k * sw + off,
          y = r * rh
        g.fillStyle = gray(214 + rnd() * 40)
        g.beginPath()
        g.moveTo(x + 3, y)
        g.lineTo(x + sw - 3, y)
        g.lineTo(x + sw - 3, y + rh * 0.7)
        g.quadraticCurveTo(x + sw / 2, y + rh * 1.14, x + 3, y + rh * 0.7)
        g.closePath()
        g.fill()
        g.fillStyle = gray(242 + rnd() * 12)
        g.fillRect(x + 8, y + 4, sw - 16, 7)
        g.strokeStyle = gray(180 + rnd() * 16)
        g.lineWidth = 4
        g.beginPath()
        g.moveTo(x + 5, y + rh * 0.7)
        g.quadraticCurveTo(x + sw / 2, y + rh * 1.1, x + sw - 5, y + rh * 0.7)
        g.stroke()
      }
    }
  })
  // 2 — vertical oak planks with grain, seams, sunlit edges and iron nail heads.
  cell(2, 0, () => {
    g.fillStyle = gray(156)
    g.fillRect(0, 0, CELL, CELL)
    const cols = 4,
      pw = CELL / cols
    for (let k = 0; k < cols; k++) {
      const x = k * pw
      g.fillStyle = gray(218 + rnd() * 32)
      g.fillRect(x + 5, 0, pw - 10, CELL)
      g.fillStyle = gray(242 + rnd() * 8)
      g.fillRect(x + 5, 0, 8, CELL)
      g.fillStyle = gray(190 + rnd() * 14)
      g.fillRect(x + pw - 18, 0, 12, CELL)
      for (let n = 0; n < 9; n++) {
        const gx = x + 16 + rnd() * (pw - 36),
          gy = rnd() * CELL
        g.strokeStyle = gray(196 + rnd() * 22)
        g.lineWidth = 2 + rnd() * 2
        g.beginPath()
        g.moveTo(gx, gy)
        g.quadraticCurveTo(gx + (rnd() - 0.5) * 12, gy + 36, gx + (rnd() - 0.5) * 8, gy + 78 + rnd() * 56)
        g.stroke()
      }
      for (const y of [44, CELL - 46]) {
        g.fillStyle = gray(104)
        g.beginPath()
        g.arc(x + pw * 0.5, y, 8, 0, 6.3)
        g.fill()
        g.fillStyle = gray(182)
        g.beginPath()
        g.arc(x + pw * 0.5 - 2, y - 2, 4, 0, 6.3)
        g.fill()
      }
    }
  })
  // 3 — golden thatch: layered straw courses with combed streaks and a ragged shadow edge per course.
  cell(0, 1, () => {
    g.fillStyle = gray(212)
    g.fillRect(0, 0, CELL, CELL)
    const bands = 5,
      bh = CELL / bands
    for (let b = 0; b < bands; b++) {
      const y = b * bh
      g.fillStyle = gray(180 + rnd() * 12)
      g.fillRect(0, y + bh - 18, CELL, 16)
      for (let n = 0; n < 64; n++) {
        const x = rnd() * CELL,
          len = bh * (0.75 + rnd() * 0.6),
          w = 4 + rnd() * 6
        g.fillStyle = gray(214 + rnd() * 40)
        g.fillRect(x, y + rnd() * 16, w, len)
      }
      for (let n = 0; n < 14; n++) {
        const x = rnd() * CELL
        g.fillStyle = gray(196 + rnd() * 28)
        g.fillRect(x, y + bh - 24, 6 + rnd() * 6, 28)
      }
    }
  })
  // 4 — lime-washed plaster: warm mottling, trowel strokes and a few hairline cracks.
  cell(1, 1, () => {
    g.fillStyle = gray(248)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 120; n++) {
      g.fillStyle = gray(228 + rnd() * 20)
      g.beginPath()
      g.arc(rnd() * CELL, rnd() * CELL, 6 + rnd() * 26, 0, 6.3)
      g.fill()
    }
    for (let n = 0; n < 70; n++) {
      g.fillStyle = gray(236 + rnd() * 16)
      g.fillRect(rnd() * CELL, rnd() * CELL, 4 + rnd() * 8, 20 + rnd() * 52)
    }
    g.strokeStyle = gray(212)
    g.lineWidth = 3
    for (let n = 0; n < 4; n++) {
      let x = rnd() * CELL,
        y = rnd() * CELL
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < 4; k++) {
        x += (rnd() - 0.5) * 68
        y += 20 + rnd() * 52
        g.lineTo(x, y)
      }
      g.stroke()
    }
  })
  // 5 — fine mineral grain: soft noise for cloth, produce, gold, water gear and small trims.
  cell(2, 1, () => {
    g.fillStyle = gray(246)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 1500; n++) {
      g.fillStyle = gray(224 + rnd() * 28)
      const s = 3 + rnd() * 6
      g.fillRect(rnd() * CELL, rnd() * CELL, s, s * (1 + rnd() * 2))
    }
  })
  // 6 — blue slate scales: diamond-hung slates with pale lower edges for the royal-blue and violet roofs.
  cell(0, 2, () => {
    g.fillStyle = gray(158)
    g.fillRect(0, 0, CELL, CELL)
    const sz = CELL / 6
    for (let r = 8; r >= -1; r--) {
      const off = (r & 1) * (sz / 2)
      for (let k = -1; k < 7; k++) {
        const x = k * sz + off + sz / 2,
          y = r * (sz * 0.9) + sz / 2
        g.fillStyle = gray(214 + rnd() * 26)
        g.beginPath()
        g.moveTo(x, y - sz * 0.62)
        g.lineTo(x + sz * 0.46, y)
        g.lineTo(x, y + sz * 0.62)
        g.lineTo(x - sz * 0.46, y)
        g.closePath()
        g.fill()
        g.strokeStyle = gray(186 + rnd() * 12)
        g.lineWidth = 4
        g.stroke()
        g.fillStyle = gray(230 + rnd() * 8)
        g.beginPath()
        g.moveTo(x - sz * 0.22, y - sz * 0.08)
        g.lineTo(x, y - sz * 0.4)
        g.lineTo(x + sz * 0.22, y - sz * 0.08)
        g.lineTo(x, y + sz * 0.04)
        g.closePath()
        g.fill()
      }
    }
  })
  // 7 — rough quarry stone: chiselled faces and pits for darker stone, boulders and cliff blocks.
  cell(1, 2, () => {
    g.fillStyle = gray(192)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 170; n++) {
      const x = rnd() * CELL,
        y = rnd() * CELL,
        w = 28 + rnd() * 92,
        h = 20 + rnd() * 68
      g.fillStyle = gray(178 + rnd() * 50)
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + w, y + (rnd() - 0.5) * 20)
      g.lineTo(x + w - rnd() * 20, y + h)
      g.lineTo(x + (rnd() - 0.5) * 16, y + h - rnd() * 16)
      g.closePath()
      g.fill()
    }
    for (let n = 0; n < 90; n++) {
      g.fillStyle = gray(156 + rnd() * 38)
      g.fillRect(rnd() * CELL, rnd() * CELL, 4 + rnd() * 6, 4 + rnd() * 6)
    }
  })
  // 8 — river cobbles and pebbles for mill races, wells and damp stonework.
  cell(2, 2, () => {
    g.fillStyle = gray(158)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 90; n++) {
      const x = rnd() * CELL,
        y = rnd() * CELL,
        rx = 16 + rnd() * 26,
        ry = 14 + rnd() * 20
      g.fillStyle = gray(200 + rnd() * 42)
      g.beginPath()
      g.ellipse(x, y, rx, ry, rnd() * 3, 0, 6.3)
      g.fill()
      g.fillStyle = gray(240 + rnd() * 10)
      g.beginPath()
      g.ellipse(x - rx * 0.25, y - ry * 0.3, rx * 0.45, ry * 0.35, 0, 0, 6.3)
      g.fill()
    }
  })
  const tex = new T.CanvasTexture(c)
  tex.flipY = false // cell row 0 (stone blocks) sits at v = 0, matching the shader's floor(aTex / 3)
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.colorSpace = T.NoColorSpace
  return tex
})()

const material = new T.MeshLambertMaterial({ flatShading: true, map: atlas })
// Unlit amber pieces (lit windows, embers) share the instanced batcher but ignore lights and textures.
const glowMaterial = new T.MeshBasicMaterial({ toneMapped: false })
material.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aTex;')
    .replace(
      '#include <uv_vertex>',
      `
#ifdef USE_MAP
  vec3 tSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 tP = position * tSc;
  vec3 tN = abs(normal);
  vec2 tUv = tN.y > 0.62 ? tP.xz : (tN.x > 0.5 ? vec2(tP.z, tP.y) : vec2(tP.x, tP.y));
  vec2 tCell = vec2(mod(aTex, 3.0), floor(aTex / 3.0));
  vMapUv = (tCell + 0.02 + fract(tUv * 1.25) * 0.96) / vec2(3.0, 3.0);
#endif
`,
    )
}

// Global palette grade: pulls every model colour out of the bright storybook look and into a muted
// medieval palette — less saturation and slightly deeper tones everywhere, with the royal blue of the
// castle roofs kept as the one clean, strong accent (stray violets and teals still pin into it).
const gradeCache = new Map(),
  gradeTmp = new T.Color(),
  gradeHsl = { h: 0, s: 0, l: 0 }
function grade(c) {
  let g = gradeCache.get(c)
  if (g !== undefined) return g
  gradeTmp.setHex(c & 0xffffff)
  gradeTmp.getHSL(gradeHsl)
  let h = gradeHsl.h,
    s = gradeHsl.s,
    l = gradeHsl.l
  if (h > 0.54 && h < 0.8 && s > 0.12) {
    h = Math.min(0.68, Math.max(0.585, h))
    s = Math.min(0.7, s * 0.98 + 0.02)
    l = Math.min(0.56, l * 0.94)
  } else {
    if (s > 0.05) s = Math.max(0.04, s * 0.84)
    l = Math.max(0.035, l * 0.9 + 0.004)
    // Warm the middle tones a touch: reds and ochres hold, blues and greens sink toward earth.
    if (h > 0.5 && h < 0.72 && s > 0.05) s *= 0.9
  }
  gradeTmp.setHSL(h, s, l)
  g = gradeTmp.getHex()
  gradeCache.set(c, g)
  return g
}
// Material cell per colour: 0 stone blocks, 1 terracotta shingles, 2 planks, 3 thatch, 4 plaster, 5 grain,
// 6 blue slate scales, 7 quarry rock, 8 river cobbles.
const cellCache = new Map()
function texCell(c) {
  let cell = cellCache.get(c)
  if (cell !== undefined) return cell
  gradeTmp.setHex(c & 0xffffff)
  gradeTmp.getHSL(gradeHsl)
  const h = gradeHsl.h * 360,
    s = gradeHsl.s,
    l = gradeHsl.l
  if (h > 195 && h < 305) cell = 6
  else if (s < 0.2) cell = l < 0.62 ? 7 : 0
  else if (l > 0.74 && s >= 0.42 && h >= 24 && h < 75) cell = 4
  else if (h < 22 || h > 340) cell = s > 0.3 && l > 0.28 ? 1 : 5
  else if (h < 40) cell = l > 0.74 ? 4 : 2
  else if (h < 74) cell = l > 0.5 && s > 0.35 ? 3 : 2
  else if (h < 165) cell = 5
  else if (h < 200) cell = 8
  else cell = 5
  cellCache.set(c, cell)
  return cell
}

// Smooth ground height. Land is a flat plateau per tile; the shoreline slopes down to the sea over one tile.
const WATER_Y = -0.07
const tileH = (s, tx, tz) => {
  const t = tx >= 0 && tz >= 0 && tx < N && tz < N ? s.tiles[tx + N * tz] : null
  return t && t.h > 0 ? t.h : WATER_Y
}
export function cornerY(s, vx, vz) {
  return (tileH(s, vx - 1, vz - 1) + tileH(s, vx, vz - 1) + tileH(s, vx - 1, vz) + tileH(s, vx, vz)) / 4
}
// Height of the smoothed terrain surface at the centre of tile i — buildings and villagers stand on this.
export function tileY(s, i) {
  const x = X(i),
    z = Z(i)
  return (cornerY(s, x, z) + cornerY(s, x + 1, z) + cornerY(s, x, z + 1) + cornerY(s, x + 1, z + 1)) / 4
}

const dummy = new T.Object3D(),
  color = new T.Color()

// Soft ground-hugging dust puffs: flat textured-less quads shaded in the fragment shader with a wispy,
// radial alpha falloff. Per-instance colour, opacity and seed live in instanced attributes so one draw call
// can fade and tint every puff on its own.
const puffMaterial = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  depthTest: true,
  vertexShader: `
    attribute vec3 aColor;
    attribute float aAlpha;
    attribute float aSeed;
    varying vec3 vColor;
    varying float vAlpha;
    varying vec2 vUv;
    varying float vSeed;
    void main() {
      vColor = aColor;
      vAlpha = aAlpha;
      vUv = uv;
      vSeed = aSeed;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vColor;
    varying float vAlpha;
    varying vec2 vUv;
    varying float vSeed;
    void main() {
      vec2 q = (vUv - 0.5) * 2.0;
      float ang = atan(q.y, q.x);
      float edge = 0.80 + 0.085 * sin(ang * 2.0 + vSeed * 6.283) + 0.05 * sin(ang * 3.0 - vSeed * 11.7);
      float d = length(q) / edge;
      if (d >= 1.0) discard;
      float a = smoothstep(1.0, 0.12, d);
      a *= a;
      // Soft inner wisps so each puff reads as diffused dust, never as a hard disc.
      a *= 0.8 + 0.2 * sin(q.x * 3.1 + vSeed * 17.0) * sin(q.y * 2.7 - vSeed * 9.0);
      a *= vAlpha;
      if (a < 0.003) discard;
      gl_FragColor = vec4(vColor, clamp(a, 0.0, 1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
})

// Ocean surface: unlit shader fed by a per-tile sea field (R land, G shore distance, B inland water).
// The shore distance is a real distance transform, so the water grades smoothly from pale aqua shoals and a
// soft foam line beside the coast through bright shallows to deep teal-blue, like a tropical archipelago chart.
// Rivers and lakes (inland flag) keep a calm, brighter freshwater blue without sea foam.
const seaFieldUniform = { value: null }
const seaMaterial = new T.ShaderMaterial({
  fog: true,
  toneMapped: false,
  uniforms: T.UniformsUtils.merge([
    T.UniformsLib.fog,
    {
      uTime: { value: 0 },
      // Muted steel-blue sea: dark slate in the deep, grey-green shallows and a soft off-white foam,
      // replacing the bright tropical aqua so the water sits in the same dusky palette as the land.
      uDeep: { value: new T.Color(0x1c3c50) },
      uMid: { value: new T.Color(0x27596a) },
      uShallow: { value: new T.Color(0x437a86) },
      uShoalCol: { value: new T.Color(0x83a3a2) },
      uFoam: { value: new T.Color(0xd9d7c8) },
      uInland: { value: new T.Color(0x2d6272) },
      uInlandLight: { value: new T.Color(0x629099) },
    },
  ]),
  vertexShader: `
    varying vec2 vWorld;
    #include <fog_pars_vertex>
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform sampler2D uSea;
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uMid;
    uniform vec3 uShallow;
    uniform vec3 uShoalCol;
    uniform vec3 uFoam;
    uniform vec3 uInland;
    uniform vec3 uInlandLight;
    varying vec2 vWorld;
    #include <fog_pars_fragment>
    void main() {
      vec2 w = vWorld;
      vec2 u = (w + 0.5) / ${N}.0;
      vec4 m = texture2D(uSea, clamp(u, 0.0, 1.0));
      // Beyond the N-by-N sea field the ocean is simply deep open water.
      float inside = step(0.0, u.x) * step(0.0, u.y) * step(u.x, 1.0) * step(u.y, 1.0);
      float dist = mix(30.0, m.g * 30.0, inside);
      float inland = smoothstep(0.35, 0.65, m.b) * inside;
      // Open sea: deep water far out, bright shallows close in, pale shoal water right at the beach.
      vec3 col = uDeep;
      // Deep water starts 8 tiles from land, so the open sea turns dark blue just past the coastal shallows.
      col = mix(uMid, col, smoothstep(6.0, 12.0, dist));
      col = mix(uShallow, col, smoothstep(2.4, 8.0, dist));
      col = mix(uShoalCol, col, smoothstep(0.55, 2.2, dist));
      // Gentle rolling swell across the open water.
      float swell = sin(w.x * 0.42 + uTime * 0.42) * sin(w.y * 0.38 - uTime * 0.3) + 0.55 * sin((w.x + w.y) * 0.21 + uTime * 0.18);
      col += vec3(0.025, 0.04, 0.045) * swell * smoothstep(2.5, 9.0, dist) * (1.0 - inland);
      // Sparse wind lanes: long, slightly curved ripple highlights drifting over the deeper water.
      float lane = sin(w.x * 0.85 + w.y * 2.45 + sin(w.y * 0.33 + uTime * 0.15) * 1.9 + uTime * 0.75);
      float glint = smoothstep(0.9, 1.0, lane) * smoothstep(5.0, 11.0, dist) * (1.0 - inland);
      col += vec3(0.05, 0.08, 0.1) * glint;
      // Broad pale wave bands rolling in toward the shore through the shallows.
      float band = 0.5 + 0.5 * sin(dist * 1.15 + uTime * 0.85);
      col = mix(col, uShallow, band * 0.12 * smoothstep(2.2, 5.5, dist) * (1.0 - smoothstep(8.0, 13.0, dist)) * (1.0 - inland));
      // Soft animated foam line around the shore, plus a faint breaker further out.
      float wave = 0.5 + 0.5 * sin(uTime * 1.15 + w.x * 0.95 + w.y * 0.8 - dist * 2.2);
      float foam = (1.0 - smoothstep(0.8, 1.7, dist)) * (0.38 + 0.62 * wave);
      float breaker = smoothstep(1.9, 2.35, dist) * (1.0 - smoothstep(2.4, 3.2, dist)) * max(0.0, sin(uTime * 0.7 + w.x * 0.31 + w.y * 0.27)) * 0.42;
      foam = clamp(foam + breaker, 0.0, 1.0) * (1.0 - inland);
      col = mix(col, uFoam, foam * 0.82);
      // Inland lakes and rivers: calm freshwater blue, lighter along the banks.
      vec3 fresh = mix(uInland, uInlandLight, smoothstep(1.7, 0.5, dist));
      fresh += vec3(0.025, 0.03, 0.03) * sin(w.x * 0.8 + uTime * 0.5) * sin(w.y * 0.7 - uTime * 0.4);
      col = mix(col, fresh, inland);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
})
export { seaMaterial }

export function batch() {
  const parts = new Map(),
    glows = new Map(),
    puffs = []
  // Ground puffs: flat quads lying on the ground plane; size in tiles, alpha 0..1, colour as a hex tint.
  function addPuff(x, y, z, size, alpha, rot = 0, hex = 0xf2e6c8) {
    if (alpha > 0.004 && size > 0.01) puffs.push([hex, x, y, z, size, alpha, rot])
  }
  const push = (map, g, c, x, y, z, w, h, d, ry, rz, rx) => {
    if (!map.has(g)) map.set(g, [])
    map.get(g).push([c, x, y, z, w, h, d, ry, rz, rx])
  }
  function add(g, c, x, y, z, w, h, d = w, ry = 0, rz = 0, rx = 0) {
    push(parts, g, c, x, y, z, w, h, d, ry, rz, rx)
  }
  // Unlit amber pieces (lit windows) that follow the same instance matrices, cast no shadows and ignore fog-lit shading.
  function addGlow(g, c, x, y, z, w, h, d = w, ry = 0, rz = 0, rx = 0) {
    push(glows, g, c, x, y, z, w, h, d, ry, rz, rx)
  }
  function finish() {
    const group = new T.Group()
    for (const [list, mat, textured] of [[parts, material, true], [glows, glowMaterial, false]]) {
      for (const [g, items] of list) {
        // Cloned geometry carries the per-instance texture cell; shared base geometries stay untouched.
        const geo = textured ? g.clone() : g
        if (textured) {
          const cells = new Float32Array(items.length)
          items.forEach(([c], i) => (cells[i] = texCell(grade(c))))
          geo.setAttribute('aTex', new T.InstancedBufferAttribute(cells, 1))
        }
        const mesh = new T.InstancedMesh(geo, mat, items.length)
        mesh.castShadow = mesh.receiveShadow = textured
        mesh.userData.own = textured
        items.forEach(([c, x, y, z, w, h, d, ry, rz, rx], i) => {
          dummy.position.set(x, y, z)
          dummy.rotation.set(rx, ry, rz, 'YXZ')
          dummy.scale.set(w, h, d)
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
          color.set(grade(c))
          if (textured) {
            // Deterministic per-instance lightness/hue jitter so large surfaces are never one flat fill.
            const seed = (Math.imul(Math.round(x * 97), 73856093) ^ Math.imul(Math.round(y * 97), 19349663) ^ Math.imul(Math.round(z * 97), 83492791) ^ Math.imul(c | 0, 2654435761)) >>> 0
            const jm = 0.94 + ((seed & 1023) / 1023) * 0.12,
              jw = (((seed >>> 10) & 255) / 255 - 0.5) * 0.05
            color.setRGB(color.r * jm * (1 + jw), color.g * jm, color.b * jm * (1 - jw))
          }
          mesh.setColorAt(i, color)
        })
        group.add(mesh)
      }
    }
    if (puffs.length) {
      const geo = new T.PlaneGeometry(1, 1, 2, 2)
      geo.rotateX(-Math.PI / 2)
      const n = puffs.length,
        cols = new Float32Array(n * 3),
        alphas = new Float32Array(n),
        seeds = new Float32Array(n),
        mesh = new T.InstancedMesh(geo, puffMaterial, n)
      mesh.castShadow = mesh.receiveShadow = false
      mesh.renderOrder = 2
      mesh.frustumCulled = false
      mesh.userData.own = true
      puffs.forEach(([hex, x, y, z, size, alpha, rot], i) => {
        dummy.position.set(x, y, z)
        dummy.rotation.set(0, rot, 0)
        dummy.scale.set(size, 1, size)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        color.set(grade(hex))
        cols[i * 3] = color.r
        cols[i * 3 + 1] = color.g
        cols[i * 3 + 2] = color.b
        alphas[i] = alpha
        const seeded = Math.sin(i * 12.9898 + x * 78.233 + z * 37.719 + hex * 0.0001) * 43758.5453
        seeds[i] = seeded - Math.floor(seeded)
      })
      geo.setAttribute('aColor', new T.InstancedBufferAttribute(cols, 3))
      geo.setAttribute('aAlpha', new T.InstancedBufferAttribute(alphas, 1))
      geo.setAttribute('aSeed', new T.InstancedBufferAttribute(seeds, 1))
      group.add(mesh)
    }
    return group
  }
  return { add, addGlow, addPuff, finish }
}

// Ground colours: one plain flat colour per tile — no blending — brighter than the trees, while still
// reading fertility at a glance: dark green = very fertile, green = fertile, yellow = barren. Unusable
// stone is dark rock.
const TILE = {
  green: 0x82984a,
  fertile: 0x6a8440,
  dry: 0xb59c52,
  rock: 0x999386,
  cliff: 0x4e5963,
  snow: 0xd2d8dc,
  deep: 0x274855,
  sand: 0xc6b184,
}
const tileHex = (t, winter) =>
  !t.h
    ? TILE.deep
    : t.kind === 'cliff'
      ? (winter ? TILE.snow : TILE.cliff)
      : winter
        ? TILE.snow
        : (t.soil ?? 1) === 0
          ? TILE.dry
          : (t.soil ?? 1) === 2
            ? TILE.fertile
            : TILE.green

// Sea field for the sea shader, one texel per tile: R = land, G = shore distance (0..30 tiles),
// B = inland water (lakes and narrow streams). The distance transform runs in two chamfer passes (O(N^2)).
let seaFieldTex = null
function updateSeaField(s) {
  const total = N * N,
    data = new Uint8Array(total * 4),
    water = new Uint8Array(total)
  for (let i = 0; i < total; i++) {
    const land = s.tiles[i].h > 0
    data[i * 4] = land ? 255 : 0
    water[i] = land ? 0 : 1
  }
  // Open sea: water connected to the map border through water.
  const sea = new Uint8Array(total),
    q = []
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      if (water[i] && (x === 0 || z === 0 || x === N - 1 || z === N - 1)) {
        sea[i] = 1
        q.push(i)
      }
    }
  for (let h = 0; h < q.length; h++) for (const j of neighbors(q[h])) if (water[j] && !sea[j]) (sea[j] = 1), q.push(j)
  // Shore distance in tiles: 0 on land, 1 beside the beach, growing outward.
  const INF = 1e6,
    D = Math.SQRT2,
    dist = new Float32Array(total)
  for (let i = 0; i < total; i++) dist[i] = water[i] ? INF : 0
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      let d = dist[i]
      if (x > 0) d = Math.min(d, dist[i - 1] + 1)
      if (z > 0) {
        d = Math.min(d, dist[i - N] + 1)
        if (x > 0) d = Math.min(d, dist[i - N - 1] + D)
        if (x < N - 1) d = Math.min(d, dist[i - N + 1] + D)
      }
      dist[i] = d
    }
  for (let z = N - 1; z >= 0; z--)
    for (let x = N - 1; x >= 0; x--) {
      const i = x + N * z
      let d = dist[i]
      if (x < N - 1) d = Math.min(d, dist[i + 1] + 1)
      if (z < N - 1) {
        d = Math.min(d, dist[i + N] + 1)
        if (x < N - 1) d = Math.min(d, dist[i + N + 1] + D)
        if (x > 0) d = Math.min(d, dist[i + N - 1] + D)
      }
      dist[i] = d
    }
  // Inland flag: lakes cut off from the sea, and narrow streams (most neighbours are land) that reach it.
  for (let i = 0; i < total; i++) {
    if (!water[i]) continue
    let inland = !sea[i]
    if (!inland) {
      const x = X(i),
        z = Z(i)
      let land = 0
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dz) continue
          const nx = x + dx,
            nz = z + dz
          if (nx < 0 || nz < 0 || nx >= N || nz >= N || s.tiles[nx + N * nz].h) land++
        }
      if (land >= 4) inland = true
    }
    data[i * 4 + 1] = Math.min(255, Math.round((dist[i] / 30) * 255))
    data[i * 4 + 2] = inland ? 255 : 0
    data[i * 4 + 3] = 255
  }
  if (!seaFieldTex) {
    seaFieldTex = new T.DataTexture(data, N, N, T.RGBAFormat, T.UnsignedByteType)
    seaFieldTex.magFilter = T.LinearFilter
    seaFieldTex.minFilter = T.LinearFilter
    seaFieldTex.wrapS = seaFieldTex.wrapT = T.ClampToEdgeWrapping
    seaFieldTex.generateMipmaps = false
    seaFieldUniform.value = seaFieldTex
    seaMaterial.uniforms.uSea = seaFieldUniform
  } else {
    seaFieldTex.image.data = data
  }
  seaFieldTex.needsUpdate = true
}
export function terrain(s) {
  updateSeaField(s)
  const size = N + 1,
    corners = size * size,
    hy = new Float32Array(corners),
    nx = new Float32Array(corners),
    ny = new Float32Array(corners),
    nz = new Float32Array(corners),
    winter = s.season % 4 === 3
  // Smoothed ground heights at tile corners, and matching smooth normals so only colour changes at tile edges.
  for (let vz = 0; vz <= N; vz++) for (let vx = 0; vx <= N; vx++) hy[vz * size + vx] = cornerY(s, vx, vz)
  for (let vz = 0; vz <= N; vz++)
    for (let vx = 0; vx <= N; vx++) {
      const xm = Math.max(0, vx - 1),
        xp = Math.min(N, vx + 1),
        zm = Math.max(0, vz - 1),
        zp = Math.min(N, vz + 1),
        dx = (hy[vz * size + xp] - hy[vz * size + xm]) / (xp - xm),
        dz = (hy[zp * size + vx] - hy[zm * size + vx]) / (zp - zm),
        len = Math.hypot(dx, 1, dz),
        vi = vz * size + vx
      nx[vi] = -dx / len
      ny[vi] = 1 / len
      nz[vi] = -dz / len
    }
  // Each tile is its own quad with all four vertices in that tile's exact colour: sharp steps between tiles.
  const pos = new Float32Array(N * N * 4 * 3),
    nor = new Float32Array(N * N * 4 * 3),
    col = new Float32Array(N * N * 4 * 3),
    idx = new Uint32Array(N * N * 6),
    c = new T.Color(),
    sand = new T.Color(TILE.sand),
    tmpCol = new T.Color()
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const ti = x + N * z,
        q = ti * 4,
        tile = s.tiles[ti]
      c.setHex(tileHex(tile, winter))
      // Subtle hand-painted patchwork: a small per-tile tonal shift keeps meadows and sea from reading as one flat fill.
      const m = ((Math.imul(x * 374761393 + z * 668265263, 1274126177) >>> 0) % 1024) / 1024
      if (tile.h) {
        c.multiplyScalar(0.92 + m * 0.1)
        const warm = (m - 0.5) * 0.03
        c.r = Math.min(1, c.r * (1 + warm))
        c.b = Math.max(0, c.b * (1 - warm))
      } else c.multiplyScalar(0.92 + m * 0.1)
      for (let k = 0; k < 4; k++) {
        const vx = x + (k & 1),
          vz = z + (k >> 1),
          vi = vz * size + vx,
          p = (q + k) * 3
        pos[p] = vx - 0.5
        pos[p + 1] = hy[vi]
        pos[p + 2] = vz - 0.5
        nor[p] = nx[vi]
        nor[p + 1] = ny[vi]
        nor[p + 2] = nz[vi]
        // Pale sand beach: land corners beside water are washed with warm sand, like the reference coasts.
        let w = 0
        if (!winter && tile.h && tile.kind !== 'cliff')
          for (let oz = -1; oz <= 0; oz++)
            for (let ox = -1; ox <= 0; ox++) {
              const cxx = vx + ox,
                czz = vz + oz
              if (cxx < 0 || czz < 0 || cxx >= N || czz >= N) continue
              const tt = s.tiles[cxx + N * czz]
              if (tt && !tt.h) w++
            }
        if (w) {
          tmpCol.copy(c).lerp(sand, Math.min(1, w * 0.5))
          col[p] = tmpCol.r
          col[p + 1] = tmpCol.g
          col[p + 2] = tmpCol.b
        } else {
          col[p] = c.r
          col[p + 1] = c.g
          col[p + 2] = c.b
        }
      }
      const i6 = ti * 6
      idx[i6] = q
      idx[i6 + 1] = q + 2
      idx[i6 + 2] = q + 1
      idx[i6 + 3] = q + 1
      idx[i6 + 4] = q + 2
      idx[i6 + 5] = q + 3
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.BufferAttribute(nor, 3))
  geo.setAttribute('color', new T.BufferAttribute(col, 3))
  geo.setIndex(new T.BufferAttribute(idx, 1))
  const ground = new T.Mesh(geo, terrainMaterial)
  ground.receiveShadow = true
  ground.userData.ownGeometry = true
  ground.frustumCulled = false

  const { add, finish } = batch()
  let n = 42
  const r = () => (n = Math.imul(n, 16807) >>> 0) / 4294967296
  s.tiles.forEach((tile, i) => {
    const { kind, h, left } = tile,
      x = X(i),
      z = Z(i),
      v = r(),
      u = r(),
      qq = r()
    if (!h) {
      const near =
        (Z(i) > 0 && s.tiles[i - N]?.h) ||
        (Z(i) < N - 1 && s.tiles[i + N]?.h) ||
        (X(i) > 0 && s.tiles[i - 1]?.h) ||
        (X(i) < N - 1 && s.tiles[i + 1]?.h)
      if (kind === 'shoal' && left > 0) {
        // Fishing shoal: a little school of fish circling at the surface.
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + qq * 5,
            fx = x + Math.cos(a) * (0.14 + u * 0.32),
            fz = z + Math.sin(a) * (0.14 + v * 0.32),
            colr = [0x3b7484, 0xb98a4e, 0x9fb9b8, 0x366478][k % 4]
          add(stone, colr, fx, 0.03, fz, 0.2, 0.06, 0.09, -a)
          add(cone, colr, fx - Math.cos(a) * 0.11, 0.03, fz - Math.sin(a) * 0.11, 0.06, 0.1, 0.05, -a, 1.35)
        }
      } else if (near && qq < 0.12) {
        // A few fish in every shallow coastal stretch.
        add(stone, qq < 0.045 ? 0xb98a4e : 0x3b7484, x + (v - 0.5) * 0.7, 0.03, z + (u - 0.5) * 0.7, 0.17, 0.055, 0.08, u * 6)
      }
      return
    }
    const gy = tileY(s, i)
    if (kind === 'tree' && left) {
      // Trees are smaller than buildings, vary in scale and lean, and a few stand dead and bare.
      const H = 0.84 + v * 0.96
      const lean = (u - 0.5) * 0.18,
        leanZ = (qq - 0.5) * 0.14
      if (qq > 0.945) {
        add(round, 0x625a50, x, gy + 0.32, z, 0.1, 0.64, 0.1, 0, lean)
        add(cube, 0x625a50, x + 0.12, gy + 0.55, z + 0.02, 0.055, 0.32, 0.05, 0, 0.75)
        add(cube, 0x625a50, x - 0.1, gy + 0.48, z - 0.03, 0.05, 0.25, 0.05, 0, -0.62)
        add(cube, 0x6c6459, x + 0.02, gy + 0.66, z + 0.1, 0.045, 0.2, 0.045, 0, 0.2, 0.6)
      } else if (u > 0.24) {
        const cset = [0x2e6f3f, 0x357a47, 0x286339, 0x3b874e]
        const c0 = cset[Math.floor(v * 4)],
          tint = qq < 0.33 ? 0 : qq < 0.66 ? 0x070b04 : -0x050703
        add(round, 0x6e4a30, x, gy + 0.3, z, 0.13, 0.6, 0.13, 0, lean, leanZ)
        for (let k = 0; k < 5; k++)
          add(
            cone,
            c0 + tint + 0x0b1006 * k,
            x + (u - 0.5) * 0.1 + lean * 0.22 * k,
            gy + H * (0.3 + 0.155 * k),
            z + (v - 0.5) * 0.1,
            (0.74 - k * 0.125) * (0.86 + v * 0.36),
            H * 0.4,
          )
        if (qq < 0.45)
          for (let k = 0; k < 3; k++)
            add(
              cone,
              c0 + tint + 0x0b1006 * k,
              x + 0.27,
              gy + H * (0.24 + 0.16 * k) * 0.7,
              z + 0.25,
              (0.46 - k * 0.1) * (0.8 + v * 0.3),
              H * 0.32,
            )
      } else {
        // Broadleaf: sunlit olive-green clumps, darkest underneath and lighter on top, hue-jittered per tree.
        const j = Math.round((qq - 0.5) * 0.12 * 255)
        add(round, 0x6e4a30, x, gy + 0.28, z, 0.13, 0.56, 0.13, 0, lean, leanZ)
        add(stone, 0x4c8a3a, x, gy + H * 0.47, z, 0.98, H * 0.68, 1.02, qq + j / 255)
        add(stone, 0x5e9c42, x - 0.22, gy + H * 0.63, z + 0.09, 0.76, 0.72, 0.74, v)
        add(stone, 0x71aa4b, x + 0.19, gy + H * 0.79, z - 0.13, 0.58, 0.58, 0.62, u)
        if (u < 0.72) add(stone, 0x86b955, x - 0.05, gy + H * 0.94, z + 0.02, 0.38, 0.4, 0.4, qq)
      }
    } else if (kind === 'cliff') {
      // Unusable stone: chunky cool-grey boulders so the patch reads as rock, not a brown tile.
      add(stone, 0x6f7c88, x, gy + 0.05, z, 0.96, 0.72, 0.94, qq)
      if (u > 0.3) add(stone, 0x8b98a3, x + 0.16 - v * 0.3, gy + 0.16, z + 0.14 - qq * 0.28, 0.56, 0.5, 0.54, v)
      if (qq > 0.55) add(stone, 0x5c6874, x - 0.2 + u * 0.3, gy + 0.02, z + 0.2 - v * 0.36, 0.38, 0.3, 0.36, u)
    } else if (kind === 'rock' || kind === 'ore') {
      if (!left) return
      // Rocks sink into the ground, cluster in twos and carry a mossy cap.
      add(stone, 0x8e918a, x, gy + 0.08, z, 0.94, 0.7, 0.9, qq)
      add(stone, kind === 'rock' ? 0xbcb9a6 : 0xb1633c, x + 0.2, gy + 0.14, z + 0.2, 0.58, 0.52, 0.56, v)
      if (u < 0.35) add(stone, kind === 'rock' ? 0x9fa199 : 0x96553a, x - 0.26, gy + 0.02, z + 0.24, 0.4, 0.32, 0.38, qq)
      if (u > 0.4) add(stone, 0x5f7a44, x - 0.05, gy + 0.36, z - 0.04, 0.52, 0.22, 0.48, qq)
    } else if (kind === 'grass') {
      // Tiny wildflower clusters on open very fertile meadow, and the odd grass tuft elsewhere.
      if ((tile.soil ?? 1) >= 2 && qq < 0.04 && !tile.b) {
        const petals = [0xfbf7e8, 0xf7d95a, 0xea8a86, 0xa992e0][Math.floor(v * 4)]
        for (let k = 0; k < 3; k++)
          add(round, petals, x + (u - 0.5) * 0.62 + (k - 1) * 0.14, gy + 0.075 + (k % 2) * 0.02, z + (v - 0.5) * 0.62 + (qq - 0.025) * 5, 0.075, 0.085, 0.075)
        add(cone, 0x4e8a3a, x + (u - 0.5) * 0.3, gy + 0.07, z + (v - 0.5) * 0.6, 0.09, 0.12, 0.09)
      } else if (qq > 0.965 && !tile.b) {
        add(cone, 0x5c9a44, x, gy + 0.09, z, 0.13, 0.18, 0.11, u * 3)
        add(cone, 0x6dab4d, x + 0.08, gy + 0.07, z + 0.06, 0.1, 0.14, 0.09, u * 2 + 1)
      }
    }
  })
  const group = new T.Group()
  group.add(ground, finish())
  return group
}

const terrainMaterial = new T.MeshLambertMaterial({ vertexColors: true })

// Shared light rig: a strong golden sun key, a dim cool sky fill and the base exposure. models.js scales
// the same numbers through the day cycle, so both places read these constants.
export const SUN_KEY = 2.95,
  SKY_FILL = 0.63,
  EXPOSURE = 1.0

export function view(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  // Lower exposure than before: the old 1.24 lifted the whole scene into a bright, sunny look.
  renderer.toneMappingExposure = EXPOSURE
  renderer.outputColorSpace = T.SRGBColorSpace
  // Dusty warm parchment haze replaces the pale blue sky wash, so distance and horizon feel old and dry.
  const FOG = 0xc3b294
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 240)
  scene.background = new T.Color(FOG)
  scene.fog = new T.Fog(FOG, 60, 150)
  // Late-afternoon medieval light: a strong low golden sun with long shadows, and a much dimmer, cooler
  // sky fill so shadowed walls go deep instead of washing out. The sky fill is kept cool so the night
  // cycle (see scenery in models.js) still shows roofs and dark walls under moonlight.
  const sky = new T.HemisphereLight(0x9fb2c8, 0x6f5d47, SKY_FILL),
    sun = new T.DirectionalLight(0xffdca6, SUN_KEY)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 120 })
  scene.add(sun, sky, sun.target)
  // Sea: the shore-graded shader material, fed by the sea field that terrain() uploads.
  const sea = new T.Mesh(new T.PlaneGeometry(N * 4, N * 4), seaMaterial)
  sea.rotation.x = -Math.PI / 2
  sea.position.set(mid, 0, mid)
  sea.receiveShadow = true
  scene.add(sea)
  // The tile grid only shows while a tool is being placed (it was never meant as ground decoration).
  const grid = new T.GridHelper(N, N, 0x2f3a2a, 0x2f3a2a)
  grid.position.set(mid, 0.335, mid)
  grid.material.transparent = true
  grid.material.opacity = 0.22
  grid.visible = false
  scene.add(grid)
  const mark = new T.Mesh(
    cube,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.47, depthWrite: false }),
  )
  const face = new T.Mesh(cube, new T.MeshBasicMaterial({ color: 0xffedb0 }))
  scene.add(mark, face)
  const focus = new T.Vector3(mid, 0, mid),
    ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -0.32)
  let angle = 0.56,
    zoom = 13.7,
    tilt = 0.69
  function update() {
    const h = zoom * Math.max(1, (0.92 * innerHeight) / innerWidth),
      w = (h * innerWidth) / innerHeight
    Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    cam.position.set(Math.sin(angle) * 65, 65 * Math.tan(tilt), Math.cos(angle) * 65).add(focus)
    cam.lookAt(focus)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    // Warm low sun from the south-west, lower than before so buildings throw long shadows across town.
    sun.position.copy(focus).add(new T.Vector3(-33, 17.5, 15))
    sun.target.position.copy(focus)
    // Shadow frustum hugs the visible town; fog starts beyond the focus and hazes the top of the view.
    const half = Math.min(48, Math.max(11, zoom * 1.05)),
      sc = sun.shadow.camera
    if (sc.right !== half) {
      Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 130 })
      sc.updateProjectionMatrix()
    }
    const d = cam.position.distanceTo(focus)
    scene.fog.near = d + Math.max(2, zoom * 0.22)
    scene.fog.far = d + Math.max(18, zoom * 1.65)
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
    renderer.setSize(innerWidth, innerHeight)
    update()
  }
  resize()
  window.addEventListener('resize', resize)
  function move(dx, dz, turn = 0, scale = 1, pitch = 0) {
    angle += turn
    tilt = T.MathUtils.clamp(tilt + pitch, 0.38, 1.24)
    zoom = T.MathUtils.clamp(zoom * scale, 6, 165)
    const k = zoom / innerHeight,
      c = Math.cos(angle),
      b = Math.sin(angle)
    focus.x += k * (dx * c + (dz * b) / Math.sin(tilt))
    focus.z += k * (-dx * b + (dz * c) / Math.sin(tilt))
    focus.clampScalar(0, N - 1)
    update()
  }
  function pick(x, y, height = 0.32) {
    plane.constant = -height
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, cam)
    const p = ray.ray.intersectPlane(plane, new T.Vector3())
    return index(Math.round(p.x), Math.round(p.z))
  }
  function setPose({ x = focus.x, z = focus.z, zoom: zl = zoom, tilt: tt = tilt, angle: an = angle } = {}) {
    focus.set(x, 0, z)
    zoom = T.MathUtils.clamp(zl, 4, 190)
    tilt = T.MathUtils.clamp(tt, 0.2, 1.48)
    angle = an
    update()
  }
  function pose() {
    return { x: focus.x, z: focus.z, zoom, tilt, angle }
  }
  function project(x, y, z) {
    const p = new T.Vector3(x, y, z).project(cam)
    return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2]
  }
  const ring = new T.Mesh(
    new T.RingGeometry(0.988, 1, 96),
    new T.MeshBasicMaterial({ color: 0xfff3ad, transparent: true, opacity: 0.92, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)
  function preview(i, w, d, ok, h, rot = 0, inspect = false, radius = 0) {
    ring.visible = i >= 0 && !!radius
    if (ring.visible) {
      ring.position.set(X(i), 0.49, Z(i))
      ring.scale.setScalar(radius)
    }
    mark.visible = i >= 0
    grid.visible = !inspect && i >= 0
    face.visible = mark.visible && !inspect
    if (i < 0) return
    mark.position.set(X(i) + (w - 1) / 2, h + 0.05, Z(i) + (d - 1) / 2)
    mark.scale.set(w, 0.09, d)
    mark.material.color.set(inspect ? 0xffd064 : ok ? 0x47ffac : 0xff4235)
    const a = (rot * Math.PI) / 2
    face.position.set(
      mark.position.x + Math.sin(a) * w * 0.48,
      h + 0.14,
      mark.position.z + Math.cos(a) * d * 0.48,
    )
    face.rotation.y = a
    face.scale.set(0.43, 0.11, 0.09)
  }
  function replace(old, next) {
    if (old) {
      scene.remove(old)
      old.traverse((m) => {
        if (m.isInstancedMesh) {
          m.dispose()
          if (m.userData.own) m.geometry.dispose()
        } else if (m.userData.ownGeometry) m.geometry.dispose()
      })
    }
    scene.add(next)
    return next
  }
  return {
    scene,
    cam,
    focus,
    move,
    pick,
    project,
    setPose,
    pose,
    preview,
    replace,
    update,
    render: () => renderer.render(scene, cam),
    sun,
    sky,
    sea,
    renderer,
    get angle() {
      return angle
    },
  }
}
