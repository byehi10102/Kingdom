import { batch, cube, cone, stone, round, terrain, tileY, SUN_KEY, SKY_FILL, EXPOSURE } from './view.js'
import { X, Z, index, distance, neighbors } from './world.js'
import { all, revealMap } from './town.js'
import { book } from './catalog.js'
import { FLEET } from './game.js'

// Medieval palette taken from the reference screenshots (graded down in view.js into muted, deeper tones):
// cream-white limestone, royal-blue and terracotta roofs, warm half-timbered plaster, golden thatch and greens.
const cream = 0xf5e3b5,
  plaster = 0xf3e5c4,
  wall = 0xdad9d5,
  stoneL = 0xf2f1ed,
  stoneM = 0xbdbcb6,
  stoneD = 0x8e8c85,
  rock = 0xa5a39c,
  wood = 0x8a5a33,
  timber = 0x6f4728,
  timberD = 0x4c311b,
  oak = 0xc18d52,
  plank = 0xb28249,
  dark = 0x3b302a,
  red = 0xc83c2a,
  purple = 0x2f63c6,
  purpleD = 0x2750a4,
  purpleL = 0x4479d8,
  roofO = 0xd25e2a,
  roofOD = 0xb04c22,
  roofY = 0xe0af4c,
  roofYD = 0xbf903b,
  blueRoof = 0x2f63c6,
  blue = 0x2f63c6,
  teal = 0x2e8a80,
  gold = 0xf0b63c,
  white = 0xf6f0de,
  leaf = 0x5e9338,
  leafD = 0x2c5c33,
  leafM = 0x467636,
  hedge = 0x2f5c36,
  crop = 0xd2c24e,
  apple = 0xc9442e,
  waterB = 0x3f9ad8,
  waterL = 0x86c8ea,
  flag = 0xc83c2a
