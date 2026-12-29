import * as T from 'three'
import { N, X, Z, index, mid } from './world.js'

export const cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(0.72, 1, 7),
  stone = new T.DodecahedronGeometry(0.54),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 10)

// Small procedural texture atlas (256-ish canvas, no network): stone blocks, roof shingles, planks, thatch,
// plaster and a plain grain. Every part samples one cell through object-space coordinates, tinted by the
// per-instance colour, so all buildings stay in one draw call per geometry.
const CELL = 128,
  GRID_X = 3,
  GRID_Y = 2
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
  // 0 — stone blocks with mortar joints and per-block tone.
  cell(0, 0, () => {
    g.fillStyle = gray(176)
    g.fillRect(0, 0, CELL, CELL)
    const rows = 4,
      bh = CELL / rows,
      bw = CELL / 4
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (bw / 2)
      for (let k = -1; k < 5; k++) {
        const x = k * bw + off
        g.fillStyle = gray(214 + rnd() * 36)
        g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4)
        g.fillStyle = gray(238 + rnd() * 16)
        g.fillRect(x + 2, r * bh + 2, bw - 4, 3)
        g.fillStyle = gray(190 + rnd() * 16)
        g.fillRect(x + 2, r * bh + bh - 5, bw - 4, 3)
      }
    }
  })
  // 1 — overlapping roof shingles.
  cell(1, 0, () => {
    g.fillStyle = gray(174)
    g.fillRect(0, 0, CELL, CELL)
    const rows = 6,
      rh = CELL / rows,
      sw = CELL / 6
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (sw / 2)
      for (let k = -1; k < 7; k++) {
        const x = k * sw + off
        g.fillStyle = gray(202 + rnd() * 46)
        g.fillRect(x + 1, r * rh + 1, sw - 2, rh - 1)
        g.fillStyle = gray(182 + rnd() * 20)
        g.fillRect(x + 1, r * rh + rh - 4, sw - 2, 3)
      }
    }
  })
  // 2 — vertical planks with gaps and grain.
  cell(2, 0, () => {
    g.fillStyle = gray(164)
    g.fillRect(0, 0, CELL, CELL)
    const cols = 5,
      pw = CELL / cols
    for (let k = 0; k < cols; k++) {
      g.fillStyle = gray(200 + rnd() * 48)
      g.fillRect(k * pw + 2, 0, pw - 3, CELL)
      for (let n = 0; n < 6; n++) {
        g.fillStyle = gray(184 + rnd() * 24)
        g.fillRect(k * pw + 4 + rnd() * (pw - 8), rnd() * CELL, 1.5, 12 + rnd() * 32)
      }
    }
  })
  // 3 — thatch streaks.
  cell(0, 1, () => {
    g.fillStyle = gray(212)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 280; n++) {
      const x = rnd() * CELL,
        y = rnd() * CELL,
        len = 10 + rnd() * 34,
        w = 1.4 + rnd() * 1.8
      g.fillStyle = gray(190 + rnd() * 54)
      g.fillRect(x, y, w, len)
      if (y + len > CELL) g.fillRect(x, 0, w, y + len - CELL)
    }
  })
  // 4 — mottled plaster.
  cell(1, 1, () => {
    g.fillStyle = gray(244)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 90; n++) {
      g.fillStyle = gray(222 + rnd() * 24)
      g.beginPath()
      g.arc(rnd() * CELL, rnd() * CELL, 2 + rnd() * 9, 0, 6.3)
      g.fill()
    }
    for (let n = 0; n < 40; n++) {
      g.fillStyle = gray(214 + rnd() * 20)
      g.fillRect(rnd() * CELL, rnd() * CELL, 1 + rnd() * 2, 3 + rnd() * 8)
    }
  })
  // 5 — fine plain grain.
  cell(2, 1, () => {
    g.fillStyle = gray(242)
    g.fillRect(0, 0, CELL, CELL)
    for (let n = 0; n < 520; n++) {
      g.fillStyle = gray(220 + rnd() * 32)
      g.fillRect(rnd() * CELL, rnd() * CELL, 1.5, 1.5 + rnd() * 4)
    }
  })
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping
  tex.minFilter = T.LinearFilter
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = false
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
  vMapUv = (tCell + 0.02 + fract(tUv * 1.45) * 0.96) / vec2(3.0, 2.0);