// Local [u, y, v, pw, ph, side] centres of window panes that light up at dusk (matches the house / manor /
// tavern / keep models). A pane with side = 1 sits on an x-facing wall and is turned 90° about y.
const houseWindows = (u, v, w, d, h) => {
  const n = Math.round(w * 2),
    list = []
  for (const j of [-1, 1]) {
    for (let i = 0; i < n; i++) list.push([u + ((i + 0.5) * w) / n - w / 2, h * 0.68, v + j * (d * 0.51 + 0.022)])
    // One small window on each gable-end side wall, filling the dark opening that house() frames there.
    list.push([u + j * (w * 0.51 + 0.016), h * 0.62, v, 0.085, 0.16, 1])
  }
  return list
}
export function windowPanes(b, tier = 0) {
  switch (b.type) {
    case 'hovel':
      // Front window beside the door, a back window and one on each side wall.
      return [
        [0.19, 0.4, 0.3, 0.13, 0.16],
        [-0.13, 0.4, -0.385, 0.13, 0.16],
        [-0.4, 0.42, -0.06, 0.15, 0.16, 1],
        [0.4, 0.42, -0.06, 0.15, 0.16, 1],
      ]
    case 'cottage':
      return houseWindows(0, 0, 0.86, 1.8, 1.04)
    case 'tavern':
      return houseWindows(0, 0, 0.86, 1.8, 1.06)
    case 'manor': {
      const list = []
      for (const j of [-1, 1]) for (const u of [-0.5, 0, 0.5]) list.push([u, 0.84, j * 0.865])
      list.push([0, 0.94, 0.91])
      for (const j of [-1, 1]) list.push([j * 0.88, 0.94, 0, 0.17, 0.18, 1])
      return list
    }
    case 'largetavern': {
      const list = []
      for (const j of [-1, 1]) for (const u of [-0.52, 0, 0.52]) list.push([u, 0.83, j * 0.895])
      list.push([0, 0.9, 0.925])
      return list
    }
    case 'keep': {
      // The Keep proper: twin arched hall windows, hall back and side windows, curtain-wall windows, the
      // outer slits of the four corner towers, upper windows above the front crests and rear tower windows.
      // The towers added by later castle halls (tier 2 and 3) carry their own lit slit windows.
      const list = [
        [-0.43, 1.08, 0.445, 0.14, 0.36],
        [0.43, 1.08, 0.445, 0.14, 0.36],
        [-0.3, 1.14, -0.828, 0.16, 0.3],
        [0.3, 1.14, -0.828, 0.16, 0.3],
        [-0.792, 1.36, -0.2, 0.24, 0.32, 1],
        [0.792, 1.36, -0.2, 0.24, 0.32, 1],
        [-0.62, 0.82, 1.345, 0.13, 0.2],
        [0.62, 0.82, 1.345, 0.13, 0.2],
        [1.352, 0.82, -0.38, 0.13, 0.2, 1],
        [1.352, 0.82, 0.38, 0.13, 0.2, 1],
        [-1.352, 0.82, -0.38, 0.13, 0.2, 1],
        [-1.352, 0.82, 0.38, 0.13, 0.2, 1],
        [1.48, 1.08, 1.08, 0.08, 0.28, 1],
        [-1.48, 1.08, 1.08, 0.08, 0.28, 1],
        [1.48, 0.98, -1.08, 0.08, 0.28, 1],
        [-1.48, 0.98, -1.08, 0.08, 0.28, 1],
        [-1.12, 1.42, 1.436, 0.08, 0.24],
        [1.12, 1.42, 1.436, 0.08, 0.24],
        [-1.12, 0.98, -1.436, 0.075, 0.28],
        [1.12, 0.98, -1.436, 0.075, 0.28],
      ]
      if (tier >= 2) list.push([1.088, 1.3, -0.5, 0.06, 0.3, 1])
      if (tier >= 3) list.push([-1.078, 1.4, -0.5, 0.06, 0.3, 1])
      return list
    }
    default:
      return null
  }
}
// World link bits (E=1, W=2, S=4, N=8) rotated into the model's local axes.
function localLinks(mask, rot) {
  if (!mask) return 0
  const r = ((rot % 4) + 4) % 4
  const E = mask & 1, W = mask & 2, S = mask & 4, N = mask & 8
  const pick = [
    [E, W, S, N],
    [N, S, E, W],
    [W, E, N, S],
    [S, N, W, E],
  ][r]
  return (pick[0] ? 1 : 0) | (pick[1] ? 2 : 0) | (pick[2] ? 4 : 0) | (pick[3] ? 8 : 0)
}
function model(add, b, H, foreign = false, stage = 1, tier = 0, links = 0) {
  const t = b.type,
    def = book[t],
    a = (b.rot * Math.PI) / 2,
    c = Math.cos(a),
    s = Math.sin(a)
  const x = X(b.i) + (b.w - 1) / 2,
    z = Z(b.i) + (b.h - 1) / 2
  const W = def?.w || 1,
    D = def?.d || 1
  const ops = []
  const part = (g, k, u, y, v, w, h, d = w, r = 0, roll = 0, pitch = 0) =>
    ops.push([g, k, u, y, v, w, h, d, r, roll, pitch])
  const box = (...args) => part(cube, ...args)
  const pole = (k, u, y, v, w, h) => part(round, k, u, y, v, w, h)
  function pennant(u, y, v, k = flag) {
    pole(wood, u, y + 0.35, v, 0.04, 0.8)
    part(stone, gold, u, y + 0.8, v, 0.09, 0.1)
    box(k, u + 0.2, y + 0.61, v, 0.4, 0.23, 0.038)
    box(gold, u + 0.09, y + 0.61, v, 0.045, 0.23, 0.045)
    box(k, u + 0.46, y + 0.67, v, 0.18, 0.1, 0.04)
    box(k, u + 0.46, y + 0.54, v, 0.18, 0.08, 0.04)
  }
  // Blue shield with a white crest, as hung on Keep, Outpost, Barracks and Town Square banners.
  function crest(u, y, v, sc = 1, k = blue) {
    box(k, u, y, v, 0.34 * sc, 0.42 * sc, 0.055)
    part(cone, k, u, y - 0.28 * sc, v, 0.25 * sc, 0.2 * sc, 0.25 * sc, 0, Math.PI)
    box(0xf3f1e6, u, y - 0.02 * sc, v + 0.03, 0.19 * sc, 0.065 * sc, 0.02)
    box(0xf3f1e6, u, y + 0.08 * sc, v + 0.03, 0.07 * sc, 0.2 * sc, 0.02)
    part(stone, 0xf3f1e6, u, y - 0.1 * sc, v + 0.03, 0.08 * sc, 0.1 * sc, 0.04)
    box(gold, u, y + 0.255 * sc, v, 0.09 * sc, 0.07 * sc, 0.06)
  }
  function fence(w, d, k = oak) {
    for (const j of [-1, 1]) {
      for (const f of [-1, 1]) box(timber, (j * w) / 2, 0.135, (f * d) / 2, 0.07, 0.32)
      for (const h of [0.09, 0.21]) {
        box(k, 0, h, (j * d) / 2, w, 0.05, 0.05)
        box(k, (j * w) / 2, h, 0, 0.05, 0.05, d)
      }
    }
  }
  // Mixed roof tones across town: each building picks one of a few close variants of its roof colour.
  const toneSeed = ((b.i * 2654435761) ^ (b.id * 40503) ^ (b.rot * 97)) >>> 0,
    tonePick = (list) => list[toneSeed % list.length]
  function roofTone(k) {
    // One in five terracotta roofs is glazed royal blue, as in the reference townscape.
    if (k === roofO || k === roofOD)
      return toneSeed % 5 === 0 ? tonePick([0x2f63c6, 0x3a70d6, 0x2a59b4, 0x3368cc]) : tonePick([0xd05c2c, 0xc4522a, 0xdb6a34, 0xb94a26])
    if (k === roofY || k === roofYD) return tonePick([0xe0af4c, 0xd4a244, 0xe8bb58, 0xc8963e])
    if (k === purple || k === purpleD || k === purpleL || k === blueRoof)
      return tonePick([0x2f63c6, 0x2a59b4, 0x3a70d6, 0x2750a4, 0x3368cc])
    return k
  }
  // Gable roof with ridge along x (slopes toward +-z). `gable` is the stepped infill colour at both ends.
  function roof(u, y, v, w, d, h, k, gable = cream) {
    k = roofTone(k)
    const angle = Math.atan2(h, d / 2),
      l = Math.hypot(d / 2, h)
    for (const j of [-1, 1]) {
      box(k, u, y + h * 0.5, v + j * d * 0.25, w, 0.075, l, 0, 0, j * angle)
      for (let i = 1; i < 4; i++)
        box(
          k + 0x090501,
          u,
          y + h * (i / 4) + 0.047,
          v + j * d * (1 - i / 4) * 0.5,
          w + 0.012,
          0.032,
          0.046,
          0,
          0,
          j * angle,
        )
    }
    box(gable === cream ? wood : k, u, y + h + 0.035, v, w + 0.025, 0.055, 0.067)
    for (let i = 0; i < 5; i++)
      box(gable, u, y + (h * (i + 0.5)) / 5, v, w - 0.13, h / 5, d * (1 - i / 5) * 0.78)
  }
  // Gable roof with ridge along z (slopes toward +-x), used for grand halls, cathedral naves and cross gables.
  function roofZ(u, y, v, w, d, h, k, gable = cream) {
    k = roofTone(k)
    const angle = Math.atan2(h, w / 2),
      l = Math.hypot(w / 2, h)
    for (const j of [-1, 1]) {
      box(k, u + j * w * 0.25, y + h * 0.5, v, l, 0.075, d, 0, 0, -j * angle)
      for (let i = 1; i < 4; i++)
        box(
          k + 0x090501,
          u + j * w * (1 - i / 4) * 0.25,
          y + h * (i / 4) + 0.047,
          v,
          0.046,
          0.032,
          d + 0.012,
          0,
          -j * angle,
        )
    }
    box(gable === cream ? wood : k, u, y + h + 0.035, v, 0.067, 0.055, d + 0.025)
    for (let i = 0; i < 5; i++)
      box(gable, u, y + (h * (i + 0.5)) / 5, v, w * (1 - i / 5) * 0.78, h / 5, d - 0.13)
  }
  // Hipped / pyramidal roof made from four sloped slabs.
  function hipRoof(u, y, v, w, d, h, k) {
    k = roofTone(k)
    const angZ = Math.atan2(h, d / 2),
      lenZ = Math.hypot(d / 2, h)
    const angX = Math.atan2(h, w / 2),
      lenX = Math.hypot(w / 2, h)
    for (const j of [-1, 1]) {
      box(k, u, y + h * 0.5, v + j * d * 0.25, w, 0.075, lenZ, 0, 0, j * angZ)
      box(k + 0x070401, u + j * w * 0.25, y + h * 0.5 - 0.02, v, lenX * 0.92, 0.075, Math.max(0.1, d * 0.58), 0, -j * angX)
    }
    for (const j of [-1, 1])
      for (let i = 1; i < 4; i++)
        box(
          k + 0x090501,
          u,
          y + h * (i / 4) + 0.043,
          v + j * d * (1 - i / 4) * 0.25,
          w * (1 - i / 4) * 0.82,
          0.03,
          0.05,
          0,
          0,
          j * angZ,
        )
    box(k + 0x0a0602, u, y + h - 0.015, v, Math.max(0.1, w * 0.2), 0.08, Math.max(0.1, d * 0.2))
  }
  // Striped market canopy: alternating k1/k2 stripes on a gable frame, with a scalloped valance at the front.
  function awning(u, y, v, w, d, h, k1, k2) {
    const angle = Math.atan2(h, d / 2),
      l = Math.hypot(d / 2, h)
    const n = Math.max(3, Math.round(w / 0.15))
    for (const j of [-1, 1])
      for (let i = 0; i < n; i++)
        box(i % 2 ? k2 : k1, u - w / 2 + (i + 0.5) * (w / n), y + h * 0.5, v + j * d * 0.25, w / n + 0.004, 0.06, l, 0, 0, j * angle)
    for (let i = 0; i < n; i++)
      box(i % 2 ? k2 : k1, u - w / 2 + (i + 0.5) * (w / n), y + h * 0.5 - 0.07, v + d * 0.5 + 0.02, w / n + 0.004, 0.17, 0.045)
    box(wood, u, y + h + 0.02, v, w + 0.03, 0.05, 0.055)
  }
  // Half-timbered house body with plaster infill, timber frame, glowing windows, a door at +z and a steep roof.
  function house(u, v, w, d, h, k, body = plaster) {
    box(rock, u, 0.085, v, w + 0.06, 0.17, d + 0.05)
    box(rock, u, 0.33, v, w + 0.02, 0.28, d + 0.01)
    box(body, u, h / 2 + 0.06, v, w, h - 0.08, d)
    for (const j of [-1, 1]) {
      box(timber, u + j * w * 0.46, h * 0.5 + 0.04, v, 0.065, h, d + 0.02)
      box(timber, u, h - 0.06, v + (j * d) / 2, w, 0.085, 0.055)
      box(timber, u, h * 0.36, v + (j * d) / 2, w, 0.05, 0.045)
      for (let n = 0; n < Math.round(w * 2); n++) {
        const pos = u + ((n + 0.5) * w) / Math.round(w * 2) - w / 2,
          wy = h * 0.68
        box(timber, pos, wy, v + j * d * 0.508, 0.19, 0.24, 0.035)
        box(dark, pos, wy, v + j * d * 0.51, 0.14, 0.18, 0.035)
        box(gold, pos, wy - 0.01, v + j * d * 0.54, 0.075, 0.08, 0.022)
      }
      box(timber, u + j * w * 0.505, h * 0.62, v, 0.05, 0.22, 0.02)
      box(dark, u + j * w * 0.51, h * 0.62, v, 0.024, 0.18, 0.14)
    }
    box(timberD, u, 0.19, v + d * 0.52, 0.26, 0.36, 0.045)
    box(oak, u, 0.18, v + d * 0.55, 0.17, 0.31, 0.03)
    box(rock, u, 0.055, v + d * 0.59, 0.32, 0.11, 0.15)
    // Steeper roof for a taller medieval silhouette, with a stone chimney on the ridge.
    const roofH = Math.min(0.7, d * 0.66),
      chH = roofH * 0.9 + 0.3
    box(rock, u + w * 0.19, h + roofH * 0.68, v, 0.13, chH, 0.13)
    box(stoneD, u + w * 0.19, h + roofH * 0.68 + chH / 2 + 0.02, v, 0.17, 0.055, 0.17)
    roof(u, h, v, w + 0.16, d + 0.17, roofH, foreign ? 0x7c456d : k, body)
  }
  // Blocky pale-stone tower with corner quoins, slit windows and a crenellated parapet; optional violet cone cap.
  function tower(u, v, w, h, cap = false, capK = purple) {
    box(rock, u, 0.11, v, w + 0.12, 0.22, w + 0.12)
    box(stoneM, u, 0.235, v, w + 0.04, 0.08, w + 0.04)
    box(wall, u, (h + 0.12) / 2, v, w, h - 0.12, w)
    for (const jx of [-1, 1])
      for (const jz of [-1, 1])
        for (let q = 0; q < 4; q++)
          box(
            q % 2 ? stoneL : stoneM,
            u + jx * (w / 2 - 0.04),
            0.35 + q * ((h - 0.46) / 4),
            v + jz * (w / 2 - 0.04),
            w * 0.21,
            (h - 0.5) / 4.5,
            w * 0.21,
          )
    box(dark, u, h * 0.62, v + w / 2 + 0.004, w * 0.13, h * 0.22, 0.03)
    box(dark, u, h * 0.62, v - w / 2 - 0.004, w * 0.13, h * 0.22, 0.03)
    box(dark, u + w / 2 + 0.004, h * 0.62, v, 0.03, h * 0.22, w * 0.13)
    box(dark, u - w / 2 - 0.004, h * 0.62, v, 0.03, h * 0.22, w * 0.13)
    box(stoneM, u, h + 0.05, v, w + 0.16, 0.14, w + 0.16)
    box(wall, u, h + 0.16, v, w + 0.2, 0.1, w + 0.2)
    const e = (w + 0.2) / 2 - 0.09,
      f = Math.max(0.13, w * 0.22),
      mw = Math.max(0.15, w * 0.2)
    for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, u + jx * e, h + 0.31, v + jz * e, mw, 0.2, mw)
    for (const q of [-1, 1]) {
      box(stoneL, u + q * f, h + 0.31, v + e, mw, 0.2, 0.15)
      box(stoneL, u + q * f, h + 0.31, v - e, mw, 0.2, 0.15)
      box(stoneL, u + e, h + 0.31, v + q * f, 0.15, 0.2, mw)
      box(stoneL, u - e, h + 0.31, v + q * f, 0.15, 0.2, mw)
    }
    box(stoneD, u, h + 0.18, v, Math.max(0.1, w - 0.14), 0.04, Math.max(0.1, w - 0.14))
    if (cap) {
      part(cone, capK, u, h + 0.68, v, w * 1.14, 1.08, w * 1.14)
      part(stone, gold, u, h + 1.25, v, 0.085, 0.13, 0.085)
    }
  }
  function treeAt(u, v, h = 1, k = leaf, conifer = false) {
    pole(wood, u, 0.24 * h, v, 0.08 * h, 0.48 * h)
    if (conifer) {
      for (let n = 0; n < 3; n++) part(cone, k + n * 0x070701, u, (0.54 + n * 0.24) * h, v, (0.62 - n * 0.12) * h, 0.55 * h)
    } else {
      part(stone, k, u, 0.68 * h, v, 0.66 * h, 0.72 * h)
      part(stone, 0x9bc748, u - 0.17 * h, 0.8 * h, v + 0.1 * h, 0.42 * h, 0.44 * h)
    }
  }
  function water(u, v, w, d, y = 0.22, k = 0x40bfd3) {
    box(rock, u, y - 0.045, v, w + 0.08, 0.09, d + 0.08)
    box(k, u, y, v, w, 0.035, d)
    box(0xa4edf0, u - w * 0.2, y + 0.03, v - d * 0.18, w * 0.34, 0.012, 0.055)
  }
  // Pale-stone statue plinth with corner blocks.
  function plinth(u, v, w, d, h = 0.3) {
    box(stoneM, u, 0.07, v, w, 0.14, d)
    box(stoneL, u, 0.14 + (h - 0.14) / 2, v, w - 0.16, h - 0.14, d - 0.16)
    for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, u + jx * (w / 2 - 0.09), 0.2, v + jz * (d / 2 - 0.09), 0.18, h * 0.62, 0.18)
  }
  // Pale stone statue sculpts for the Parks & Statues DLC (and the Keep statues).
  function statueAt(u, v, kind, sc = 1, baseY = 0.26) {
    const mk = 0xd6dad4,
      hi = 0xe7eae4,
      sh = 0xb3bab4,
      by = baseY
    if (kind === 'lion') {
      // Reclining lion: long body, raised head with heavy mane, front paws, curling tail.
      part(stone, mk, u, by + 0.3 * sc, v + 0.06 * sc, 0.78 * sc, 0.52 * sc, 0.44 * sc)
      part(stone, sh, u + 0.34 * sc, by + 0.27 * sc, v + 0.08 * sc, 0.46 * sc, 0.46 * sc, 0.4 * sc)
      part(stone, hi, u - 0.3 * sc, by + 0.52 * sc, v + 0.02 * sc, 0.62 * sc, 0.62 * sc, 0.58 * sc)
      part(stone, mk, u - 0.44 * sc, by + 0.56 * sc, v + 0.16 * sc, 0.38 * sc, 0.4 * sc, 0.36 * sc)
      box(sh, u - 0.54 * sc, by + 0.46 * sc, v + 0.3 * sc, 0.2 * sc, 0.16 * sc, 0.14 * sc)
      for (const j of [-1, 1]) box(hi, u - 0.3 * sc + j * 0.16 * sc, by + 0.11 * sc, v + 0.36 * sc, 0.16 * sc, 0.13 * sc, 0.34 * sc)
      box(mk, u + 0.58 * sc, by + 0.24 * sc, v + 0.16 * sc, 0.32 * sc, 0.13 * sc, 0.15 * sc)
      part(stone, sh, u + 0.72 * sc, by + 0.32 * sc, v + 0.18 * sc, 0.16 * sc, 0.26 * sc, 0.16 * sc)
    } else if (kind === 'mountedknight') {
      // Horse with rider holding a raised sword.
      part(stone, mk, u, by + 0.46 * sc, v, 0.8 * sc, 0.42 * sc, 0.34 * sc)
      for (const [du, dv] of [[-0.28, -0.11], [0.26, -0.11], [-0.28, 0.11], [0.26, 0.11]])
        box(sh, u + du * sc, by + 0.23 * sc, v + dv * sc, 0.13 * sc, 0.42 * sc, 0.12 * sc)
      box(mk, u - 0.4 * sc, by + 0.66 * sc, v, 0.2 * sc, 0.42 * sc, 0.2 * sc)
      part(stone, mk, u - 0.52 * sc, by + 0.88 * sc, v, 0.34 * sc, 0.24 * sc, 0.22 * sc)
      box(sh, u - 0.66 * sc, by + 0.82 * sc, v, 0.14 * sc, 0.14 * sc, 0.15 * sc)
      box(sh, u + 0.42 * sc, by + 0.5 * sc, v, 0.12 * sc, 0.42 * sc, 0.1 * sc)
      part(stone, hi, u - 0.02 * sc, by + 0.9 * sc, v, 0.3 * sc, 0.44 * sc, 0.3 * sc)
      box(hi, u - 0.02 * sc, by + 1.2 * sc, v, 0.22 * sc, 0.24 * sc, 0.24 * sc)
      box(sh, u - 0.02 * sc, by + 1.24 * sc, v, 0.26 * sc, 0.06 * sc, 0.26 * sc)
      box(hi, u - 0.2 * sc, by + 1.14 * sc, v, 0.08 * sc, 0.5 * sc, 0.08 * sc, 0, -0.35)
    } else if (kind === 'princess') {
      // Long-gowned princess with a small crown and clasped hands.
      part(cone, mk, u, by + 0.38 * sc, v, 0.56 * sc, 0.78 * sc, 0.56 * sc)
      box(sh, u, by + 0.16 * sc, v, 0.42 * sc, 0.12 * sc, 0.42 * sc)
      box(hi, u, by + 0.68 * sc, v, 0.28 * sc, 0.4 * sc, 0.24 * sc)
      box(mk, u, by + 0.74 * sc, v + 0.13 * sc, 0.3 * sc, 0.12 * sc, 0.08 * sc)
      part(stone, hi, u, by + 1.0 * sc, v, 0.24 * sc, 0.26 * sc, 0.24 * sc)
      part(stone, mk, u, by + 1.14 * sc, v - 0.02 * sc, 0.22 * sc, 0.26 * sc, 0.14 * sc)
      box(gold - 0x222222, u, by + 1.2 * sc, v, 0.2 * sc, 0.1 * sc, 0.2 * sc)
      for (const j of [-1, 1]) part(cone, gold - 0x222222, u + j * 0.07 * sc, by + 1.29 * sc, v, 0.06 * sc, 0.12 * sc, 0.06 * sc)
    } else if (kind === 'gargoyle') {
      // Crouching winged gargoyle with spread wings and claws.
      part(stone, mk, u, by + 0.34 * sc, v, 0.48 * sc, 0.5 * sc, 0.44 * sc)
      part(stone, hi, u, by + 0.58 * sc, v + 0.1 * sc, 0.36 * sc, 0.34 * sc, 0.36 * sc)
      box(sh, u, by + 0.52 * sc, v + 0.27 * sc, 0.16 * sc, 0.12 * sc, 0.12 * sc)
      for (const j of [-1, 1]) {
        part(cone, sh, u + j * 0.26 * sc, by + 0.74 * sc, v + 0.02 * sc, 0.1 * sc, 0.2 * sc, 0.1 * sc, 0, j * 0.3)
        part(cone, mk, u + j * 0.42 * sc, by + 0.62 * sc, v - 0.02 * sc, 0.58 * sc, 0.86 * sc, 0.14 * sc, 0, j * 0.95)
        part(cone, sh, u + j * 0.55 * sc, by + 0.4 * sc, v - 0.02 * sc, 0.42 * sc, 0.68 * sc, 0.12 * sc, 0, j * 1.15)
        box(hi, u + j * 0.14 * sc, by + 0.1 * sc, v + 0.24 * sc, 0.13 * sc, 0.14 * sc, 0.24 * sc)
      }
    } else if (kind === 'gnome') {
      // Pointed-hat gnome statue (pale stone like the guide photo).
      part(cone, hi, u, by + 0.44 * sc, v - 0.02 * sc, 0.56 * sc, 0.74 * sc, 0.56 * sc)
      part(stone, sh, u, by + 0.2 * sc, v + 0.1 * sc, 0.36 * sc, 0.24 * sc, 0.34 * sc)
      box(mk, u, by + 0.46 * sc, v + 0.23 * sc, 0.16 * sc, 0.2 * sc, 0.12 * sc)
      box(hi, u, by + 0.62 * sc, v + 0.19 * sc, 0.3 * sc, 0.18 * sc, 0.16 * sc)
      part(cone, mk, u, by + 0.94 * sc, v, 0.42 * sc, 0.56 * sc, 0.42 * sc)
    } else if (kind === 'fishstatue') {
      // Leaping fish arching over its tail.
      part(stone, mk, u - 0.04 * sc, by + 0.42 * sc, v, 0.9 * sc, 0.4 * sc, 0.3 * sc, 0, 0.4)
      part(cone, mk, u - 0.4 * sc, by + 0.56 * sc, v, 0.34 * sc, 0.42 * sc, 0.16 * sc, 0, -1.05)
      part(cone, sh, u + 0.42 * sc, by + 0.34 * sc, v, 0.24 * sc, 0.32 * sc, 0.14 * sc, 0, 1.2)
      part(cone, hi, u + 0.02 * sc, by + 0.66 * sc, v, 0.26 * sc, 0.32 * sc, 0.1 * sc)
      box(sh, u + 0.3 * sc, by + 0.42 * sc, v + 0.13 * sc, 0.06 * sc, 0.06 * sc, 0.04 * sc)
    } else if (kind === 'obelisk') {
      box(stoneM, u, by + 0.16 * sc, v, 0.5 * sc, 0.3 * sc, 0.5 * sc)
      box(stoneL, u, by + 0.38 * sc, v, 0.38 * sc, 0.18 * sc, 0.38 * sc)
      const tall = 1.35 * sc,
        bw = 0.3 * sc
      box(hi, u, by + 0.46 * sc + tall * 0.3, v, bw, tall * 0.6, bw)
      // tapered top from stacked shrinking boxes
      for (let n = 0; n < 4; n++)
        box(hi, u, by + 0.46 * sc + tall * (0.62 + n * 0.1), v, bw * (1 - (n + 1) * 0.2), tall * 0.11, bw * (1 - (n + 1) * 0.2))
      box(gold, u, by + 0.46 * sc + tall * 0.68, v + bw * 0.5 + 0.002, 0.05 * sc, tall * 0.22, 0.02)
    } else if (kind === 'monolith') {
      box(stoneL, u, by + 0.12 * sc, v, 0.86 * sc, 0.24 * sc, 0.84 * sc)
      box(stoneM, u, by + 0.22 * sc, v, 0.98 * sc, 0.14 * sc, 0.94 * sc)
      box(0xd9d3c0, u, by + 0.86 * sc, v - 0.02 * sc, 0.56 * sc, 1.2 * sc, 0.42 * sc, 0, 0, 0.1)
      box(0xc4bea9, u + 0.12 * sc, by + 0.9 * sc, v + 0.2 * sc, 0.3 * sc, 0.9 * sc, 0.08 * sc, 0, 0, 0.1)
    } else {
      // Armoured knight (standing knight / Valkyrie base figure): helmet, breastplate, legs, sword held point-down.
      box(sh, u - 0.09 * sc, by + 0.2 * sc, v, 0.13 * sc, 0.4 * sc, 0.15 * sc)
      box(sh, u + 0.09 * sc, by + 0.2 * sc, v, 0.13 * sc, 0.4 * sc, 0.15 * sc)
      box(mk, u, by + 0.54 * sc, v, 0.36 * sc, 0.42 * sc, 0.26 * sc)
      box(hi, u - 0.24 * sc, by + 0.58 * sc, v, 0.14 * sc, 0.38 * sc, 0.18 * sc)
      box(hi, u + 0.24 * sc, by + 0.58 * sc, v, 0.14 * sc, 0.38 * sc, 0.18 * sc)
      part(stone, hi, u, by + 0.9 * sc, v, 0.28 * sc, 0.32 * sc, 0.28 * sc)
      box(sh, u, by + 0.92 * sc, v + 0.14 * sc, 0.1 * sc, 0.16 * sc, 0.06 * sc)
      box(hi, u, by + 0.6 * sc, v + 0.18 * sc, 0.07 * sc, 0.68 * sc, 0.05 * sc)
      box(mk, u, by + 0.95 * sc, v + 0.18 * sc, 0.32 * sc, 0.08 * sc, 0.08 * sc)
      if (['standingknight', 'valkyrie'].includes(kind)) {
        box(hi, u + 0.16 * sc, by + 1.16 * sc, v + 0.08 * sc, 0.16 * sc, 0.5 * sc, 0.1 * sc, 0, 0.35)
        box(hi, u - 0.16 * sc, by + 1.16 * sc, v + 0.08 * sc, 0.16 * sc, 0.5 * sc, 0.1 * sc, 0, -0.35)
      }
      if (kind === 'valkyrie') {
        for (const j of [-1, 1]) {
          part(cone, hi, u + j * 0.42 * sc, by + 0.94 * sc, v - 0.12 * sc, 0.52 * sc, 0.94 * sc, 0.16 * sc, 0, j * 0.85)
          part(cone, mk, u + j * 0.6 * sc, by + 0.66 * sc, v - 0.12 * sc, 0.36 * sc, 0.56 * sc, 0.12 * sc, 0, j * 1.1)
        }
        pole(sh, u + 0.34 * sc, by + 0.9 * sc, v + 0.1 * sc, 0.06 * sc, 1.7 * sc)
        part(stone, gold - 0x333333, u + 0.34 * sc, by + 1.74 * sc, v + 0.1 * sc, 0.16 * sc, 0.22 * sc, 0.08 * sc)
      }
    }
  }
  // Dark-green park plinth (used by every Parks & Statues DLC piece) with a low corner hedge.
  function lawn(w, d) {
    box(0x2c6b36, 0, 0.045, 0, w - 0.06, 0.09, d - 0.06)
    box(0x3a7f40, 0, 0.078, 0, w - 0.24, 0.03, d - 0.24)
  }
  function hedgeAt(u, v, w = 0.25, d = 0.25, h = 0.27) {
    box(hedge, u, 0.09 + h / 2, v, w, h, d)
    box(0x2f7a3e, u - w * 0.07, 0.1 + h * 0.8, v - d * 0.06, w * 0.62, 0.09, d * 0.6)
  }
  function cornerHedges(w, d, inset = 0.28) {
    for (const jx of [-1, 1]) for (const jz of [-1, 1]) hedgeAt(jx * (w / 2 - inset), jz * (d / 2 - inset))
  }
  function flowerBed(u, v, w, d, cols = [0xe7544f, 0xf1c44d, 0xf2eee0, 0xe58abc]) {
    box(0x4d3a27, u, 0.075, v, w, 0.05, d)
    const nx = Math.max(2, Math.round(w / 0.16)),
      nz = Math.max(2, Math.round(d / 0.16))
    for (let ix = 0; ix < nx; ix++)
      for (let iz = 0; iz < nz; iz++)
        if ((ix + iz) % 2 === 0 || nx * nz < 6)
          part(
            stone,
            cols[(ix * 3 + iz * 5) % cols.length],
            u - w / 2 + (ix + 0.5) * (w / nx),
            0.15 + ((ix + iz) % 2) * 0.02,
            v - d / 2 + (iz + 0.5) * (d / nz),
            Math.min(0.13, (w / nx) * 0.8),
            Math.min(0.14, (d / nz) * 0.8),
          )
  }
  if (b.level > 1 && ['keep', 'tower', 'wall'].includes(t)) {
    box(gold, 0, 0.05, 0, W - 0.02, 0.1, D - 0.02)
  }
  // Yard clutter used around finished buildings: barrels, crates, hay bales, log piles, fences, carts and stalls.
  const loc = (u0, v0, lx, lz, r) => [u0 + lx * Math.cos(r) + lz * Math.sin(r), v0 - lx * Math.sin(r) + lz * Math.cos(r)]
  const propBarrel = (u, v, k = 0x6b4a30) => {
    pole(k, u, 0.17, v, 0.21, 0.3)
    box(0x3d332e, u, 0.1, v, 0.23, 0.04, 0.23)
    box(0x3d332e, u, 0.245, v, 0.22, 0.04, 0.22)
    box(0x7d5c3c, u, 0.32, v, 0.18, 0.025, 0.18)
  }
  const propCrate = (u, v, s = 0.24, r = 0.16) => {
    box(0xa87c4e, u, 0.06 + s / 2, v, s, s, s, r)
    box(0x7a583a, u, 0.06 + s - 0.012, v, s + 0.03, 0.04, s + 0.03, r)
    box(0x5f3d26, u, 0.06 + s / 2, v, s + 0.02, 0.04, s + 0.02, r)
  }
  const propHay = (u, v, r = 0.1) => {
    box(0xb8933f, u, 0.15, v, 0.36, 0.2, 0.24, r)
    box(0x9c7c33, u, 0.26, v, 0.37, 0.035, 0.22, r)
    box(0x5f3d26, u, 0.16, v, 0.055, 0.22, 0.26, r)
  }
  const propLogs = (u, v) => {
    for (let i = 0; i < 3; i++)
      part(round, i % 2 ? 0x7a583a : 0x8c6844, u, 0.09 + (i === 2 ? 0.13 : 0), v + (i === 2 ? 0 : (i - 1) * 0.13), 0.09, 0.44, 0.09, 0.35, Math.PI / 2)
  }
  const propFence = (u, v, len = 0.7, r = 0) => {
    for (const q of [-0.5, 0, 0.5]) {
      const [fx, fz] = loc(u, v, q * len, 0, r)
      box(0x5f3d26, fx, 0.2, fz, 0.055, 0.36, 0.055, r)
    }
    for (const y of [0.15, 0.29]) box(0x7a583a, u, y, v, len, 0.045, 0.04, r)
  }
  const propCart = (u, v, r = 0.2) => {
    const [hx, hz] = loc(u, v, 0.27, 0, r)
    box(0x7a583a, u, 0.25, v, 0.46, 0.08, 0.27, r)
    box(0x5f3d26, u, 0.33, v, 0.46, 0.09, 0.045, r)
    box(0x9a7346, hx, 0.3, hz, 0.12, 0.055, 0.055, r + Math.PI / 2)
    for (const jx of [-1, 1])
      for (const jz of [-1, 1]) {
        const [wx, wz] = loc(u, v, jx * 0.13, jz * 0.17, r)
        part(round, 0x4a3a30, wx, 0.16, wz, 0.28, 0.05, 0.28, r, 0, Math.PI / 2)
      }
  }
  // Market stall: four posts, a plank counter with wares and a striped cloth awning.
  const propStall = (u, v, k1 = 0xa85a34, k2 = 0xe6d7b8) => {
    for (const jx of [-1, 1]) for (const jz of [-1, 1]) pole(0x5f3d26, u + jx * 0.38, 0.42, v + jz * 0.3, 0.055, 0.84)
    box(0x7a583a, u, 0.34, v + 0.2, 0.72, 0.28, 0.16)
    box(0xa87c4e, u, 0.5, v + 0.2, 0.78, 0.04, 0.2)
    for (let n = 0; n < 3; n++)
      part(stone, [0xb98a4e, 0xa85a34, 0x8f9a55][n], u - 0.24 + n * 0.24, 0.57, v + 0.2, 0.1, 0.09, 0.1)
    awning(u, 0.84, v, 0.84, 0.72, 0.26, k1, k2)
  }
  switch (t) {

    case 'cut':
      // A little felling axe planted above the crown marks the tree as marked for chopping.
      box(0x8a5a34, 0, 2.12, 0, 0.1, 1.18, 0.1, 0, -0.1)
      box(0x6b4426, 0.02, 1.72, 0, 0.13, 0.16, 0.13)
      box(0xb9c2c8, 0.17, 2.58, 0, 0.36, 0.22, 0.12, 0, -0.1)
      box(0xe9eef1, 0.35, 2.6, 0, 0.13, 0.3, 0.1, 0, -0.1)
      box(0x4c5258, 0, 2.54, 0, 0.13, 0.17, 0.15, 0, -0.1)
      break
    case 'road': {
      if (stage < 1) {
        // Road under construction: graded dirt bed, pale surfacing laid from the near edge, survey marks, stakes and planks.
        const laid = Math.max(0.08, Math.min(1, stage))
        box(0x9b8d70, 0, 0.018, 0, 0.98, 0.036, 0.98)
        box(0xead9a4, 0, 0.045, 0.5 - laid * 0.48, 0.86, 0.035, laid * 0.94)
        box(0xf5e9bd, 0, 0.066, 0.5 - laid * 0.48, 0.62, 0.022, laid * 0.74)
        for (let n = 0; n < 3; n++) {
          const zv = -0.46 + laid * 0.94 + 0.09 + n * 0.16
          if (zv < 0.4) for (const j of [-1, 1]) box(0xf6edcf, j * 0.43, 0.03, zv, 0.07, 0.012, 0.09)
        }
        for (const j of [-1, 1]) {
          part(round, wood, j * 0.4, 0.1, 0.38, 0.07, 0.3, 0.07)
          box(0xa97845, j * 0.4, 0.1, 0.24, 0.07, 0.07, 0.26)
        }
        for (let n = 0; n < 3; n++) box(n % 2 ? 0xc8a66f : 0xe6d29a, -0.27 + n * 0.05, 0.07 + n * 0.035, -0.32, 0.4, 0.04, 0.12, 0.22)
        box(0x6d5b43, 0.28, 0.06, -0.32, 0.26, 0.05, 0.22)
      } else {
        // Packed pale track with irregular lighter centre and small log rails at the edges, like the guide photo.
        box(0xe2cf96, 0, 0.02, 0, 0.98, 0.04, 0.98)
        box(0xeddca8, 0, 0.043, 0, 0.84, 0.022, 0.84)
        box(0xf6ecc2, -0.06, 0.058, 0.05, 0.5, 0.018, 0.56, 0.35 + b.i * 0.7)
        box(0xd9c188, 0.2, 0.055, -0.2, 0.22, 0.018, 0.26, 0.9 + b.i)
        for (const j of [-1, 1]) {
          part(round, wood, j * 0.26 - 0.02, 0.075, j * 0.39, 0.075, 0.38, 0.075, 0, Math.PI / 2)
          box(0x5d3d28, j * 0.26 - 0.2, 0.11, j * 0.39, 0.06, 0.08, 0.09)
          box(0x5d3d28, j * 0.26 + 0.16, 0.11, j * 0.39, 0.06, 0.08, 0.09)
        }
        // Auto-connecting track: pale arms run to each linked neighbour so roads join roads, gates and buildings.
        const L = localLinks(links, b.rot)
        if (L & 1) box(0xeddca8, 0.27, 0.088, 0, 0.46, 0.026, 0.6)
        if (L & 2) box(0xeddca8, -0.27, 0.088, 0, 0.46, 0.026, 0.6)
        if (L & 4) box(0xeddca8, 0, 0.088, 0.27, 0.6, 0.026, 0.46)
        if (L & 8) box(0xeddca8, 0, 0.088, -0.27, 0.6, 0.026, 0.46)
        if (L) box(0xf6ecc2, 0, 0.104, 0, 0.42, 0.018, 0.42, 0.35 + b.i * 0.7)
      }
      break
    }
    case 'stoneroad': {
      // Pale white slabs in two rows with dark slate kerbs and joints, matching the guide's Stone Road.
      const kerb = 0x676d76,
        kerbL = 0x878d95,
        slabA = 0xe4e7e3,
        slabB = 0xcdd3d2,
        slabC = 0xb9c0c1
      if (stage < 1) {
        const laid = Math.max(0.08, Math.min(1, stage))
        box(0x8a7c62, 0, 0.018, 0, 0.98, 0.036, 0.98)
        box(kerb, 0, 0.05, 0.5 - laid * 0.48, 0.94, 0.06, laid * 0.94)
        box(slabA, 0, 0.06, 0.5 - laid * 0.48, 0.62, 0.06, laid * 0.94)
        for (let n = 0; n < 6; n++) {
          const p = -0.42 + n * 0.165
          if (p < -0.46 + laid * 0.94)
            box(n % 2 ? slabB : slabA, (n % 3 - 1) * 0.2, 0.1, p, 0.24, 0.02, 0.115)
        }
        for (let n = 0; n < 3; n++) {
          const zv = -0.46 + laid * 0.94 + 0.09 + n * 0.16
          if (zv < 0.4) for (const j of [-1, 1]) box(0xf6edcf, j * 0.43, 0.03, zv, 0.07, 0.012, 0.09)
        }
        for (const j of [-1, 1]) box(0xf3e9c8, j * 0.4, 0.12, 0.4, 0.05, 0.2, 0.05)
        for (let n = 0; n < 4; n++)
          part(stone, n % 2 ? slabC : 0x9a9c9a, -0.24 + (n % 2) * 0.24, 0.12 + Math.floor(n / 2) * 0.14, -0.3, 0.24, 0.2, 0.22)
      } else {
        box(kerb, 0, 0.026, 0, 1, 0.05, 1)
        for (const j of [-1, 1]) {
          box(kerb, j * 0.43, 0.07, 0, 0.14, 0.07, 1)
          box(kerbL, j * 0.43, 0.108, 0, 0.1, 0.02, 0.28, 0, 0, 0)
          box(kerbL, j * 0.43, 0.108, 0.36, 0.1, 0.02, 0.22)
        }
        for (let r = 0; r < 4; r++)
          for (const cx of [-1, 1]) {
            const off = r % 2 ? 0.035 : -0.035
            box([slabA, slabB, slabC, slabA][r], cx * 0.19 + off, 0.072, -0.375 + r * 0.25, 0.28, 0.062, 0.225)
          }
        // Auto-connecting paved arms toward linked neighbours.
        const L = localLinks(links, b.rot)
        if (L & 1) box(slabA, 0.27, 0.118, 0, 0.44, 0.03, 0.52)
        if (L & 2) box(slabA, -0.27, 0.118, 0, 0.44, 0.03, 0.52)
        if (L & 4) box(slabB, 0, 0.118, 0.27, 0.52, 0.03, 0.44)
        if (L & 8) box(slabB, 0, 0.118, -0.27, 0.52, 0.03, 0.44)
      }
      break
    }
    case 'bridge':
      // Chunky wooden bridge: deck planks with a gentle camber, posts and heavy side rails.
      box(0x6b4326, 0, 0.05, 0, 0.94, 0.1, 0.98)
      for (let n = 0; n < 5; n++)
        box(n % 2 ? 0xa56c3d : 0x8f5a31, 0, 0.135 + Math.sin((n / 4) * Math.PI) * 0.035, -0.39 + n * 0.195, 0.94, 0.075, 0.185)
      for (const j of [-1, 1]) {
        for (const v of [-0.42, 0.42]) pole(timber, j * 0.42, 0.32, v, 0.105, 0.54)
        box(oak, j * 0.42, 0.52, 0, 0.09, 0.09, 0.94)
        box(timberD, j * 0.42, 0.27, 0, 0.065, 0.065, 0.86)
      }
      break
    case 'keep': {
      // Pale grey square Keep: crenellated curtain walls, corner towers, purple-roofed central hall and blue crest shields.
      box(rock, 0, 0.11, 0, 2.96, 0.22, 2.96)
      box(stoneM, 0, 0.255, 0, 2.82, 0.12, 2.82)
      for (const j of [-1, 1]) {
        box(wall, j * 1.17, 0.72, 0.12, 0.34, 0.95, 2.0)
        box(stoneM, j * 1.17, 1.19, 0.12, 0.4, 0.1, 2.04)
        for (let n = -2; n <= 2; n++) box(stoneL, j * 1.17, 1.28, 0.12 + n * 0.4, 0.38, 0.2, 0.22)
        for (const f of [1.16, -1.12]) {
          box(wall, j * 0.8, 0.72, f, 0.82, 0.95, 0.34)
          box(stoneM, j * 0.8, 1.19, f, 0.86, 0.1, 0.38)
          for (let n = -1; n <= 1; n++) box(stoneL, j * 0.8 + n * 0.26, 1.28, f, 0.2, 0.2, 0.38)
        }
      }
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) tower(jx * 1.12, jz * 1.08, 0.68, jz > 0 ? 1.74 : 1.58)
      for (const j of [-1, 1]) crest(j * 1.12, 1.08, 1.44, 1.25)
      // central hall
      box(stoneL, 0, 1.04, -0.2, 1.55, 1.35, 1.22)
      for (const j of [-1, 1]) box(stoneM, j * 0.69, 1.02, 0.24, 0.12, 1.36, 0.12)
      roof(0, 1.7, -0.2, 1.78, 1.4, 0.82, purple, wall)
      box(dark, 0, 0.82, 0.425, 0.44, 0.72, 0.06)
      box(oak, 0, 0.8, 0.45, 0.34, 0.66, 0.035)
      box(stoneL, 0, 1.2, 0.42, 0.66, 0.12, 0.1)
      // twin arched hall windows
      for (const j of [-1, 1]) {
        box(dark, j * 0.43, 1.08, 0.425, 0.18, 0.42, 0.035)
        box(oak, j * 0.43, 1.09, 0.44, 0.14, 0.38, 0.025)
      }
      // Hall back and side windows, curtain-wall windows and the upper front-tower windows; their panes
      // light up at dusk and through the night (see windowPanes).
      for (const j of [-1, 1]) {
        box(dark, j * 0.3, 1.14, -0.816, 0.2, 0.34, 0.03)
        box(dark, j * 0.778, 1.36, -0.2, 0.03, 0.36, 0.28)
        box(dark, j * 0.62, 0.82, 1.332, 0.15, 0.24, 0.03)
        box(dark, j * 1.12, 1.42, 1.424, 0.085, 0.28, 0.03)
      }
      for (const j of [-1, 1]) for (const v of [-0.38, 0.38]) box(dark, j * 1.342, 0.82, v, 0.03, 0.24, 0.15)
      // front gate and steps
      box(stoneM, 0, 0.95, 1.16, 0.46, 0.2, 0.38)
      box(dark, 0, 0.62, 1.22, 0.46, 0.86, 0.08)
      box(oak, 0, 0.6, 1.25, 0.38, 0.78, 0.035)
      for (let n = -3; n <= 3; n++) box(timberD, n * 0.052, 0.6, 1.28, 0.03, 0.78, 0.03)
      for (let n = 0; n < 3; n++) box(n % 2 ? stoneL : stoneM, 0, 0.06 + (2 - n) * 0.09, 1.32 + n * 0.085, 0.68, 0.1, 0.1)
      pennant(0, 2.62, -0.2, blue)
      // Banner poles on the front corner towers until the Keep grows slate caps.
      if (tier === 0) for (const j of [-1, 1]) pennant(j * 1.12, 2.04, 1.08, blue)
      // Each completed castle hall/treasury grows the Keep: purple caps, extra turrets and gold finials.
      if (tier >= 1) {
        for (const j of [-1, 1]) {
          part(cone, purple, j * 1.12, 2.22, 1.08, 0.82, 1.0, 0.82)
          part(stone, gold, j * 1.12, 2.78, 1.08, 0.085, 0.12, 0.085)
        }
        crest(0, 1.28, 1.44, 1.0)
      }
      if (tier >= 2) {
        for (const j of [-1, 1]) {
          part(cone, purple, j * 1.12, 2.1, -1.08, 0.78, 0.95, 0.78)
          part(stone, gold, j * 1.12, 2.64, -1.08, 0.085, 0.12, 0.085)
        }
        tower(0.84, -0.5, 0.48, 2.1, true)
        pennant(0.84, 3.24, -0.5, blue)
      }
      if (tier >= 3) {
        tower(-0.84, -0.5, 0.46, 2.26, true)
        tower(0, -0.34, 0.88, 2.76, true)
        pennant(0, 4.12, -0.34, blue)
        box(gold, 0, 1.06, 1.41, 0.8, 0.14, 0.08)
        for (const j of [-1, 1]) part(cone, gold, j * 1.3, 1.58, 1.16, 0.14, 0.24, 0.14)
      }
      break
    }
    case 'woodwall':
      // Chunky palisade block of vertical brown logs with a crenellated flat top.
      box(0x4c3025, 0, 0.05, 0, 0.96, 0.1, 0.96)
      box(0x6b3f28, 0, 0.52, 0, 0.8, 0.94, 0.8)
      box(0x8f5731, 0, 1.03, 0, 0.84, 0.09, 0.84)
      for (let n = -2; n <= 2; n++) {
        const u = n * 0.2,
          tall = n % 2 === 0,
          cy = tall ? 0.62 : 0.55,
          ch = tall ? 1.14 : 0.98
        for (const j of [-1, 1]) {
          part(round, (n + 2) % 2 ? 0x8f5731 : 0xa66d3d, u, cy, j * 0.43, 0.19, ch, 0.19)
          part(round, (n + 2) % 2 ? 0xa66d3d : 0x8f5731, j * 0.43, cy, u, 0.19, ch, 0.19)
        }
      }
      for (const y of [0.34, 0.82]) {
        box(0x50352b, 0, y, 0.445, 0.9, 0.08, 0.035)
        box(0x50352b, 0, y, -0.445, 0.9, 0.08, 0.035)
        box(0x50352b, 0.445, y, 0, 0.035, 0.08, 0.9)
        box(0x50352b, -0.445, y, 0, 0.035, 0.08, 0.9)
      }
      break
    case 'woodgate': {
      // Heavy timber gatehouse: palisade walls along the passage, chunky log piers, overhead deck and a barred oak gate.
      box(0x4c3025, 0, 0.05, 0, 0.94, 0.1, 2.94)
      for (const j of [-1, 1]) {
        box(0x6b3f28, j * 0.3, 0.62, -0.75, 0.22, 1.1, 1.4)
        for (let n = 0; n < 7; n++) {
          const tall = n % 2 === 0,
            v = -1.32 + n * 0.44
          part(round, n % 2 ? 0x8f5731 : 0xa66d3d, j * 0.33, tall ? 0.66 : 0.56, v, 0.2, tall ? 1.2 : 1.0, 0.2)
        }
        for (const v of [-1.15, 1.15]) {
          box(0x6b3f28, j * 0.28, 0.78, v, 0.38, 1.5, 0.44)
          for (let n = 0; n < 3; n++) part(round, n % 2 ? 0xa66d3d : 0x8f5731, j * 0.28, 1.6 + (n % 2) * 0.03, v - 0.15 + n * 0.15, 0.16, 0.28, 0.16)
        }
        box(0x50352b, j * 0.44, 0.4, 0, 0.05, 0.09, 2.7)
        box(0x50352b, j * 0.44, 0.95, 0, 0.05, 0.09, 2.7)
      }
      // top deck / walkway across the middle
      box(0x6b3f28, 0, 1.34, 0, 0.86, 0.15, 2.5)
      for (const j of [-1, 1]) for (let n = 0; n < 5; n++) box(n % 2 ? 0xa66d3d : 0x8f5731, j * 0.34, 1.48, -1.0 + n * 0.5, 0.18, 0.16, 0.22)
      // front gate leaf in an oak timber frame
      box(0x4c3025, 0, 0.5, 0.52, 0.5, 0.9, 0.1)
      box(dark, 0, 0.52, 0.56, 0.36, 0.78, 0.06)
      for (let n = -2; n <= 2; n++) box(oak, n * 0.074, 0.52, 0.6, 0.04, 0.76, 0.035)
      for (const y of [0.3, 0.72]) box(timberD, 0, y, 0.625, 0.42, 0.06, 0.03)
      break
    }
    case 'wall': {
      const up = (b.level - 1) * 0.75,
        top = 0.7 + up
      box(rock, 0, 0.07, 0, 0.98, 0.14, 0.98)
      box(stoneM, 0, 0.12 + (top - 0.12) / 2 + 0.12, 0, 0.82, top - 0.12, 0.82)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.38, 0.3 + up / 2, jz * 0.38, 0.14, 0.44 + up, 0.14)
      box(wall, 0, top + 0.12, 0, 0.99, 0.24, 0.99)
      box(stoneD, 0, top + 0.25, 0, 0.68, 0.03, 0.68)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.37, top + 0.35, jz * 0.37, 0.25, 0.21, 0.25)
      for (const q of [-1, 1]) {
        box(stoneL, 0, top + 0.35, q * 0.37, 0.25, 0.21, 0.24)
        box(stoneL, q * 0.37, top + 0.35, 0, 0.24, 0.21, 0.25)
      }
      // Every few wall blocks flies a small red banner from the parapet.
      if (!foreign && (b.i * 13 + b.id * 7) % 4 === 0) pennant(0, top + 0.44, 0, flag)
      break
    }
    case 'gate': {
      // Twin pale-stone gate towers with crenellated tops, arched timber gates and a cobbled passage.
      box(rock, 0, 0.1, 0, 0.98, 0.2, 2.94)
      for (const v of [-0.95, 0.95]) {
        for (const j of [-1, 1]) {
          box(wall, j * 0.31, 0.82, v, 0.34, 1.42, 0.66)
          for (let q = 0; q < 3; q++) box(q % 2 ? stoneL : stoneM, j * 0.46, 0.42 + q * 0.38, v + (q % 2 ? 0.2 : -0.2), 0.08, 0.3, 0.18)
          box(dark, j * 0.31, 0.94, v + 0.334, 0.09, 0.3, 0.025)
          box(stoneM, j * 0.31, 1.53, v, 0.4, 0.08, 0.72)
          for (let n = -1; n <= 1; n++) box(stoneL, j * 0.31, 1.65, v + n * 0.24, 0.3, 0.19, 0.2)
        }
        box(wall, 0, 1.36, v, 0.92, 0.28, 0.54)
        box(stoneM, 0, 1.52, v, 0.96, 0.08, 0.58)
        for (let n = -1; n <= 1; n++) box(stoneL, n * 0.28, 1.62, v, 0.22, 0.16, 0.5)
        // outer gate face: dark arch with oak planks and stone arch blocks
        box(dark, 0, 0.64, v + (v > 0 ? 0.34 : -0.34), 0.34, 0.94, 0.05)
        box(oak, 0, 0.62, v + (v > 0 ? 0.36 : -0.36), 0.27, 0.86, 0.03)
        for (const y of [0.36, 0.86]) box(0x4b4640, 0, y, v + (v > 0 ? 0.375 : -0.375), 0.3, 0.055, 0.03)
      }
      for (const j of [-1, 1]) box(wall, j * 0.41, 0.6, 0, 0.17, 0.9, 1.28)
      for (let n = 0; n < 4; n++) box(n % 2 ? 0xd2d8da : 0xbcc4c8, 0, 0.235, -0.45 + n * 0.3, 0.62, 0.05, 0.27)
      for (const j of [-1, 1]) for (const v of [-0.45, 0.45]) crest(j * 0.31, 1.05, v + (v > 0 ? 0.34 : -0.34), 0.72)
      // Banners on the twin gate towers.
      for (const j of [-1, 1]) pennant(j * 0.31, 1.74, 0.95, blue)
      break
    }
    case 'stairs':
      // White stone stair flight with stepped balustrades, climbing toward -z.
      box(rock, 0, 0.06, 0, 0.96, 0.12, 0.96)
      for (let n = 0; n < 6; n++)
        box(n % 2 ? 0xe8ebea : 0xd2d8da, 0, 0.14 + n * 0.12, 0.38 - n * 0.135, 0.68, 0.15, 0.29)
      for (const j of [-1, 1]) {
        box(stoneM, j * 0.4, 0.12, 0, 0.16, 0.24, 0.94)
        for (let n = 0; n < 6; n++)
          box(n % 2 ? stoneL : stoneM, j * 0.4, 0.26 + n * 0.115, 0.36 - n * 0.135, 0.15, 0.34 + n * 0.04, 0.27)
        box(stoneL, j * 0.4, 0.98, -0.44, 0.18, 0.22, 0.3)
      }
      box(stoneM, 0, 0.86, -0.42, 0.66, 0.12, 0.2)
      break
    case 'tower': {
      // Archer Tower: crenellated pale tower with an open timber lookout, violet tent roof and blue arrow flag.
      const up = 0
      tower(0, 0, 0.84, 1.32 + up)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) pole(timber, jx * 0.26, 1.96, jz * 0.26, 0.075, 0.8)
      for (const j of [-1, 1]) {
        box(timberD, j * 0.26, 1.82, 0, 0.055, 0.055, 0.58)
        box(timberD, 0, 1.82, j * 0.26, 0.58, 0.055, 0.055)
        box(timber, j * 0.26, 2.06, 0, 0.07, 0.07, 0.62)
        box(timber, 0, 2.06, j * 0.26, 0.62, 0.07, 0.07)
      }
      box(oak, 0, 2.1, 0, 0.68, 0.07, 0.68)
      part(cone, purple, 0, 2.66, 0, 0.86, 1.08, 0.86)
      box(purpleD, 0, 2.16, 0, 0.86, 0.08, 0.86)
      pole(timberD, 0, 3.36, 0, 0.045, 0.55)
      // blue arrow-shaped pennant
      box(blue, 0.16, 3.52, 0, 0.38, 0.13, 0.04)
      box(blue, 0.38, 3.58, 0, 0.22, 0.07, 0.04, 0, 0, 0.6)
      box(blue, 0.38, 3.46, 0, 0.22, 0.07, 0.04, 0, 0, -0.6)
      break
    }
    case 'ballista': {
      // Ballista Tower: crenellated stone top carrying a big timber-and-bone ballista, violet awning behind.
      tower(0, 0, 0.86, 1.28)
      box(purple, 0, 1.84, -0.36, 0.9, 0.42, 0.14)
      for (let n = 0; n < 3; n++) box(purpleL, (n - 1) * 0.28, 1.84, -0.29, 0.06, 0.36, 0.03)
      // stock and base
      box(oak, 0, 1.76, 0.06, 0.2, 0.19, 1.16, 0, 0, -0.08)
      box(timber, 0, 1.54, -0.24, 0.34, 0.34, 0.3)
      box(timberD, 0, 1.7, 0.12, 0.32, 0.14, 0.26)
      // bow arms swept back, with pale bone tips
      for (const j of [-1, 1]) {
        box(oak, j * 0.33, 1.86, -0.14, 0.76, 0.11, 0.12, 0, j * -0.68)
        box(cream, j * 0.66, 1.88, -0.36, 0.14, 0.12, 0.14)
        box(cream, j * 0.33, 1.9, 0.1, 0.06, 0.07, 0.06)
        box(0x4b4f57, j * 0.27, 1.95, -0.2, 0.035, 0.035, 0.64, 0, 0.82)
      }
      // loaded bolt with pale tip
      box(0x55585e, 0, 1.98, 0.22, 0.055, 0.055, 1.3, 0, 0.08)
      part(cone, cream, 0, 2.02, 0.92, 0.15, 0.26, 0.15, 0, 0, Math.PI / 2)
      // windlass and crew stool
      part(round, timberD, 0.2, 1.78, -0.42, 0.13, 0.5, 0.13, 0, 0, Math.PI / 2)
      box(dark, -0.3, 1.56, -0.36, 0.16, 0.16, 0.16)
      break
    }
    case 'greekfire':
      // Greek Fire Tower: crenellated block with a grey stone/iron fire siphon, nozzle, pipes and a tall lever post.
      tower(0, 0, 0.86, 1.28)
      part(round, 0x4d515a, 0, 1.6, -0.1, 0.58, 0.3, 0.58)
      part(round, 0x70757e, 0, 1.8, -0.1, 0.4, 0.16, 0.4)
      part(round, 0x8c9199, 0.08, 1.86, 0.14, 0.19, 0.62, 0.19, 0, 0, 0.92)
      part(round, 0x6e747d, 0, 1.92, 0.46, 0.26, 0.14, 0.26, 0, 0, 0.92)
      part(round, 0x5b6169, 0, 2.0, 0.6, 0.16, 0.1, 0.16, 0, 0, 0.92)
      part(round, 0x767b83, -0.22, 1.66, 0.02, 0.15, 0.34, 0.15)
      box(0x5f646c, 0.26, 1.58, 0.15, 0.17, 0.36, 0.17)
      box(0x8c9199, 0.26, 1.79, 0.15, 0.22, 0.08, 0.22)
      part(round, 0xff8a2a, 0.02, 1.98, 0.72, 0.11, 0.24, 0.11, 0, 0, 0.92)
      part(round, 0xffd45a, 0.0, 2.02, 0.79, 0.06, 0.16, 0.06, 0, 0, 0.92)
      pole(timber, -0.4, 1.78, -0.06, 0.075, 1.0)
      box(timberD, -0.4, 2.2, -0.06, 0.28, 0.07, 0.07)
      break
    case 'cannon': {
      // Cannon: a low pale-stone gun platform with a long black iron barrel on a timber carriage, powder kegs
      // and a stack of round shot. Original Kingdoms addition (not an official Kingdoms and Castles building).
      box(rock, 0, 0.09, 0, 1.94, 0.18, 0.92)
      box(stoneM, 0, 0.22, 0, 1.86, 0.14, 0.84)
      for (const j of [-1, 1]) {
        box(stoneL, j * 0.84, 0.34, -0.32, 0.24, 0.3, 0.24)
        box(stoneL, j * 0.84, 0.3, 0.32, 0.24, 0.24, 0.24)
      }
      // timber gun carriage with four low wheels, standing on the stone slab (slab top y = 0.29)
      box(timberD, -0.04, 0.5, 0.0, 0.56, 0.1, 0.76)
      box(timber, -0.04, 0.62, 0.02, 0.72, 0.16, 0.86)
      box(timberD, -0.04, 0.74, 0.0, 0.5, 0.14, 0.68)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          part(round, 0x5a4632, -0.04 + jx * 0.42, 0.58, jz * 0.26, 0.58, 0.1, 0.58, 0, Math.PI / 2)
          part(round, 0xb08a55, -0.04 + jx * 0.48, 0.58, jz * 0.26, 0.15, 0.12, 0.15, 0, Math.PI / 2)
        }
      // long iron barrel, tilted a little upward toward +z, with reinforcing rings on its axis, a black bore
      // and a breech knob
      const tilt = Math.PI / 2 - 0.13,
        axisY = (z) => 1.02 + (z - 0.1) * Math.tan(0.13)
      part(round, 0x3a3f48, -0.04, 1.02, 0.1, 0.36, 1.12, 0.36, 0, 0, tilt)
      part(round, 0x23272e, -0.04, axisY(0.6), 0.6, 0.44, 0.1, 0.44, 0, 0, tilt)
      part(round, 0x23272e, -0.04, axisY(-0.38), -0.38, 0.42, 0.1, 0.42, 0, 0, tilt)
      part(round, 0x15171b, -0.04, axisY(0.66), 0.66, 0.24, 0.06, 0.24, 0, 0, tilt)
      part(stone, 0x2c2f36, -0.04, axisY(-0.5), -0.5, 0.26, 0.26, 0.26)
      // round shot piled on the slab on the right (bottom row at y 0.385, top ball at y 0.555)
      for (const [bx, bz, by] of [[0.66, -0.06, 0.385], [0.82, -0.06, 0.385], [0.74, 0.08, 0.385], [0.74, 0.0, 0.555]])
        part(stone, 0x34373d, bx, by, bz, 0.17, 0.17, 0.17)
      // powder keg and crate sitting on the slab on the left
      pole(0x6b4a30, -0.6, 0.46, 0.24, 0.21, 0.3)
      box(0x3d332e, -0.6, 0.39, 0.24, 0.23, 0.04, 0.23)
      box(0x3d332e, -0.6, 0.535, 0.24, 0.22, 0.04, 0.22)
      box(0x7d5c3c, -0.6, 0.61, 0.24, 0.18, 0.025, 0.18)
      box(0xa87c4e, -0.58, 0.45, -0.16, 0.2, 0.2, 0.2, 0.16)
      box(0x7a583a, -0.58, 0.538, -0.16, 0.23, 0.04, 0.23, 0.16)
      box(0x5f3d26, -0.58, 0.45, -0.16, 0.22, 0.04, 0.22, 0.16)
      pole(timberD, -0.9, 0.75, -0.34, 0.05, 0.9)
      box(blue, -0.74, 1.1, -0.34, 0.32, 0.16, 0.04)
      box(blue, -0.55, 1.05, -0.34, 0.14, 0.08, 0.04)
      break
    }
    case 'dragonstakes': {
      // Dragon Stakes: a stone kerb bristling with outward-splayed, iron-tipped stakes lashed with rope, plus a
      // couple of old bones. Strikes only flying dragons. Original Kingdoms addition, not an official KC building.
      box(rock, 0, 0.08, 0, 0.94, 0.16, 0.94)
      box(0x68645b, 0, 0.15, 0, 0.74, 0.1, 0.74)
      const stake = (x, z, roll, pitch) => {
        box(0x6b4a30, x, 0.58, z, 0.125, 1.3, 0.125, 0, roll, pitch)
        const tipX = x - Math.sin(roll) * 0.68,
          tipZ = z + Math.sin(pitch) * 0.68,
          tipY = 0.58 + Math.cos(roll) * Math.cos(pitch) * 0.68
        part(cone, 0xb9c0c8, tipX, tipY, tipZ, 0.15, 0.28, 0.15, 0, roll, pitch)
      }
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          stake(jx * 0.26, jz * 0.26, -jx * 0.42, 0)
          stake(jx * 0.26, jz * 0.26, 0, jz * 0.42)
        }
      stake(0, 0, 0, 0)
      box(0x4c3a2a, 0, 0.46, 0, 0.64, 0.09, 0.64)
      box(0x3a2d21, 0, 0.46, 0, 0.74, 0.05, 0.56)
      box(0x3a2d21, 0, 0.46, 0, 0.56, 0.05, 0.74)
      box(0xd9d2bd, 0.36, 0.24, 0.34, 0.22, 0.1, 0.12, 0.5)
      part(stone, 0xd9d2bd, -0.34, 0.26, -0.3, 0.2, 0.16, 0.2)
      break
    }
    case 'witchhut': {
      // Witch's Hut: a crooked little hut in the woods — dark timber walls on a mossy stone footing, a leaning
      // upper storey, a sagging moss-green roof, a bent chimney, a glowing green round window and a bubbling
      // cauldron on a small fire, with purple mushrooms and a crooked signpost outside.
      box(0x76736a, 0, 0.07, 0, 1.92, 0.14, 1.92)
      for (const j of [-1, 1]) {
        box(0x9c988c, j * 0.6, 0.11, 0.74, 0.52, 0.12, 0.3)
        box(0x9c988c, j * 0.5, 0.11, -0.74, 0.56, 0.12, 0.3)
      }
      box(0x5d7a48, 0.3, 0.15, -0.8, 0.34, 0.05, 0.2)
      box(0x5d7a48, -0.82, 0.15, 0.1, 0.2, 0.05, 0.4)
      box(0x6f5a3f, 0, 0.55, 0, 1.25, 0.9, 1.05)
      for (const j of [-1, 1]) {
        box(timberD, j * 0.59, 0.55, 0.52, 0.08, 0.92, 0.06)
        box(timberD, j * 0.59, 0.55, -0.52, 0.08, 0.92, 0.06)
        box(timberD, j * 0.63, 0.55, 0.3, 0.07, 0.92, 0.06)
        box(timberD, j * 0.63, 0.55, -0.3, 0.07, 0.92, 0.06)
      }
      box(timberD, 0, 0.97, 0.52, 1.28, 0.08, 0.06)
      box(timberD, 0, 0.14, 0.52, 1.28, 0.08, 0.06)
      // arched door with brass knob and a tiny crooked porch
      box(dark, -0.26, 0.54, 0.53, 0.4, 0.66, 0.05)
      box(oak, -0.26, 0.52, 0.55, 0.32, 0.6, 0.035)
      box(gold, -0.14, 0.52, 0.58, 0.05, 0.05, 0.03)
      box(0x5b4a34, -0.26, 0.93, 0.56, 0.5, 0.12, 0.14, 0, 0.08)
      // upper storey leaning to one side
      box(0x84704f, 0.1, 1.3, -0.04, 0.98, 0.56, 0.86, 0.05, 0, 0.06)
      box(timberD, 0.12, 1.3, 0.4, 1.02, 0.07, 0.06, 0.05, 0, 0.06)
      // glowing green round window with timber cross, proud of the leaning front wall and below the roof eave
      part(round, 0x9be36a, -0.22, 1.25, 0.48, 0.32, 0.05, 0.32, 0, 0, Math.PI / 2)
      box(timberD, -0.22, 1.25, 0.525, 0.05, 0.34, 0.04)
      box(timberD, -0.22, 1.25, 0.525, 0.34, 0.05, 0.04)
      // sagging moss-green roof with a crooked ridge cap and a bent green spire rooted on the ridge
      roof(0.08, 1.56, -0.03, 1.5, 1.32, 0.64, 0x4d5a3a, 0x7d6747)
      box(0x3d4a2f, 0.1, 2.26, -0.03, 0.86, 0.08, 0.11, 0.12, -0.22, 0.05)
      part(cone, 0x3a5a2f, -0.36, 2.4, -0.03, 0.3, 0.66, 0.3, 0, 0.2, 0.06)
      // bent chimney with a green wisp
      box(0x7b766c, -0.5, 1.96, -0.36, 0.24, 0.78, 0.24, 0, 0.16)
      box(0x9a9488, -0.59, 2.37, -0.36, 0.3, 0.09, 0.3)
      part(round, 0x8fd86a, -0.66, 2.52, -0.36, 0.16, 0.16, 0.16)
      // cauldron bubbling over a little fire on a ring of stones (front right)
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2
        part(stone, 0x6f6a62, 0.62 + Math.cos(ang) * 0.26, 0.12, 0.72 + Math.sin(ang) * 0.26, 0.16, 0.13, 0.16)
      }
      part(round, 0xffa63d, 0.62, 0.17, 0.72, 0.3, 0.08, 0.3)
      part(round, 0x2b2b33, 0.62, 0.4, 0.72, 0.44, 0.36, 0.44)
      part(round, 0x22222a, 0.62, 0.57, 0.72, 0.54, 0.08, 0.54)
      part(round, 0x9be36a, 0.62, 0.59, 0.72, 0.42, 0.05, 0.42)
      // crooked signpost and purple mushrooms
      pole(timberD, -0.8, 0.42, 0.74, 0.06, 0.84)
      box(oak, -0.64, 0.68, 0.74, 0.4, 0.22, 0.05, 0, -0.2)
      box(gold, -0.64, 0.68, 0.77, 0.22, 0.05, 0.02, 0, -0.2)
      for (const [mx, mz, ms] of [[-0.72, -0.68, 1], [0.8, -0.42, 0.8], [0.16, -0.82, 0.9], [-0.86, 0.3, 0.7]]) {
        pole(cream, mx, 0.2, mz, 0.07 * ms, 0.28 * ms)
        part(cone, 0xb35a9e, mx, 0.38, mz, 0.28 * ms, 0.17 * ms, 0.28 * ms)
      }
      break
    }
    case 'throne':
      // Treasure Room: grey stone blockhouse with pale quoins, arched oak door, violet gable roof and a hanging banner.
      box(rock, 0, 0.08, 0, 0.95, 0.16, 0.95)
      box(stoneM, 0, 0.66, 0, 0.84, 1.02, 0.82)
      for (const jx of [-1, 1]) {
        for (const jz of [-1, 1]) for (let q = 0; q < 3; q++) box(stoneL, jx * 0.37, 0.36 + q * 0.28, jz * 0.36, 0.16, 0.24, 0.16)
        box(stoneL, jx * 0.36, 1.16, 0.4, 0.2, 0.2, 0.12)
        box(stoneL, jx * 0.36, 1.16, -0.4, 0.2, 0.2, 0.12)
      }
      box(stoneM, 0, 1.16, 0.4, 0.3, 0.2, 0.12)
      box(stoneM, 0, 1.16, -0.4, 0.3, 0.2, 0.12)
      roof(0, 1.2, -0.02, 0.8, 0.94, 0.5, purple, wall)
      box(dark, 0, 0.52, 0.425, 0.46, 0.78, 0.05)
      box(oak, 0, 0.5, 0.44, 0.36, 0.7, 0.035)
      for (const j of [-1, 1]) box(stoneL, j * 0.27, 0.78, 0.44, 0.14, 0.28, 0.06)
      box(stoneL, 0, 0.94, 0.44, 0.56, 0.12, 0.06)
      box(purple, 0.33, 0.74, 0.43, 0.14, 0.42, 0.035)
      box(gold, 0.33, 0.94, 0.45, 0.09, 0.07, 0.03)
      box(oak, -0.28, 0.22, 0.52, 0.24, 0.19, 0.18)
      box(gold, -0.28, 0.33, 0.52, 0.17, 0.035, 0.13)
      break
    case 'bigtreasure':
      // Large Treasure Room: connected pale stone halls with bright blue roofs, stone gables, gold trim and arched door.
      box(rock, 0, 0.09, 0, 1.94, 0.18, 0.94)
      box(stoneM, 0, 0.58, -0.05, 1.7, 0.84, 0.7)
      roof(0, 1.0, -0.05, 1.82, 0.82, 0.6, blueRoof, wall)
      for (const j of [-1, 1]) {
        box(stoneL, j * 0.62, 0.6, 0.22, 0.46, 0.9, 0.36)
        hipRoof(j * 0.62, 1.05, 0.22, 0.54, 0.52, 0.42, blueRoof)
        box(dark, j * 0.62, 0.72, 0.41, 0.16, 0.28, 0.03)
        crest(j * 0.86, 0.78, 0.4, 0.62)
      }
      box(dark, 0, 0.55, 0.31, 0.44, 0.82, 0.06)
      box(oak, 0, 0.53, 0.33, 0.34, 0.74, 0.035)
      for (const u of [-0.25, 0, 0.25]) box(stoneL, u, 0.98, 0.32, 0.16, 0.16, 0.08)
      box(gold, 0, 1.03, 0.33, 0.3, 0.07, 0.06)
      box(gold, 0, 1.03, 0.33, 0.07, 0.2, 0.06)
      for (const [u, k] of [[-0.78, 0xd7a238], [0.78, 0xd7a238]]) {
        box(0x6d6a70, u, 0.2, 0.52, 0.26, 0.24, 0.24)
        box(k, u, 0.35, 0.52, 0.22, 0.06, 0.2)
      }
      break
    case 'chamber': {
      // Chamber of War: tall grey stone keep block with pale corner buttresses, crenellated top, violet banner & dormers.
      box(rock, 0, 0.1, 0, 0.95, 0.2, 2.94)
      box(stoneM, 0, 0.82, 0.04, 0.8, 1.35, 1.72)
      for (const j of [-1, 1]) for (const v of [-0.66, 0.12, 0.9]) box(stoneL, j * 0.42, 0.76, v, 0.13, 1.32, 0.24)
      box(wall, 0, 1.56, 0.04, 0.94, 0.2, 1.94)
      box(stoneL, 0, 1.69, 0.04, 0.98, 0.07, 1.98)
      for (const j of [-1, 1]) for (let n = -2; n <= 2; n++) box(wall, j * 0.38, 1.83, 0.04 + n * 0.4, 0.24, 0.2, 0.24)
      box(stoneL, 0, 1.83, 0.96, 0.5, 0.2, 0.2)
      // violet roof dormers behind the parapet
      roof(0, 1.68, -0.5, 0.62, 0.86, 0.46, purple, wall)
      roof(0, 1.66, 0.62, 0.62, 0.58, 0.38, purple, wall)
      for (const j of [-1, 1]) {
        box(purple, j * 0.33, 1.04, 0.9, 0.13, 0.5, 0.04)
        box(gold, j * 0.33, 1.24, 0.925, 0.07, 0.07, 0.03)
      }
      // rear annex with second gable & arch ruins
      box(stoneL, 0, 0.62, -1.28, 0.9, 0.95, 0.3)
      roofZ(0, 1.06, -1.28, 0.98, 0.34, 0.36, purple, wall)
      // front arched portal
      box(stoneL, 0, 0.96, 0.92, 0.56, 0.22, 0.12)
      for (const j of [-1, 1]) box(stoneL, j * 0.25, 0.62, 0.92, 0.14, 0.72, 0.12)
      box(dark, 0, 0.56, 0.94, 0.36, 0.7, 0.07)
      box(oak, 0, 0.54, 0.96, 0.29, 0.63, 0.04)
      box(stoneM, 0, 0.46, 1.05, 0.56, 0.1, 0.2)
      break
    }
    case 'greathall':
      // Great Hall: pale grey stone hall split into three tall bays under steep violet roofs, with buttresses and arched door.
      box(rock, 0, 0.11, 0, 1.94, 0.22, 2.94)
      box(stoneL, 0, 0.25, 0, 1.8, 0.12, 2.8)
      box(stoneM, 0, 0.78, 0, 1.84, 1.08, 2.68)
      for (let n = 0; n < 4; n++) for (const j of [-1, 1])
        box(n % 2 ? stoneL : wall, j * 0.94, 0.76, -1.02 + n * 0.68, 0.16, 1.14, 0.28)
      for (let n = 0; n < 3; n++) {
        const u = (n - 1) * 0.6
        roofZ(u, 1.3, -0.02, 0.62, 2.62, 1.0, purple, wall)
        // stone gable window & pilasters in each bay
        box(dark, u, 1.54, 1.335, 0.16, 0.5, 0.04)
        box(stoneL, u, 2.0, 1.32, 0.2, 0.24, 0.06)
      }
      for (const j of [-1, 1]) {
        box(stoneL, j * 0.3, 0.86, 1.36, 0.16, 1.52, 0.14)
        box(stoneL, j * 0.3, 1.58, 1.36, 0.22, 0.16, 0.16)
      }
      // gable hall front arch & oak doors
      box(dark, 0, 0.66, 1.35, 0.5, 0.95, 0.06)
      box(oak, 0, 0.64, 1.37, 0.4, 0.86, 0.04)
      part(stone, purpleD, 0, 1.72, 1.33, 0.34, 0.34, 0.08)
      for (let n = 0; n < 3; n++) box(n % 2 ? stoneL : stoneM, 0, 0.1 + n * 0.07, 1.5 + n * 0.08, 0.8, 0.1, 0.18)
      for (const j of [-1, 1]) for (let n = 0; n < 3; n++) box(dark, j * 1.0, 0.86, -0.8 + n * 0.8, 0.03, 0.5, 0.22)
      // Slate-capped corner turrets flanking the great doors.
      for (const j of [-1, 1]) tower(j * 0.92, 1.2, 0.4, 1.9, true)
      break
    case 'diplomacy':
      // Hall of Diplomacy: pale stone palace with a violet-roofed great hall, twin front towers with violet caps and blue shields.
      box(rock, 0, 0.11, 0, 1.94, 0.22, 2.94)
      box(stoneM, 0, 0.74, -0.05, 1.78, 1.05, 2.5)
      for (const j of [-1, 1]) for (let n = 0; n < 4; n++)
        box(n % 2 ? stoneL : wall, j * 0.92, 0.72, -1.1 + n * 0.68, 0.16, 1.12, 0.26)
      roofZ(0, 1.24, -0.05, 1.86, 2.56, 1.05, purple, wall)
      // front towers with violet conical caps
      for (const j of [-1, 1]) {
        tower(j * 0.68, 1.02, 0.56, 1.86, true)
        crest(j * 0.68, 1.12, 1.32, 0.95)
      }
      // rear corner turrets
      for (const j of [-1, 1]) tower(j * 0.66, -1.1, 0.48, 1.6, true)
      // central front gable & arched door
      box(stoneL, 0, 0.92, 1.12, 0.62, 0.9, 0.3)
      roofZ(0, 1.36, 1.12, 0.72, 0.36, 0.52, purple, wall)
      box(dark, 0, 0.6, 1.28, 0.36, 0.78, 0.05)
      box(oak, 0, 0.58, 1.3, 0.29, 0.7, 0.03)
      for (let n = 0; n < 2; n++) box(n % 2 ? stoneL : stoneM, 0, 0.1 + n * 0.08, 1.42 + n * 0.08, 0.66, 0.1, 0.15)
      pennant(-0.68, 3.02, 1.02, blue)
      part(stone, gold, 0, 2.35, 0.95, 0.13, 0.16, 0.13)
      box(gold, 0, 2.06, 1.265, 0.3, 0.07, 0.05)
      break
    case 'moat':
      // Sunken water channel with dark shaded banks, bright blue water and pale ripples.
      box(0x395a34, 0, 0.025, 0, 1, 0.05, 1)
      box(0x4f7743, 0, 0.055, 0, 0.88, 0.035, 0.88)
      box(0x26739f, 0, 0.055, 0, 0.74, 0.05, 0.74)
      box(waterB, 0, 0.075, 0, 0.68, 0.03, 0.68)
      for (let n = 0; n < 4; n++)
        box(waterL, Math.sin(n * 19 + b.i) * 0.2, 0.094, -0.23 + n * 0.16, 0.3 - (n % 2) * 0.08, 0.012, 0.04)
      break
    case 'barracks':
      // Barracks: grey stone keep with twin violet-capped towers, violet hall roof and a timber training yard.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 2.94)
      box(stoneM, 0, 0.62, -0.42, 1.76, 1.0, 1.56)
      roofZ(0, 1.1, -0.42, 1.84, 1.62, 0.66, purple, wall)
      for (const j of [-1, 1]) {
        tower(j * 0.62, 0.6, 0.54, 1.82, true)
        crest(j * 0.62, 1.04, 0.88, 0.82)
      }
      box(stoneL, 0, 0.86, 0.56, 0.54, 0.78, 0.34)
      box(dark, 0, 0.52, 0.74, 0.34, 0.74, 0.05)
      box(oak, 0, 0.5, 0.76, 0.27, 0.66, 0.03)
      box(stoneM, 0, 1.12, 0.58, 0.7, 0.14, 0.38)
      // training yard at the front: wooden pells, rail and weapon rack
      for (const j of [-1, 1]) {
        box(0xe0cfa4, j * 0.56, 0.38, 1.24, 0.58, 0.06, 0.9)
        box(timber, j * 0.82, 0.55, 1.24, 0.11, 0.9, 0.11)
        box(oak, j * 0.56, 0.52, 1.24, 0.07, 0.62, 0.07)
      }
      pole(timber, 0.0, 0.55, 1.06, 0.1, 0.92)
      box(oak, 0, 0.8, 1.06, 0.5, 0.09, 0.1)
      box(0x9c9787, 0.26, 0.32, 1.36, 0.32, 0.4, 0.12)
      for (let n = 0; n < 3; n++) box(0xb9b3a1, -0.28 + n * 0.1, 0.98, 1.06, 0.045, 0.5, 0.045, 0, -0.16)
      pennant(0, 1.86, -0.42, blue)
      break
    case 'archery':
      // Archer School: violet-roofed stone tower and open timber shed around a fenced archery yard with round targets.
      box(0x9a8d72, 0, 0.04, 0, 1.94, 0.08, 2.94)
      tower(-0.48, -0.84, 0.6, 1.82, true)
      box(stoneM, 0.28, 0.58, -0.82, 0.82, 0.9, 1.14)
      roof(0.28, 1.02, -0.82, 0.98, 1.24, 0.5, purple, wall)
      box(dark, 0.28, 0.5, -0.24, 0.34, 0.7, 0.05)
      // fenced yard on the right/front
      fence(1.88, 2.9, timber)
      for (const [u, v, k] of [[0.34, 0.28, purple], [-0.34, 0.62, flag], [0.42, 1.04, purple]]) {
        pole(timber, u, 0.34, v, 0.065, 0.68)
        part(round, cream, u, 0.7, v + 0.04, 0.42, 0.07, 0.42, 0, Math.PI / 2)
        part(round, k, u, 0.72, v + 0.075, 0.3, 0.06, 0.3, 0, Math.PI / 2)
        part(round, cream, u, 0.735, v + 0.11, 0.15, 0.05, 0.15, 0, Math.PI / 2)
      }
      for (const [u, v] of [[-0.42, 0.3], [0.06, 0.12]]) {
        box(0xd9b65a, u, 0.2, v, 0.4, 0.24, 0.26)
        box(0xe6c56d, u, 0.34, v, 0.32, 0.08, 0.24)
      }
      break
    case 'siege':
      // Siege Workshop: open yard with a crenellated back wall, blue-roofed sheds, and timber siege engines and parts.
      box(0x9c937c, 0, 0.045, 0, 1.94, 0.09, 2.94)
      box(stoneM, 0, 0.52, -1.22, 1.86, 0.95, 0.3)
      box(stoneL, 0, 0.98, -1.22, 1.9, 0.1, 0.36)
      for (let n = -3; n <= 3; n++) box(n % 2 ? stoneL : wall, n * 0.27, 1.1, -1.22, 0.18, 0.16, 0.36)
      for (const j of [-1, 1]) {
        crest(j * 0.62, 0.68, -1.04, 0.85)
        box(0x6d5a46, j * 0.62, 0.2, 0.46, 0.46, 0.26, 0.42)
        for (const [u, v] of [[j * 0.86, 0.2], [j * 0.38, 0.2], [j * 0.86, 0.72], [j * 0.38, 0.72]]) box(timber, u, 0.42, v, 0.08, 0.78, 0.08)
        awning(j * 0.62, 0.82, 0.46, 0.54, 0.62, 0.3, blueRoof, 0x2c4f8f)
      }
      // central trebuchet frame
      for (const j of [-1, 1]) {
        box(timber, j * 0.28, 0.6, 0.08, 0.11, 1.14, 0.12)
        box(timber, j * 0.42, 0.34, 0.08, 0.1, 0.62, 0.1)
        box(oak, j * 0.36, 0.84, 0.08, 0.08, 0.1, 0.82, 0, j * 0.42)
      }
      box(timberD, 0, 1.16, 0.08, 0.66, 0.1, 0.12)
      box(oak, 0.05, 0.94, 0.02, 0.09, 0.1, 2.0, 0, 0.0, -0.55)
      box(0x6d727a, 0.05, 0.86, -0.74, 0.34, 0.34, 0.34)
      box(0x4b4f57, -0.28, 0.32, 0.86, 0.52, 0.1, 0.2, 0, 0, 0.4)
      for (let n = 0; n < 4; n++) part(stone, n % 2 ? rock : 0xbcb5a0, -0.74 + n * 0.22, 0.17, 1.16, 0.3, 0.27, 0.3)
      break

    case 'hovel':
      // Small timber-and-plaster longhouse with a steep terracotta roof and timber frame.
      box(rock, 0, 0.08, 0, 0.9, 0.16, 0.9)
      box(timber, 0, 0.36, -0.06, 0.78, 0.5, 0.62)
      box(plaster, 0, 0.42, 0.255, 0.5, 0.28, 0.03)
      roof(0, 0.62, -0.06, 0.96, 0.95, 0.58, roofO, plaster)
      for (const j of [-1, 1]) box(timber, j * 0.31, 0.42, 0.275, 0.075, 0.56, 0.08)
      box(timber, 0, 0.6, 0.28, 0.66, 0.06, 0.06)
      box(dark, -0.13, 0.28, 0.27, 0.22, 0.4, 0.05)
      box(oak, -0.13, 0.27, 0.29, 0.18, 0.36, 0.03)
      box(dark, 0.19, 0.4, 0.27, 0.12, 0.14, 0.04)
      box(gold, 0.19, 0.4, 0.295, 0.07, 0.07, 0.02)
      // Back and side window openings; their panes glow at night (see windowPanes).
      box(dark, -0.13, 0.4, -0.373, 0.14, 0.17, 0.03)
      box(dark, -0.392, 0.42, -0.06, 0.03, 0.17, 0.15)
      box(dark, 0.392, 0.42, -0.06, 0.03, 0.17, 0.15)
      break
    case 'cottage': {
      // Two-storey half-timbered cottage: plaster panels, brown beams, steep terracotta roof and brick chimneys.
      box(rock, 0, 0.09, 0, 0.94, 0.18, 1.94)
      house(0, 0, 0.86, 1.8, 1.04, roofO, plaster)
      box(rock, 0.26, 1.38, -0.46, 0.19, 0.62, 0.19)
      box(0x8c5c45, 0.26, 1.72, -0.46, 0.24, 0.12, 0.24)
      box(rock, -0.26, 1.12, 0.42, 0.16, 0.42, 0.16)
      box(0x8c5c45, -0.26, 1.36, 0.42, 0.2, 0.1, 0.2)
      // cross gable toward the street
      roofZ(0, 1.0, 0.42, 0.86, 0.8, 0.52, roofO, plaster)
      box(dark, 0, 0.94, 0.83, 0.16, 0.22, 0.03)
      box(gold, 0, 0.95, 0.855, 0.09, 0.1, 0.02)
      break
    }
    case 'manor': {
      // Half-timbered manor: stone ground floor, plaster upper floor with exposed beams, steep orange roofs and chimneys.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(stoneM, 0, 0.42, 0, 1.74, 0.52, 1.68)
      box(plaster, 0, 0.94, 0, 1.72, 0.54, 1.66)
      for (const j of [-1, 1]) {
        for (const u of [-0.68, -0.34, 0, 0.34, 0.68]) box(timber, u, 0.94, j * 0.835, 0.075, 0.54, 0.055)
        box(timber, 0, 0.7, j * 0.845, 1.72, 0.075, 0.05)
        box(timber, 0, 1.18, j * 0.845, 1.74, 0.075, 0.055)
        for (const u of [-0.5, 0, 0.5]) {
          box(dark, u, 0.84, j * 0.845, 0.2, 0.25, 0.03)
          box(gold, u, 0.85, j * 0.865, 0.11, 0.12, 0.02)
        }
        for (const v of [-0.42, 0.42]) box(timber, j * 0.87, 0.9, v, 0.055, 0.7, 0.075, 0, j * 0.55)
        box(dark, j * 0.862, 0.94, 0, 0.03, 0.2, 0.18)
      }
      for (const j of [-1, 1]) {
        box(timber, 0, 0.42, j * 0.84, 1.7, 0.07, 0.055)
        for (const u of [-0.78, 0.78]) box(timber, u, 0.5, j * 0.84, 0.12, 0.44, 0.08)
      }
      roof(0, 1.2, 0, 1.94, 1.94, 0.8, roofO, plaster)
      // steep front cross-gable with timbered face and window
      roofZ(0, 1.16, 0.68, 0.9, 0.82, 0.72, roofO, plaster)
      box(plaster, 0, 0.9, 0.86, 0.72, 0.46, 0.04)
      box(timber, 0, 0.9, 0.89, 0.08, 0.5, 0.05)
      box(timber, 0, 1.1, 0.89, 0.74, 0.07, 0.05)
      box(dark, 0, 0.94, 0.89, 0.2, 0.26, 0.03)
      box(gold, 0, 0.95, 0.91, 0.11, 0.12, 0.02)
      // arched front door
      box(stoneL, 0, 0.6, 0.86, 0.44, 0.16, 0.08)
      box(dark, 0, 0.36, 0.86, 0.3, 0.5, 0.05)
      box(oak, 0, 0.34, 0.875, 0.24, 0.44, 0.03)
      for (const [u, v] of [[-0.48, -0.5], [0.5, -0.42], [-0.6, 0.3]]) {
        box(rock, u, 1.58, v, 0.18, 0.64, 0.18)
        box(0x8c5c45, u, 1.94, v, 0.23, 0.12, 0.23)
      }
      break
    }
    case 'square': {
      // Town Square: pale dirt pad, stepped banner plinth with a blue crest banner, and four striped market stalls.
      box(0xf0e4b8, 0, 0.03, 0, 1.94, 0.06, 1.94)
      box(0xf7edc9, 0, 0.062, 0, 1.56, 0.02, 1.56)
      box(stoneL, 0, 0.14, 0, 0.62, 0.2, 0.62)
      box(stoneM, 0, 0.28, 0, 0.46, 0.12, 0.46)
      box(0xb44a2c, 0, 0.36, 0, 0.3, 0.08, 0.3)
      pole(timber, 0, 1.22, 0, 0.085, 2.05)
      box(timberD, 0, 2.28, 0, 0.62, 0.085, 0.085)
      box(blue, 0, 1.78, 0.065, 0.42, 0.78, 0.045)
      part(cone, blue, 0, 1.35, 0.065, 0.3, 0.2, 0.3, 0, Math.PI)
      box(0xf3f1e6, 0, 1.84, 0.1, 0.23, 0.075, 0.025)
      box(0xf3f1e6, 0, 1.96, 0.1, 0.08, 0.24, 0.025)
      part(stone, 0xf3f1e6, 0, 1.72, 0.1, 0.1, 0.12, 0.05)
      part(stone, gold, 0, 2.36, 0, 0.12, 0.15, 0.12)
      const stalls = [
        [-0.64, -0.52, 0xd85a2c, cream],
        [-0.64, 0.5, 0x6a45c8, 0xece7da],
        [0.64, -0.52, 0x6a45c8, 0xece7da],
        [0.64, 0.5, 0xd85a2c, cream],
      ]
      for (const [u, v, k1, k2] of stalls) {
        for (const du of [-0.24, 0.24]) for (const dv of [-0.17, 0.17]) pole(timber, u + du, 0.34, v + dv, 0.055, 0.56)
        awning(u, 0.6, v, 0.56, 0.5, 0.26, k1, k2)
        box(oak, u, 0.26, v + 0.02, 0.44, 0.2, 0.28)
        for (let n = 0; n < 3; n++)
          part(stone, n % 3 === 0 ? 0xd9a43a : n % 3 === 1 ? 0xc9442e : 0x7d9c3c, u - 0.14 + n * 0.14, 0.42, v + 0.02, 0.14, 0.14, 0.16)
      }
      for (const [u, v] of [[-0.28, 0.28], [0.3, -0.3], [-0.32, -0.2]]) {
        part(round, 0x8a5a34, u, 0.2, v, 0.2, 0.3, 0.2)
        box(0x5a5d63, u, 0.26, v, 0.21, 0.04, 0.21)
      }
      break
    }
    case 'tavern':
      // Tavern: tall plaster-and-timber inn under a bright golden thatch roof, smoking brick chimney and hanging sign.
      box(rock, 0, 0.09, 0, 0.94, 0.18, 1.94)
      house(0, 0, 0.86, 1.8, 1.06, roofY, plaster)
      box(rock, -0.26, 1.42, 0.34, 0.2, 0.66, 0.2)
      box(0x7d6e63, -0.26, 1.8, 0.34, 0.25, 0.12, 0.25)
      pole(timber, 0.44, 0.62, 0.86, 0.065, 0.74)
      box(timberD, 0.3, 0.92, 0.86, 0.3, 0.065, 0.065)
      box(gold, 0.2, 0.76, 0.87, 0.24, 0.24, 0.04)
      part(stone, 0xc98a2c, 0.2, 0.76, 0.9, 0.14, 0.14, 0.03)
      box(oak, -0.3, 0.22, 0.78, 0.34, 0.07, 0.26)
      for (const [u, v] of [[0.56, 0.48], [0.56, 0.12]]) {
        part(round, 0x8a5a34, u, 0.22, v, 0.22, 0.34, 0.22)
        box(0x5a5d63, u, 0.3, v, 0.23, 0.045, 0.23)
      }
      break
    case 'largetavern': {
      // Large Tavern: two-storey timber inn with blue-grey slate roofs, a golden central gable, timber balcony and sign.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(stoneM, 0, 0.4, 0, 1.78, 0.46, 1.72)
      box(plaster, 0, 0.92, 0, 1.78, 0.56, 1.72)
      for (const j of [-1, 1]) {
        for (const u of [-0.72, -0.36, 0, 0.36, 0.72]) box(timber, u, 0.92, j * 0.865, 0.075, 0.56, 0.055)
        box(timber, 0, 0.66, j * 0.87, 1.78, 0.075, 0.05)
        box(timber, 0, 1.18, j * 0.87, 1.8, 0.075, 0.055)
        for (const u of [-0.52, 0, 0.52]) {
          box(dark, u, 0.82, j * 0.875, 0.2, 0.25, 0.03)
          box(gold, u, 0.83, j * 0.9, 0.11, 0.12, 0.02)
        }
      }
      roof(0, 1.2, 0, 1.94, 1.94, 0.72, 0x4d6b9a, plaster)
      roofZ(0, 1.14, 0.54, 0.94, 0.9, 0.76, roofY, plaster)
      box(plaster, 0, 0.92, 0.86, 0.78, 0.4, 0.06)
      for (const u of [-0.26, 0, 0.26]) box(timber, u, 0.92, 0.9, 0.07, 0.42, 0.05)
      box(dark, 0, 0.9, 0.9, 0.2, 0.26, 0.03)
      box(gold, 0, 0.91, 0.92, 0.11, 0.12, 0.02)
      for (const u of [-0.72, 0, 0.72]) pole(timber, u, 0.62, 0.86, 0.09, 0.92)
      box(oak, 0, 0.92, 0.86, 1.6, 0.09, 0.12)
      box(timberD, 0, 0.68, 0.86, 1.56, 0.07, 0.1)
      box(timberD, 0, 1.08, 0.86, 1.6, 0.07, 0.1)
      for (let n = -3; n <= 3; n++) box(timber, n * 0.22, 1.0, 0.86, 0.055, 0.18, 0.055)
      box(dark, 0, 0.5, 0.87, 0.44, 0.74, 0.05)
      box(oak, 0, 0.48, 0.885, 0.36, 0.66, 0.03)
      box(stoneL, 0, 0.2, 1.0, 0.62, 0.12, 0.2)
      box(rock, -0.52, 1.58, -0.42, 0.22, 0.74, 0.22)
      box(0x7d6e63, -0.52, 2.0, -0.42, 0.27, 0.12, 0.27)
      pole(timber, 0.86, 0.84, 0.78, 0.07, 1.1)
      box(gold, 0.72, 1.24, 0.8, 0.36, 0.3, 0.05)
      part(stone, 0xc98a2c, 0.72, 1.24, 0.84, 0.18, 0.18, 0.04)
      for (const [u, v] of [[-0.74, 0.56], [-0.5, 0.62], [0.84, 0.44]]) {
        part(round, 0x8a5a34, u, 0.22, v, 0.22, 0.34, 0.22)
        box(0x5a5d63, u, 0.3, v, 0.23, 0.045, 0.23)
      }
      break
    }
    case 'well':
      // Pale stone well with a purple shingle roof on dark timber posts, windlass, rope and bucket.
      part(round, stoneM, 0, 0.1, 0, 0.94, 0.2, 0.94)
      part(round, stoneL, 0, 0.26, 0, 0.76, 0.22, 0.76)
      part(round, 0x2c2622, 0, 0.39, 0, 0.56, 0.07, 0.56)
      part(round, waterB, 0, 0.4, 0, 0.46, 0.03, 0.46)
      for (const j of [-1, 1]) pole(timber, j * 0.3, 0.7, -0.02, 0.08, 1.0)
      box(timberD, 0, 0.98, -0.02, 0.78, 0.08, 0.08)
      part(round, timber, 0, 1.02, -0.02, 0.11, 0.66, 0.11, 0, 0, Math.PI / 2)
      roof(0, 1.1, -0.02, 0.96, 0.74, 0.32, purple, timber)
      pole(oak, 0.05, 0.8, 0.06, 0.035, 0.34)
      box(oak, 0.05, 0.61, 0.06, 0.17, 0.17, 0.17)
      box(0x8a5a34, 0.05, 0.71, 0.06, 0.14, 0.03, 0.14)
      break
    case 'firebrigade':
      // Fire Brigade: small pale stone station with a violet roof, open timber lantern on top and an arched door.
      box(rock, 0, 0.08, 0, 0.94, 0.16, 0.94)
      box(stoneM, 0, 0.48, 0, 0.82, 0.8, 0.8)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) for (let q = 0; q < 2; q++) box(stoneL, jx * 0.34, 0.36 + q * 0.34, jz * 0.34, 0.16, 0.28, 0.16)
      roof(0, 0.88, 0, 0.92, 0.9, 0.42, purple, wall)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) pole(timber, jx * 0.2, 1.28, jz * 0.16, 0.065, 0.5)
      for (const j of [-1, 1]) {
        box(timberD, j * 0.2, 1.36, 0, 0.055, 0.055, 0.36)
        box(timberD, 0, 1.36, j * 0.16, 0.42, 0.055, 0.055)
      }
      box(oak, 0, 1.54, 0, 0.52, 0.055, 0.42)
      hipRoof(0, 1.57, 0, 0.58, 0.5, 0.34, purple)
      box(stoneL, 0, 0.68, 0.4, 0.5, 0.16, 0.08)
      for (const j of [-1, 1]) box(stoneL, j * 0.22, 0.46, 0.4, 0.12, 0.56, 0.08)
      box(dark, 0, 0.38, 0.415, 0.32, 0.52, 0.04)
      box(oak, 0, 0.36, 0.43, 0.26, 0.46, 0.03)
      part(round, 0xb5442b, 0.32, 0.2, 0.3, 0.16, 0.24, 0.16)
      box(0x5a5d63, 0.32, 0.26, 0.3, 0.17, 0.04, 0.17)
      break

    case 'garden':
      // Formal garden: clipped dark hedges in four corners, pale cross paths and little flower clusters.
      box(0x6fa24c, 0, 0.035, 0, 0.96, 0.07, 0.96)
      box(0xe6d5a6, 0, 0.075, 0, 0.26, 0.025, 0.92)
      box(0xe6d5a6, 0, 0.075, 0, 0.92, 0.025, 0.26)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          box(hedge, jx * 0.3, 0.2, jz * 0.3, 0.34, 0.26, 0.34)
          box(0x2f7a3e, jx * 0.3, 0.35, jz * 0.3, 0.26, 0.07, 0.26)
          for (let n = 0; n < 3; n++)
            part(
              stone,
              [0xe7544f, 0xf1c44d, 0xf2eee0][n],
              jx * 0.3 + Math.cos(n * 2.1) * 0.11,
              0.42,
              jz * 0.3 + Math.sin(n * 2.1) * 0.11,
              0.09,
              0.09,
              0.09,
            )
        }
      part(stone, 0xe9e3d2, 0, 0.13, 0, 0.22, 0.12, 0.22)
      break
    case 'caretaker': {
      // Cemetery Caretaker: small orange-roofed timber shed with smoking chimney plus low grey stone walls around plots.
      box(0x7fa362, 0, 0.03, 0, 0.96, 0.06, 0.96)
      box(timber, -0.22, 0.34, -0.2, 0.52, 0.5, 0.52)
      box(plaster, -0.22, 0.4, 0.065, 0.36, 0.28, 0.03)
      roof(-0.22, 0.6, -0.2, 0.64, 0.62, 0.42, roofO, timber)
      box(rock, -0.1, 0.66, -0.36, 0.11, 0.46, 0.11)
      box(0x857a70, -0.1, 0.92, -0.36, 0.15, 0.08, 0.15)
      box(dark, -0.22, 0.26, 0.07, 0.2, 0.36, 0.035)
      const wallK = 0x8b9197
      for (const v of [0.14, 0.44]) box(wallK, 0.28, 0.16, v, 0.46, 0.24, 0.12)
      for (const u of [0.06, 0.5]) box(wallK, u, 0.16, 0.3, 0.12, 0.24, 0.52)
      box(wallK, 0.28, 0.32, 0.14, 0.12, 0.12, 0.14)
      for (const [u, v] of [[0.22, 0.26], [0.38, 0.26], [0.3, 0.38]]) box(0xb6b3a6, u, 0.2, v, 0.13, 0.26, 0.07)
      break
    }
    case 'cemetery':
      // Dark lawn with pale stone kerb and rows of small grey tombstones.
      box(0x6f9c55, 0, 0.035, 0, 0.98, 0.07, 0.98)
      for (const j of [-1, 1]) {
        box(stoneL, 0, 0.07, j * 0.44, 0.9, 0.09, 0.08)
        box(stoneL, j * 0.44, 0.07, 0, 0.08, 0.09, 0.84)
      }
      for (let n = 0; n < 7; n++) {
        const u = ((n % 3) - 1) * 0.27,
          v = (Math.floor(n / 3) - 0.55) * 0.3
        box(n % 3 === 1 ? 0xb7b4a6 : 0x9c9d94, u, 0.22 + (n % 2) * 0.02, v, 0.15, 0.28 + (n % 2) * 0.04, 0.08, 0, (n % 3 - 1) * 0.06)
        box(0xc7c4b5, u, 0.37 + (n % 2) * 0.02, v, 0.2, 0.07, 0.1)
      }
      part(round, 0x7f8a6a, 0.32, 0.13, 0.36, 0.2, 0.16, 0.2)
      break
    case 'chapel':
      // White plaster chapel with a steep terracotta roof, arched windows and a square bell tower on the right.
      box(rock, 0, 0.09, 0, 1.94, 0.18, 0.94)
      box(plaster, -0.32, 0.52, 0, 1.2, 0.82, 0.72)
      for (const j of [-1, 0, 1]) box(stoneL, -0.78 + j * 0.34, 0.44, 0.37, 0.14, 0.62, 0.06)
      roof(-0.32, 0.94, 0, 1.34, 0.88, 0.46, roofO, plaster)
      for (const u of [-0.62, -0.32, -0.02]) {
        box(dark, u, 0.52, 0.365, 0.14, 0.38, 0.03)
        box(stoneL, u, 0.73, 0.37, 0.2, 0.08, 0.05)
      }
      box(dark, -0.32, 0.34, 0.365, 0.24, 0.48, 0.045)
      box(oak, -0.32, 0.33, 0.388, 0.18, 0.42, 0.03)
      box(stoneL, -0.32, 0.1, 0.5, 0.45, 0.1, 0.16)
      box(plaster, 0.62, 0.76, 0, 0.52, 1.34, 0.6)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, 0.62 + jx * 0.21, 0.76, jz * 0.25, 0.12, 1.34, 0.12)
      box(stoneL, 0.62, 1.42, 0, 0.6, 0.12, 0.68)
      for (let n = -1; n <= 1; n++) box(stoneL, 0.62 + n * 0.18, 1.55, 0, 0.14, 0.2, 0.5)
      roof(0.62, 1.48, 0, 0.64, 0.72, 0.34, roofO, plaster)
      box(dark, 0.62, 0.9, 0.305, 0.16, 0.34, 0.03)
      box(dark, 0.62, 0.36, 0.305, 0.22, 0.5, 0.04)
      box(oak, 0.62, 0.35, 0.325, 0.17, 0.44, 0.03)
      box(gold, 0.62, 1.96, 0, 0.05, 0.42, 0.05)
      box(gold, 0.62, 2.04, 0, 0.26, 0.05, 0.05)
      break
    case 'church':
      // Dark grey stone church with a steep brown-red roof, buttresses, pale-trimmed crenellated tower and arched porch.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 2.94)
      box(0x8a949c, 0, 0.72, -0.16, 1.44, 1.1, 2.5)
      roof(0, 1.26, -0.16, 1.8, 2.56, 0.74, 0x96482a, 0x8a949c)
      for (const j of [-1, 1]) {
        for (let n = 0; n < 4; n++) box(stoneL, j * 0.76, 0.6, -1.02 + n * 0.56, 0.16, 0.92, 0.24)
        for (let n = 0; n < 3; n++) {
          box(dark, j * 0.726, 0.72, -0.74 + n * 0.56, 0.025, 0.52, 0.22)
          box(0x50606e, j * 0.74, 0.72, -0.74 + n * 0.56, 0.02, 0.4, 0.13)
        }
      }
      // tall dark stone tower at front-right with pale quoins and crenellated top
      box(0x7e8992, 0.62, 1.12, 0.96, 0.62, 2.0, 0.62)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) for (let q = 0; q < 4; q++)
        box(q % 2 ? stoneL : stoneM, 0.62 + jx * 0.25, 0.4 + q * 0.48, 0.96 + jz * 0.25, 0.14, 0.4, 0.14)
      box(stoneM, 0.62, 2.14, 0.96, 0.76, 0.14, 0.76)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, 0.62 + jx * 0.28, 2.3, 0.96 + jz * 0.28, 0.2, 0.2, 0.2)
      box(stoneL, 0.62, 2.3, 0.96, 0.2, 0.2, 0.74)
      for (let n = 0; n < 2; n++) {
        box(dark, 0.62, 1.28 + n * 0.5, 1.275, 0.12, 0.32, 0.03)
        box(dark, 0.935, 1.28 + n * 0.5, 0.96, 0.03, 0.32, 0.12)
      }
      // arched front porch with small gable and steps
      box(stoneL, -0.3, 0.68, 1.26, 0.64, 1.0, 0.34)
      roof(-0.3, 1.16, 1.26, 0.78, 0.46, 0.34, 0x96482a, stoneL)
      box(dark, -0.3, 0.52, 1.44, 0.36, 0.82, 0.05)
      box(oak, -0.3, 0.5, 1.46, 0.28, 0.74, 0.03)
      for (const j of [-1, 1]) box(stoneL, -0.3 + j * 0.24, 0.74, 1.44, 0.12, 0.96, 0.08)
      for (let n = 0; n < 2; n++) box(n % 2 ? stoneL : stoneM, -0.3, 0.06 + n * 0.08, 1.54 + n * 0.07, 0.66, 0.09, 0.14)
      break
    case 'library':
      // Grey blocky stone library with pale quoins, violet roof and an arched doorway reached by steps.
      box(rock, 0, 0.08, 0, 0.95, 0.16, 0.95)
      box(stoneM, 0, 0.62, -0.04, 0.84, 0.98, 0.8)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.37, 0.62, -0.04 + jz * 0.35, 0.16, 0.96, 0.16)
      roof(0, 1.1, -0.06, 0.94, 0.9, 0.5, purple, wall)
      box(stoneL, 0, 0.54, 0.38, 0.56, 0.85, 0.2)
      box(dark, 0, 0.42, 0.49, 0.3, 0.6, 0.045)
      box(oak, 0, 0.4, 0.51, 0.24, 0.54, 0.03)
      for (const j of [-1, 1]) box(stoneL, j * 0.2, 0.86, 0.48, 0.13, 0.18, 0.08)
      box(stoneL, 0, 0.98, 0.48, 0.54, 0.13, 0.08)
      for (let n = 0; n < 2; n++) box(n % 2 ? stoneL : stoneM, 0, 0.06 + n * 0.08, 0.56 + n * 0.06, 0.5, 0.09, 0.12)
      box(gold, 0, 1.42, 0.26, 0.16, 0.2, 0.04)
      box(cream, 0, 1.42, 0.28, 0.1, 0.13, 0.02)
      break
    case 'clinic':
      // Grey stone clinic block with pale quoins, small orange roof, arched doorway, red cross plaque and green herb planters.
      box(rock, 0, 0.08, 0, 0.95, 0.16, 0.95)
      box(stoneM, 0, 0.6, -0.02, 0.84, 0.92, 0.8)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.37, 0.6, -0.02 + jz * 0.35, 0.16, 0.9, 0.16)
      roof(0, 1.06, -0.06, 0.92, 0.86, 0.46, roofO, wall)
      box(stoneL, 0, 0.92, 0.4, 0.56, 0.14, 0.1)
      for (const j of [-1, 1]) box(stoneL, j * 0.22, 0.62, 0.4, 0.13, 0.62, 0.1)
      box(dark, 0, 0.52, 0.42, 0.32, 0.72, 0.05)
      for (const j of [-1, 1]) {
        box(0x5a4a36, j * 0.34, 0.18, 0.4, 0.24, 0.24, 0.24)
        box(0x3f7a35, j * 0.34, 0.34, 0.4, 0.26, 0.12, 0.26)
        part(stone, 0x6fa54a, j * 0.34, 0.44, 0.4, 0.2, 0.13, 0.2)
      }
      box(red, 0, 0.99, 0.455, 0.16, 0.05, 0.03)
      box(red, 0, 0.99, 0.455, 0.05, 0.16, 0.03)
      break
    case 'hospital':
      // Pale stone classical hospital: colonnaded front with flat entablature frame, inner orange roof, arches, steps and planters.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(stoneM, 0, 0.78, -0.32, 1.62, 1.14, 1.18)
      roof(0, 1.34, -0.32, 1.74, 1.32, 0.48, roofO, wall)
      for (const u of [-0.75, -0.25, 0.25, 0.75]) {
        box(stoneL, u, 0.86, 0.66, 0.2, 1.42, 0.2)
        box(stoneM, u, 0.2, 0.66, 0.28, 0.22, 0.28)
        box(stoneL, u, 1.58, 0.66, 0.26, 0.14, 0.26)
      }
      box(stoneL, 0, 1.66, 0.66, 1.9, 0.16, 0.28)
      for (const j of [-1, 1]) box(stoneL, j * 0.86, 1.66, -0.02, 0.2, 0.16, 1.54)
      box(stoneL, 0, 1.66, -0.72, 1.9, 0.16, 0.22)
      for (const j of [-1, 1]) {
        box(0x2f6b35, j * 0.84, 0.42, -0.88, 0.26, 0.46, 0.26)
        part(stone, 0x4a8a3f, j * 0.84, 0.72, -0.88, 0.24, 0.26, 0.24)
      }
      box(stoneL, 0, 1.12, 0.3, 0.66, 0.18, 0.12)
      for (const j of [-1, 1]) box(stoneL, j * 0.26, 0.76, 0.3, 0.14, 0.84, 0.12)
      box(dark, 0, 0.66, 0.33, 0.38, 0.85, 0.05)
      box(oak, 0, 0.64, 0.35, 0.3, 0.78, 0.03)
      for (let n = 0; n < 3; n++) box(n % 2 ? stoneL : stoneM, 0, 0.06 + (2 - n) * 0.08, 0.6 + n * 0.09, 0.9, 0.1, 0.14)
      for (const j of [-1, 1]) {
        box(0x37552f, j * 0.78, 0.26, 0.84, 0.3, 0.22, 0.2)
        part(stone, 0x4b8a3f, j * 0.78, 0.42, 0.84, 0.24, 0.2, 0.24)
      }
      break
    case 'fountain': {
      // Octagonal pale basin of bright blue water with a white central jet, ringed by eight stepping stones.
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * Math.PI * 2
        box(n % 2 ? 0xdad6c5 : 0xc9c5b2, Math.cos(a) * 0.64, 0.035, Math.sin(a) * 0.64, 0.2, 0.05, 0.13, -a)
      }
      part(round, stoneM, 0, 0.1, 0, 0.82, 0.18, 0.82)
      part(round, stoneL, 0, 0.22, 0, 0.78, 0.14, 0.78)
      part(round, white, 0, 0.32, 0, 0.8, 0.08, 0.8)
      part(round, waterB, 0, 0.33, 0, 0.64, 0.045, 0.64)
      part(round, waterL, -0.13, 0.362, -0.1, 0.26, 0.012, 0.1)
      part(round, stoneL, 0, 0.5, 0, 0.18, 0.34, 0.18)
      part(round, white, 0, 0.68, 0, 0.36, 0.08, 0.36)
      part(round, waterB, 0, 0.73, 0, 0.26, 0.025, 0.26)
      for (let n = 0; n < 6; n++) {
        const a = (n / 6) * Math.PI * 2
        part(stone, 0xf4f8fa, Math.cos(a) * 0.1, 0.82 + (n % 2) * 0.04, Math.sin(a) * 0.1, 0.09, 0.24, 0.09)
      }
      part(round, 0xf4f8fa, 0, 0.94, 0, 0.14, 0.2, 0.14)
      break
    }
    case 'bigfountain': {
      // Large Fountain: wide octagonal pool, two tiered white bowls with cascades, radial stepping stones.
      for (let n = 0; n < 12; n++) {
        const a = (n / 12) * Math.PI * 2
        box(n % 2 ? 0xdad6c5 : 0xc9c5b2, Math.cos(a) * 1.26, 0.04, Math.sin(a) * 1.26, 0.28, 0.055, 0.18, -a)
      }
      part(round, stoneM, 0, 0.11, 0, 1.92, 0.2, 1.92)
      part(round, stoneL, 0, 0.24, 0, 1.88, 0.16, 1.88)
      part(round, white, 0, 0.35, 0, 1.9, 0.09, 1.9)
      part(round, waterB, 0, 0.365, 0, 1.62, 0.05, 1.62)
      part(round, waterL, -0.36, 0.4, -0.24, 0.7, 0.014, 0.16)
      part(round, stoneL, 0, 0.52, 0, 0.46, 0.34, 0.46)
      part(round, white, 0, 0.74, 0, 0.96, 0.11, 0.96)
      part(round, waterB, 0, 0.805, 0, 0.78, 0.03, 0.78)
      part(round, stoneL, 0, 0.96, 0, 0.22, 0.42, 0.22)
      part(round, white, 0, 1.2, 0, 0.5, 0.1, 0.5)
      part(round, waterB, 0, 1.27, 0, 0.38, 0.03, 0.38)
      part(round, 0xf4f8fa, 0, 1.44, 0, 0.2, 0.3, 0.2)
      for (let n = 0; n < 6; n++) {
        const a = (n / 6) * Math.PI * 2
        box(0xf0f8fb, Math.cos(a) * 0.33, 1.04, Math.sin(a) * 0.33, 0.06, 0.38, 0.06, -a)
        box(0xf0f8fb, Math.cos(a) * 0.68, 0.58, Math.sin(a) * 0.68, 0.07, 0.34, 0.07, -a)
      }
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * Math.PI * 2
        part(stone, 0xf4f8fa, Math.cos(a) * 0.2, 1.36 + (n % 2) * 0.06, Math.sin(a) * 0.2, 0.11, 0.34, 0.1)
      }
      break
    }

    case 'bathhouse': {
      // Bath House: pale stone courtyard complex with crenellated wings, violet-roofed back wing, bright inner pool and cascades.
      box(rock, 0, 0.1, 0, 2.94, 0.2, 2.94)
      box(stoneM, 0, 0.3, 0, 2.8, 0.16, 2.8)
      box(stoneL, 0, 0.72, -1.16, 2.7, 0.86, 0.56)
      roof(0, 1.12, -1.16, 2.84, 0.74, 0.56, purple, wall)
      for (const j of [-1, 1]) {
        box(stoneL, j * 1.16, 0.64, 0.28, 0.5, 0.72, 2.1)
        for (let n = -2; n <= 2; n++) box(stoneL, j * 1.16, 1.1, 0.28 + n * 0.42, 0.56, 0.16, 0.24)
        for (let n = 0; n < 3; n++) box(dark, j * 0.905, 0.52, -0.24 + n * 0.6, 0.03, 0.34, 0.2)
      }
      for (const j of [-1, 1]) box(stoneL, j * 0.66, 0.62, 1.2, 0.82, 0.68, 0.44)
      box(stoneL, 0, 1.02, 1.2, 1.0, 0.16, 0.44)
      box(stoneL, 0, 0.32, 0.22, 1.7, 0.24, 1.5)
      box(waterB, 0, 0.45, 0.22, 1.42, 0.05, 1.22)
      box(waterL, -0.3, 0.48, 0.0, 0.5, 0.012, 0.07)
      box(waterL, 0.2, 0.48, 0.4, 0.42, 0.012, 0.06)
      part(round, stoneL, 0, 0.5, -0.46, 0.56, 0.3, 0.56)
      part(round, waterB, 0, 0.67, -0.46, 0.42, 0.04, 0.42)
      part(round, 0xf4f8fa, 0, 0.8, -0.46, 0.14, 0.22, 0.14)
      for (let n = 0; n < 2; n++) box(n % 2 ? stoneL : stoneM, 0, 0.08 + n * 0.09, 1.46 - n * 0.1, 1.0, 0.1, 0.16)
      for (const j of [-1, 1]) box(0x8ba0aa, j * 0.86, 0.3, 0.98, 0.1, 0.1, 0.7)
      break
    }
    case 'greatlibrary': {
      // Great Library: pale drum and colonnade under a vast violet faceted dome with pale ribs, lantern, front portico and violet side wings.
      box(rock, 0, 0.1, 0, 3.94, 0.2, 3.94)
      box(stoneL, 0, 0.26, 0, 3.78, 0.14, 3.78)
      box(stoneM, 0, 0.66, -0.2, 3.3, 0.82, 3.0)
      part(round, stoneL, 0, 1.28, -0.2, 2.86, 1.25, 2.86)
      part(round, stoneM, 0, 1.86, -0.2, 3.02, 0.16, 3.02)
      part(round, stoneL, 0, 1.98, -0.2, 3.08, 0.12, 3.08)
      for (let n = 0; n < 14; n++) {
        const a = (n / 14) * Math.PI * 2,
          u = Math.cos(a) * 1.5,
          v = -0.2 + Math.sin(a) * 1.5
        if (v > -0.6 || Math.abs(u) > 0.8) {
          pole(stoneL, u, 1.3, v, 0.17, 1.2)
          box(stoneM, u, 0.38, v, 0.24, 0.2, 0.24)
        }
      }
      part(stone, purple, 0, 2.86, -0.2, 2.72, 1.62, 2.72)
      part(stone, purpleL, -0.42, 3.16, -0.5, 1.5, 1.16, 1.5)
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * Math.PI * 2
        box(stoneL, Math.cos(a) * 0.68, 3.42, -0.2 + Math.sin(a) * 0.68, 1.64, 0.085, 0.16, -a, -0.65)
      }
      part(round, stoneL, 0, 3.68, -0.2, 0.56, 0.44, 0.56)
      part(round, white, 0, 3.92, -0.2, 0.7, 0.1, 0.7)
      part(cone, purple, 0, 4.18, -0.2, 0.38, 0.4, 0.38)
      part(stone, gold, 0, 4.46, -0.2, 0.11, 0.18, 0.11)
      box(stoneL, 0, 0.68, 1.42, 2.2, 1.06, 0.72)
      roof(0, 1.22, 1.42, 2.42, 0.86, 0.52, purple, wall)
      for (let n = 0; n < 5; n++) pole(stoneL, -0.82 + n * 0.41, 0.66, 1.82, 0.18, 1.16)
      box(stoneL, 0, 1.26, 1.82, 2.24, 0.14, 0.26)
      box(dark, 0, 0.62, 1.79, 0.62, 0.92, 0.07)
      box(oak, 0, 0.6, 1.81, 0.52, 0.84, 0.04)
      for (let n = 0; n < 3; n++) box(n % 2 ? stoneL : stoneM, 0, 0.06 + (2 - n) * 0.09, 1.92 + n * 0.085, 1.9 - n * 0.18, 0.1, 0.14)
      for (const j of [-1, 1]) {
        box(stoneL, j * 1.5, 0.72, 0.3, 0.62, 0.86, 1.6)
        roofZ(j * 1.5, 1.14, 0.3, 0.74, 1.72, 0.5, purple, wall)
        box(dark, j * 1.5, 0.6, 1.12, 0.25, 0.6, 0.05)
      }
      break
    }
    case 'cathedral': {
      // Gothic grey-slate cathedral: violet nave roof, twin front towers with tall violet spires, central crossing spire, rose window and steps.
      box(rock, 0, 0.12, 0, 2.94, 0.24, 4.94)
      box(stoneL, 0, 0.26, 0, 2.8, 0.12, 4.76)
      box(0x8b959d, 0, 0.86, -0.42, 2.3, 1.28, 3.56)
      roofZ(0, 1.46, -0.42, 2.2, 3.58, 0.94, purple, 0x8b959d)
      for (const j of [-1, 1]) {
        for (let n = 0; n < 5; n++) {
          box(stoneL, j * 1.22, 0.72, -1.9 + n * 0.7, 0.2, 1.05, 0.3)
          box(stoneL, j * 1.22, 1.34, -1.9 + n * 0.7, 0.16, 0.2, 0.22)
        }
        for (let n = 0; n < 5; n++) {
          box(dark, j * 1.155, 0.9, -1.76 + n * 0.62, 0.03, 0.55, 0.24)
          box(0x6f7d88, j * 1.17, 0.9, -1.76 + n * 0.62, 0.02, 0.42, 0.15)
        }
      }
      box(stoneL, 0, 0.92, 1.62, 2.5, 1.42, 0.62)
      roofZ(0, 1.62, 1.62, 2.36, 0.72, 0.66, purple, 0x8b959d)
      for (const j of [-1, 1]) {
        box(0x8b959d, j * 0.86, 1.28, 1.8, 0.62, 2.5, 0.62)
        for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, j * 0.86 + jx * 0.25, 1.28, 1.8 + jz * 0.25, 0.13, 2.48, 0.13)
        box(stoneL, j * 0.86, 2.52, 1.8, 0.76, 0.16, 0.76)
        for (let n = 0; n < 2; n++) {
          box(dark, j * 0.86, 1.7 + n * 0.44, 2.115, 0.14, 0.34, 0.03)
          box(dark, j * 0.86 + 0.315, 1.5 + n * 0.4, 1.8, 0.03, 0.32, 0.14)
        }
        part(cone, purple, j * 0.86, 3.16, 1.8, 0.88, 1.3, 0.88)
        part(stone, gold, j * 0.86, 3.86, 1.8, 0.08, 0.12, 0.08)
      }
      box(stoneL, 0, 2.12, -0.36, 0.98, 1.5, 0.98)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.44, 2.12, -0.36 + jz * 0.44, 0.16, 1.52, 0.16)
      for (const q of [-1, 1]) {
        box(0x8b959d, q * 0.5, 2.94, -0.36, 0.18, 0.2, 0.88)
        box(0x8b959d, 0, 2.94, -0.36 + q * 0.5, 0.76, 0.2, 0.16)
        box(dark, 0, 2.36, -0.36 + q * 0.49, 0.14, 0.5, 0.04)
      }
      part(cone, purple, 0, 3.56, -0.36, 0.94, 1.28, 0.94)
      box(gold, 0, 4.36, -0.36, 0.055, 0.46, 0.055)
      box(gold, 0, 4.48, -0.36, 0.3, 0.055, 0.055)
      part(round, 0x44546b, 0, 1.64, 1.95, 0.56, 0.06, 0.56, 0, Math.PI / 2)
      part(round, 0x86a6c4, 0, 1.64, 1.985, 0.4, 0.04, 0.4, 0, Math.PI / 2)
      box(dark, 0, 0.66, 1.95, 0.72, 1.02, 0.08)
      box(oak, 0, 0.64, 1.99, 0.62, 0.94, 0.04)
      for (const j of [-1, 1]) box(stoneL, j * 0.42, 0.9, 1.98, 0.14, 1.1, 0.1)
      box(stoneL, 0, 1.18, 1.98, 0.96, 0.14, 0.1)
      for (let n = 0; n < 3; n++) box(n % 2 ? stoneL : stoneM, 0, 0.07 + (2 - n) * 0.09, 2.08 + n * 0.085, 1.4 - n * 0.2, 0.1, 0.12)
      for (const j of [-1, 1]) for (const v of [-1.9, 1.15]) part(cone, purple, j * 1.16, 1.86, v, 0.24, 0.46, 0.24)
      break
    }
    case 'theatre': {
      // Theatre: half-timbered playhouse with a big golden thatched roof, open stage galleries and a stone gate tower at the right.
      box(0x9c9480, 0, 0.06, 0, 2.94, 0.12, 2.94)
      box(0xd9c089, 0, 0.14, 0.95, 2.2, 0.2, 0.72)
      for (let n = 0; n < 4; n++) box(0xc0a46e, 0, 0.22, 0.66 + n * 0.17, 2.1, 0.04, 0.16)
      box(stoneM, 0, 0.42, -0.42, 2.2, 0.58, 1.72)
      box(plaster, 0, 1.0, -0.42, 2.2, 0.62, 1.72)
      for (const j of [-1, 1]) for (let n = 0; n < 5; n++) box(timber, j * 1.06, 1.0, -1.12 + n * 0.35, 0.08, 0.64, 0.09)
      for (const v of [-1.28, 0.44]) for (let n = -2; n <= 2; n++) box(timber, n * 0.5, 1.0, v, 0.08, 0.64, 0.07)
      box(timberD, 0, 1.28, 0.44, 2.2, 0.09, 0.08)
      for (const r of [0, 1]) {
        box(oak, 0, 0.6 + r * 0.52, 0.46, 2.16, 0.08, 0.28)
        for (let n = -3; n <= 3; n++) box(cream, n * 0.31, 0.72 + r * 0.52, 0.56, 0.22, 0.14, 0.04)
      }
      for (const j of [-1, 1]) for (const v of [0.5, 0.1]) pole(timber, j * 1.02, 0.94, v, 0.09, 1.1)
      hipRoof(0, 1.32, -0.44, 2.5, 2.14, 0.82, roofY)
      box(timber, 0, 1.42, 0.64, 2.2, 0.09, 0.1)
      for (const j of [-1, 1]) pennant(j * 1.04, 2.06, 0.46, purple)
      box(stoneM, 1.02, 0.96, 1.12, 0.68, 1.74, 0.68)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, 1.02 + jx * 0.28, 0.96, 1.12 + jz * 0.28, 0.14, 1.72, 0.14)
      roofZ(1.02, 1.82, 1.12, 0.82, 0.82, 0.56, 0x4d6b9a, wall)
      box(dark, 1.02, 0.58, 1.46, 0.32, 0.82, 0.05)
      box(oak, 1.02, 0.56, 1.48, 0.26, 0.74, 0.03)
      box(stoneL, 1.02, 1.02, 1.465, 0.44, 0.14, 0.08)
      box(stoneL, 1.02, 0.06, 1.5, 0.6, 0.1, 0.16)
      break
    }
    case 'jousting': {
      // Jousting Arena: green tiltyard with central barrier, wooden grandstands under blue roofs, and striped tournament tents.
      box(0x79a84a, 0, 0.04, 0, 5.94, 0.08, 3.94)
      box(0xc9a86b, 0, 0.08, 0, 5.0, 0.04, 0.62)
      box(0xb98f56, 0, 0.1, 0, 4.6, 0.025, 0.3)
      for (let n = 0; n < 9; n++) {
        box(0x9a6b3b, -2.2 + n * 0.55, 0.24, 0, 0.07, 0.32, 0.07)
        box(oak, -2.2 + n * 0.55, 0.3, 0, 0.4, 0.055, 0.055)
      }
      for (const j of [-1, 1]) {
        for (let r = 0; r < 3; r++) {
          box([0x9a6b3b, 0xb5814a, 0xc99858][r], 0, 0.14 + r * 0.13, j * (1.36 + r * 0.17), 5.2, 0.14, 0.2)
          for (let n = 0; n < 10; n++)
            box(n % 2 ? 0x8a5a31 : 0x74482a, -2.34 + n * 0.52, 0.2 + r * 0.13, j * (1.36 + r * 0.17), 0.07, 0.1, 0.22)
        }
        for (let n = 0; n < 6; n++) pole(timber, -2.3 + n * 0.92, 0.72, j * 1.64, 0.11, 1.26)
        roof(0, 1.36, j * 1.62, 5.4, 0.64, 0.25, blueRoof, 0x2c4f8f)
        for (let n = 0; n < 3; n++) crest(-1.65 + n * 1.65, 0.96, j * 1.6, 0.6)
      }
      for (let r = 0; r < 2; r++) box(0xa67540, 2.62, 0.16 + r * 0.14, 0, 0.32, 0.14, 2.6 - r * 0.3)
      roofZ(2.66, 1.28, 0, 0.72, 2.9, 0.3, blueRoof, 0x2c4f8f)
      for (const v of [-0.8, 0, 0.8]) pole(timber, 2.94, 0.7, v, 0.1, 1.22)
      for (const [v, k1, k2] of [[-0.95, blue, white], [0, 0xe07a8a, white], [0.95, blue, white]]) {
        part(cone, k1, -2.42, 0.52, v, 0.86, 0.86, 0.86)
        part(cone, k2, -2.42, 0.9, v, 0.34, 0.3, 0.34)
        box(white, -2.42, 0.14, v, 0.5, 0.2, 0.5)
      }
      for (const u of [-2.86, 2.86]) for (const v of [-1.86, 1.86]) pennant(u, 1.5, v, blue)
      break
    }

    case 'lordlevi': {
      // Lord Levi: seated robed nobleman with a goat beside him on a pale stone plinth with corner blocks.
      plinth(0, 0, 1.9, 1.9, 0.34)
      const mk = 0xd6dad4,
        hi = 0xe7eae4,
        sh = 0xb3bab4,
        y0 = 0.34
      part(stone, mk, -0.14, y0 + 0.82, -0.32, 0.94, 1.5, 0.86)
      box(sh, -0.14, y0 + 0.16, -0.32, 0.8, 0.32, 0.68)
      box(mk, -0.14, y0 + 0.94, -0.08, 0.56, 0.52, 0.42, 0, 0.12)
      box(hi, -0.14, y0 + 1.16, -0.1, 0.36, 0.32, 0.32)
      part(stone, hi, -0.14, y0 + 1.4, -0.1, 0.34, 0.32, 0.34)
      box(sh, -0.14, y0 + 1.36, -0.27, 0.42, 0.15, 0.14)
      box(sh, 0.16, y0 + 0.84, 0.06, 0.2, 0.86, 0.2, 0, -0.16)
      box(hi, 0.36, y0 + 0.9, 0.22, 0.24, 0.6, 0.24)
      // seated goat facing forward
      part(stone, sh, 0.46, y0 + 0.42, 0.44, 0.56, 0.32, 0.3)
      box(hi, 0.38, y0 + 0.56, 0.44, 0.24, 0.34, 0.24)
      box(mk, 0.3, y0 + 0.7, 0.44, 0.2, 0.18, 0.2)
      for (const [u, v] of [[0.26, 0.36], [0.62, 0.36], [0.26, 0.52], [0.62, 0.52]]) box(sh, u, y0 + 0.02, v, 0.09, 0.24, 0.09)
      box(sh, 0.74, y0 + 0.52, 0.42, 0.18, 0.1, 0.12)
      for (const j of [-1, 1]) part(cone, hi, 0.34 + j * 0.07, y0 + 0.82, 0.42, 0.08, 0.32, 0.08, 0, j * 0.4)
      break
    }
    case 'queenbarbara': {
      // Queen Barbara: tall dark bronze-blue crowned queen in a long gown on a pale stepped plinth.
      plinth(0, 0, 1.74, 1.74, 0.28)
      const dk = 0x4c5866,
        dkD = 0x39434f,
        dkL = 0x66768a,
        y0 = 0.28
      part(cone, dk, 0, y0 + 0.82, 0, 1.12, 1.7, 0.92)
      box(dkD, 0, y0 + 0.18, 0, 0.9, 0.36, 0.76)
      for (let n = 0; n < 4; n++) box(dkL, -0.3 + n * 0.2, y0 + 0.4, 0.35, 0.07, 0.66, 0.05, 0, 0, 0.08)
      box(dkL, 0, y0 + 1.36, 0, 0.58, 0.5, 0.44)
      box(dkD, -0.36, y0 + 1.24, 0.12, 0.2, 0.62, 0.24, 0, 0.26)
      box(dkD, 0.36, y0 + 1.24, 0.12, 0.2, 0.62, 0.24, 0, -0.26)
      part(stone, dk, 0, y0 + 1.92, 0, 0.44, 0.5, 0.42)
      part(stone, dkL, 0, y0 + 2.14, -0.05, 0.48, 0.3, 0.36)
      box(gold - 0x3a3a3a, 0, y0 + 2.26, 0, 0.4, 0.13, 0.4)
      for (let n = -1; n <= 1; n++) part(cone, gold - 0x3a3a3a, n * 0.14, y0 + 2.39, 0, 0.09, 0.19, 0.09)
      box(dkL, 0, y0 + 1.54, 0.21, 0.26, 0.3, 0.09)
      break
    }
    case 'lordnextraztus': {
      // Lord Nextraztus: pale stone winged dragon statue holding a halberd on a plinth.
      plinth(0, 0, 1.92, 1.92, 0.28)
      const mk = 0xc9cec9,
        hi = 0xdfe3dd,
        sh = 0xaab1ac,
        y0 = 0.28
      part(stone, sh, 0.06, y0 + 0.28, 0.3, 1.0, 0.42, 0.62, 0.5)
      part(stone, mk, 0, y0 + 0.56, -0.08, 0.62, 0.56, 0.86, 0, 0, -0.2)
      part(stone, hi, 0, y0 + 0.98, -0.34, 0.4, 0.86, 0.4, 0, 0, -0.35)
      part(stone, hi, 0, y0 + 1.42, -0.56, 0.5, 0.36, 0.56)
      box(mk, 0, y0 + 1.34, -0.86, 0.3, 0.2, 0.36)
      for (const [u] of [[-0.16], [0.16]]) part(cone, sh, u, y0 + 1.7, -0.54, 0.11, 0.34, 0.11, 0, u > 0 ? -0.3 : 0.3)
      for (const j of [-1, 1]) {
        part(cone, mk, j * 0.72, y0 + 1.06, -0.06, 0.9, 1.52, 0.2, 0, j * 0.92)
        part(cone, sh, j * 0.98, y0 + 0.74, 0.04, 0.6, 1.06, 0.18, 0, j * 1.16)
        part(cone, hi, j * 0.5, y0 + 1.3, -0.08, 0.46, 0.98, 0.16, 0, j * 0.58)
      }
      for (const j of [-1, 1]) {
        box(mk, j * 0.3, y0 + 0.38, 0.28, 0.2, 0.62, 0.22, 0, j * 0.1)
        for (const n of [-1, 0, 1]) box(sh, j * 0.3 + n * 0.08, y0 + 0.06, 0.42, 0.06, 0.16, 0.14)
      }
      pole(sh, 0.5, y0 + 0.86, 0.34, 0.06, 2.3)
      part(cone, hi, 0.62, y0 + 2.02, 0.34, 0.24, 0.46, 0.08, 0, 0.6)
      box(hi, 0.42, y0 + 1.72, 0.34, 0.34, 0.08, 0.1, 0, 0.3)
      break
    }
    case 'valkyrie':
      // Victory Valkyrie: winged pale-stone warrior with spear and round shield on a small plinth.
      plinth(0, 0, 0.92, 0.92, 0.22)
      statueAt(0, 0, 'valkyrie', 1.02, 0.22)
      break

    case 'farm':
      // Tilled dark soil with chunky diagonal rows of bright lime-green crops, like the guide photo.
      box(0x4f3d27, 0, 0.025, 0, 0.99, 0.05, 0.99)
      for (let c = 0; c < 5; c++)
        for (let r = 0; r < 4; r++)
          box(
            [crop, 0xdee65c, 0xb5cc3e][(c + r) % 3],
            -0.34 + c * 0.17,
            0.1 + ((c + r) % 2) * 0.025,
            -0.36 + r * 0.24,
            0.125,
            0.13,
            0.215,
          )
      break
    case 'orchard':
      // Orchard: 3x3 dark-green apple trees with red apples inside a low oak rail frame.
      box(0x6f4a2c, 0, 0.04, 0, 1.94, 0.08, 1.94)
      box(0x79a04a, 0, 0.072, 0, 1.72, 0.03, 1.72)
      for (const j of [-1, 1]) {
        box(oak, 0, 0.13, j * 0.9, 1.86, 0.1, 0.1)
        box(oak, j * 0.9, 0.13, 0, 0.1, 0.1, 1.86)
      }
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const u = i * 0.56,
            v = j * 0.56
          pole(wood, u, 0.2, v, 0.07, 0.36)
          part(stone, i % 2 ? 0x246334 : 0x2c7039, u, 0.55, v, 0.66, 0.64, 0.66)
          part(stone, 0x3b8042, u - 0.12, 0.68, v - 0.1, 0.34, 0.3, 0.34)
          for (let n = 0; n < 3; n++)
            part(
              stone,
              apple,
              u + 0.24 * Math.cos(n * 2 + i),
              0.6 + 0.1 * Math.sin(n * 3 + j),
              v + 0.24 * Math.sin(n * 2 + j),
              0.11,
              0.12,
              0.11,
            )
        }
      break
    case 'granary': {
      // Small Granary: raised timber granary with plaster infill, stone piers, orange hip roof and a plank step.
      box(rock, 0, 0.07, 0, 0.94, 0.14, 1.92)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(rock, jx * 0.31, 0.14, jz * 0.7, 0.22, 0.22, 0.22)
      box(timber, 0, 0.3, 0, 0.84, 0.12, 1.62)
      box(plaster, 0, 0.64, -0.05, 0.7, 0.6, 1.38)
      for (const j of [-1, 1]) {
        for (const v of [-0.6, -0.2, 0.22, 0.62]) box(timber, j * 0.36, 0.64, v, 0.075, 0.6, 0.09)
        box(timber, j * 0.37, 0.42, -0.05, 0.05, 0.075, 1.5)
        box(timber, j * 0.37, 0.88, -0.05, 0.05, 0.075, 1.5)
        for (const v of [-0.42, 0.42]) box(timber, j * 0.385, 0.62, v, 0.045, 0.62, 0.08, 0, j * 0.55)
        box(timber, j * 0.25, 0.64, 0.66, 0.075, 0.6, 0.09)
      }
      box(timber, 0, 0.9, 0.66, 0.72, 0.08, 0.09)
      hipRoof(0, 0.94, -0.05, 1.02, 1.76, 0.56, roofO)
      box(dark, 0, 0.5, 0.645, 0.3, 0.5, 0.05)
      box(oak, 0, 0.49, 0.66, 0.24, 0.44, 0.03)
      box(plank, 0, 0.2, 0.86, 0.52, 0.1, 0.26)
      break
    }
    case 'biggranary': {
      // Granary: large dark-timber barn with steep orange-brown gable roof, plaster panels, big double doors and steps.
      box(rock, 0, 0.12, 0, 1.93, 0.24, 1.93)
      box(timber, 0, 0.62, 0, 1.74, 0.78, 1.72)
      for (const j of [-1, 1]) {
        for (const v of [-0.42, 0.42]) box(plaster, j * 0.875, 0.58, v, 0.035, 0.44, 0.6)
        for (const u of [-0.42, 0.42]) box(plaster, u, 0.58, j * 0.865, 0.6, 0.44, 0.035)
        box(timberD, j * 0.9, 0.66, 0, 0.07, 0.09, 1.72)
        for (const v of [-0.42, 0.42]) box(0x8f5a31, j * 0.9, 0.42, v, 0.06, 0.42, 0.07, 0, j * 0.35)
      }
      roof(0, 0.98, 0, 1.98, 1.98, 0.94, roofO, timber)
      box(timberD, 0, 0.56, 0.9, 0.86, 0.82, 0.09)
      box(dark, 0, 0.56, 0.93, 0.72, 0.72, 0.05)
      box(oak, -0.18, 0.56, 0.955, 0.32, 0.68, 0.03)
      box(oak, 0.18, 0.56, 0.955, 0.32, 0.68, 0.03)
      for (const y of [0.34, 0.8]) box(0x4b4640, 0, y, 0.975, 0.76, 0.055, 0.03)
      for (let n = 0; n < 2; n++) box(n % 2 ? plank : oak, 0, 0.07 + n * 0.08, 1.0 + n * 0.06, 0.84, 0.09, 0.14)
      break
    }
    case 'mill':
      // Windmill: stone base, white plaster tower, orange-brown cap; the rotating sails are added by the scenery sync.
      part(round, stoneM, 0, 0.16, 0, 0.84, 0.32, 0.84)
      for (const [u, v] of [[0.28, 0.28], [-0.28, 0.28], [0.28, -0.28], [-0.28, -0.28]]) box(stoneL, u, 0.14, v, 0.26, 0.24, 0.26)
      part(round, plaster, 0, 0.79, -0.02, 0.66, 1.06, 0.66)
      part(round, timber, 0, 1.24, -0.02, 0.7, 0.08, 0.7)
      part(cone, roofO, 0, 1.6, -0.02, 0.8, 0.62, 0.8)
      part(cone, roofOD, 0, 1.96, -0.02, 0.22, 0.2, 0.22)
      box(0x6b4a32, 0, 0.3, 0.36, 0.24, 0.42, 0.08)
      box(0x5a3c28, 0, 0.5, 0.36, 0.2, 0.08, 0.06)
      for (const j of [-1, 1]) box(timber, j * 0.3, 0.36, 0, 0.07, 0.36, 0.07, 0, -j * 0.3)
      break
    case 'bakery': {
      // Baker: plaster-and-timber bakery under a golden thatch roof, twin dark chimney stacks, brick oven, bread rack and flour sack.
      box(rock, 0, 0.09, 0, 0.94, 0.18, 1.94)
      box(plaster, 0, 0.55, -0.06, 0.78, 0.78, 1.56)
      roof(0, 0.94, -0.06, 0.98, 1.72, 0.52, roofY, plaster)
      for (const j of [-1, 1]) {
        for (const v of [-0.62, -0.2, 0.24, 0.64]) box(timber, j * 0.4, 0.55, v, 0.07, 0.8, 0.09)
        box(timber, j * 0.41, 0.38, -0.06, 0.05, 0.075, 1.62)
        box(timber, j * 0.41, 0.86, -0.06, 0.05, 0.075, 1.62)
      }
      for (const v of [-0.44, 0.14]) {
        box(0x5a5d66, -0.26, 1.26, v, 0.22, 0.84, 0.24)
        box(0x777b84, -0.26, 1.7, v, 0.28, 0.1, 0.3)
      }
      box(0xb98b6a, 0.14, 0.32, 0.72, 0.5, 0.52, 0.36)
      box(0x6b5140, 0.14, 0.28, 0.92, 0.32, 0.34, 0.06)
      part(round, 0x3b2a20, 0.14, 0.3, 0.95, 0.26, 0.05, 0.26, 0, Math.PI / 2)
      box(stoneL, 0.14, 0.64, 0.74, 0.56, 0.12, 0.34)
      box(timber, 0.14, 0.82, 0.88, 0.56, 0.065, 0.12)
      for (let n = 0; n < 4; n++) part(stone, 0xdca24c, -0.04 + n * 0.12, 0.9, 0.88, 0.09, 0.1, 0.09)
      for (const j of [-1, 1]) pole(timber, 0.14 + j * 0.24, 0.72, 0.88, 0.05, 0.56)
      box(dark, -0.16, 0.38, 0.73, 0.26, 0.5, 0.05)
      box(oak, -0.16, 0.37, 0.75, 0.2, 0.44, 0.03)
      part(stone, 0xe6dcc0, -0.32, 0.2, 0.86, 0.24, 0.26, 0.24)
      break
    }
    case 'fishery':
      // Fishing Hut: brown timber stilt hut on a plank deck with an orange roof, porch, barrels, crates and a net pole.
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) pole(timber, jx * 0.34, 0.2, jz * 0.36, 0.1, 0.42)
      for (const j of [-1, 1]) box(timberD, j * 0.34, 0.3, 0, 0.1, 0.1, 0.86)
      for (let n = 0; n < 5; n++) box(n % 2 ? oak : plank, 0, 0.37, -0.4 + n * 0.2, 0.96, 0.07, 0.19)
      box(timber, 0, 0.78, -0.14, 0.64, 0.7, 0.56)
      box(oak, 0, 0.82, 0.145, 0.4, 0.35, 0.04)
      box(dark, -0.1, 0.68, 0.15, 0.2, 0.36, 0.04)
      roof(0, 1.12, -0.14, 0.82, 0.86, 0.4, roofO, timber)
      for (const [u, v] of [[0.36, 0.38], [-0.36, 0.38]]) pole(timber, u, 0.68, v, 0.07, 0.62)
      box(oak, 0, 0.98, 0.38, 0.84, 0.07, 0.12)
      part(round, 0x8a5a34, 0.28, 0.62, 0.36, 0.17, 0.26, 0.17)
      box(0x5a5d63, 0.28, 0.68, 0.36, 0.18, 0.04, 0.18)
      box(oak, -0.34, 0.56, 0.38, 0.22, 0.2, 0.22)
      pole(timber, 0.4, 0.8, -0.36, 0.05, 1.0)
      box(0xd8c89a, 0.4, 1.2, -0.24, 0.04, 0.44, 0.28, 0, 0, 0.25)
      break
    case 'fishmonger':
      // Fishmonger: open timber fish market with red-orange and cream striped awnings, fish trays, hanging fish, crates and barrels.
      box(rock, 0, 0.07, 0, 0.9, 0.14, 1.9)
      for (const [u, v] of [[-0.34, -0.78], [0.34, -0.78], [-0.34, -0.08], [0.34, -0.08], [-0.34, 0.56], [0.34, 0.56]])
        pole(timber, u, 0.66, v, 0.065, 1.32)
      awning(0, 0.96, -0.42, 0.82, 1.0, 0.4, 0xd86b2c, cream)
      awning(0, 0.9, 0.5, 0.82, 0.62, 0.3, 0xd86b2c, cream)
      box(timberD, 0, 0.66, -0.42, 0.72, 0.08, 0.56)
      box(timber, 0, 0.5, -0.42, 0.64, 0.3, 0.36)
      for (let n = 0; n < 4; n++) {
        box(0x3d4a55, -0.24 + n * 0.16, 0.72, -0.42, 0.14, 0.06, 0.36)
        for (let k = 0; k < 3; k++)
          part(stone, k % 2 ? 0xb7ced8 : 0xd9e4e8, -0.24 + n * 0.16, 0.78, -0.54 + k * 0.12, 0.08, 0.07, 0.14)
      }
      box(oak, 0, 0.36, 0.56, 0.72, 0.28, 0.42)
      for (let n = 0; n < 4; n++) part(stone, n % 2 ? 0xb9cfda : 0xdfe8ec, -0.24 + n * 0.16, 0.54, 0.56, 0.11, 0.09, 0.24)
      box(timberD, 0, 0.94, 0.6, 0.8, 0.05, 0.05)
      for (let n = 0; n < 3; n++) {
        box(0x8a8f96, -0.24 + n * 0.24, 0.82, 0.6, 0.035, 0.2, 0.035)
        part(stone, 0xc9d6dc, -0.24 + n * 0.24, 0.68, 0.6, 0.08, 0.2, 0.07)
      }
      box(oak, -0.2, 0.2, 0.86, 0.26, 0.2, 0.24)
      part(round, 0x8a5a34, 0.28, 0.22, 0.86, 0.17, 0.26, 0.17)
      break
    case 'sty':
      // Swineherd: large fenced muddy paddock with two timber sheds and six pink pigs.
      box(0x8a7a5a, 0, 0.04, 0, 1.9, 0.08, 2.9)
      fence(1.86, 2.86, timber)
      box(timber, -0.56, 0.4, -0.7, 0.6, 0.62, 1.0)
      roof(-0.56, 0.76, -0.7, 0.74, 1.12, 0.42, roofO, timber)
      box(dark, -0.56, 0.34, -0.19, 0.34, 0.48, 0.04)
      box(timber, -0.56, 0.3, 0.46, 0.56, 0.4, 0.7)
      roof(-0.56, 0.56, 0.46, 0.7, 0.8, 0.36, 0x5a3e2c, timber)
      for (const [u, v, r] of [[0.04, -0.7, 0.4], [0.4, -0.32, -0.3], [0.18, 0.12, 0.8], [0.56, 0.42, 0.2], [0.02, 0.72, -0.5], [0.36, 0.98, 0.6]]) {
        part(stone, 0xf0a39a, u, 0.16, v, 0.3, 0.26, 0.2, r)
        part(stone, 0xf6b6ad, u + Math.cos(r) * 0.19, 0.2, v + Math.sin(r) * 0.19, 0.15, 0.14, 0.14)
        box(0xde8c84, u + Math.cos(r) * 0.27, 0.18, v + Math.sin(r) * 0.27, 0.06, 0.06, 0.08, r)
      }
      part(round, 0x6d5b44, 0.5, 0.08, -0.9, 0.44, 0.08, 0.44)
      break
    case 'butcher':
      // Butcher: open-fronted timber and plaster butchery with orange-brown roof, meat counter, hanging cuts and barrels.
      box(rock, 0, 0.07, 0, 0.92, 0.14, 1.92)
      box(plaster, -0.02, 0.52, -0.28, 0.78, 0.8, 1.06)
      roof(0, 0.92, -0.28, 0.94, 1.2, 0.46, roofO, plaster)
      for (const j of [-1, 1]) for (const v of [-0.66, 0.22, 0.74]) box(timber, j * 0.38, 0.62, v, 0.08, 0.86, 0.09)
      box(timberD, 0, 0.98, 0.48, 0.86, 0.09, 0.1)
      box(timberD, 0, 1.24, 0.48, 0.86, 0.08, 0.08)
      box(oak, 0, 0.36, 0.52, 0.8, 0.3, 0.42)
      box(timber, 0, 0.54, 0.52, 0.86, 0.08, 0.46)
      for (let n = 0; n < 3; n++) {
        part(round, 0xb5524a, -0.24 + n * 0.24, 0.76, 0.56, 0.16, 0.32, 0.16)
        part(round, 0xe6cdb0, -0.24 + n * 0.24, 0.76, 0.56, 0.07, 0.36, 0.07)
        box(0x8a8f96, -0.24 + n * 0.24, 0.98, 0.56, 0.03, 0.22, 0.03)
      }
      box(timberD, 0, 1.04, 0.16, 0.84, 0.06, 0.06)
      box(dark, 0.22, 0.42, 0.33, 0.36, 0.62, 0.05)
      part(round, 0x8a5a34, -0.28, 0.24, 0.84, 0.2, 0.32, 0.2)
      break

    case 'produce':
      // Produce Storage: orange-roofed timber barn with open loft, crates of pumpkins and apples and a banded barrel.
      box(rock, 0, 0.08, 0, 0.92, 0.16, 0.92)
      box(timber, 0, 0.5, -0.08, 0.76, 0.68, 0.7)
      box(plaster, 0, 0.58, 0.275, 0.5, 0.38, 0.04)
      box(dark, 0, 0.48, 0.285, 0.3, 0.42, 0.04)
      roof(0, 0.84, -0.08, 0.96, 0.88, 0.5, roofO, timber)
      for (const j of [-1, 1]) {
        box(oak, j * 0.3, 0.2, 0.42, 0.32, 0.26, 0.28)
        for (let n = 0; n < 3; n++)
          part(
            stone,
            j < 0 ? [0xe07a28, 0xd8662a, 0xe9a23a][n] : [0xc93a2c, 0xd94a35, 0xe7b23a][n],
            j * 0.3 - 0.1 + n * 0.1,
            0.37,
            0.42,
            0.14,
            0.14,
            0.15,
          )
      }
      part(round, 0x8a5a34, 0.36, 0.26, 0.02, 0.18, 0.34, 0.18)
      box(0x5a5d63, 0.36, 0.34, 0.02, 0.19, 0.045, 0.19)
      break
    case 'bigproduce': {
      // Large Produce Storage: long orange-roofed timber barn with double doors, porched shelves, crates and barrels.
      box(rock, 0, 0.08, 0, 1.94, 0.16, 0.92)
      box(timber, 0, 0.52, -0.04, 1.6, 0.72, 0.72)
      box(plaster, 0, 0.58, 0.325, 1.1, 0.34, 0.04)
      roof(0, 0.88, -0.04, 1.94, 0.9, 0.6, roofO, timber)
      box(dark, 0, 0.5, 0.33, 0.56, 0.66, 0.05)
      box(oak, -0.14, 0.5, 0.35, 0.24, 0.6, 0.03)
      box(oak, 0.14, 0.5, 0.35, 0.24, 0.6, 0.03)
      for (const j of [-1, 1]) pole(timber, j * 0.42, 0.54, 0.42, 0.08, 0.72)
      box(timberD, 0, 0.92, 0.42, 0.96, 0.08, 0.1)
      for (const u of [-0.74, 0.74]) {
        box(oak, u, 0.2, 0.5, 0.34, 0.28, 0.3)
        for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xe07a28 : 0xc93a2c, u - 0.1 + n * 0.1, 0.38, 0.5, 0.14, 0.14, 0.15)
      }
      for (const u of [-0.56, 0.56]) {
        part(round, 0x8a5a34, u, 0.23, 0.62, 0.17, 0.3, 0.17)
        box(0x5a5d63, u, 0.3, 0.62, 0.18, 0.04, 0.18)
      }
      break
    }
    case 'smallmarket':
      // Small Market: two compact striped stalls with a barrel, crate and produce.
      box(0xd6d2c3, 0, 0.03, 0, 0.94, 0.06, 0.94)
      for (const [u, v] of [[-0.4, -0.38], [-0.06, -0.38], [-0.4, 0.02], [-0.06, 0.02]]) pole(timber, u, 0.36, v, 0.05, 0.62)
      awning(-0.23, 0.66, -0.18, 0.5, 0.52, 0.28, 0xd86b2c, cream)
      box(oak, -0.23, 0.27, -0.18, 0.4, 0.22, 0.3)
      for (let n = 0; n < 3; n++) part(stone, [0xe7a83d, 0xc9442e, 0x7d9c3c][n], -0.33 + n * 0.1, 0.43, -0.18, 0.12, 0.12, 0.15)
      for (const [u, v] of [[0.1, 0.16], [0.44, 0.16], [0.1, 0.56], [0.44, 0.56]]) pole(timber, u, 0.34, v, 0.05, 0.58)
      awning(0.27, 0.62, 0.36, 0.5, 0.52, 0.28, 0xd86b2c, cream)
      box(oak, 0.27, 0.26, 0.36, 0.4, 0.22, 0.3)
      for (let n = 0; n < 3; n++) part(stone, [0xdfe4e6, 0xbfd0da, 0xe7c05a][n], 0.17 + n * 0.1, 0.42, 0.36, 0.13, 0.09, 0.22)
      part(round, 0x8a5a34, 0.38, 0.2, -0.34, 0.18, 0.28, 0.18)
      box(oak, -0.36, 0.19, 0.4, 0.22, 0.22, 0.22)
      break
    case 'market': {
      // Market: cobbled square with a purple-and-white striped stall, a golden striped stall, crates, barrels and a crest banner.
      box(0xd9d6c8, 0, 0.035, 0, 1.94, 0.07, 1.94)
      for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
          box((r + c) % 2 ? 0xcfccbd : 0xe3e0d3, -0.72 + c * 0.48, 0.08, -0.72 + r * 0.48, 0.45, 0.022, 0.45)
      for (const [u, v] of [[-0.82, -0.56], [-0.2, -0.56], [-0.82, 0.12], [-0.2, 0.12]]) pole(timber, u, 0.5, v, 0.07, 0.9)
      awning(-0.51, 0.94, -0.22, 0.72, 0.78, 0.36, 0x6a45c8, 0xece7da)
      box(oak, -0.51, 0.34, -0.22, 0.6, 0.3, 0.42)
      for (let n = 0; n < 4; n++)
        part(stone, [0xe7a83d, 0xc9442e, 0x7d9c3c, 0xd9b45a][n], -0.74 + n * 0.15, 0.55, -0.22, 0.15, 0.15, 0.18)
      for (const [u, v] of [[0.24, -0.52], [0.84, -0.52], [0.24, 0.18], [0.84, 0.18]]) pole(timber, u, 0.48, v, 0.07, 0.86)
      awning(0.54, 0.9, -0.17, 0.72, 0.78, 0.36, 0xe7b93a, cream)
      box(oak, 0.54, 0.32, -0.17, 0.6, 0.28, 0.42)
      for (let n = 0; n < 4; n++)
        part(stone, [0xdfe4e6, 0xbfd0da, 0x8a5a34, 0xe7b93a][n], 0.3 + n * 0.15, 0.53, -0.17, 0.15, 0.12, 0.2)
      for (const [u, v] of [[-0.56, 0.68], [-0.2, 0.74], [0.62, 0.62]]) {
        box(oak, u, 0.23, v, 0.3, 0.24, 0.28)
        box(0xd9b45a, u, 0.36, v, 0.24, 0.04, 0.22)
      }
      for (const [u, v] of [[0.24, 0.68], [0.86, 0.5]]) {
        part(round, 0x8a5a34, u, 0.25, v, 0.2, 0.36, 0.2)
        box(0x5a5d63, u, 0.33, v, 0.21, 0.05, 0.21)
      }
      for (let n = 0; n < 4; n++) part(stone, 0xe6dcc0, -0.1 + n * 0.11, 0.2, 0.5 + (n % 2) * 0.08, 0.24, 0.24, 0.22)
      pole(timber, -0.8, 0.92, -0.72, 0.075, 1.44)
      box(purple, -0.57, 1.26, -0.72, 0.42, 0.54, 0.045)
      part(cone, purple, -0.57, 0.94, -0.72, 0.28, 0.18, 0.28, 0, Math.PI)
      box(0xf3f1e6, -0.57, 1.3, -0.695, 0.2, 0.065, 0.025)
      box(0xf3f1e6, -0.57, 1.4, -0.695, 0.07, 0.2, 0.025)
      break
    }
    case 'noria': {
      // Noria: big wooden waterwheel scooping from a pale stone channel with bright blue water and a little orange lantern hut.
      box(stoneL, 0, 0.08, 0, 1.94, 0.14, 0.9)
      box(stoneM, 0, 0.16, 0, 1.94, 0.05, 0.74)
      box(waterB, 0, 0.15, 0.06, 1.9, 0.05, 0.42)
      box(stoneL, 0.55, 0.42, 0, 0.86, 0.62, 0.46)
      box(waterB, 0.55, 0.75, 0, 0.68, 0.05, 0.2)
      for (const j of [-1, 1]) box(white, 0.55, 0.8, j * 0.2, 0.9, 0.16, 0.08)
      const cx = -0.32,
        cy = 0.76
      for (let n = 0; n < 12; n++) {
        const a = (n / 12) * Math.PI * 2
        box(n % 2 ? 0x8b5a33 : 0xa9703f, cx + Math.cos(a) * 0.5, cy + Math.sin(a) * 0.5, 0.02, 0.19, 0.15, 0.34, 0, a + Math.PI / 2)
        box(0xd0a25c, cx + Math.cos(a) * 0.63, cy + Math.sin(a) * 0.63, 0.02, 0.19, 0.13, 0.18, 0, a + Math.PI / 2)
      }
      for (let n = 0; n < 6; n++) {
        const a = (n / 6) * Math.PI * 2
        box(oak, cx + Math.cos(a) * 0.26, cy + Math.sin(a) * 0.26, 0.02, 0.56, 0.08, 0.1, 0, a)
      }
      part(round, timber, cx, cy, 0.02, 0.24, 0.42, 0.24, 0, 0, Math.PI / 2)
      for (const j of [-1, 1]) {
        box(timberD, j * 0.34, 0.52, 0, 0.1, 0.9, 0.12)
        box(stoneM, j * 0.34, 0.12, 0, 0.26, 0.2, 0.3)
      }
      box(timberD, cx, cy, -0.06, 0.12, 0.12, 0.62)
      box(0xd0c5a9, 0.3, 0.82, -0.18, 0.24, 0.26, 0.24)
      roof(0.3, 0.96, -0.18, 0.3, 0.3, 0.2, roofO, timber)
      break
    }
    case 'aqueduct':
      // Elevated white stone channel carrying bright blue water on stone piers; runs the full tile so neighbours join into a line.
      for (const v of [-0.36, 0.36]) {
        box(stoneL, 0, 0.08, v, 0.8, 0.16, 0.24)
        box(stoneM, 0, 0.34, v, 0.56, 0.42, 0.2)
        box(stoneL, 0, 0.62, v, 0.72, 0.14, 0.24)
      }
      box(stoneL, 0, 0.78, 0, 0.8, 0.16, 1.0)
      box(waterB, 0, 0.87, 0, 0.56, 0.05, 1.0)
      box(waterL, -0.12, 0.9, -0.2, 0.2, 0.012, 0.34)
      for (const j of [-1, 1]) box(white, j * 0.34, 0.94, 0, 0.12, 0.16, 1.0)
      for (const v of [-0.5, 0.5]) box(white, 0, 0.9, v, 0.8, 0.2, 0.07)
      break
    case 'reservoir':
      // Reservoir: white stone tower with a cross-shaped bright blue water cap, pale ripples and a spillway box.
      box(rock, 0, 0.08, 0, 0.94, 0.16, 0.94)
      box(stoneL, 0, 0.38, 0, 0.82, 0.46, 0.82)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.36, 0.56, jz * 0.36, 0.2, 0.2, 0.2)
      box(stoneM, 0, 0.62, 0, 0.8, 0.1, 0.8)
      box(waterB, 0, 0.69, 0, 0.76, 0.06, 0.3)
      box(waterB, 0, 0.69, 0, 0.3, 0.06, 0.76)
      part(round, waterL, 0, 0.725, 0, 0.28, 0.02, 0.28)
      box(waterL, -0.28, 0.726, 0, 0.14, 0.012, 0.1)
      box(stoneM, 0.44, 0.38, 0.2, 0.2, 0.4, 0.26)
      box(waterB, 0.42, 0.44, 0.2, 0.16, 0.05, 0.2)
      break
    case 'bigreservoir':
      // Large Reservoir: white stone basin with a cross-shaped bright pool, round central fountain, corner towers and spillways.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(stoneL, 0, 0.34, 0, 1.84, 0.3, 1.84)
      for (const j of [-1, 1]) {
        box(white, j * 0.86, 0.62, 0, 0.2, 0.44, 1.86)
        box(white, 0, 0.62, j * 0.86, 1.86, 0.44, 0.2)
      }
      box(waterB, 0, 0.58, 0, 1.56, 0.06, 0.66)
      box(waterB, 0, 0.58, 0, 0.66, 0.06, 1.56)
      part(round, waterB, 0, 0.6, 0, 1.0, 0.05, 1.0)
      part(round, white, 0, 0.64, 0, 0.92, 0.06, 0.92)
      part(round, waterB, 0, 0.67, 0, 0.78, 0.04, 0.78)
      part(round, waterL, -0.16, 0.7, -0.08, 0.34, 0.012, 0.12)
      part(round, stoneL, 0, 0.74, 0, 0.2, 0.3, 0.2)
      part(round, 0xf4f8fa, 0, 0.94, 0, 0.16, 0.2, 0.16)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          box(stoneL, jx * 0.8, 0.62, jz * 0.8, 0.34, 0.72, 0.34)
          box(white, jx * 0.8, 0.98, jz * 0.8, 0.4, 0.12, 0.4)
          box(stoneM, jx * 0.8, 1.08, jz * 0.8, 0.22, 0.1, 0.22)
        }
      for (const j of [-1, 1]) {
        box(stoneL, j * 0.95, 0.44, 0, 0.14, 0.4, 0.46)
        box(waterB, j * 0.95, 0.66, 0, 0.08, 0.04, 0.34)
      }
      break

    case 'nursery':
      // Forester: open orange-roofed timber nursery shed with a work bench and three potted saplings at the front.
      box(0x6c8a4e, 0, 0.04, 0, 0.96, 0.08, 0.96)
      box(0x7a5a3a, 0, 0.065, 0, 0.86, 0.03, 0.86)
      for (const [u, v] of [[-0.34, -0.34], [0.34, -0.34], [-0.34, 0.02], [0.34, 0.02]]) box(timber, u, 0.5, v, 0.09, 0.94, 0.09)
      box(timber, 0, 0.62, -0.36, 0.78, 0.08, 0.08)
      box(timber, 0, 0.3, -0.36, 0.78, 0.08, 0.08)
      roof(0, 0.98, -0.16, 0.92, 0.74, 0.4, roofO, timber)
      box(timber, 0, 0.3, 0.16, 0.7, 0.1, 0.26)
      for (const [u, v, h] of [[-0.3, 0.38, 0.5], [0.0, 0.4, 0.62], [0.3, 0.36, 0.5]]) {
        part(round, 0x8f5a36, u, 0.16, v, 0.16, 0.18, 0.16)
        treeAt(u, v, h, 0x4f8f3f, true)
      }
      break
    case 'logger': {
      // Woodcutter: small orange-roofed timber hut with a stacked log pile, chopping stump and axe.
      box(0x6f8f52, 0, 0.03, 0, 0.96, 0.06, 0.96)
      box(timber, 0.12, 0.38, -0.14, 0.56, 0.54, 0.56)
      roof(0.12, 0.64, -0.14, 0.72, 0.68, 0.4, roofO, timber)
      box(dark, 0.12, 0.3, 0.15, 0.2, 0.38, 0.04)
      for (let n = 0; n < 4; n++)
        part(round, n % 2 ? 0x9f653c : 0x7e4c2d, -0.3, 0.13 + Math.floor(n / 2) * 0.15, 0.16 + (n % 2) * 0.1, 0.17, 0.62, 0.17, 0, Math.PI / 2)
      part(round, 0x7e4c2d, -0.3, 0.2, -0.34, 0.3, 0.34, 0.3)
      box(0xc7ae82, -0.3, 0.38, -0.34, 0.26, 0.025, 0.26)
      box(timberD, -0.18, 0.48, -0.34, 0.07, 0.46, 0.07, 0, -0.4)
      box(0x9aa0a6, -0.09, 0.44, -0.34, 0.16, 0.13, 0.05)
      break
    }
    case 'quarry':
      // Quarry: big pale grey boulder with an orange-timber gantry arch, hanging cut block and neat stone piles.
      box(0x9a8f78, 0, 0.07, 0, 0.93, 0.14, 0.93)
      part(stone, 0xbfc5c6, -0.14, 0.5, -0.22, 0.72, 0.7, 0.64)
      part(stone, 0xa0a6a8, -0.28, 0.38, 0.16, 0.46, 0.44, 0.44)
      for (const j of [-1, 1]) pole(timber, j * 0.3, 0.42, 0.24, 0.095, 0.84)
      box(oak, 0, 0.84, 0.24, 0.82, 0.11, 0.12)
      box(timberD, 0, 0.67, 0.24, 0.6, 0.075, 0.08, 0, 0, 0.55)
      pole(timberD, 0, 0.66, 0.24, 0.035, 0.42)
      part(stone, 0xc8c3b3, 0.02, 0.5, 0.22, 0.24, 0.2, 0.22)
      for (const [u, v, k] of [[0.28, -0.3, 0xc7c2b2], [0.32, 0.02, 0x9c9687], [0.24, 0.32, 0xb5b0a0]]) part(stone, k, u, 0.17, v, 0.3, 0.24, 0.3)
      break
    case 'bigquarry':
      // Large Quarry: rocky outcrop yard with two orange-roofed sheds, a big timber crane, and rows of cut stone blocks.
      box(0x9c8f77, 0, 0.06, 0, 2.94, 0.12, 2.94)
      box(0xb3a583, 0, 0.13, 0, 2.6, 0.06, 2.6)
      part(stone, 0xb9bfc1, -0.7, 0.56, -0.78, 1.05, 1.0, 0.9)
      part(stone, 0x9da3a6, 0.55, 0.48, -0.88, 0.95, 0.85, 0.8)
      part(stone, 0xc9cecd, -0.1, 0.42, -0.35, 0.7, 0.62, 0.62)
      for (const [u, v] of [[-0.86, 0.52], [0.72, 0.62]]) {
        box(timber, u, 0.42, v, 0.74, 0.62, 0.6)
        roof(u, 0.72, v, 0.9, 0.72, 0.42, roofO, timber)
        box(dark, u, 0.34, v + 0.31, 0.3, 0.46, 0.04)
      }
      for (const j of [-1, 1]) {
        pole(timber, j * 0.42, 0.84, 0.14, 0.12, 1.56)
        box(timberD, j * 0.34, 0.76, 0.14, 0.085, 0.08, 1.2, 0, j * 0.4)
      }
      box(oak, -0.3, 1.66, 0.14, 1.5, 0.11, 0.13, 0, 0.12)
      pole(timberD, 0.32, 1.3, 0.14, 0.035, 0.8)
      part(stone, 0xc7c2b2, 0.32, 0.85, 0.14, 0.42, 0.36, 0.4)
      for (let n = 0; n < 5; n++) {
        part(stone, n % 2 ? 0xc7c2b2 : 0xa5a090, -0.9 + n * 0.36, 0.22, 0.94, 0.32, 0.26, 0.32)
        if (n < 3) part(stone, n % 2 ? 0xa5a090 : 0xc7c2b2, -0.72 + n * 0.36, 0.45, 0.94, 0.26, 0.22, 0.26)
      }
      for (const u of [-1.16, 1.16]) for (const v of [-1.12, -0.6, 0.86]) pole(timber, u, 0.34, v, 0.1, 0.62)
      break
    case 'mine':
      // Iron Mine: grey rock mound with a heavy orange-timber portal frame, dark mine mouth, ore cart on rails and rust ore chunks.
      box(rock, 0, 0.07, 0, 0.92, 0.14, 0.92)
      part(stone, 0x8a9094, -0.02, 0.44, -0.26, 0.9, 0.82, 0.68)
      part(stone, 0x71777c, -0.3, 0.36, -0.1, 0.5, 0.52, 0.46)
      box(timber, 0, 0.36, 0.2, 0.62, 0.62, 0.16)
      box(dark, 0, 0.34, 0.24, 0.42, 0.6, 0.14)
      for (const j of [-1, 1]) box(oak, j * 0.3, 0.46, 0.27, 0.15, 0.86, 0.18)
      box(oak, 0, 0.88, 0.27, 0.86, 0.16, 0.2)
      box(timberD, 0, 1.0, 0.27, 0.64, 0.09, 0.22)
      box(oak, 0, 0.22, 0.62, 0.46, 0.24, 0.34)
      box(0x555a60, 0, 0.3, 0.62, 0.4, 0.1, 0.28)
      for (const j of [-1, 1]) part(round, 0x3d3f44, j * 0.2, 0.14, 0.72, 0.13, 0.07, 0.13, 0, 0, Math.PI / 2)
      for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xb4643a : 0x935432, -0.12 + n * 0.12, 0.4, 0.62, 0.2, 0.22, 0.22)
      for (const j of [-1, 1]) box(0x3d3f44, j * 0.19, 0.06, 0.42, 0.05, 0.05, 0.72)
      break
    case 'bigmine':
      // Large Iron Mine: grey rock mound with a wide timber portal, two orange-roofed sheds, ore carts on rails and rust-orange ore heaps.
      box(0x8e7f6a, 0, 0.06, 0, 2.94, 0.12, 2.94)
      box(0xa8987b, 0, 0.125, 0, 2.64, 0.05, 2.64)
      part(stone, 0x878c90, 0, 0.66, -0.72, 2.1, 1.3, 1.3)
      part(stone, 0x6f757a, -0.6, 0.5, -0.52, 1.1, 1.0, 1.0)
      part(stone, 0x9da2a5, 0.6, 0.46, -0.56, 1.0, 0.92, 0.95)
      box(dark, 0, 0.46, -0.16, 1.0, 0.92, 0.5)
      for (const j of [-1, 1]) box(oak, j * 0.56, 0.62, -0.1, 0.2, 1.24, 0.24)
      box(oak, 0, 1.24, -0.1, 1.42, 0.2, 0.28)
      for (let n = -2; n <= 2; n++) box(timberD, n * 0.3, 1.02, -0.08, 0.1, 0.18, 1.5)
      for (const [u, v] of [[-0.86, 0.62], [0.82, 0.66]]) {
        box(timber, u, 0.44, v, 0.82, 0.66, 0.72)
        roof(u, 0.76, v, 0.98, 0.86, 0.46, roofO, timber)
        box(dark, u, 0.36, v + 0.37, 0.34, 0.52, 0.04)
      }
      for (let n = 0; n < 6; n++)
        part(stone, n % 2 ? 0xb4643a : 0x935432, -0.96 + (n % 3) * 0.28, 0.22 + Math.floor(n / 3) * 0.2, 0.28 + (n % 2) * 0.16, 0.3, 0.28, 0.3)
      for (const [u, v] of [[0.5, 0.26], [0.28, 0.6]]) {
        box(oak, u, 0.24, v, 0.44, 0.24, 0.34)
        for (const j of [-1, 1]) part(round, 0x3d3f44, u + j * 0.2, 0.14, v + 0.1, 0.13, 0.07, 0.13, 0, 0, Math.PI / 2)
        for (let n = 0; n < 2; n++) part(stone, n % 2 ? 0xb4643a : 0x935432, u - 0.1 + n * 0.2, 0.42, v, 0.2, 0.22, 0.22)
      }
      for (const j of [-1, 1]) box(0x3d3f44, 0.38 + j * 0.14, 0.08, 0.42, 0.05, 0.05, 0.9)
      break
    case 'kiln': {
      // Charcoal Maker: brown earth mound kiln with radial retaining stakes, glowing orange vents, dark top hole and an orange lean-to.
      box(0x8a7a64, 0, 0.035, 0, 0.95, 0.07, 0.95)
      part(cone, 0x7a4a28, 0.05, 0.4, 0.04, 0.92, 0.72, 0.92)
      part(cone, 0x8d5730, 0.05, 0.64, 0.04, 0.66, 0.46, 0.66)
      part(cone, 0x6b3f22, 0.05, 0.86, 0.04, 0.34, 0.34, 0.34)
      part(round, 0x2e2724, 0.05, 0.99, 0.04, 0.2, 0.1, 0.2)
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * Math.PI * 2
        box(n % 2 ? 0x9a6336 : 0x84522c, 0.05 + Math.cos(a) * 0.44, 0.34, 0.04 + Math.sin(a) * 0.44, 0.12, 0.66, 0.12, -a, 0, 0.24)
      }
      for (const [a, y, sc, k] of [[0.7, 0.28, 1, 0xff9a2e], [2.4, 0.3, 0.9, 0xff7a22], [0.15, 0.56, 0.8, 0xffd24a], [3.1, 0.5, 0.7, 0xffb43a]]) {
        const r = 0.42 * sc
        box(k, 0.05 + Math.cos(a) * r, y, 0.04 + Math.sin(a) * r, 0.15, 0.15, 0.06, Math.PI / 2 - a)
      }
      for (const [u, v] of [[-0.44, 0.28], [-0.24, 0.4]]) pole(timber, u, 0.3, v, 0.06, 0.56)
      roof(-0.36, 0.58, 0.32, 0.42, 0.42, 0.28, roofO, timber)
      part(round, 0x8a5a34, -0.44, 0.14, 0.44, 0.14, 0.22, 0.14)
      break
    }
    case 'bigkiln':
      // Large Charcoal Maker: four smoking earth mound kilns with orange glows and stakes, a small orange lean-to and stacked logs.
      box(0x8a7a64, 0, 0.04, 0, 1.93, 0.08, 1.93)
      for (const [u, v, sc] of [[-0.48, -0.48, 0.86], [0.48, -0.46, 0.8], [-0.46, 0.48, 0.8], [0.48, 0.5, 0.9]]) {
        part(cone, 0x7a4a28, u, 0.3 + sc * 0.2, v, sc, sc * 0.8, sc)
        part(cone, 0x8d5730, u, 0.3 + sc * 0.56, v, sc * 0.64, sc * 0.44, sc * 0.64)
        part(cone, 0x6b3f22, u, 0.3 + sc * 0.8, v, sc * 0.3, sc * 0.32, sc * 0.3)
        for (let n = 0; n < 6; n++) {
          const a = (n / 6) * Math.PI * 2
          box(n % 2 ? 0x9a6336 : 0x84522c, u + Math.cos(a) * sc * 0.46, 0.32, v + Math.sin(a) * sc * 0.46, 0.11, 0.56, 0.11)
        }
        box(0xff9a2e, u, 0.3 + sc * 0.3, v + sc * 0.36, 0.2, 0.16, 0.06)
        box(0xffd24a, u - 0.08, 0.3 + sc * 0.42, v + sc * 0.24, 0.12, 0.12, 0.05)
      }
      box(timber, 0, 0.24, -0.02, 0.46, 0.42, 0.5)
      roof(0, 0.46, -0.02, 0.56, 0.58, 0.3, roofO, timber)
      for (let n = 0; n < 4; n++)
        part(round, n % 2 ? 0x9f653c : 0x7e4c2d, -0.24 + (n % 2) * 0.12, 0.18 + Math.floor(n / 2) * 0.13, 0.8, 0.14, 0.5, 0.14, 0, Math.PI / 2)
      break
    case 'smith':
      // Blacksmith: pale stone forge under a steep orange-brown roof, white stone arcade, tall smoking chimney, timber lean-to, anvil and barrels.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(stoneM, 0.28, 0.66, -0.28, 1.2, 0.98, 1.2)
      roof(0.28, 1.14, -0.28, 1.38, 1.38, 0.64, roofO, wall)
      for (const u of [0.02, 0.46, 0.88]) {
        box(stoneL, u, 0.62, 0.46, 0.2, 1.2, 0.2)
        box(stoneL, u, 0.12, 0.46, 0.28, 0.16, 0.28)
        box(stoneL, u, 1.24, 0.46, 0.3, 0.16, 0.3)
      }
      box(stoneL, 0.45, 1.36, 0.46, 1.06, 0.14, 0.26)
      box(dark, 0.45, 0.6, 0.36, 0.82, 0.94, 0.08)
      part(stone, 0xff8d25, 0.45, 0.34, 0.45, 0.5, 0.34, 0.28)
      box(0x292a2f, 0.45, 0.25, 0.56, 0.3, 0.16, 0.06)
      box(0x5c6069, -0.66, 1.06, -0.52, 0.36, 2.02, 0.36)
      box(0x777b84, -0.66, 2.1, -0.52, 0.46, 0.14, 0.46)
      box(0x4c5058, -0.66, 0.9, -0.52, 0.5, 0.24, 0.5)
      for (const [u, v] of [[-0.82, 0.36], [-0.4, 0.36], [-0.82, 0.84], [-0.4, 0.84]]) box(timber, u, 0.4, v, 0.09, 0.72, 0.09)
      awning(-0.61, 0.78, 0.6, 0.58, 0.66, 0.28, 0xa25c2c, roofOD)
      box(timberD, -0.61, 0.32, 0.6, 0.52, 0.22, 0.42)
      box(0x4b4f57, 0.18, 0.2, 0.88, 0.34, 0.18, 0.26)
      box(0x6d727a, 0.18, 0.32, 0.88, 0.42, 0.1, 0.2)
      part(round, 0x8a5a34, 0.8, 0.22, 0.84, 0.22, 0.34, 0.22)
      box(0x5a5d63, 0.8, 0.3, 0.84, 0.23, 0.045, 0.23)
      for (let n = 0; n < 3; n++) box(0xadb1b4, 0.52 + n * 0.12, 0.44, 0.86, 0.055, 0.6, 0.055, 0, 0.2)
      break
    case 'mason':
      // Mason: pale stone arched workshop with stacked orange roofs, timber upper storey, porch roof and a timber crane lifting a block.
      box(rock, 0, 0.09, 0, 0.94, 0.18, 1.94)
      box(stoneL, 0, 0.5, 0.56, 0.78, 0.82, 0.76)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneM, jx * 0.33, 0.5, 0.56 + jz * 0.32, 0.14, 0.82, 0.14)
      box(dark, 0, 0.4, 0.95, 0.32, 0.62, 0.05)
      box(oak, 0, 0.38, 0.97, 0.26, 0.56, 0.03)
      for (const j of [-1, 1]) box(stoneL, j * 0.21, 0.72, 0.95, 0.13, 0.28, 0.07)
      box(stoneL, 0, 0.86, 0.95, 0.55, 0.12, 0.07)
      box(plaster, 0, 0.94, 0.18, 0.78, 0.5, 1.2)
      for (const j of [-1, 1]) for (const v of [-0.28, 0.18, 0.64]) box(timber, j * 0.4, 0.94, v, 0.07, 0.52, 0.08)
      for (const v of [-0.34, 0.66]) for (let n = -1; n <= 1; n++) box(timber, n * 0.28, 0.94, v, 0.07, 0.52, 0.06)
      roof(0, 1.18, 0.14, 0.98, 1.34, 0.52, roofO, wall)
      roof(0, 0.72, 0.78, 0.9, 0.42, 0.26, roofO, wall)
      pole(timber, 0.28, 1.06, -0.74, 0.1, 1.9)
      box(timberD, 0.38, 1.9, -0.74, 1.4, 0.1, 0.12, 0, 0.52)
      pole(timberD, 0.72, 1.5, -0.74, 0.035, 0.78)
      part(stone, 0xc7c2b2, 0.72, 1.04, -0.74, 0.38, 0.32, 0.36)
      box(oak, 0.28, 0.74, -0.74, 0.16, 0.08, 0.82, 0, 0.5)
      for (const [u, v] of [[-0.26, -0.62], [-0.02, -0.78]]) part(stone, 0xc7c2b2, u, 0.2, v, 0.3, 0.24, 0.3)
      break
    case 'smallstockpile':
      // Small Stockpile: low timber platform with four capped corner posts and a few crates, a rock and a barrel.
      box(timberD, 0, 0.08, 0, 0.92, 0.16, 0.92)
      for (let n = 0; n < 4; n++) box(n % 2 ? 0xa56c3d : 0x94602f, 0, 0.18, -0.33 + n * 0.22, 0.82, 0.08, 0.2)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          box(timber, jx * 0.38, 0.36, jz * 0.38, 0.16, 0.46, 0.16)
          box(oak, jx * 0.38, 0.62, jz * 0.38, 0.22, 0.08, 0.22)
        }
      box(oak, -0.14, 0.3, 0.02, 0.28, 0.22, 0.28)
      box(oak, 0.18, 0.28, -0.12, 0.24, 0.2, 0.24)
      part(stone, rock, 0.16, 0.3, 0.2, 0.26, 0.22, 0.26)
      break
    case 'warehouse':
      // Storehouse: plaster-and-timber warehouse with orange roof, double doors, crates and a timber hoist arm.
      box(rock, 0, 0.08, 0, 1.94, 0.16, 0.92)
      box(plaster, 0, 0.52, 0, 1.72, 0.72, 0.74)
      for (const v of [-0.38, 0.38]) for (let n = 0; n < 5; n++) box(timber, -0.8 + n * 0.4, 0.52, v, 0.08, 0.74, 0.06)
      for (const j of [-1, 1]) {
        for (const v of [-0.38, 0.38]) box(timber, j * 0.86, 0.52, v, 0.07, 0.74, 0.07)
        box(timber, j * 0.86, 0.86, 0, 0.06, 0.08, 0.8)
      }
      roof(0, 0.86, 0, 1.98, 0.98, 0.52, roofO, plaster)
      box(timberD, 0, 0.48, 0.4, 0.86, 0.76, 0.08)
      box(dark, 0, 0.46, 0.42, 0.74, 0.68, 0.05)
      box(oak, -0.19, 0.46, 0.445, 0.34, 0.64, 0.03)
      box(oak, 0.19, 0.46, 0.445, 0.34, 0.64, 0.03)
      for (const u of [-0.72, 0.72]) {
        box(oak, u, 0.2, 0.52, 0.3, 0.26, 0.28)
        box(0xd9b45a, u, 0.34, 0.52, 0.24, 0.035, 0.22)
      }
      pole(timber, 0.82, 1.16, -0.2, 0.075, 1.1)
      box(oak, 0.6, 1.46, -0.2, 0.52, 0.085, 0.085, 0, -0.36)
      box(dark, 0.38, 1.28, -0.2, 0.04, 0.36, 0.04)
      break
    case 'stockpile': {
      // Stockpile: open-sided timber shelter with an orange gable roof on tall posts over a raised plank deck, logs, stone and crates.
      box(timberD, 0, 0.1, 0, 1.9, 0.2, 1.9)
      for (let n = 0; n < 7; n++) box(n % 2 ? 0xa56c3d : 0x94602f, 0, 0.21, -0.78 + n * 0.26, 1.76, 0.06, 0.24)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          box(timber, jx * 0.74, 0.34, jz * 0.6, 0.19, 0.44, 0.19)
          pole(timber, jx * 0.74, 0.78, jz * 0.56, 0.11, 1.02)
        }
      for (const j of [-1, 1]) box(timberD, 0, 1.26, j * 0.56, 1.66, 0.09, 0.1)
      roof(0, 1.32, 0, 2.02, 1.56, 0.54, roofO, roofOD)
      for (let n = 0; n < 6; n++)
        part(round, n % 2 ? 0x9f653c : 0x7e4c2d, -0.6 + (n % 3) * 0.14, 0.33 + Math.floor(n / 3) * 0.13, -0.36, 0.16, 0.62, 0.16, 0, Math.PI / 2)
      for (const [u, v, k] of [[0.34, -0.34, rock], [0.56, -0.2, 0xbab3a0], [0.42, 0.02, 0x9b9989], [0.5, 0.34, 0xbab3a0]])
        part(stone, k, u, 0.34, v, 0.3, 0.26, 0.3)
      for (const [u, v] of [[-0.34, 0.34], [-0.02, 0.44]]) {
        box(oak, u, 0.34, v, 0.3, 0.26, 0.3)
        box(0xd9b45a, u, 0.48, v, 0.24, 0.03, 0.24)
      }
      break
    }
    case 'remove':
      // Rock Removal: dark grey boulder caged in a heavy timber frame ready to be broken apart.
      part(stone, 0x4a4e55, 0, 0.34, 0, 0.72, 0.6, 0.68)
      part(stone, 0x3b3f45, -0.16, 0.24, 0.16, 0.4, 0.36, 0.34)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(timber, jx * 0.37, 0.44, jz * 0.37, 0.1, 0.88, 0.1)
      for (const y of [0.3, 0.64])
        for (const s of [-1, 1]) {
          box(oak, 0, y, s * 0.38, 0.86, 0.09, 0.09)
          box(oak, s * 0.38, y, 0, 0.09, 0.09, 0.86)
        }
      box(timberD, 0, 0.86, 0, 0.9, 0.09, 0.9)
      box(timberD, 0, 0.86, 0.38, 0.9, 0.14, 0.08)
      box(timberD, 0, 0.86, -0.38, 0.9, 0.14, 0.08)
      box(0x6c7076, 0.3, 0.72, 0.42, 0.12, 0.3, 0.12, 0, 0.5)
      break

    case 'pier':
      // Simple dark plank pier with four pale stone corner posts.
      box(timberD, 0, 0.1, 0, 0.9, 0.12, 0.9)
      for (let n = 0; n < 5; n++) box(n % 2 ? 0xa56c3d : 0x94602f, 0, 0.18, -0.34 + n * 0.17, 0.84, 0.055, 0.155)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          box(stoneL, jx * 0.4, 0.2, jz * 0.4, 0.22, 0.4, 0.22)
          box(stoneM, jx * 0.4, 0.06, jz * 0.4, 0.26, 0.12, 0.26)
        }
      break
    case 'drawbridge':
      // Wide timber drawbridge deck between two pale stone pillars with violet gable caps, timber rails and chains.
      for (const j of [-1, 1]) {
        box(rock, j * 0.72, 0.12, 0, 0.44, 0.24, 0.94)
        box(stoneL, j * 0.72, 0.68, 0, 0.34, 1.05, 0.72)
        box(stoneM, j * 0.72, 1.22, 0, 0.42, 0.1, 0.82)
        roof(j * 0.72, 1.3, 0, 0.5, 0.86, 0.3, purple, wall)
        box(dark, j * 0.55, 0.9, 0.37, 0.07, 0.3, 0.025)
      }
      for (let n = 0; n < 7; n++) box(n % 2 ? 0xa56c3d : 0x8f5a31, -0.45 + n * 0.15, 0.34, 0, 0.14, 0.09, 0.84)
      for (const j of [-1, 1]) {
        box(timber, 0, 0.54, j * 0.42, 1.0, 0.075, 0.075)
        for (const u of [-0.34, 0.34]) pole(timber, u, 0.45, j * 0.42, 0.08, 0.3)
        for (const u of [-1, 1]) box(0x3e4247, u * 0.4, 0.72, j * 0.46, 0.04, 0.04, 0.52, 0, 0, u * 0.5)
      }
      break
    case 'stonebridge':
      // Pale stone slab bridge with dark slate parapets and light crenels.
      box(stoneL, 0, 0.15, 0, 0.96, 0.26, 0.96)
      box(stoneM, 0, 0.06, 0, 0.84, 0.12, 0.84)
      for (let n = 0; n < 3; n++) box(n % 2 ? 0xe0e4e3 : 0xc8cecd, 0, 0.3, -0.3 + n * 0.3, 0.8, 0.045, 0.26)
      for (const j of [-1, 1]) {
        box(stoneD, j * 0.44, 0.4, 0, 0.14, 0.34, 0.96)
        for (const v of [-0.36, 0, 0.36]) box(stoneL, j * 0.44, 0.63, v, 0.17, 0.14, 0.2)
      }
      break
    case 'seagate':
      // Sea Gate: twin pale stone crenellated piers, top walkway and a dark portcullis over a strip of blue water.
      box(rock, 0, 0.08, 0, 0.96, 0.16, 0.96)
      for (const j of [-1, 1]) {
        box(wall, j * 0.33, 0.72, 0, 0.3, 1.24, 0.82)
        for (const q of [-1, 1]) box(stoneL, j * 0.33, 0.72, q * 0.34, 0.36, 1.26, 0.14)
        box(stoneM, j * 0.33, 1.38, 0, 0.34, 0.1, 0.86)
        for (const v of [-0.32, 0.32]) box(stoneL, j * 0.33, 1.52, v, 0.24, 0.18, 0.2)
      }
      box(wall, 0, 1.26, 0, 0.94, 0.22, 0.4)
      for (const q of [-1, 1]) box(stoneL, q * 0.24, 1.42, 0, 0.2, 0.16, 0.44)
      box(dark, 0, 0.56, 0, 0.34, 0.84, 0.6)
      for (let n = -2; n <= 2; n++) box(0x4d525b, n * 0.085, 0.6, 0.31, 0.045, 0.88, 0.045)
      for (const y of [0.34, 0.68]) box(dark, 0, y, 0.32, 0.4, 0.05, 0.05)
      box(waterB, 0, 0.03, 0.32, 0.86, 0.05, 0.3)
      break
    case 'dock': {
      // Dock: broad plank deck on timber posts, two tan-roofed sheds, stacked barrels, crates, sacks and a timber cargo crane.
      box(timberD, 0, 0.1, 0, 1.94, 0.2, 1.94)
      for (let n = 0; n < 9; n++) box(n % 2 ? 0xa56c3d : 0x93602f, 0, 0.22, -0.8 + n * 0.2, 1.88, 0.07, 0.185)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(timber, jx * 0.86, 0.42, jz * 0.86, 0.16, 0.62, 0.16)
      for (const [u, v] of [[-0.42, -0.42], [0.24, -0.52]]) {
        for (const du of [-0.3, 0.3]) for (const dv of [-0.24, 0.24]) box(timber, u + du, 0.56, v + dv, 0.09, 0.84, 0.09)
        roof(u, 0.96, v, 1.0, 0.86, 0.42, 0x9b6b4a, timber)
        box(timberD, u, 0.94, v, 0.86, 0.08, 0.7)
      }
      for (let n = 0; n < 6; n++) {
        const u = 0.56 + (n % 2) * 0.2,
          v = 0.2 + Math.floor(n / 2) * 0.22
        part(round, 0x8a5a34, u, 0.34, v, 0.2, 0.34, 0.2)
        box(0x4f5359, u, 0.42, v, 0.21, 0.05, 0.21)
      }
      for (const [u, v] of [[-0.62, 0.42], [-0.32, 0.52], [0.12, 0.56]]) {
        box(oak, u, 0.34, v, 0.3, 0.28, 0.3)
        box(0xd9b45a, u, 0.49, v, 0.24, 0.035, 0.22)
      }
      for (let n = 0; n < 3; n++) part(stone, 0xe6dcc0, -0.14 + n * 0.14, 0.32, 0.72, 0.3, 0.3, 0.26)
      pole(timber, 0.72, 1.18, -0.72, 0.12, 1.92)
      box(timberD, 0.42, 2.08, -0.72, 1.0, 0.11, 0.13)
      box(timberD, 0.56, 1.86, -0.72, 0.08, 0.08, 0.6, 0, 0.72)
      pole(timberD, 0.0, 1.78, -0.72, 0.035, 0.62)
      box(oak, 0.0, 1.42, -0.72, 0.3, 0.28, 0.3)
      box(0xd9b45a, 0.0, 1.58, -0.72, 0.24, 0.035, 0.22)
      break
    }
    case 'outpost': {
      // Outpost: tall crenellated pale stone watchtower with blue crest shield, stone stairs and flanking violet-roofed timber buildings.
      box(rock, 0, 0.12, 0, 2.94, 0.24, 2.94)
      box(stoneM, 0, 0.42, 0, 2.56, 0.62, 2.56)
      for (let n = -3; n <= 3; n++) {
        box(wall, n * 0.38, 0.8, 1.24, 0.22, 0.2, 0.2)
        box(wall, n * 0.38, 0.8, -1.24, 0.22, 0.2, 0.2)
        box(wall, 1.24, 0.8, n * 0.38, 0.2, 0.2, 0.22)
        box(wall, -1.24, 0.8, n * 0.38, 0.2, 0.2, 0.22)
      }
      tower(0, -0.15, 1.02, 2.9)
      crest(0, 1.58, 0.4, 0.95)
      // Rear corner turrets with slate caps and a banner on the central watchtower.
      for (const j of [-1, 1]) tower(j * 1.2, -1.1, 0.44, 2.0, true)
      pennant(0, 3.2, -0.15, blue)
      for (let n = 0; n < 4; n++) box(n % 2 ? stoneL : stoneM, 0, 0.12 + (3 - n) * 0.1, 0.72 + n * 0.1, 0.62, 0.1, 0.12)
      for (const j of [-1, 1]) {
        box(timber, j * 0.88, 0.56, 0.55, 0.62, 0.7, 0.72)
        box(plaster, j * 0.88, 0.64, 0.915, 0.42, 0.34, 0.04)
        roof(j * 0.88, 0.9, 0.55, 0.76, 0.86, 0.42, purple, wall)
        box(dark, j * 0.88, 0.44, 0.92, 0.24, 0.46, 0.04)
      }
      box(dark, 0, 0.64, 0.37, 0.5, 0.86, 0.06)
      box(oak, 0, 0.62, 0.39, 0.4, 0.78, 0.035)
      box(stoneL, 0, 1.16, 0.35, 0.7, 0.16, 0.1)
      break
    }
    case 'cargoship':
      // Transport Ship: broad brown timber freighter with open hold of crates, single cream square sail and red pennant.
      box(0x7c4b2d, 0, 0.16, 0, 0.64, 0.24, 0.92)
      box(0xa5763f, 0, 0.3, 0, 0.78, 0.08, 1.0)
      part(cone, 0x7c4b2d, 0, 0.3, 0.56, 0.54, 0.38, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x7c4b2d, 0, 0.3, -0.56, 0.54, 0.34, 0.48, 0, 0, -Math.PI / 2)
      box(0x5a3826, 0, 0.32, 0.05, 0.5, 0.16, 0.5)
      for (const [u, v] of [[-0.14, 0.06], [0.14, 0.08], [0, -0.2]]) {
        box(oak, u, 0.42, v, 0.24, 0.18, 0.24)
        box(0xd9b55c, u, 0.53, v, 0.19, 0.04, 0.19)
      }
      pole(timber, 0, 0.96, -0.16, 0.075, 1.32)
      box(0xefe6cc, 0, 1.1, -0.12, 0.78, 0.64, 0.035)
      box(0xd7c9a6, 0, 1.1, -0.1, 0.09, 0.64, 0.05)
      box(0x9b8a62, 0, 1.42, -0.1, 0.84, 0.045, 0.06)
      box(red, 0, 1.7, -0.12, 0.3, 0.16, 0.03)
      break
    case 'troopship':
      // Troop Transport Ship: dark purple-brown longship with shield rails, purple-and-cream striped sail and red war pennant.
      box(0x4d2c56, 0, 0.16, 0, 0.62, 0.24, 0.94)
      box(0x7c4a86, 0, 0.3, 0, 0.76, 0.08, 1.0)
      part(cone, 0x4d2c56, 0, 0.3, 0.57, 0.54, 0.4, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x4d2c56, 0, 0.3, -0.57, 0.54, 0.36, 0.48, 0, 0, -Math.PI / 2)
      box(0x8d6a3a, 0, 0.38, 0.02, 0.56, 0.06, 0.9)
      for (const j of [-1, 1])
        for (let n = 0; n < 3; n++) part(round, n % 2 ? 0x8f2f3c : 0xd8c07a, j * 0.34, 0.47, -0.26 + n * 0.26, 0.2, 0.05, 0.2, 0, Math.PI / 2)
      pole(timber, 0, 0.98, -0.08, 0.075, 1.42)
      for (let n = 0; n < 4; n++) box(n % 2 ? purple : 0xefe6cc, -0.27 + n * 0.18, 1.12, -0.05, 0.18, 0.6, 0.03)
      box(gold, 0, 1.12, -0.03, 0.14, 0.14, 0.05)
      box(red, 0.05, 1.76, -0.3, 0.34, 0.16, 0.03)
      break
    case 'merchantship':
      // Merchant Ship: brown cog with stern castle, cargo crates, two masts carrying purple-and-white striped sails and a gold pennant.
      box(0x7d4a2c, 0, 0.16, 0, 0.64, 0.24, 0.94)
      box(0xb0823f, 0, 0.3, 0, 0.78, 0.08, 1.0)
      part(cone, 0x7d4a2c, 0, 0.3, 0.57, 0.54, 0.4, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x7d4a2c, 0, 0.3, -0.57, 0.54, 0.36, 0.48, 0, 0, -Math.PI / 2)
      box(0x5f3724, 0, 0.48, -0.28, 0.52, 0.34, 0.3)
      box(0x8a5a30, 0, 0.38, 0.2, 0.56, 0.12, 0.34)
      for (const [u, v] of [[-0.16, 0.22], [0.16, 0.26], [0.02, 0.36]]) {
        box(oak, u, 0.42, v, 0.22, 0.16, 0.22)
        box(0xd9b55c, u, 0.52, v, 0.18, 0.035, 0.18)
      }
      pole(timber, 0, 0.96, -0.08, 0.075, 1.42)
      for (let n = 0; n < 4; n++) box(n % 2 ? purple : 0xf1ece0, -0.3 + n * 0.2, 1.12, -0.05, 0.2, 0.62, 0.03)
      pole(timber, 0, 0.8, 0.36, 0.055, 0.86)
      for (let n = 0; n < 3; n++) box(n % 2 ? purple : 0xf1ece0, -0.15 + n * 0.15, 0.98, 0.37, 0.15, 0.46, 0.03)
      box(gold, 0, 1.7, -0.05, 0.1, 0.1, 0.1)
      box(purple, -0.18, 1.76, -0.05, 0.3, 0.17, 0.035)
      break
    case 'warship':
      // Warship: your blue-hulled longship with shield rails, blue-and-cream sail and a gold pennant.
      box(0x2f4668, 0, 0.16, 0, 0.62, 0.24, 0.94)
      box(0x4f76a8, 0, 0.3, 0, 0.76, 0.08, 1.0)
      part(cone, 0x2f4668, 0, 0.3, 0.57, 0.54, 0.4, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x2f4668, 0, 0.3, -0.57, 0.54, 0.36, 0.48, 0, 0, -Math.PI / 2)
      box(0x8d6a3a, 0, 0.38, 0.02, 0.56, 0.06, 0.9)
      for (const j of [-1, 1])
        for (let n = 0; n < 3; n++) part(round, n % 2 ? 0xd9b55c : 0x3f6dbb, j * 0.34, 0.47, -0.26 + n * 0.26, 0.2, 0.05, 0.2, 0, Math.PI / 2)
      pole(timber, 0, 0.98, -0.08, 0.075, 1.42)
      for (let n = 0; n < 4; n++) box(n % 2 ? 0x3f6dbb : 0xf1ece0, -0.27 + n * 0.18, 1.12, -0.05, 0.18, 0.6, 0.03)
      box(gold, 0, 1.12, -0.03, 0.14, 0.14, 0.05)
      box(gold, 0.05, 1.76, -0.3, 0.34, 0.16, 0.03)
      break
    case 'explorership':
      // Exploration Ship: sleek pale-hulled scout with blue-and-white sails, bowsprit and a spyglass flag.
      box(0xf0ead8, 0, 0.15, 0, 0.5, 0.2, 0.95)
      box(0x3f6dbb, 0, 0.255, 0, 0.56, 0.06, 0.98)
      part(cone, 0xf0ead8, 0, 0.2, 0.58, 0.44, 0.32, 0.42, 0, 0, Math.PI / 2)
      part(cone, 0xf0ead8, 0, 0.2, -0.58, 0.44, 0.28, 0.42, 0, 0, -Math.PI / 2)
      box(0x8a5a30, 0, 0.33, -0.2, 0.4, 0.16, 0.28)
      pole(timber, 0, 0.98, -0.06, 0.07, 1.42)
      for (let n = 0; n < 4; n++) box(n % 2 ? 0x3f6dbb : 0xf6f1e2, -0.27 + n * 0.18, 1.14, -0.03, 0.18, 0.64, 0.03)
      pole(timber, 0, 0.72, 0.36, 0.05, 0.8)
      for (let n = 0; n < 3; n++) box(n % 2 ? 0x3f6dbb : 0xf6f1e2, -0.15 + n * 0.15, 1.02, 0.37, 0.15, 0.42, 0.03)
      box(timberD, 0.05, 0.42, 0.62, 0.05, 0.05, 0.34, 0, 0.5)
      box(gold, 0, 1.76, -0.05, 0.1, 0.1, 0.1)
      box(0x3f6dbb, -0.2, 1.8, -0.05, 0.32, 0.16, 0.035)
      box(0xf6f1e2, -0.2, 1.8, -0.03, 0.1, 0.1, 0.04)
      break
    case 'dragonnest': {
      // Dragon Nest: crenellated pale stone enclosure with an open timber gate, straw nest, dark rock and a resting red dragon.
      box(rock, 0, 0.08, 0, 4.94, 0.16, 4.94)
      box(0x9c8a66, 0, 0.17, 0, 4.5, 0.05, 4.5)
      for (const j of [-1, 1]) {
        box(stoneM, 0, 0.5, j * 2.2, 4.6, 0.72, 0.36)
        for (let n = -4; n <= 4; n++) box(stoneL, n * 0.5, 0.94, j * 2.2, 0.26, 0.2, 0.4)
        box(stoneM, j * 2.2, 0.5, 0, 0.36, 0.72, 4.2)
        for (let n = -4; n <= 4; n++) box(stoneL, j * 2.2, 0.94, n * 0.46, 0.4, 0.2, 0.26)
      }
      for (const j of [-1, 1]) box(oak, j * 0.7, 0.66, 2.24, 0.2, 1.15, 0.24)
      box(oak, 0, 1.24, 2.24, 1.62, 0.2, 0.26)
      box(timberD, 0, 0.62, 2.24, 0.9, 1.1, 0.1)
      part(round, 0xd9b03a, 0, 0.22, -0.25, 2.5, 0.2, 2.5)
      part(round, 0xe6c351, 0, 0.3, -0.25, 2.0, 0.16, 2.0)
      part(stone, 0x4c535c, 0, 0.8, -1.6, 1.8, 1.7, 1.3)
      part(stone, 0x626a72, -0.4, 0.7, -1.5, 1.0, 1.1, 0.9)
      part(stone, red, 0, 0.62, -0.2, 1.6, 0.74, 1.15)
      part(cone, red, 0.35, 0.86, 0.2, 0.5, 0.94, 0.5, 0, -0.5)
      part(stone, 0xe0532c, 0.55, 1.22, 0.46, 0.5, 0.42, 0.58)
      box(0xff8a3a, 0.55, 1.16, 0.74, 0.26, 0.16, 0.16)
      for (const j of [-1, 1]) {
        box(gold, 0.55 + j * 0.16, 1.46, 0.42, 0.08, 0.18, 0.08)
        part(cone, 0x9e2e1c, j * 0.86, 0.96, -0.5, 1.15, 1.0, 0.26, 0, j * 0.75)
        part(cone, 0x7c2115, j * 1.08, 0.7, -0.5, 0.78, 0.7, 0.2, 0, j * 1.05)
      }
      part(cone, 0x9e2e1c, -1.0, 0.36, 0.35, 0.34, 1.1, 1.0, 0.9)
      for (let n = 0; n < 4; n++) part(stone, 0xe4d1aa, 0.2 + (n % 2) * 0.3, 0.36, 0.3 + Math.floor(n / 2) * 0.3, 0.26, 0.34, 0.26)
      break
    }
    case 'dragonbath':
      // Dragon Bath: pale stone crenellated courtyard around a bright blue pool with a soaking red dragon and a water spout.
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(stoneM, 0, 0.36, 0, 1.84, 0.32, 1.84)
      for (const j of [-1, 1]) {
        box(stoneL, 0, 0.66, j * 0.82, 1.82, 0.42, 0.24)
        box(stoneL, j * 0.82, 0.66, 0, 0.24, 0.42, 1.6)
        for (let n = -3; n <= 3; n++) {
          box(stoneL, n * 0.26, 0.94, j * 0.82, 0.17, 0.16, 0.26)
          box(stoneL, j * 0.82, 0.94, n * 0.26, 0.26, 0.16, 0.17)
        }
      }
      box(waterB, 0, 0.4, 0, 1.42, 0.05, 1.42)
      box(waterL, -0.24, 0.43, -0.14, 0.42, 0.012, 0.08)
      box(waterL, 0.2, 0.43, 0.24, 0.34, 0.012, 0.07)
      part(stone, red, 0, 0.56, 0.05, 0.92, 0.36, 0.58)
      part(cone, red, 0.2, 0.76, 0.16, 0.34, 0.62, 0.34, 0, -0.4)
      part(stone, 0xe0532c, 0.32, 0.98, 0.34, 0.36, 0.3, 0.4)
      for (const j of [-1, 1]) {
        part(cone, 0x9e2e1c, j * 0.48, 0.8, -0.08, 0.74, 0.72, 0.18, 0, j * 0.85)
        part(cone, red, j * 0.34, 0.66, 0.2, 0.36, 0.36, 0.14, 0, j * 0.6)
      }
      for (const j of [-1, 1]) box(gold, 0.32 + j * 0.12, 1.14, 0.32, 0.06, 0.14, 0.06)
      box(stoneL, 0, 0.78, -0.62, 0.42, 0.5, 0.26)
      part(round, stoneL, 0, 1.0, -0.44, 0.18, 0.42, 0.18, 0, 0, 1.0)
      box(waterL, 0, 0.92, -0.36, 0.16, 0.3, 0.1)
      break
    case 'dragonflight':
      // Dragon Flight Training: timber-fenced yard with tall perches and red pennants, green and golden striped sheds and a pale stone arch gate.
      box(0x8f9a63, 0, 0.04, 0, 2.94, 0.08, 2.94)
      fence(2.86, 2.86, timber)
      for (const j of [-1, 1]) box(stoneL, j * 0.5, 0.5, 1.36, 0.26, 0.9, 0.3)
      box(stoneL, 0, 1.02, 1.36, 1.26, 0.22, 0.3)
      for (const j of [-1, 1]) box(stoneM, j * 0.64, 0.2, 1.36, 0.24, 0.3, 0.36)
      for (const [u, v, h] of [[-0.35, -0.1, 2.0], [0.2, 0.3, 1.7], [0.45, -0.45, 1.85]]) {
        pole(timber, u, h / 2, v, 0.1, h)
        box(oak, u, h * 0.66, v, 0.56, 0.08, 0.08)
        box(oak, u, h * 0.86, v, 0.36, 0.07, 0.07)
        box(red, u + 0.18, h - 0.12, v, 0.34, 0.15, 0.035)
      }
      for (const [u, v] of [[-1.08, -1.16], [-0.5, -1.16], [-1.08, -0.6], [-0.5, -0.6]]) pole(timber, u, 0.42, v, 0.08, 0.84)
      awning(-0.79, 0.84, -0.88, 0.76, 0.7, 0.34, 0x4f8f4a, 0xe9e2c9)
      box(timber, -0.79, 0.3, -0.88, 0.6, 0.28, 0.46)
      for (const [u, v] of [[0.5, -1.16], [1.08, -1.16], [0.5, -0.62], [1.08, -0.62]]) pole(timber, u, 0.42, v, 0.08, 0.84)
      awning(0.79, 0.84, -0.89, 0.76, 0.7, 0.34, 0xe7b93a, 0xece7da)
      box(oak, 0.79, 0.28, -0.89, 0.6, 0.26, 0.44)
      box(timberD, 0.1, 0.2, -0.35, 0.66, 0.24, 0.32)
      for (const [u, v] of [[-0.7, 0.5], [-0.4, 0.62], [0.7, 0.62]]) {
        box(0xd9b65a, u, 0.2, v, 0.36, 0.26, 0.32)
        box(0xe6c56d, u, 0.34, v, 0.3, 0.08, 0.26)
      }
      break
    case 'dragondoctor':
      // Dragon Doctor: fenced green yard with a bandaged red dragon patient, pale stone orange-roofed dispensary tower, medicine crates and herb beds.
      box(0x7fa35f, 0, 0.04, 0, 2.94, 0.08, 2.94)
      fence(2.86, 2.86, timber)
      for (const jx of [-1, 1])
        for (const jz of [-1, 1]) {
          box(stoneL, jx * 1.4, 0.24, jz * 1.4, 0.22, 0.48, 0.22)
          box(stoneM, jx * 1.4, 0.5, jz * 1.4, 0.28, 0.1, 0.28)
        }
      box(stoneL, 0.84, 0.86, -0.85, 0.86, 1.44, 0.86)
      for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneM, 0.84 + jx * 0.36, 0.86, -0.85 + jz * 0.36, 0.16, 1.44, 0.16)
      roof(0.84, 1.56, -0.85, 1.0, 1.0, 0.5, roofO, wall)
      box(dark, 0.84, 0.52, -0.41, 0.34, 0.82, 0.05)
      box(oak, 0.84, 0.5, -0.39, 0.27, 0.74, 0.03)
      box(stoneM, 0.84, 1.02, -0.41, 0.52, 0.14, 0.08)
      part(stone, red, -0.45, 0.46, 0.12, 1.1, 0.56, 0.7)
      part(cone, red, -0.72, 0.74, 0.2, 0.4, 0.86, 0.4, 0, 0.42)
      part(stone, 0xe0532c, -0.86, 1.02, 0.34, 0.46, 0.36, 0.52)
      box(0xff8a3a, -0.86, 0.96, 0.62, 0.24, 0.14, 0.14)
      for (const j of [-1, 1]) {
        part(cone, 0x9e2e1c, -0.1 + j * 0.34, 0.8, -0.14, 0.72, 0.74, 0.18, 0, j * 0.85)
        part(cone, red, 0.1, 0.24, 0.36 + j * 0.14, 0.34, 0.38, 0.28, 0, -j * 0.2)
        box(gold, -0.86 + j * 0.15, 1.24, 0.32, 0.07, 0.16, 0.07)
      }
      box(0xf1ece0, -0.45, 0.58, 0.4, 0.6, 0.26, 0.2)
      box(0xd6d0c0, -0.45, 0.58, 0.52, 0.22, 0.16, 0.06)
      part(cone, 0x9e2e1c, 0.2, 0.36, 0.12, 0.32, 0.86, 0.32, 0, 1.15)
      for (const [u, v] of [[-0.05, 0.9], [0.38, 0.98]]) {
        box(oak, u, 0.24, v, 0.32, 0.26, 0.3)
        box(0xf1ece0, u, 0.38, v, 0.26, 0.035, 0.24)
        box(red, u, 0.39, v, 0.14, 0.03, 0.04)
        box(red, u, 0.39, v, 0.04, 0.03, 0.14)
      }
      for (const [u, v] of [[-1.12, -0.75], [-0.8, -0.9]]) {
        part(round, 0x8a5a34, u, 0.22, v, 0.2, 0.32, 0.2)
        box(0x5a5d63, u, 0.29, v, 0.21, 0.045, 0.21)
      }
      for (let n = 0; n < 3; n++) {
        box(0x4d3a27, -0.08 + n * 0.25, 0.12, 0.8, 0.22, 0.08, 0.5)
        part(stone, 0x6fa54a, -0.08 + n * 0.25, 0.22, 0.8, 0.2, 0.16, 0.4)
      }
      break

    default: {
      if (def?.dlc) {
        if (def.kind === 'statue') {
          const big = ['lion', 'mountedknight'].includes(def.statue)
          if (big) plinth(0, 0, W - 0.1, D - 0.1, 0.3)
          else plinth(0, 0, 0.92, 0.92, 0.24)
          statueAt(0, 0, def.statue, big ? 1.18 : 1.02, big ? 0.3 : 0.24)
          break
        }
        const park = def.kind
        lawn(W, D)
        if (park === 'pond') {
          // Pond: dark-green lawn with corner hedges, pale octagonal kerb, bright blue water and a small white jet.
          cornerHedges(W, D, 0.3)
          part(round, stoneL, 0, 0.1, 0.02, 1.34, 0.12, 1.34)
          part(round, white, 0, 0.14, 0.02, 1.3, 0.1, 1.3)
          part(round, waterB, 0, 0.17, 0.02, 1.1, 0.05, 1.1)
          part(round, waterL, -0.24, 0.2, -0.2, 0.34, 0.012, 0.1)
          for (let n = 0; n < 8; n++) {
            const a = (n / 8) * Math.PI * 2
            box(n % 2 ? 0xdad6c5 : 0xc9c5b2, Math.cos(a) * 0.86, 0.1, Math.sin(a) * 0.86 + 0.02, 0.2, 0.06, 0.13, -a)
          }
          part(round, white, 0, 0.26, 0.02, 0.26, 0.14, 0.26)
          part(round, 0xf4f8fa, 0, 0.36, 0.02, 0.12, 0.16, 0.12)
        } else if (park === 'pool') {
          // Reflecting Pool: rectangular pale-stone-edged blue pool with low white fountain arcs and corner hedges.
          cornerHedges(W, D, 0.26)
          box(stoneL, 0, 0.13, 0, 1.5, 0.12, 0.74)
          for (const j of [-1, 1]) {
            box(stoneM, j * 0.68, 0.16, 0, 0.12, 0.2, 0.9)
            box(stoneM, 0, 0.16, j * 0.36, 1.44, 0.2, 0.12)
          }
          box(waterB, 0, 0.17, 0, 1.3, 0.09, 0.6)
          box(waterL, -0.3, 0.225, -0.14, 0.36, 0.012, 0.08)
          for (const u of [-0.3, 0.3]) part(round, 0xf4f8fa, u, 0.28, 0, 0.1, 0.24, 0.1)
          for (const s of [-1, 1]) box(0xf4f8fa, 0, 0.37, 0, 0.86, 0.05, 0.06, 0, 0, s * 0.1)
        } else if (park === 'goblet') {
          // Goblet of Flowers: white stone goblet on a pedestal, ringed by four flower beds with low hedge rims and corner hedges.
          cornerHedges(W, D, 0.3)
          for (const jx of [-1, 1]) for (const jz of [-1, 1]) {
            box(hedge, jx * 0.56, 0.15, jz * 0.56, 0.5, 0.13, 0.5)
            box(0x3a7f40, jx * 0.56, 0.225, jz * 0.56, 0.4, 0.04, 0.4)
            flowerBed(jx * 0.56, jz * 0.56, 0.34, 0.34)
          }
          part(round, stoneM, 0, 0.12, 0, 0.6, 0.14, 0.6)
          part(round, stoneL, 0, 0.2, 0, 0.46, 0.1, 0.46)
          part(round, stoneL, 0, 0.36, 0, 0.2, 0.34, 0.2)
          part(round, white, 0, 0.58, 0, 0.56, 0.2, 0.56)
          part(round, stoneL, 0, 0.69, 0, 0.5, 0.06, 0.5)
          for (let n = 0; n < 10; n++) {
            const a = (n / 10) * Math.PI * 2
            part(stone, [0xe7544f, 0xf1c44d, 0xf2eee0, 0xe58abc][n % 4], Math.cos(a) * 0.22, 0.8 + (n % 2) * 0.05, Math.sin(a) * 0.22, 0.16, 0.2, 0.16)
          }
          part(stone, 0x4a8a3f, 0, 0.78, 0, 0.22, 0.14, 0.22)
        } else if (park === 'glorytree') {
          // Tree of Glory: white stone ringed planter around a big low-poly green tree, with corner hedges.
          cornerHedges(W, D, 0.3)
          part(round, stoneM, 0, 0.13, 0, 1.42, 0.1, 1.42)
          part(round, white, 0, 0.21, 0, 1.2, 0.1, 1.2)
          part(round, 0xc9b78a, 0, 0.24, 0, 0.96, 0.06, 0.96)
          for (let n = 0; n < 12; n++) {
            const a = (n / 12) * Math.PI * 2
            box(stoneL, Math.cos(a) * 0.58, 0.24, Math.sin(a) * 0.58, 0.2, 0.18, 0.16, -a)
            box(0xc9b78a, Math.cos(a) * 0.44, 0.26, Math.sin(a) * 0.44, 0.16, 0.08, 0.1, -a)
          }
          pole(wood, 0, 0.7, 0, 0.26, 1.0)
          part(stone, 0x3f8a3c, 0, 1.42, 0, 1.5, 1.1, 1.5)
          part(stone, 0x59a544, -0.24, 1.64, -0.14, 0.96, 0.8, 0.96)
          part(stone, 0x73b84f, 0.24, 1.8, 0.16, 0.64, 0.62, 0.64)
        } else if (park === 'shrubrow') {
          // Shrub Row: row of clipped dark-green rounded shrubs across the lawn.
          for (let n = 0; n < 5; n++) {
            const u = (n - 2) * 0.34
            part(stone, n % 2 ? 0x235f34 : 0x2d7040, u, 0.32, 0, 0.4, 0.42 + (n % 2) * 0.1, 0.42)
            part(stone, 0x3a8248, u + 0.05, 0.44 + (n % 2) * 0.05, -0.05, 0.22, 0.22, 0.24)
          }
          for (const [u, v] of [[-0.8, 0.22], [0.8, -0.2]]) part(stone, 0xe4e0cf, u, 0.12, v, 0.12, 0.08, 0.12)
        } else if (park === 'spikerow') {
          // Spike Row: three pale stone obelisk spikes on a white stone strip with hedges at the ends.
          box(stoneL, 0, 0.11, 0, 1.3, 0.08, 0.36)
          box(white, 0, 0.15, 0, 1.24, 0.045, 0.28)
          for (let n = 0; n < 3; n++) {
            const u = (n - 1) * 0.42
            part(cone, 0xe9ece6, u, 0.4, 0, 0.34, 0.6, 0.34)
            part(cone, 0xcbd2cb, u + 0.06, 0.34, 0.05, 0.2, 0.42, 0.2)
            box(stoneM, u, 0.2, 0, 0.24, 0.08, 0.24)
          }
          for (const j of [-1, 1]) hedgeAt(j * 0.76, 0, 0.32, 0.42, 0.34)
        } else if (park === 'rowtrees') {
          // Row of Trees: narrow pale-stone-edged strip with three tall slim dark trees in a row.
          box(stoneL, 0, 0.1, 0, 0.36, 0.07, 0.92)
          for (let n = 0; n < 3; n++) {
            const v = (n - 1) * 0.28
            pole(timber, 0, 0.3, v, 0.07, 0.44)
            part(stone, 0x1f5a30, 0, 0.62, v, 0.42, 0.52, 0.42, 0, 0, 0.06)
            part(stone, 0x2f7440, -0.06, 0.84, v, 0.28, 0.32, 0.28)
          }
          box(stoneL, -0.36, 0.12, 0, 0.1, 0.12, 0.84)
          box(stoneL, 0.36, 0.12, 0, 0.1, 0.12, 0.84)
          for (const v of [-0.38, 0.38]) box(0xe9ece7, 0, 0.17, v, 0.2, 0.09, 0.14)
        } else if (park === 'smalltrees') {
          // Small Trees: cluster of five little dark-green trees on the lawn.
          for (const [u, v, h] of [[-0.28, -0.22, 0.62], [0.26, -0.2, 0.56], [-0.12, 0.14, 0.7], [0.3, 0.26, 0.6], [-0.34, 0.38, 0.5]]) {
            pole(timber, u, 0.22, v, 0.06, 0.36)
            part(stone, u < 0 ? 0x235f34 : 0x2d7040, u, 0.42 + h * 0.12, v, 0.4 * h + 0.2, 0.5, 0.4 * h + 0.2)
            part(stone, 0x3b8245, u - 0.06, 0.56 + h * 0.16, v - 0.05, 0.24, 0.26, 0.24)
          }
        } else if (park === 'tile') {
          // Stone Tile: lawn plinth with a red-brick and pale stone mosaic square and little corner posts.
          for (let r = 0; r < 3; r++)
            for (let c = 0; c < 3; c++) {
              const red2 = (r + c) % 2 === 0
              box(red2 ? 0xb04a32 : 0xded8c5, -0.34 + c * 0.34, 0.105, -0.34 + r * 0.34, 0.32, 0.06, 0.32)
            }
          for (const jx of [-1, 1]) for (const jz of [-1, 1]) box(stoneL, jx * 0.55, 0.12, jz * 0.55, 0.18, 0.08, 0.18)
          box(0xe4e0cf, -0.55, 0.12, 0, 0.14, 0.07, 0.28)
          box(0xe4e0cf, 0.55, 0.12, 0, 0.14, 0.07, 0.28)
        } else if (park === 'spike') {
          // Stone Spike: pale plunge obelisk on a white ringed collar with hedges at four corners.
          cornerHedges(W, D, 0.26)
          part(round, stoneM, 0, 0.12, 0, 0.72, 0.1, 0.72)
          part(round, white, 0, 0.2, 0, 0.62, 0.09, 0.62)
          part(stone, 0xd9c9a0, 0, 0.24, 0, 0.52, 0.08, 0.52)
          part(cone, 0xedf0ea, 0, 0.62, 0, 0.5, 0.86, 0.5)
          part(cone, 0xc8cec8, 0.08, 0.54, 0.06, 0.3, 0.62, 0.3)
        } else if (park === 'bushes') {
          // Bushes: four low clipped hedges with small red and yellow flowers and a rounded centre bush.
          for (const jx of [-1, 1]) for (const jz of [-1, 1]) {
            box(hedge, jx * 0.42, 0.2, jz * 0.42, 0.4, 0.26, 0.4)
            box(0x2f7a3e, jx * 0.42, 0.34, jz * 0.42, 0.32, 0.06, 0.32)
            for (let n = 0; n < 2; n++)
              part(stone, n ? 0xf1c44d : 0xe7544f, jx * 0.42 + (n ? 0.09 : -0.08), 0.4, jz * 0.42 + (n ? -0.06 : 0.07), 0.08, 0.08, 0.08)
          }
          part(stone, 0x2d7040, 0, 0.3, 0, 0.44, 0.4, 0.44)
          part(stone, 0x3a8248, -0.05, 0.46, -0.04, 0.26, 0.24, 0.26)
        } else if (park === 'tree') {
          // Park Tree: large faceted bright-green broadleaf tree in a pale stone square planter.
          box(stoneL, 0, 0.13, 0, 0.7, 0.12, 0.7)
          box(0x5a4632, 0, 0.18, 0, 0.52, 0.06, 0.52)
          for (const s of [-1, 1]) {
            box(0xe9ece8, s * 0.36, 0.17, 0, 0.1, 0.2, 0.8)
            box(0xe9ece8, 0, 0.17, s * 0.36, 0.8, 0.2, 0.1)
          }
          pole(timber, 0, 0.42, 0, 0.18, 0.6)
          part(stone, 0x4c9a3c, 0, 0.92, 0, 1.18, 0.96, 1.14)
          part(stone, 0x68b34a, -0.2, 1.14, -0.14, 0.78, 0.66, 0.76)
          part(stone, 0x82c458, 0.2, 1.3, 0.14, 0.52, 0.48, 0.52)
        } else if (park === 'pine') {
          // Pine Tree: tall dark-green tiered conifer in a pale stone planter.
          box(stoneL, 0, 0.13, 0, 0.7, 0.12, 0.7)
          box(0x5a4632, 0, 0.18, 0, 0.52, 0.06, 0.52)
          for (const s of [-1, 1]) {
            box(0xe9ece8, s * 0.36, 0.17, 0, 0.1, 0.2, 0.8)
            box(0xe9ece8, 0, 0.17, s * 0.36, 0.8, 0.2, 0.1)
          }
          pole(timber, 0, 0.38, 0, 0.16, 0.46)
          for (let n = 0; n < 4; n++)
            part(cone, n % 2 ? 0x1e5a31 : 0x256a39, 0, 0.62 + n * 0.42, 0, 1.18 - n * 0.24, 0.72, 1.18 - n * 0.24)
          part(cone, 0x2f7f44, 0, 2.42, 0, 0.36, 0.46, 0.36)
        } else if (park === 'brazier') {
          // Brazier: pale stone bowl on a stepped pedestal holding a bright orange-yellow flame, with two corner hedges.
          hedgeAt(-0.36, -0.34, 0.26)
          hedgeAt(0.36, 0.34, 0.26)
          part(round, stoneM, 0, 0.14, 0, 0.56, 0.14, 0.56)
          part(round, stoneL, 0, 0.26, 0, 0.42, 0.12, 0.42)
          part(round, stoneL, 0, 0.44, 0, 0.24, 0.26, 0.24)
          part(round, white, 0, 0.6, 0, 0.58, 0.16, 0.58)
          part(round, 0x3d332c, 0, 0.68, 0, 0.46, 0.06, 0.46)
          part(cone, 0xff9226, 0, 0.88, 0, 0.36, 0.5, 0.36)
          part(cone, 0xffd23e, 0.03, 0.92, 0, 0.2, 0.42, 0.2)
          part(cone, 0xfff1a0, 0.02, 0.98, 0, 0.1, 0.3, 0.1)
        } else {
          // Banner: tall blue crest banner on a wooden crossbar, planted in a pale stone planter on the hedged lawn.
          cornerHedges(W, D, 0.26)
          box(stoneL, 0, 0.15, 0, 0.62, 0.16, 0.62)
          box(stoneM, 0, 0.26, 0, 0.48, 0.1, 0.48)
          box(0x5a4632, 0, 0.3, 0, 0.4, 0.06, 0.4)
          pole(timber, 0, 1.0, -0.02, 0.085, 1.62)
          box(timberD, 0, 1.78, -0.02, 0.66, 0.085, 0.085)
          part(stone, gold, 0, 1.88, -0.02, 0.11, 0.14, 0.11)
          box(blue, 0, 1.36, 0.045, 0.4, 0.74, 0.045)
          part(cone, blue, 0, 0.95, 0.045, 0.3, 0.2, 0.3, 0, Math.PI)
          box(0xf3f1e6, 0, 1.42, 0.075, 0.22, 0.07, 0.025)
          box(0xf3f1e6, 0, 1.54, 0.075, 0.07, 0.24, 0.025)
          part(stone, 0xf3f1e6, 0, 1.3, 0.075, 0.09, 0.1, 0.05)
        }
        break
      }
      // Fallback: a small striped survey marker makes any unmapped type visible instead of a house.
      box(rock, 0, 0.08, 0, 0.77, 0.16, 0.77)
      pole(wood, 0, 0.52, 0, 0.07, 0.88)
      box(red, 0.21, 0.82, 0, 0.42, 0.25, 0.04)
    }
  }

  // Finished buildings get a little yard clutter just outside their footprint, chosen by building type.
  if (!b.work && !foreign) {
    const ox = W / 2 + 0.1,
      oz = D / 2 + 0.1,
      side = ((b.i * 7 + b.id * 3) & 1) ? 1 : -1,
      p1 = [side * ox, oz * 0.55],
      p2 = [-side * ox, -oz * 0.55],
      p3 = [side * ox, -oz * 0.6],
      p4 = [-side * ox, oz * 0.6]
    switch (t) {
      case 'hovel':
        propLogs(p1[0], p1[1])
        propBarrel(p2[0], p2[1])
        break
      case 'cottage':
        propBarrel(p1[0], p1[1])
        propFence(p2[0] / Math.abs(p2[0]) * (W / 2 + 0.06), -oz * 1.1, 0.66, Math.PI / 2)
        propCrate(p3[0], p3[1])
        break
      case 'manor':
        propCart(p1[0], p1[1], 0.3)
        propCrate(p2[0], p2[1])
        propBarrel(p3[0], p3[1])
        propCrate(p4[0], p4[1], 0.2)
        break
      case 'tavern':
        propBarrel(p1[0], p1[1])
        propBarrel(p1[0], p1[1] + 0.26)
        propCrate(p2[0], p2[1])
        propStall(p3[0] + side * 0.12, p3[1] - 0.2)
        break
      case 'largetavern':
        propBarrel(p1[0], p1[1])
        propBarrel(p2[0], p2[1])
        propCrate(p2[0] + 0.05, p2[1] + 0.24, 0.2)
        propCart(p3[0], p3[1], -0.4)
        break
      case 'square':
        propStall(p1[0], p1[1])
        propCart(p2[0], p2[1], 0.4)
        break
      case 'market':
      case 'smallmarket':
      case 'produce':
      case 'bigproduce':
      case 'stockpile':
        propStall(p1[0], p1[1])
        propCrate(p2[0], p2[1])
        propBarrel(p3[0], p3[1])
        break
      case 'warehouse':
      case 'smallstockpile':
        propCrate(p1[0], p1[1])
        propCrate(p1[0] + 0.05, p1[1] + 0.26, 0.2)
        propBarrel(p2[0], p2[1])
        propCart(p3[0], p3[1], 0.25)
        break
      case 'granary':
      case 'biggranary':
        propCrate(p1[0], p1[1])
        propHay(p2[0], p2[1])
        propBarrel(p3[0], p3[1])
        break
      case 'farm':
        propHay(p1[0], p1[1], 0.2)
        propHay(p2[0], p2[1], -0.15)
        propFence(p3[0], p3[1], 0.6, 0.3)
        break
      case 'orchard':
        propCrate(p1[0], p1[1])
        propHay(p2[0], p2[1])
        propBarrel(p3[0], p3[1])
        break
      case 'logger':
        propLogs(p1[0], p1[1])
        propLogs(p2[0], p2[1])
        propCart(p3[0], p3[1], 0.3)
        break
      case 'nursery':
        propLogs(p1[0], p1[1])
        propCrate(p2[0], p2[1], 0.2)
        break
      case 'quarry':
      case 'bigquarry':
      case 'mine':
      case 'bigmine':
        propCart(p1[0], p1[1], 0.35)
        propCrate(p2[0], p2[1])
        propCrate(p3[0], p3[1], 0.2)
        break
      case 'fishery':
      case 'pier':
        propBarrel(p1[0], p1[1])
        propCrate(p2[0], p2[1], 0.22)
        break
      case 'dock':
        propCrate(p1[0], p1[1])
        propBarrel(p2[0], p2[1])
        propBarrel(p3[0], p3[1])
        propLogs(p4[0], p4[1])
        break
      case 'mill':
        propHay(p1[0], p1[1])
        propCrate(p2[0], p2[1])
        break
      case 'bakery':
      case 'butcher':
      case 'sty':
      case 'fishmonger':
      case 'kiln':
      case 'bigkiln':
        propCrate(p1[0], p1[1])
        propBarrel(p2[0], p2[1])
        break
      case 'smith':
      case 'mason':
        propBarrel(p1[0], p1[1])
        propLogs(p2[0], p2[1])
        propCrate(p3[0], p3[1])
        break
      case 'barracks':
      case 'archery':
      case 'siege':
        propCrate(p1[0], p1[1])
        propBarrel(p2[0], p2[1])
        propHay(p3[0], p3[1])
        break
      case 'outpost':
        propCrate(p1[0], p1[1])
        propBarrel(p2[0], p2[1])
        break
      case 'keep':
        propBarrel(-(W / 2 + 0.1), 0.95)
        propBarrel(-(W / 2 + 0.1), 0.62)
        propCrate(W / 2 + 0.1, 0.95)
        propCart(W / 2 + 0.1, 0.25, 0.25)
        break
    }
  }

  // Roads render their own step-by-step laying animation, so they skip the height clip and scaffold cage.
  const clip = !foreign && stage < 1 && !['road', 'stoneroad', 'cut'].includes(t)
  if (!clip) {
    for (const [g, k, u, y, v, w, h, d, r, roll, pitch] of ops)
      add(g, k, x + u * c + v * s, H + y, z + v * c - u * s, w, h, d, r + a, roll, pitch)
    return
  }
  const maxTop = Math.max(0.45, ...ops.map((o) => o[3] + o[5] / 2))
  const cut = Math.max(0.015, Math.min(maxTop, stage * maxTop))
  for (const [g, k, u, y, v, w, h, d, r, roll, pitch] of ops) {
    const bottom = y - h / 2
    if (bottom >= cut || cut - bottom < 0.025) continue
    const hh = Math.min(h, cut - bottom)
    add(g, k, x + u * c + v * s, H + bottom + hh / 2, z + v * c - u * s, w, hh, d, r + a, roll, pitch)
  }
  // Roads draw their own road bed; bridges, piers, moats and felled-tree/removal orders get no frame.
  // Flat open-ground works (farms, orchards, ponds, parks, statues) get a flat ground frame; every other
  // building gets a timber frame copied from the finished model's own parts, so each tower and roof slope
  // has its own little frame.
  const noFrame = ['bridge', 'stonebridge', 'drawbridge', 'pier', 'moat', 'cut', 'remove', 'dragonflight']
  if (!noFrame.includes(t)) {
    const masonry = [
      'keep', 'wall', 'woodwall', 'gate', 'woodgate', 'stairs', 'tower', 'ballista', 'greekfire', 'cannon', 'barracks', 'archery',
      'chamber', 'siege', 'throne', 'bigtreasure', 'greathall', 'diplomacy', 'well', 'smith', 'mason', 'hospital', 'clinic',
      'library', 'greatlibrary', 'chapel', 'church', 'cathedral', 'bathhouse', 'fountain', 'bigfountain', 'outpost',
      'dragonbath', 'dragondoctor', 'firebrigade',
    ].includes(t)
    const flat = ['farm', 'orchard', 'pond', 'glorytree', 'goblet', 'reflectingpool', 'theatre', 'jousting', 'dragonnest'].includes(t)
    siteFrame(add, ops, b, t, H, x, z, W, D, a, c, s, stage, masonry, maxTop, flat)
  }
}

// Construction frame. The surveyed pad, ladder and material piles are standard; the frame itself is built
// from the finished building's own parts (ops). Large solid masses get a tall timber cage, cones get a
// pointed frame and slanted roof slabs get their sloped outline — the exact shape of the building to come.
function siteFrame(add, ops, b, t, H, x, z, W, D, a, cosA, sinA, stage, masonry, maxTop, flat) {
  const put = (g, k, u, y, v, w, h, d = w, r = 0, roll = 0, pitch = 0) =>
    add(g, k, x + u * cosA + v * sinA, H + y, z + v * cosA - u * sinA, w, h, d, r + a, roll, pitch)
  const box = (...args) => put(cube, ...args)
  const pole = (k, u, y, v, w, h) => put(round, k, u, y, v, w, h)
  const at = (u, y, v) => [x + u * cosA + v * sinA, H + y, z + v * cosA - u * sinA]
  // A timber beam between two points given in the building's own local space [u, y, v].
  const beam = (p, q, k, th = 0.06) => {
    const [ax, ay, az] = at(p[0], p[1], p[2]),
      [bx, by, bz] = at(q[0], q[1], q[2])
    const dx = bx - ax,
      dy = by - ay,
      dz = bz - az,
      len = Math.hypot(dx, dy, dz)
    if (len < 0.03) return
    add(cube, k, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, th, th, len, Math.atan2(dx, dz), 0, -Math.asin(Math.max(-1, Math.min(1, dy / len))))
  }
  // Surveyed dirt pad and prepared footing.
  box(0x7b6e5a, 0, 0.025, 0, W - 0.05, 0.045, D - 0.05)
  box(0xc6b48e, 0, 0.07, 0, W - 0.2, 0.07, D - 0.2)
  if (stage > 0.06) box(0xb5ad98, 0, 0.13, 0, W - 0.33, 0.08, D - 0.33)
  // Masonry sites use pale dressed-stone timbers and footings; timber/thatched sites use warm rough wood.
  const woodA = masonry ? 0xd9d3c0 : 0xb47f48
  const woodB = masonry ? 0xb3ac96 : 0x95683d
  const plank = masonry ? 0xe7e0cc : 0xab7944
  const foot = masonry ? 0xa7a08b : 0x6d4d32
  const brace = masonry ? 0xc4bda7 : 0xa4723f
  const pile = Math.min(1, Math.max(0.28, 1 - stage * 0.55))
  // Farms and orchards: a flat ground frame — low timber kerb rails and corner stakes, never a tall cage.
  if (flat) {
    const hw = W / 2 - 0.07,
      hd = D / 2 - 0.07,
      y = 0.1
    for (const j of [-1, 1]) {
      beam([-hw, y, j * hd], [hw, y, j * hd], plank, 0.07)
      beam([j * hw, y, -hd], [j * hw, y, hd], plank, 0.07)
      for (const q of [-1, 1]) beam([q * hw * 0.34, y, j * hd], [q * hw, y, j * hd * 0.66], woodB, 0.05)
    }
    for (const jx of [-1, 1])
      for (const jz of [-1, 1]) {
        box(foot, jx * hw, y + 0.04, jz * hd, 0.12, 0.1, 0.12)
        box(jx > 0 ? woodA : woodB, jx * hw, y + 0.13, jz * hd, 0.07, 0.24, 0.07)
      }
    for (let n = 0; n < Math.round(3 * pile); n++)
      pole(0x9b6a3e, -W / 2 + 0.22, 0.15 + Math.floor(n / 2) * 0.11, D / 2 - 0.22 + (n % 2) * 0.1, 0.1, 0.44, 0.1)
    put(cube, 0x8f633d, W / 2 - 0.24, 0.3, -D / 2 + 0.26, 0.2, 0.28, 0.18)
    return
  }
  // Match the finished building: every structural part of the model (walls, towers, turrets, roof slabs,
  // merlons, spires, chimneys, logs) is measured in its own slanted, turned orientation and gets its own
  // timber outline in place. The frame is the real shape to come — bump for bump — not a box around it.
  const turn = (du, dy, dv, yaw, roll, pitch) => {
    // Same rotation order as the batcher (Euler 'YXZ'): roll about z, then pitch about x, then yaw about y.
    const cr = Math.cos(roll),
      sr = Math.sin(roll),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      cy = Math.cos(yaw),
      sy = Math.sin(yaw)
    const x1 = du * cr - dy * sr,
      y1 = du * sr + dy * cr
    const y2 = y1 * cp - dv * sp,
      z2 = y1 * sp + dv * cp
    return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy]
  }
  const raw = []
  for (const [g, k, u, y, v, w, h, d, r, roll, pitch] of ops) {
    if (g === stone) continue // loose rocks, finials and bolts are dressing, not structure
    // Skip window glass, flag cloth, battens and other hairline trim; keep every beam, tower and bump.
    if (Math.min(w, h, d) < 0.05 || Math.max(w, d) < 0.14 || h < 0.09) continue
    const yaw = r || 0,
      rl = roll || 0,
      pt = pitch || 0,
      cs = []
    let u0 = 1e9,
      u1 = -1e9,
      v0 = 1e9,
      v1 = -1e9,
      y0 = 1e9,
      y1 = -1e9
    for (const sx of [-0.5, 0.5])
      for (const sy of [-0.5, 0.5])
        for (const sz of [-0.5, 0.5]) {
          const [du, dy, dv] = turn(sx * w, sy * h, sz * d, yaw, rl, pt)
          cs.push([u + du, y + dy, v + dv])
          u0 = Math.min(u0, u + du)
          u1 = Math.max(u1, u + du)
          v0 = Math.min(v0, v + dv)
          v1 = Math.max(v1, v + dv)
          y0 = Math.min(y0, y + dy)
          y1 = Math.max(y1, y + dy)
        }
    raw.push({ cone: g === cone, u, y, v, w, h, d, cs, u0, u1, v0, v1, y0, y1, vol: (u1 - u0) * (v1 - v0) * (y1 - y0) })
  }
  // Drop parts that sit almost wholly inside a bigger one (quoins, inner floors, gable infill), so the
  // frame shows the outer shape; everything that protrudes — merlons, turrets, caps, chimneys — stays.
  raw.sort((a, c) => c.vol - a.vol)
  const kept = []
  for (const m of raw) {
    const own = Math.max(1e-4, m.vol)
    let inside = false
    for (const q of kept) {
      const ou = Math.min(m.u1, q.u1) - Math.max(m.u0, q.u0),
        ov = Math.min(m.v1, q.v1) - Math.max(m.v0, q.v0),
        oy = Math.min(m.y1, q.y1) - Math.max(m.y0, q.y0)
      if (ou > 0 && ov > 0 && oy > 0 && (ou * ov * oy) / own >= 0.78) {
        inside = true
        break
      }
    }
    if (!inside) kept.push(m)
  }
  // Each part gets a timber outline: cones become pointed frames, boxes and logs get the 12 edges of their
  // own (possibly slanted) cage. Small bumps keep thinner sticks so the detail reads clearly.
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  let count = 0
  for (const m of kept) {
    const c1 = count % 2 ? woodA : woodB,
      c2 = count % 2 ? woodB : woodA,
      small = Math.max(m.w, m.d) < 0.42,
      th = small ? 0.042 : 0.055
    if (m.cone) {
      const apex = [m.u, m.y + m.h / 2, m.v],
        hw = m.w / 2,
        hd = m.d / 2,
        yb = m.y - m.h / 2,
        cs = [[m.u - hw, yb, m.v - hd], [m.u + hw, yb, m.v - hd], [m.u + hw, yb, m.v + hd], [m.u - hw, yb, m.v + hd]]
      for (let q = 0; q < 4; q++) {
        beam(cs[q], apex, q % 2 ? c1 : c2, th)
        beam(cs[q], cs[(q + 1) % 4], c1, th - 0.008)
      }
    } else {
      for (let q = 0; q < EDGES.length; q++) {
        const [a, b] = EDGES[q]
        beam(m.cs[a], m.cs[b], q % 3 === 2 ? plank : q % 2 ? c1 : c2, th)
      }
    }
    count++
  }
  // Fallback for models with no structural parts: a simple trestle in the footprint.
  if (!count) {
    const hw = W / 2 - 0.12,
      hd = D / 2 - 0.12,
      yt = Math.min(2.4, Math.max(0.8, maxTop * 0.6)),
      cs = [[-hw, 0.08, -hd], [hw, 0.08, -hd], [hw, 0.08, hd], [-hw, 0.08, hd]]
    for (let q = 0; q < 4; q++) {
      const nq = (q + 1) % 4
      beam(cs[q], [cs[q][0], yt, cs[q][2]], q % 2 ? woodB : woodA, 0.06)
      beam([cs[q][0], yt, cs[q][2]], [cs[nq][0], yt, cs[nq][2]], plank, 0.055)
    }
  }
  // Walking ladder on the near edge.
  const ux = W > 1.2 ? 0.38 : 0.27
  for (const off of [-0.11, 0.11]) pole(0x8e633d, ux + off, 0.59, D / 2 - 0.17, 0.045, 1.17)
  for (let n = 0; n < 5; n++) box(0xb58048, ux, 0.17 + n * 0.2, D / 2 - 0.17, 0.28, 0.04, 0.055)
  // Materials waiting at the edge: stone blocks and planks for masonry, logs and a few blocks for timber sites.
  if (masonry) {
    for (let n = 0; n < Math.round(6 * pile); n++)
      put(
        stone,
        n % 2 ? 0xc7c0ab : 0x9f9887,
        -W / 2 + 0.26 + (n % 2) * 0.24,
        0.15 + Math.floor(n / 2) * 0.15,
        -D / 2 + 0.27 + (n % 3) * 0.02,
        0.27,
        0.23,
        0.25,
      )
    for (let n = 0; n < Math.round(3 * pile); n++)
      pole(n % 2 ? 0xa8763f : 0xc59456, W / 2 - 0.26, 0.15 + Math.floor(n / 2) * 0.1, -D / 2 + 0.26 + (n % 2) * 0.13, 0.11, 0.62, 0.11)
  } else {
    for (let n = 0; n < Math.round(4 * pile); n++) {
      const u = -W / 2 + 0.24 + (n % 2) * 0.16
      pole(0x9b6a3e, u, 0.15 + Math.floor(n / 2) * 0.12, D / 2 - 0.26, 0.12, 0.56, 0.12)
    }
    for (let n = 0; n < Math.round(2 * pile); n++)
      put(stone, n % 2 ? 0xb9b29d : 0x958e7e, -W / 2 + 0.26, 0.14 + n * 0.13, -D / 2 + 0.27, 0.24, 0.21, 0.23)
    for (let n = 0; n < Math.round(3 * pile); n++)
      box(n % 2 ? 0xc59456 : 0xa8763f, W / 2 - 0.3, 0.2 + Math.floor(n / 2) * 0.06, -D / 2 + 0.28, 0.36, 0.055, 0.14, 0.18)
  }
  put(cube, 0x8f633d, W / 2 - 0.26, 0.34, D / 2 - 0.3, 0.22, 0.31, 0.2)
  put(cube, 0x687376, W / 2 - 0.26, 0.53, D / 2 - 0.3, 0.25, 0.06, 0.23)
}