#endif
`,
    )
}

// Global palette grade: mutes every colour (including the many literal hex values in the models) toward a
// desaturated late-medieval palette and pulls blues/violets into slate blue.
const gradeCache = new Map(),
  gradeTmp = new T.Color(),
  gradeHsl = { h: 0, s: 0, l: 0 }
function grade(c) {
  let g = gradeCache.get(c)
  if (g !== undefined) return g
  gradeTmp.setHex(c & 0xffffff)
  gradeTmp.getHSL(gradeHsl)
  let h = gradeHsl.h,
    s = Math.min(gradeHsl.s, 0.52) * 0.86,
    l = Math.min(gradeHsl.l, 0.88)
  if (h > 0.52 && h < 0.86 && s > 0.08) {
    h = 0.59
    s = Math.min(s, 0.4)
    l = Math.min(l, 0.46)
  }
  gradeTmp.setHSL(h, s, l)
  g = gradeTmp.getHex()
  gradeCache.set(c, g)
  return g
}
// Material cell per colour: 0 stone, 1 shingles, 2 planks, 3 thatch, 4 plaster, 5 grain.
const cellCache = new Map()
function texCell(c) {
  let cell = cellCache.get(c)
  if (cell !== undefined) return cell
  gradeTmp.setHex(c & 0xffffff)
  gradeTmp.getHSL(gradeHsl)
  const h = gradeHsl.h * 360,
    s = gradeHsl.s,
    l = gradeHsl.l
  if (s < 0.13) cell = 0
  else if (s < 0.2 && l > 0.74) cell = 4
  else if (h > 195 && h < 305) cell = 1
  else if (h < 24 || h > 345) cell = l > 0.3 && l < 0.58 && s > 0.3 ? 1 : 5
  else if (h < 38) cell = 2
  else if (h < 66) cell = l > 0.6 ? 4 : 3
  else cell = 5
  cellCache.set(c, cell)
  return cell
}

// Value noise for terrain colour blending.
function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
function noise2(x, z) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz,
    u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz),
    a = hash2(ix, iz),
    b = hash2(ix + 1, iz),
    c = hash2(ix, iz + 1),
    d = hash2(ix + 1, iz + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x, z) => noise2(x, z) * 0.65 + noise2(x * 2.7 + 13.1, z * 2.7 - 7.3) * 0.35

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
export function batch() {
  const parts = new Map(),
    glows = new Map()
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
    return group
  }
  return { add, addGlow, finish }
}

const TILE = {
  green: [0x67854a, 0x6f8f4a, 0x77964f, 0x7d9a55, 0x63814a],
  fertile: [0x5d8a44, 0x64924a],
  dry: 0xbfa66b,
  sand: 0xd9c28f,
  rock: 0x8b8d84,
  snow: 0xdfe6ea,
  deep: 0x2c5f6b,
  foam: 0xdfe8dd,
}
export function terrain(s) {
  const size = N + 1,
    count = size * size,
    pos = new Float32Array(count * 3),
    col = new Float32Array(count * 3),
    idx = new Uint32Array(N * N * 6),
    winter = s.season % 4 === 3,
    // Base colour of each tile in linear space, sampled per vertex for feathered blending.
    tc = new Float32Array(N * N * 3),
    c = new T.Color(),
    foam = new T.Color(TILE.foam)
  for (let i = 0; i < N * N; i++) {
    const t = s.tiles[i]
    if (!t.h) c.setHex(TILE.deep)
    else if (winter) c.setHex(t.soil === 2 ? 0xd7e0e4 : TILE.snow)
    else if (t.h < 0.3) c.setHex(TILE.sand)
    else if (t.h > 0.4) c.setHex(TILE.rock)
    else if ((t.soil ?? 1) === 0) c.setHex(TILE.dry)
    else if ((t.soil ?? 1) === 2) c.setHex(TILE.fertile[noise2(X(i) * 0.2, Z(i) * 0.2) > 0.5 ? 0 : 1])
    else c.setHex(TILE.green[Math.min(4, Math.floor(fbm(X(i) * 0.13, Z(i) * 0.13) * 5))])
    tc[i * 3] = c.r
    tc[i * 3 + 1] = c.g
    tc[i * 3 + 2] = c.b
  }
  let p = 0,
    q = 0
  for (let vz = 0; vz <= N; vz++)
    for (let vx = 0; vx <= N; vx++) {
      let y = 0,
        r = 0,
        g = 0,
        b = 0,
        land = 0,
        n = 0
      for (let dz = -1; dz <= 0; dz++)
        for (let dx = -1; dx <= 0; dx++) {
          const tx = vx + dx,
            tz = vz + dz
          n++
          if (tx < 0 || tz < 0 || tx >= N || tz >= N) {
            r += 0.026
            g += 0.13
            b += 0.16
            y += WATER_Y
            continue
          }
          const ti = tx + N * tz
          if (s.tiles[ti].h) land++
          y += tileH(s, tx, tz)
          r += tc[ti * 3]
          g += tc[ti * 3 + 1]
          b += tc[ti * 3 + 2]
        }
      y /= n
      r /= n
      g /= n
      b /= n
      // Two octaves of value noise break up big fills; foam feathers the waterline.
      const lt = 0.9 + fbm(vx * 0.21, vz * 0.21) * 0.2,
        tint = (noise2(vx * 0.55, vz * 0.55) - 0.5) * 0.07
      r *= lt * (1 + tint)
      g *= lt
      b *= lt * (1 - tint)
      if (land > 0 && land < n && y < 0.17) {
        const f = Math.min(0.82, ((0.17 - y) / 0.26) * 0.86)
        r += (foam.r - r) * f
        g += (foam.g - g) * f
        b += (foam.b - b) * f
      }
      pos[p++] = vx - 0.5
      pos[p++] = y
      pos[p++] = vz - 0.5
      col[q++] = r
      col[q++] = g
      col[q++] = b
    }
  let k = 0
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const a = z * size + x,
        b2 = a + 1,
        cc = a + size,
        d = cc + 1
      idx[k++] = a
      idx[k++] = cc
      idx[k++] = b2
      idx[k++] = b2
      idx[k++] = cc
      idx[k++] = d
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.BufferAttribute(col, 3))
  geo.setIndex(new T.BufferAttribute(idx, 1))
  geo.computeVertexNormals()
  const ground = new T.Mesh(geo, terrainMaterial)
  ground.receiveShadow = true
  ground.userData.ownGeometry = true
  ground.frustumCulled = false

  const { add, finish } = batch()
  let n = 42
  const r = () => (n = Math.imul(n, 16807) >>> 0) / 4294967296
  s.tiles.forEach(({ kind, h, left, stump }, i) => {
    const x = X(i),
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
        const cset = [0x2c4f3a, 0x31573f, 0x274634, 0x365e44]
        const c0 = cset[Math.floor(v * 4)],
          tint = qq < 0.33 ? 0 : qq < 0.66 ? 0x050803 : -0x040602
        add(round, 0x5d4030, x, gy + 0.3, z, 0.13, 0.6, 0.13, 0, lean, leanZ)
        for (let k = 0; k < 5; k++)
          add(
            cone,
            c0 + tint + 0x070602 * k,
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
              c0 + tint + 0x070602 * k,
              x + 0.27,
              gy + H * (0.24 + 0.16 * k) * 0.7,
              z + 0.25,
              (0.46 - k * 0.1) * (0.8 + v * 0.3),
              H * 0.32,
            )
      } else {
        // Broadleaf: olive clumps, darkest underneath and lighter on top, hue-jittered per tree.
        const j = Math.round((qq - 0.5) * 0.12 * 255)
        add(round, 0x5d4030, x, gy + 0.28, z, 0.13, 0.56, 0.13, 0, lean, leanZ)
        add(stone, 0x466b37, x, gy + H * 0.47, z, 0.98, H * 0.68, 1.02, qq + j / 255)
        add(stone, 0x577f3c, x - 0.22, gy + H * 0.63, z + 0.09, 0.76, 0.72, 0.74, v)
        add(stone, 0x688f44, x + 0.19, gy + H * 0.79, z - 0.13, 0.58, 0.58, 0.62, u)
        if (u < 0.72) add(stone, 0x78994c, x - 0.05, gy + H * 0.94, z + 0.02, 0.38, 0.4, 0.4, qq)
      }
    } else if (kind === 'rock' || kind === 'ore') {
      if (!left) return
      // Rocks sink into the ground, cluster in twos and carry a mossy cap.
      add(stone, 0x7d817a, x, gy + 0.08, z, 0.94, 0.7, 0.9, qq)
      add(stone, kind === 'rock' ? 0xa9a795 : 0x9a5a3c, x + 0.2, gy + 0.14, z + 0.2, 0.58, 0.52, 0.56, v)
      if (u < 0.35) add(stone, kind === 'rock' ? 0x8f9189 : 0x854a32, x - 0.26, gy + 0.02, z + 0.24, 0.4, 0.32, 0.38, qq)
      if (u > 0.4) add(stone, 0x56653f, x - 0.05, gy + 0.36, z - 0.04, 0.52, 0.22, 0.48, qq)
    } else if (kind === 'grass') {
      if (stump) {
        add(round, 0x6b5038, x, gy + 0.07, z, 0.22, 0.14, 0.22)
        add(round, 0x9a8262, x, gy + 0.145, z, 0.17, 0.02, 0.17)
      }
      if (winter) return
      if (qq < 0.52) {
        // Grass tufts, the odd pebble, sparse muted flowers and a low bush here and there.
        add(cube, qq < 0.34 ? 0x56733a : 0x62803f, x + u - 0.5, gy + 0.05, z + v - 0.5, 0.05, 0.11, 0.05, 0, 0.22)
        if (v < 0.4) add(cube, 0x4d6836, x + v - 0.34, gy + 0.04, z + u - 0.66, 0.04, 0.08, 0.04, 0, -0.3)
        if (u < 0.09) add(stone, 0x8c8d82, x + v - 0.5, gy + 0.02, z + qq - 0.3, 0.12, 0.07, 0.1, u * 9)
        if (qq > 0.46 && v < 0.34)
          add(cube, v < 0.1 ? 0xc9b35a : v < 0.22 ? 0xd9d2bc : 0xa86a5a, x + u - 0.5, gy + 0.12, z + v * 1.3 - 0.4, 0.07, 0.06, 0.07)
        if (qq > 0.47 && u > 0.82) {
          add(stone, 0x44613a, x + 0.2, gy + 0.1, z - 0.16, 0.34, 0.28, 0.32, v)
          add(stone, 0x527040, x + 0.06, gy + 0.17, z - 0.08, 0.24, 0.22, 0.24, qq)
        }
      }
    }
  })
  const group = new T.Group()
  group.add(ground, finish())
  return group
}

const terrainMaterial = new T.MeshLambertMaterial({ vertexColors: true })

export function view(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14
  renderer.outputColorSpace = T.SRGBColorSpace
  const FOG = 0xc6d2d6
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 240)
  scene.background = new T.Color(FOG)
  scene.fog = new T.Fog(FOG, 55, 140)
  // Low warm late-afternoon sun plus a cool sky / warm earth bounce — enough ambient to read, not to wash out.
  const sky = new T.HemisphereLight(0xbdd3e6, 0x8a7a5c, 0.72),
    sun = new T.DirectionalLight(0xffe3b3, 2.6)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 120 })
  scene.add(sun, sky, sun.target)
  // Sea: deep desaturated teal with a slow scrolling procedural shimmer.
  const seaCanvas = document.createElement('canvas')
  seaCanvas.width = seaCanvas.height = 128
  const sg = seaCanvas.getContext('2d')
  sg.fillStyle = 'rgb(232,232,232)'
  sg.fillRect(0, 0, 128, 128)
  let sseed = 7
  const srnd = () => (sseed = (Math.imul(sseed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 70; i++) {
    const px = srnd() * 128,
      py = srnd() * 128,
      v = Math.round(206 + srnd() * 44)
    sg.fillStyle = `rgba(${v},${v},${v},0.5)`
    sg.beginPath()
    sg.ellipse(px, py, 8 + srnd() * 22, 1.2 + srnd() * 2.4, srnd() * 0.7 - 0.35, 0, 6.3)
    sg.fill()
  }
  const seaMap = new T.CanvasTexture(seaCanvas)
  seaMap.wrapS = seaMap.wrapT = T.RepeatWrapping
  seaMap.repeat.set(90, 90)
  seaMap.colorSpace = T.NoColorSpace
  const sea = new T.Mesh(
    new T.PlaneGeometry(N * 4, N * 4),
    new T.MeshStandardMaterial({ color: 0x2c6674, roughness: 0.58, metalness: 0.0, map: seaMap }),
  )
  sea.rotation.x = -Math.PI / 2
  sea.position.set(mid, 0, mid)
  sea.receiveShadow = true
  scene.add(sea)
  // Large soft cloud shadows drifting over the land (radial alpha so the edges feather out).
  const cloudCanvas = document.createElement('canvas')
  cloudCanvas.width = cloudCanvas.height = 64
  const cg = cloudCanvas.getContext('2d'),
    cgrad = cg.createRadialGradient(32, 32, 2, 32, 32, 32)
  cgrad.addColorStop(0, 'rgba(255,255,255,0.95)')
  cgrad.addColorStop(0.55, 'rgba(255,255,255,0.55)')
  cgrad.addColorStop(1, 'rgba(255,255,255,0)')
  cg.fillStyle = cgrad
  cg.fillRect(0, 0, 64, 64)
  const cloudTex = new T.CanvasTexture(cloudCanvas)
  cloudTex.colorSpace = T.NoColorSpace
  const clouds = new T.Group(),
    cloudMat = new T.MeshBasicMaterial({ color: 0x0f1822, transparent: true, opacity: 0.17, depthWrite: false, map: cloudTex })
  for (let i = 0; i < 6; i++) {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), cloudMat)
    m.rotation.x = -Math.PI / 2
    m.userData = { ox: ((i * 17.3) % 120) - 60, oz: ((i * 11.7) % 44) - 22, r: 9 + (i % 3) * 4.2, speed: 0.35 + (i % 4) * 0.14 }
    clouds.add(m)
  }
  scene.add(clouds)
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
    // Warm low sun from the south-west so buildings throw long soft shadows across town.
    sun.position.copy(focus).add(new T.Vector3(-30, 23, 14))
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
    clouds,
    renderer,
    get angle() {
      return angle
    },
  }
}