// A finished standalone model for build-menu thumbnails, using the same procedural geometry as the world.
export function preview(type) {
  const d = book[type],
    { add, finish } = batch()
  if (d)
    model(
      add,
      { id: 0, type, i: 0, rot: 0, w: d.w, h: d.d, level: 1, work: 0, progress: 0, active: false, staff: 0, paused: false },
      0,
      false,
      1,
      0,
    )
  return finish()
}
export function scenery(v) {
  let land,
    town,
    actors,
    prior,
    rev = -1,
    geo = -1,
    progress = '',
    mills = [],
    boatDocks = new Map(),
    visMap = null,
    fogDirty = true
  const sails = batch()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    sails.add(cube, wood, Math.cos(a) * 0.49, Math.sin(a) * 0.49, 0, 1, 0.045, 0.047, 0, a)
    sails.add(cube, 0xfff2c3, Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0.04, 0.64, 0.19, 0.032, 0, a)
  }
  sails.add(stone, oak, 0, 0, 0.07, 0.2, 0.21)
  const rotor = sails.finish()
  return function sync(s, alpha, dayCycle) {
    const list = all(s),
      stage = list
        .filter((b) => b.work)
        .map((b) => `${b.id}/${Math.floor(b.work * 3)}/${b.work === 0 ? 0 : b.loads?.length || 0}`)
        .join('|')
    if (prior !== s) {
      visMap = null
      fogDirty = true
    }
    // Islands and resources are always visible; only rival-kingdom buildings need sight of your settlement.
    // Refreshing while a fleet sails or lands keeps the rival war ship and coast in view as the fleet moves.
    const fleetAsea = list.some((b) => b.type === 'warship' && b.voyage)
    if (s.fogOff) visMap = null
    else if (rev !== s.revision || visMap === null || fleetAsea) visMap = revealMap(s)
    if (prior !== s || geo !== s.land) {
      land = v.replace(land, terrain(s))
      geo = s.land
    }
    if (prior !== s || rev !== s.revision || stage !== progress) {
      const { add, finish } = batch()
      mills.forEach((m) => {
        v.scene.remove(m.obj)
        m.obj.traverse((o) => {
          if (o.isInstancedMesh) o.dispose()
        })
      })
      mills = []
      const keepTier = Math.min(3, list.filter((x) => ['throne', 'bigtreasure', 'chamber', 'greathall'].includes(x.type) && !x.work).length)
      // Which sides of each finished road connect to a neighbour (roads, gates, piers or any nearby land building).
      const roadLinks = new Map(),
        linkable = (o) => !!o && !['wall', 'woodwall', 'stairs', 'moat', 'seagate'].includes(o.type)
      for (const b of list) {
        if (!['road', 'stoneroad', 'bridge', 'stonebridge'].includes(b.type) || b.work) continue
        const [e, w, so, n] = neighbors(b.i)
        let mask = 0
        if (e >= 0 && linkable(s.buildings[s.tiles[e].b])) mask |= 1
        if (w >= 0 && linkable(s.buildings[s.tiles[w].b])) mask |= 2
        if (so >= 0 && linkable(s.buildings[s.tiles[so].b])) mask |= 4
        if (n >= 0 && linkable(s.buildings[s.tiles[n].b])) mask |= 8
        if (mask) roadLinks.set(b.id, mask)
      }
      for (const b of list) {
        // Buildings stand on the smoothed ground surface; water buildings (halls, piers) stay on the sea plane.
        const h = s.tiles[b.i].h ? tileY(s, b.i) : 0
        const fraction = b.work ? Math.max(0, 1 - b.work / Math.max(0.25, b.fullWork || book[b.type].work)) : 1
        model(add, b, h, false, fraction, keepTier, roadLinks.get(b.id) || 0)
        if (b.type === 'mill' && !b.work) {
          const obj = rotor.clone(),
            a = (b.rot * Math.PI) / 2
          obj.position.set(X(b.i) + Math.sin(a) * 0.47, h + 1.28, Z(b.i) + Math.cos(a) * 0.47)
          obj.rotation.order = 'YXZ'
          obj.rotation.y = a
          v.scene.add(obj)
          mills.push({ b, obj })
        }
      }
      for (const r of s.rivals || []) for (const site of r.sites) {
        if (visMap && !visMap[site.i]) continue
        const d = book[site.type]
        model(add, { ...site, w: d.w, h: d.d, rot: 0 }, tileY(s, site.i), true, 1)
      }
      town = v.replace(town, finish())
      // Water tile beside each finished Fishing Hut where its boat is moored.
      boatDocks = new Map()
      for (const b of list) {
        if (b.type !== 'fishery' || b.work) continue
        let dock = -1,
          bd = 1e9
        for (let dz = -4; dz <= 4; dz++)
          for (let dx = -4; dx <= 4; dx++) {
            const j = index(X(b.i) + dx, Z(b.i) + dz)
            if (j < 0 || s.tiles[j].h) continue
            const d = Math.hypot(dx, dz)
            if (d < bd) {
              bd = d
              dock = j
            }
          }
        if (dock >= 0) boatDocks.set(b.id, dock)
      }
      rev = s.revision
      prior = s
      progress = stage
    }
    for (const { b, obj } of mills)
      obj.rotation.z = ((b.progress + (b.active ? alpha : 0)) * Math.PI * 2) / book.mill.cycle
    const { add, addGlow, addPuff, finish } = batch(),
      time = s.time + alpha,
      // Day-cycle light factor (1 = bright afternoon, 0 = deep dusk) and how dark it currently is.
      day = dayCycle ? Math.min(1, Math.max(0, 1.62 + Math.cos((time / 60 - 0.35) * Math.PI * 2) * 1.65)) : 1,
      night = dayCycle ? Math.min(1, Math.max(0, (0.58 - day) / 0.42)) : 0
    for (const p of [...s.people, ...s.enemies, ...(s.defenders || [])]) {
      // Idle villagers with a home rest inside it, and soldiers aboard a warship are hidden until they land.
      if (p.insideHome || (p.ship && !p.landed)) continue
      const i = p.i,
        j = p.path?.[0] ?? i,
        f = Math.min(1, (p.step || 0) + (i !== j ? alpha * 1.8 : 0))
      const x = X(i) * (1 - f) + X(j) * f,
        z = Z(i) * (1 - f) + Z(j) * f,
        y = (s.tiles[i].h ? tileY(s, i) : 0.32) + 0.055 + (i === j ? 0 : Math.abs(Math.sin(time * 10)) * 0.053)
      const k = p.kind || '',
        sc = p.baby ? 0.62 : 1,
        w = (k === 'ogre' ? 0.41 : k ? 0.24 : 0.155) * sc,
        h = (k === 'ogre' ? 0.68 : k ? 0.4 : 0.255) * sc
      if (k === 'drake') {
        add(stone, 0x9d2716, x, 2.75, z, 0.66, 0.66, 1.6)
        for (const u of [-1, 1])
          add(cube, red, x + u * 0.58, 2.88, z, 1.28, 0.08, 0.8, 0, u * Math.sin(time * 7) * 0.59)
      } else if (k === 'wolf') {
        // Blocky wolf (ported from the blocky-wolf design): pale-grey ribcage, belly, muzzle and neck ruff;
        // blue-grey deep chest, haunches and inner ears; dark saddle, brow mask, socks, tail root and nose;
        // amber eyes and a hinged jaw with two pale fangs. Diagonal legs trot, the body bobs, the tail wags,
        // and while a bite cools down it crouches, lunges, snaps the jaw shut and shakes its head.
        const jx = X(j) - X(i),
          jz = Z(j) - Z(i)
        if (jx || jz) p.heading = Math.atan2(jx, jz)
        const a = p.heading ?? 0,
          ca = Math.cos(a),
          sa = Math.sin(a),
          run = i !== j,
          S = 0.26,
          FUR = 0xd6d8d2,
          MID = 0x9aa3ad,
          DARK = 0x39415a,
          EYE = 0xf2bd4d,
          gait = time * 12 + p.id * 1.7,
          rx3 = (v, t) => [v[0], v[1] * Math.cos(t) - v[2] * Math.sin(t), v[1] * Math.sin(t) + v[2] * Math.cos(t)],
          ry3 = (v, t) => [v[0] * Math.cos(t) + v[2] * Math.sin(t), v[1], -v[0] * Math.sin(t) + v[2] * Math.cos(t)],
          ease = (t) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t))
        // Pose: body bob and lunge, body pitch, head pitch and yaw, and jaw opening.
        let bob = run ? Math.abs(Math.sin(gait)) * 0.055 : 0,
          lunge = 0,
          pitch = 0,
          headPitch = run ? Math.sin(gait) * 0.045 : 0,
          headYaw = 0,
          jaw = 0
        if (p.cool > 0) {
          const bt = 1.3 - p.cool
          if (bt < 0.2) {
            // crouch and open the jaw
            const q = ease(bt / 0.2)
            pitch = 0.12 * q
            bob = -0.18 * q
            jaw = 0.55 * q
            headPitch += 0.25 * q
          } else if (bt < 0.4) {
            // lunge forward and bite
            const q = ease((bt - 0.2) / 0.2)
            lunge = 1.1 * q
            bob = -0.18 + 0.22 * q
            pitch = 0.12
            jaw = 0.55 + 0.3 * q
            headPitch += 0.25
          } else if (bt < 0.55) {
            // snap the jaw shut with a head shake
            const q = (bt - 0.4) / 0.15
            lunge = 1.1
            bob = 0.04
            pitch = 0.12
            headPitch += 0.25
            jaw = 0.85 * (1 - ease(q))
            headYaw = Math.sin(q * Math.PI * 4) * 0.25
          } else if (bt < 0.95) {
            // recover
            const q = ease((bt - 0.55) / 0.4)
            lunge = 1.1 * (1 - q)
            bob = 0.04 * (1 - q)
            pitch = 0.12 * (1 - q)
            headPitch += 0.25 * (1 - q)
          }
        }
        // Rig-space point (blocky-wolf units, ground at 0, +z forward) to world point, with rig pitch, bob, lunge, heading and scale.
        const place = (c) => {
            const q = rx3(c, pitch)
            q[1] += bob
            q[2] += lunge
            return [x + (q[0] * ca + q[2] * sa) * S, y + q[1] * S, z + (-q[0] * sa + q[2] * ca) * S]
          },
          // One blocky-wolf box: colour, rig-space centre, size, roll, pitch, yaw, glow.
          put = (col, c, w, h, d, rz = 0, rx = 0, ry = 0, glow = false) => {
            const q = place(c)
            ;(glow ? addGlow : add)(cube, col, q[0], q[1], q[2], w * S, h * S, d * S, a + ry, rz, pitch + rx)
          },
          // Head-local point to rig space: the head pivots at 0, 1.58, 1.03.
          hput = (col, c, w, h, d, rz = 0, rx = 0, glow = false) => {
            const q = rx3(ry3(c, headYaw), headPitch)
            put(col, [q[0], q[1] + 1.58, q[2] + 1.03], w, h, d, rz, headPitch + rx, headYaw, glow)
          },
          // Jaw-local point to rig space: the jaw hinges at 0, -0.12, 0.35 inside the head.
          jput = (col, c, w, h, d) => {
            const q = rx3(c, jaw)
            hput(col, [q[0], q[1] - 0.12, q[2] + 0.35], w, h, d, 0, jaw)
          },
          // Tail: root pitched down at -0.62 rad, with a wagging base and a second wagging tip.
          tilt = -0.62,
          wagA = Math.sin(time * 6 + p.id * 1.3) * 0.28,
          wagB = Math.sin(time * 6 + 0.7 + p.id * 1.3) * 0.24,
          tput = (col, c, w, h, d) => {
            const q = rx3(ry3(c, wagA), tilt)
            put(col, [q[0], q[1] + 1.25, q[2] - 0.91], w, h, d, 0, tilt, wagA)
          },
          ttput = (col, c, w, h, d) => {
            const t = ry3(c, wagB)
            t[2] -= 0.52
            const q = rx3(ry3(t, wagA), tilt)
            put(col, [q[0], q[1] + 1.25, q[2] - 0.91], w, h, d, 0, tilt, wagA + wagB)
          }
        // Body: ribcage, deep chest, dark back saddle, pale belly, haunches, neck ruff and two neck side tufts.
        put(FUR, [0, 1.13, -0.03], 0.72, 0.68, 1.65)
        put(MID, [0, 1.16, 0.56], 0.82, 0.79, 0.72)
        put(DARK, [0, 1.51, -0.08], 0.64, 0.2, 1.28)
        put(FUR, [0, 0.82, -0.02], 0.52, 0.16, 1.08)
        put(MID, [0, 1.13, -0.72], 0.76, 0.64, 0.65)
        put(FUR, [0, 1.38, 0.81], 0.76, 0.68, 0.58)
        put(FUR, [-0.39, 1.31, 0.72], 0.12, 0.54, 0.46, -0.12)
        put(FUR, [0.39, 1.31, 0.72], 0.12, 0.54, 0.46, 0.12)
        // Head: skull, dark brow mask, long muzzle, nose, amber eyes, dark ears with blue-grey inner ears.
        hput(MID, [0, 0.08, 0.12], 0.5, 0.45, 0.57)
        hput(DARK, [0, 0.29, 0.1], 0.51, 0.17, 0.43)
        hput(FUR, [0, -0.015, 0.57], 0.26, 0.22, 0.47)
        hput(DARK, [0, 0.025, 0.84], 0.17, 0.13, 0.1)
        hput(EYE, [0.15, 0.155, 0.412], 0.1, 0.08, 0.03, 0, 0, true)
        hput(EYE, [-0.15, 0.155, 0.412], 0.1, 0.08, 0.03, 0, 0, true)
        hput(DARK, [0.17, 0.42, 0.015], 0.16, 0.26, 0.12, -0.12)
        hput(DARK, [-0.17, 0.42, 0.015], 0.16, 0.26, 0.12, 0.12)
        hput(MID, [0.17, 0.59, 0.015], 0.1, 0.17, 0.1)
        hput(MID, [-0.17, 0.59, 0.015], 0.1, 0.17, 0.1)
        jput(MID, [0, -0.04, 0.2], 0.23, 0.12, 0.43)
        jput(FUR, [-0.1, -0.15, 0.38], 0.055, 0.12, 0.055)
        jput(FUR, [0.1, -0.15, 0.38], 0.055, 0.12, 0.055)
        // Tail: dark root, blue-grey tip and a pale end tuft.
        tput(DARK, [0, 0, -0.25], 0.27, 0.28, 0.64)
        ttput(MID, [0, -0.04, -0.22], 0.23, 0.24, 0.56)
        ttput(FUR, [0, -0.07, -0.54], 0.15, 0.17, 0.25)
        // Four legs: blue-grey upper leg, dark knee, dark paw and a blue-grey toe. Diagonal pairs swing together.
        for (const [lx, lz, ph] of [[0.27, 0.57, 0], [-0.27, 0.57, Math.PI], [0.27, -0.61, Math.PI], [-0.27, -0.61, 0]]) {
          const swing = run ? Math.sin(gait + ph) * 0.55 : 0,
            flex = run ? Math.max(0, Math.sin(gait + ph + 0.7)) * 0.55 : 0,
            upper = (c) => {
              const q = rx3(c, swing)
              return [lx + q[0], 0.95 + q[1], lz + q[2]]
            },
            lower = (c) => {
              const q = rx3(c, flex)
              return upper([q[0], q[1] - 0.4, q[2]])
            },
            back = lz < 0
          put(MID, upper([0, -0.2, 0]), back ? 0.3 : 0.24, 0.44, back ? 0.37 : 0.29, 0, swing)
          put(DARK, lower([0, -0.18, 0.015]), 0.19, 0.4, 0.23, 0, swing + flex)
          put(DARK, lower([0, -0.47, 0.075]), 0.24, 0.16, 0.37, 0, swing + flex)
          put(MID, lower([0, -0.535, 0.2]), 0.19, 0.045, 0.08, 0, swing + flex)
        }
      } else {
        const working = ['Building', 'Felling tree', 'Clearing rock', 'Working', 'Firing', 'In combat'].includes(p.status)
        const carrying = ['Hauling', 'Delivering'].includes(p.status)
        const walking = i !== j
        const swing = Math.sin(time * 12 + p.id * 1.7)
        const torso = k === 'rivalguard'
          ? 0x4a2f7a
          : k
          ? 0x9b2022
          : p.archer
            ? 0x215d27
            : p.guard
              ? blue
              : [0xc93319, teal, 0x3a607c, 0xf6be39][p.id % 4]
        const stride = walking ? Math.sin(time * 12 + p.id) * 0.055 : 0
        // Tiny block legs and arms make every walking/building villager read as a person.
        for (const side of [-1, 1]) {
          add(cube, 0x3f322c, x + side * w * 0.24, y + h * 0.23, z + side * stride, w * 0.29, h * 0.47, w * 0.3)
          add(
            cube,
            torso,
            x + side * w * 0.59,
            y + h * (working && side > 0 ? 1.02 + swing * 0.06 : 0.88),
            z,
            w * 0.23,
            h * 0.44,
            w * 0.25,
            0,
            working && side > 0 ? -0.58 - swing * 0.6 : side * 0.12,
          )
        }
        add(cube, torso, x, y + h * 0.64, z, w, h, w)
        add(cube, 0xffbf81, x, y + h * 1.34, z, w * 0.87, w * 0.87)
        add(cube, p.guard || k ? 0x676776 : wood, x, y + h * 1.65, z, w * 1.05, w * 0.45)
        if (p.guard || k) add(cube, rock, x + w * 0.72, y + h, z, 0.04, h * 1.38, 0.053, 0, 0.23)
        if (p.archer) add(cube, wood, x + 0.11, y + 0.23, z, 0.04, 0.45, 0.04, 0, -0.35)
        if (working) {
          const hx = x + w * (0.96 + swing * 0.24),
            hy = y + h * (1.2 + swing * 0.07)
          add(cube, 0x5f422e, hx, hy, z + w * 0.2, 0.042, h * 1.87, 0.045, 0, 0.36 + swing * 0.5)
          add(cube, p.status === 'Felling tree' ? 0xc7c4b6 : rock, hx + swing * 0.06, hy + h * 0.58, z + w * 0.2, 0.17, 0.12, 0.13, 0, 0.18 + swing * 0.5)
        }
        if (p.haul && p.haul.site === p.job && p.status.startsWith('Hauling'))
          add(cube, p.haul.k === 'stone' ? rock : p.haul.k === 'gold' ? gold : p.haul.k === 'iron' ? 0x8e5a45 : oak, x, y + 0.59, z, 0.4, 0.19, 0.23)
        if (p.cargo && Object.keys(p.cargo).length) add(cube, p.cargo.wood ? oak : p.cargo.grain ? 0xd6b354 : rock, x - 0.09, y + 0.25, z - 0.09, 0.2, 0.19, 0.19)
      }
    }
    // Capture progress: a floating bar over the rival centre fills with gold while your landed troops hold it.
    // It floats above the rooftops so the hold stays readable even when the centre sits inside a dense town.
    for (const b of list) {
      const cv = b.voyage
      if (b.type !== 'warship' || cv?.phase !== 'landed' || cv.kind !== 'capture') continue
      const rv = s.rivals?.[cv.rival]
      if (!rv || rv.captured || rv.centre == null || (visMap && !visMap[rv.centre])) continue
      const cx = X(rv.centre),
        cz = Z(rv.centre),
        by = tileY(s, rv.centre) + 3.3,
        W = 1.9,
        share = Math.min(1, Math.max(0, (cv.hold || 0) / FLEET.captureTime))
      add(cube, 0x262b45, cx, by, cz, W + 0.14, 0.14, 0.42)
      add(cube, 0xf6ecd2, cx, by + 0.03, cz, W, 0.12, 0.3)
      if (share > 0) add(cube, gold, cx - W / 2 + (W * share) / 2, by + 0.1, cz, Math.max(0.08, W * share), 0.12, 0.28)
    }
    // Chimney smoke for inhabited houses, working ovens, forges, kilns and a completed Keep.
    const smokeTop = { bakery: 1.35, smith: 2.0, kiln: 1.12, bigkiln: 1.28, keep: 2.9, hovel: 1.22, cottage: 1.6, manor: 1.96, tavern: 1.74, largetavern: 1.98 },
      inhabited = { hovel: 1, cottage: 1, manor: 1, tavern: 1, largetavern: 1 }
    for (const b of list) {
      const top = smokeTop[b.type]
      if (top == null || b.work || !(inhabited[b.type] ? b.residents > 0 : b.type === 'keep' ? true : b.staff)) continue
      const bx = X(b.i) + (b.w - 1) / 2,
        bz = Z(b.i) + (b.h - 1) / 2,
        gy = s.tiles[b.i].h ? tileY(s, b.i) : 0
      for (let n = 0; n < 5; n++) {
        const life = (time * 0.13 + n * 0.21 + b.id * 0.17) % 1
        const drift = Math.sin(time * 0.8 + n * 2.1 + b.id) * 0.18 * life
        const size = 0.12 + life * 0.3
        add(stone, n % 2 ? 0xf0eae0 : 0xd2cec4, bx + drift, gy + top + life * 1.45, bz - life * 0.11, size, size * 1.2, size, n + life)
      }
    }
    // Construction effects, taken from the Kingdoms and Castles construction progression:
    //  • a flat ring of 8-12 soft cream puffs hugging the ground around the plot edge on placement, and
    //    re-puffing every few seconds while builders work — each puff drifts outward a little and fades,
    //  • tiny white debris specks flicking inside the dust while builders are active,
    //  • roads get a small cream/orange puff where the drawing end meets a building plot, never a ring,
    //  • walls get no dust at all (their cyan ghost line and the builders resolving it carry the read),
    //  • white and pale-yellow square sparkles flash inside the frame; the further the build, the more there are,
    //  • milestone buildings (Keep, Throne Room, Chamber of War, the great halls) finish with a short sparkle burst.
    const milestones = ['keep', 'throne', 'bigtreasure', 'chamber', 'greathall', 'cathedral', 'greatlibrary', 'bigfountain'],
      fract = (v) => v - Math.floor(v),
      hash = (v) => fract(Math.sin(v * 127.1 + 311.7) * 43758.5453),
      noDust = ['wall', 'woodwall', 'gate', 'woodgate', 'moat', 'seagate', 'stairs', 'cut', 'remove'],
      roadish = ['road', 'stoneroad', 'bridge', 'stonebridge', 'drawbridge', 'pier'],
      dustCream = [0xf5e9d2, 0xefdfc2, 0xe9d5b3, 0xf3e3c8],
      dustWarm = [0xf6dcae, 0xf1c890]
    // A point on the plot's rounded perimeter at parameter t in [0, 1), plus the outward edge direction.
    const edgePoint = (w, h, t, pad) => {
      const hw = w / 2 + pad,
        hh = h / 2 + pad,
        P = 4 * (hw + hh)
      let d = (((t % 1) + 1) % 1) * P
      if (d < 2 * hw) return [d - hw, hh, 0, 1]
      d -= 2 * hw
      if (d < 2 * hh) return [hw, hh - d, 1, 0]
      d -= 2 * hh
      if (d < 2 * hw) return [hw - d, -hh, 0, -1]
      d -= 2 * hw
      return [-hw, -hh + d, -1, 0]
    }
    // Scorch marks left by buildings that burned down; rebuilding on the plot clears them and reuses the dust ring.
    for (const sc of s.scorches || []) {
      const t = s.tiles[sc.i]
      if (!t || !t.h) continue
      const x = X(sc.i),
        z = Z(sc.i),
        y = tileY(s, sc.i) + 0.045
      addPuff(x, y, z, 0.95, 0.32, hash(sc.i * 1.7) * 6.283, 0x584b40)
      addPuff(x + 0.16, y + 0.002, z - 0.12, 0.62, 0.2, hash(sc.i * 2.3) * 6.283, 0xbcaf9b)
      addPuff(x - 0.18, y + 0.002, z + 0.14, 0.5, 0.16, hash(sc.i * 3.1) * 6.283, 0x8b7d6c)
    }
    for (const b of list) {
      if (b.type === 'cut' || b.type === 'remove' || b.fire) continue
      const bx = X(b.i) + (b.w - 1) / 2,
        bz = Z(b.i) + (b.h - 1) / 2,
        gy = s.tiles[b.i].h ? tileY(s, b.i) : 0
      if (b.work) {
        if (noDust.includes(b.type)) continue
        const total = Math.max(0.25, b.fullWork || book[b.type].work || 0),
          seen = Math.max(0, Math.min(1, 1 - b.work / total)), // 0 = just placed, 1 = almost finished
          workingHere = s.people.reduce((n, p) => n + (p.job === b.id && ['Building', 'Clearing rock', 'Waiting for materials', 'Hauling', 'Fetching', 'Felling tree'].includes(p.status) ? 1 : 0), 0),
          placedAt = b.placedAt ?? 0
        if (roadish.includes(b.type)) {
          // Roads: a small cream/orange puff at the working end, leaning toward a neighbouring building plot.
          let dx = 0,
            dz = 0
          for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const j = index(X(b.i) + ox, Z(b.i) + oz),
              nb = j >= 0 ? s.buildings[s.tiles[j].b] : null
            if (nb && nb.work && !roadish.includes(nb.type)) {
              dx = ox
              dz = oz
              break
            }
          }
          const period = 2.8,
            life = 2.0,
            k = Math.floor(Math.max(0, time - placedAt) / period)
          if (time >= placedAt && (k === 0 || workingHere)) {
            const u = (time - (placedAt + k * period)) / life
            if (u >= 0 && u < 1) {
              const env = Math.pow(Math.sin(Math.PI * u), 0.9) * (workingHere ? 0.4 : 0.3)
              for (let n = 0; n < 4; n++) {
                const ph = hash(n * 3.3 + k * 5.1 + b.id),
                  a = ph * 6.283 + u * 0.8,
                  r = 0.12 + u * 0.42 + (n % 2) * 0.1
                addPuff(
                  bx + dx * 0.24 + Math.cos(a) * r,
                  gy + 0.07 + n * 0.003,
                  bz + dz * 0.24 + Math.sin(a) * r,
                  0.3 + u * 0.32 + ph * 0.1,
                  env * (0.72 + 0.28 * hash(n + k + b.id * 3.1)),
                  ph * 6.283 + u,
                  dustWarm[n % 2],
                )
              }
            }
          }
          // Tiny white specks flicking up where the road is being drawn.
          if (workingHere) {
            for (let n = 0; n < 3; n++) {
              const cyc = time * 1.25 + hash(n * 2.7 + b.id * 4.1) * 5,
                cy = fract(cyc)
              if (cy > 0.4) continue
              addGlow(cube, 0xfff8ee, bx + dx * 0.2 + (hash(n + b.id) - 0.5) * 0.45, gy + 0.13 + Math.sin((cy / 0.4) * Math.PI) * 0.3, bz + dz * 0.2 + (hash(n * 3 + b.id) - 0.5) * 0.45, 0.055, 0.045, 0.055, cy * 5)
            }
          }
          continue
        }
        // Homes, farms, industry and monuments: a flat ring of soft cream puffs hugging the plot edge.
        const period = 3.3,
          life = 2.7,
          k = Math.floor(Math.max(0, time - placedAt) / period)
        if (time >= placedAt && (k === 0 || workingHere)) {
          const u = (time - (placedAt + k * period)) / life
          if (u >= 0 && u < 1) {
            // Big scaffolds read mainly through sparkles, so their dust ring stays quieter.
            const calm = 1 / Math.max(1, (b.w + b.h) / 6),
              env = Math.pow(Math.sin(Math.PI * u), 0.85) * (workingHere ? 0.42 : 0.34) * (k === 0 ? 1 : 0.86) * calm,
              n = Math.max(8, Math.min(12, Math.round(6 + (b.w + b.h) * 1.15))),
              grow = 0.06 + u * 0.46,
              spin = k * 0.83 + b.id * 1.7 + u * 0.22,
              big = Math.min(1.25, 0.72 + Math.max(b.w, b.h) * 0.13)
            for (let i = 0; i < n; i++) {
              const [lx, lz, nx, nz] = edgePoint(b.w, b.h, (i + 0.5) / n, 0.05),
                px = bx + lx + nx * grow + (hash(i * 3.7 + k * 1.9 + b.id) - 0.5) * 0.14,
                pz = bz + lz + nz * grow + (hash(i * 5.3 + k + b.id * 2.1) - 0.5) * 0.14,
                size = (0.42 + u * 0.5 + hash(i + k * 3 + b.id) * 0.24) * big,
                a = env * (0.62 + 0.38 * hash(i * 1.7 + k * 2.3 + b.id * 0.7))
              addPuff(px, gy + 0.07 + (i % 3) * 0.003, pz, size, a, hash(i * 2.1 + k * 1.3 + b.id) * 6.283 + spin, dustCream[(i + k + b.id) % dustCream.length])
            }
          }
        }
        // Tiny white debris specks flicking inside the dust while builders work.
        if (workingHere) {
          const specks = Math.min(9, 3 + workingHere * 2)
          for (let n = 0; n < specks; n++) {
            const cyc = time * 1.15 + hash(n * 4.3 + b.id * 7.1) * 9 + n * 0.31,
              cy = fract(cyc)
            if (cy > 0.42) continue
            const a = hash(n * 2.9 + b.id * 1.3 + Math.floor(cyc) * 0.7) * 6.283,
              r = (0.28 + hash(n * 6.1 + b.id) * 0.55 + (b.w + b.h) * 0.16) * (0.55 + cy),
              sz = 0.05 + hash(n + b.id) * 0.03
            addGlow(
              cube,
              0xfffbf2,
              bx + Math.cos(a) * r * Math.min(1, b.w * 0.55 + 0.2),
              gy + 0.12 + Math.sin((cy / 0.42) * Math.PI) * 0.34,
              bz + Math.sin(a) * r * Math.min(1, b.h * 0.55 + 0.2),
              sz,
              sz * 0.8,
              sz,
              cy * 6,
            )
          }
        }
        // Flashing square sparkles inside the frame: white and pale yellow, more of them as the build advances.
        const flatSite = b.type === 'farm' || b.type === 'orchard',
          across = Math.min(b.w, b.h),
          // More sparkles on bigger plots (Great Library, cathedral, keeps) and as the build advances.
          sparkles = Math.round((2 + seen * 14) * Math.min(2.4, Math.max(0.8, (b.w * b.h) / 3)))
        for (let n = 0; n < sparkles; n++) {
          const ph = hash(n * 5.7 + b.id * 1.9 + 0.5),
            blink = fract(time * (0.7 + ph * 0.6) + ph * 9.1) // visible only in the first part of each flash cycle
          if (blink > 0.42) continue
          const u = (hash(n * 2.3 + b.id + 11) - 0.5) * Math.max(0.2, b.w - 0.55),
            v = (hash(n * 4.1 + b.id + 23) - 0.5) * Math.max(0.2, b.h - 0.55),
            yTop = flatSite ? 0.16 : 0.26 + (0.5 + across * 0.48) * (0.3 + seen * 0.7),
            y = 0.14 + hash(n * 1.7 + b.id + 37) * yTop,
            sz = blink < 0.16 ? 0.21 : 0.135,
            tone = hash(n * 7.9 + b.id + 5)
          addGlow(cube, tone < 0.4 ? 0xffffff : tone < 0.78 ? 0xfff2a8 : 0xffe070, bx + u, gy + y, bz + v, sz, sz, 0.03, 0)
        }
      } else if (b.builtAt > 0 && milestones.includes(b.type) && s.time - b.builtAt < 2.6) {
        // Short completion sparkle burst for milestone buildings only; ordinary buildings simply resolve.
        const age = Math.max(0, (time - b.builtAt) / 2.6),
          spread = Math.max(0.7, Math.max(b.w, b.h) * 0.55)
        for (let n = 0; n < 34; n++) {
          const a = hash(n * 3.7 + b.id) * 6.283,
            rise = 0.25 + age * (1.2 + hash(n * 1.3 + b.id) * 1.9),
            out = spread * (1 - age * 0.45) * (0.25 + hash(n * 2.9 + b.id) * 0.85),
            sz = (1 - age * 0.75) * (0.1 + hash(n * 6.1 + b.id) * 0.11)
          if (sz <= 0.02) continue
          addGlow(cube, n % 3 === 0 ? 0xffffff : n % 3 === 1 ? 0xfff2a8 : 0xffdf6e, bx + Math.cos(a) * out, gy + rise, bz + Math.sin(a) * out, sz, sz, 0.03, a)
        }
      }
    }
    for (const b of list)
      if (b.fire)
        for (let n = 0; n < 5; n++)
          add(
            cone,
            n % 2 ? gold : red,
            X(b.i) + Math.cos(n) * 0.31,
            1.2,
            Z(b.i) + Math.sin(n) * 0.32,
            0.43,
            1.5 + Math.sin(n + time * 9) * 0.6,
          )
    for (const shot of s.shots) {
      const f = Math.min(1, (time - shot.time) * 2)
      // Sea-lock bolts fly low between the ships; tower and archer shots arc down from the heights.
      add(
        stone,
        shot.heavy ? red : gold,
        X(shot.from) * (1 - f) + X(shot.to) * f,
        shot.low ? 0.9 + Math.sin(f * Math.PI) * 0.45 : 2.2 - f * 1.8 + Math.sin(f * 3),
        Z(shot.from) * (1 - f) + Z(shot.to) * f,
        shot.heavy ? (shot.low ? 0.22 : 0.31) : shot.low ? 0.13 : 0.16,
        0.15,
      )
    }
    for (let n = 0; n < 38; n++) {
      const x = 14 + ((n * 17.53 + time * 0.36) % 64),
        z = 82 + ((n * 7.46) % 12)
      add(cube, 0xb8f3ea, x, 0.043, z, 0.4 + Math.sin(time + n) * 0.34, 0.02, 0.05)
    }
    if (s.weather === 'Rain' || s.weather === 'Storm')
      for (let n = 0; n < 300; n++)
        add(
          cube,
          0xc4ebff,
          v.focus.x + Math.sin(n * 17) * 12,
          (n * 0.73 - ((time * 8) % 10) + 10) % 10,
          v.focus.z + Math.cos(n * 19) * 12,
          0.018,
          0.29,
          0.018,
          0,
          -0.23,
        )
    // Little fish darting around the shoals near the camera.
    for (const i of s.shoals || []) {
      const t = s.tiles[i]
      if (!t || t.left <= 0) continue
      const cx = X(i),
        cz = Z(i)
      if (Math.abs(cx - v.focus.x) > 24 || Math.abs(cz - v.focus.z) > 24) continue
      for (let n = 0; n < 4; n++) {
        const a = time * (0.55 + n * 0.1) + n * 1.7 + i * 0.37,
          r = 0.2 + (n % 2) * 0.18
        add(
          stone,
          [0x2f7f93, 0xe9a23c, 0xbfe8f2][n % 3],
          cx + Math.cos(a) * r,
          0.05 + Math.sin(a * 2) * 0.012,
          cz + Math.sin(a) * r * 0.8,
          0.18,
          0.055,
          0.08,
          -a * 0.6,
        )
      }
    }
    // Fishing boats: each staffed Fishing Hut sails out to its shoal, circles it and returns.
    for (const b of list) {
      if (b.type !== 'fishery' || b.work) continue
      const dock = boatDocks.get(b.id)
      if (dock == null) continue
      let shoal = -1,
        bd = 1e9
      for (const i of s.shoals || []) {
        const t = s.tiles[i]
        if (!t || t.left <= 0) continue
        const d = distance(b.i, i)
        if (d <= (book.fishery.radius || 10) && d < bd) {
          bd = d
          shoal = i
        }
      }
      const dx = X(dock),
        dz = Z(dock)
      let bx = dx,
        bz = dz,
        ang = 0,
        sailing = false
      if (shoal >= 0 && b.staff > 0 && !b.paused && s.weather !== 'Storm') {
        const cx = X(shoal),
          cz = Z(shoal),
          cyc = book.fishery.cycle || 12,
          ph = Math.min(0.999, Math.max(0, (b.progress || 0) / cyc))
        if (ph < 0.22) {
          const f = ph / 0.22
          bx = dx + (cx - dx) * f
          bz = dz + (cz - dz) * f
          ang = Math.atan2(cx - dx, cz - dz)
          sailing = f > 0.05
        } else if (ph < 0.88) {
          const a = (ph - 0.22) * 9 + b.id
          bx = cx + Math.cos(a) * 0.55
          bz = cz + Math.sin(a) * 0.55
          ang = Math.atan2(-Math.sin(a), Math.cos(a))
          sailing = true
        } else {
          const f = (ph - 0.88) / 0.12
          bx = cx + (dx - cx) * f
          bz = cz + (dz - cz) * f
          ang = Math.atan2(dx - cx, dz - cz)
          sailing = true
        }
      }
      add(cube, 0x5e3d24, bx, 0.05, bz, 0.34, 0.14, 0.72, ang)
      add(cube, 0x9a6a3c, bx, 0.11, bz, 0.24, 0.08, 0.52, ang)
      add(cube, 0x4d3524, bx, 0.33, bz, 0.05, 0.48, 0.05, ang)
      add(cube, sailing ? 0xf7f1df : 0xcfc7b3, bx, 0.38, bz, 0.4, 0.3, 0.035, ang)
      if (sailing) {
        const dirx = Math.sin(ang),
          dirz = Math.cos(ang)
        add(cube, 0xcdeef0, bx - dirx * 0.46, 0.03, bz - dirz * 0.46, 0.16, 0.018, 0.42, ang)
      }
    }
    // Rival ships: war longships sail to your coast and merchant cogs to your dock; they bob on the waves.
    for (const sh of s.rivalShips || []) {
      const path = sh.path || []
      if (path.length < 2) continue
      const war = sh.kind === 'war',
        speed = war ? 1.5 : 1.1,
        T = Math.max(0, Math.min(path.length - 1, (sh.t || 0) + alpha * speed)),
        i0 = Math.min(path.length - 2, Math.floor(T)),
        f = Math.max(0, Math.min(1, T - i0)),
        p0 = path[i0],
        p1 = path[i0 + 1],
        sx = X(p0) + (X(p1) - X(p0)) * f,
        sz = Z(p0) + (Z(p1) - Z(p0)) * f,
        ang = Math.atan2(X(p1) - X(p0), Z(p1) - Z(p0)),
        hy = 0.06 + Math.sin(time * 2.2 + (sh.id || 0) * 1.3) * 0.025
      if (visMap && !visMap[path[Math.round(T)]]) continue
      add(cube, war ? 0x4d2c56 : 0x7d4a2c, sx, hy, sz, 0.5, 0.2, 1.05, ang)
      add(cube, war ? 0x7c4a86 : 0xb0823f, sx, hy + 0.14, sz, 0.6, 0.07, 1.12, ang)
      add(cube, war ? 0x8d6a3a : 0x8a5a30, sx, hy + 0.2, sz, 0.42, 0.06, 0.84, ang)
      add(cube, war ? 0x8f2f3c : 0x5f3724, sx, hy + 0.28, sz, 0.36, 0.2, 0.32, ang)
      add(cube, 0x6e4a30, sx, hy + 0.64, sz, 0.055, 1.0, 0.055, ang)
      add(cube, war ? 0xefe6cc : 0xf1ece0, sx, hy + 0.76, sz, 0.62, 0.48, 0.035, ang)
      add(cube, 0x6b3c8c, sx, hy + 0.76, sz, 0.62, 0.13, 0.042, ang)
      add(cube, war ? red : gold, sx, hy + 1.16, sz, 0.2, 0.12, 0.03, ang)
    }
    // Your fleet: each Warship on a voyage sails between your dock and the rival island, bobbing on the waves.
    for (const b of list) {
      const v = b.voyage
      if (b.type !== 'warship' || !v || !Array.isArray(v.path) || v.path.length < 2) continue
      const T = Math.max(0, Math.min(v.path.length - 1, (v.t || 0) + alpha * 1.6)),
        i0 = Math.min(v.path.length - 2, Math.floor(T)),
        f = Math.max(0, Math.min(1, T - i0)),
        p0 = v.path[i0],
        p1 = v.path[i0 + 1],
        sx = X(p0) + (X(p1) - X(p0)) * f,
        sz = Z(p0) + (Z(p1) - Z(p0)) * f,
        ang = Math.atan2(X(p1) - X(p0), Z(p1) - Z(p0)),
        hy = 0.06 + Math.sin(time * 2.2 + (b.id || 0) * 1.3) * 0.025
      add(cube, 0x2f4668, sx, hy, sz, 0.5, 0.2, 1.05, ang)
      add(cube, 0x4f76a8, sx, hy + 0.14, sz, 0.6, 0.07, 1.12, ang)
      add(cube, 0x8d6a3a, sx, hy + 0.2, sz, 0.42, 0.06, 0.84, ang)
      add(cube, 0x8f2f3c, sx, hy + 0.28, sz, 0.36, 0.2, 0.32, ang)
      add(cube, 0x6e4a30, sx, hy + 0.64, sz, 0.055, 1.0, 0.055, ang)
      add(cube, 0xf1ece0, sx, hy + 0.76, sz, 0.62, 0.48, 0.035, ang)
      add(cube, 0x3f6dbb, sx, hy + 0.76, sz, 0.62, 0.13, 0.042, ang)
      add(cube, gold, sx, hy + 1.16, sz, 0.2, 0.12, 0.03, ang)
    }
    // Warm window lights: a few panes glow by day and every window of an occupied house and of the finished
    // Keep comes on at dusk and stays lit through the night.
    const litShare = Math.min(1, 0.14 + night * 0.9),
      keepTierNow = Math.min(3, list.filter((x) => ['throne', 'bigtreasure', 'chamber', 'greathall'].includes(x.type) && !x.work).length)
    for (const b of list) {
      if (b.work) continue
      const panes = windowPanes(b, b.type === 'keep' ? keepTierNow : 0)
      if (!panes) continue
      const homey = b.type === 'hovel' || b.type === 'cottage' || b.type === 'manor'
      if (homey ? !b.residents : b.type !== 'keep' && !b.staff) continue
      const a = (b.rot * Math.PI) / 2,
        ca = Math.cos(a),
        sa = Math.sin(a),
        bx = X(b.i) + (b.w - 1) / 2,
        bz = Z(b.i) + (b.h - 1) / 2,
        gy = tileY(s, b.i)
      for (let k = 0; k < panes.length; k++) {
        const frac = ((Math.imul(b.id * 37 + k * 101, 2654435761) >>> 0) % 1000) / 1000
        if (frac > litShare) continue
        const [u, y, v, pw = 0.125, ph = 0.165, side = 0] = panes[k]
        // Side-wall panes are turned 90° so the thin glow slab lies flush against the x-facing wall.
        addGlow(
          cube,
          frac < 0.55 ? 0xffc46b : 0xffb04f,
          bx + u * ca + v * sa,
          gy + y,
          bz + v * ca - u * sa,
          side ? 0.035 : pw,
          ph,
          side ? pw : 0.035,
          side ? a + Math.PI / 2 : a,
        )
      }
    }
    actors = v.replace(actors, finish())
    // Late-afternoon sun by default; the day cycle dims and cools to a moonlit dusk, then brightens again.
    // The night floor stays high enough (cool sky light plus a slightly higher exposure) that dark stone and
    // timber buildings remain readable instead of sinking into the ground.
    const rain = s.weather === 'Storm' ? 0.5 : s.weather === 'Rain' ? 0.76 : 1,
      lift = 0.46 + day * 0.54
    v.sun.intensity = SUN_KEY * lift * rain
    v.sky.intensity = SKY_FILL * (0.8 + day * 0.2) * (rain < 1 ? 1.12 : 1)
    v.sky.color.setRGB(0.52 + 0.17 * day, 0.6 + 0.14 * day, 0.79 + 0.06 * day)
    v.sun.color.setHex(day < 0.45 ? 0xffc489 : 0xffdca6)
    if (v.renderer) v.renderer.toneMappingExposure = EXPOSURE + (1 - day) * 0.05
    if (v.sea.material.uniforms?.uTime) v.sea.material.uniforms.uTime.value = time
    v.sea.position.y = -0.02 + 0.008 * Math.sin(time)
  }
}
