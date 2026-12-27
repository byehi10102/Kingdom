import { batch, cube, cone, stone, round, terrain } from './view.js'
import { X, Z } from './world.js'
import { all } from './town.js'
import { book } from './catalog.js'

const cream = 0xffe1a5,
  wall = 0xe1d5b2,
  rock = 0x9b9989,
  wood = 0x77432b,
  oak = 0xb87739,
  dark = 0x382c2b,
  red = 0xc64d28,
  blue = 0x215874,
  teal = 0x15746e,
  gold = 0xffb32c,
  white = 0xf6efdc,
  leaf = 0x77a32d,
  flag = 0xd63628
function model(add, b, H, foreign = false, stage = 1, tier = 0) {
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
  function pennant(u, y, v) {
    pole(wood, u, y + 0.35, v, 0.04, 0.8)
    part(stone, gold, u, y + 0.8, v, 0.09, 0.1)
    box(foreign ? 0x803f99 : flag, u + 0.2, y + 0.61, v, 0.4, 0.23, 0.038)
    box(gold, u + 0.09, y + 0.61, v, 0.045, 0.23, 0.045)
    box(foreign ? 0x803f99 : flag, u + 0.46, y + 0.67, v, 0.18, 0.1, 0.04)
    box(foreign ? 0x803f99 : flag, u + 0.46, y + 0.54, v, 0.18, 0.08, 0.04)
  }
  function fence(w, d) {
    for (const j of [-1, 1]) {
      for (const f of [-1, 1]) box(wood, (j * w) / 2, 0.135, (f * d) / 2, 0.055, 0.3)
      for (const h of [0.09, 0.21]) {
        box(oak, 0, h, (j * d) / 2, w, 0.045, 0.045)
        box(oak, (j * w) / 2, h, 0, 0.045, 0.045, d)
      }
    }
  }
  function roof(u, y, v, w, d, h, k) {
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
    box(wood, u, y + h + 0.035, v, w + 0.025, 0.055, 0.067)
    for (let i = 0; i < 5; i++)
      box(cream, u, y + (h * (i + 0.5)) / 5, v, w - 0.13, h / 5, d * (1 - i / 5) * 0.78)
  }
  function house(u, v, w, d, h, k, body = cream) {
    box(rock, u, 0.095, v, w + 0.05, 0.19, d + 0.04)
    box(body, u, h / 2 + 0.04, v, w, h - 0.08, d)
    for (const j of [-1, 1]) {
      box(wood, u + j * w * 0.46, h * 0.5, v, 0.055, h, d + 0.02)
      box(wood, u, h - 0.06, v + (j * d) / 2, w, 0.075, 0.05)
      box(wood, u, h * 0.4, v + (j * d) / 2, w, 0.045, 0.04)
      for (let n = 0; n < Math.round(w * 2); n++) {
        const pos = u + ((n + 0.5) * w) / Math.round(w * 2) - w / 2
        box(dark, pos, h * 0.68, v + j * d * 0.51, 0.135, 0.16, 0.034)
        box(gold, pos, h * 0.7, v + j * d * 0.54, 0.08, 0.082, 0.022)
      }
      box(dark, u + j * w * 0.505, h * 0.59, v, 0.024, 0.18, 0.14)
    }
    box(wood, u, 0.18, v + d * 0.52, 0.21, 0.36, 0.042)
    box(oak, u, 0.17, v + d * 0.55, 0.135, 0.31, 0.03)
    box(rock, u, 0.055, v + d * 0.59, 0.3, 0.11, 0.15)
    roof(u, h, v, w + 0.15, d + 0.16, Math.min(0.52, d * 0.53), foreign ? 0x7c456d : k)
  }
  function tower(u, v, w, h, cap = false) {
    box(rock, u, 0.12, v, w + 0.09, 0.24)
    box(wall, u, h * 0.5, v, w, h)
    for (const y of [h * 0.35, h - 0.17]) box(rock, u, y, v, w + 0.06, 0.08)
    box(wall, u, h - 0.055, v, w + 0.12, 0.11)
    for (const j of [-1, 1]) {
      box(dark, u + j * w * 0.506, h * 0.69, v, 0.025, 0.24, 0.068)
      box(dark, u, h * 0.69, v + j * w * 0.506, 0.068, 0.24, 0.025)
      for (const f of [-1, 0, 1]) {
        box(wall, u + f * w * 0.43, h + 0.08, v + j * w * 0.45, w * 0.25, 0.19, w * 0.24)
        if (f === 0) box(wall, u + j * w * 0.45, h + 0.08, v, w * 0.25, 0.19, w * 0.24)
      }
    }
    if (cap) {
      part(cone, blue, u, h + 0.49, v, w * 1.06, 1.1)
      part(stone, gold, u, h + 1.03, v, 0.105, 0.13)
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
  function statueAt(u, v, kind, sc = 1) {
    box(rock, u, 0.09, v, 0.64 * sc, 0.18, 0.64 * sc)
    box(0xb8b2a2, u, 0.2, v, 0.52 * sc, 0.12, 0.52 * sc)
    if (kind === 'lion') {
      part(stone, 0xa6a391, u - 0.05, 0.5 * sc, v, 0.68 * sc, 0.54 * sc, 0.38 * sc)
      part(stone, 0xc5c0ab, u - 0.37, 0.62 * sc, v, 0.32 * sc, 0.35 * sc, 0.34 * sc)
    } else if (kind === 'mountedknight') {
      part(stone, 0x8f8c80, u, 0.56 * sc, v, 0.68 * sc, 0.44 * sc, 0.34 * sc)
      box(0xb7b4a5, u - 0.08, 0.96 * sc, v, 0.25 * sc, 0.45 * sc, 0.26 * sc)
      box(rock, u - 0.18, 1.23 * sc, v, 0.29 * sc, 0.18 * sc, 0.3 * sc)
    } else if (kind === 'princess') {
      box(0xcbc7b7, u, 0.58 * sc, v, 0.24 * sc, 0.6 * sc, 0.34 * sc)
      part(stone, 0xb1ad9e, u, 0.96 * sc, v, 0.28 * sc, 0.3 * sc)
      part(cone, 0xb5b1a2, u, 1.27 * sc, v, 0.23 * sc, 0.28 * sc)
    } else if (kind === 'gargoyle') {
      part(stone, 0x858781, u, 0.55 * sc, v, 0.4 * sc, 0.5 * sc, 0.44 * sc)
      for (const j of [-1, 1]) box(0x777a75, u + j * 0.3 * sc, 0.72 * sc, v, 0.42 * sc, 0.12 * sc, 0.35 * sc, 0, j * -0.35)
    } else if (kind === 'gnome') {
      part(stone, 0xc24e3a, u, 0.45 * sc, v, 0.3 * sc, 0.34 * sc, 0.3 * sc)
      part(cone, 0xe7e1d0, u, 0.77 * sc, v, 0.26 * sc, 0.37 * sc)
      part(stone, 0xf1dcb9, u, 0.52 * sc, v + 0.18 * sc, 0.13 * sc, 0.13 * sc)
    } else if (kind === 'fishstatue') {
      part(stone, 0x9fa8ad, u, 0.58 * sc, v, 0.7 * sc, 0.27 * sc, 0.2 * sc)
      part(cone, 0xb3bbc0, u + 0.45 * sc, 0.58 * sc, v, 0.26 * sc, 0.35 * sc, 0.14 * sc)
    } else if (kind === 'obelisk') {
      part(cone, 0xc7c0a7, u, 0.93 * sc, v, 0.3 * sc, 1.3 * sc, 0.3 * sc)
      part(stone, gold, u, 1.64 * sc, v, 0.09 * sc, 0.12 * sc)
    } else if (kind === 'monolith') {
      box(0x99988d, u, 0.72 * sc, v, 0.46 * sc, 0.96 * sc, 0.2 * sc, 0, 0, 0.06)
      box(0x706e63, u - 0.11 * sc, 0.79 * sc, v + 0.11 * sc, 0.08 * sc, 0.24 * sc, 0.012)
    } else {
      // Knight, Valkyrie or any other human statue.
      box(rock, u, 0.62 * sc, v, 0.23 * sc, 0.6 * sc, 0.28 * sc)
      part(stone, 0xb5b1a0, u, 1.0 * sc, v, 0.29 * sc, 0.3 * sc)
      part(cone, 0xaaa695, u, 1.28 * sc, v, 0.25 * sc, 0.26 * sc)
      if (['standingknight', 'valkyrie'].includes(kind)) {
        box(rock, u + 0.23 * sc, 0.65 * sc, v, 0.045 * sc, 0.95 * sc, 0.055 * sc, 0, -0.25)
        if (kind === 'valkyrie') {
          box(0xcdcbbb, u - 0.19 * sc, 0.93 * sc, v, 0.34 * sc, 0.5 * sc, 0.08 * sc, 0, -0.35)
          box(0xcdcbbb, u + 0.19 * sc, 0.93 * sc, v, 0.34 * sc, 0.5 * sc, 0.08 * sc, 0, 0.35)
        }
      }
    }
  }
  if (b.level > 1) {
    box(gold, 0, 0.05, 0, W - 0.02, 0.1, D - 0.02)
    pennant(0.39, 0.4, 0.39)
  }
  switch (t) {
    case 'cut':
      for (const r of [-0.74, 0.74]) box(gold, 0, 1.9, 0, 0.115, 0.8, 0.12, 0, r)
      break
    case 'road': {
      if (stage < 1) {
        // Road under construction: graded dirt bed, surfacing laid from the near edge, survey outline, stakes and planks.
        const laid = Math.max(0.08, Math.min(1, stage))
        box(0x8a7c62, 0, 0.018, 0, 0.98, 0.036, 0.98)
        box(0xd8b77a, 0, 0.045, 0.5 - laid * 0.48, 0.86, 0.035, laid * 0.94)
        for (let n = 0; n < 5; n++) {
          const p = -0.42 + n * 0.21
          if (p < -0.46 + laid * 0.94)
            box(n % 2 ? 0xebcd93 : 0xc8a66f, (n % 3 - 1) * 0.25, 0.066, p, 0.23, 0.016, 0.15, 0.2 * n)
        }
        const z0 = -0.46 + laid * 0.94
        for (let n = 0; n < 3; n++) {
          const zv = z0 + 0.1 + n * 0.16
          if (zv < 0.42) for (const j of [-1, 1]) box(0xf6edcf, j * 0.42, 0.03, zv, 0.07, 0.012, 0.09)
        }
        for (const j of [-1, 1]) box(0xf3e9c8, j * 0.4, 0.12, 0.4, 0.05, 0.2, 0.05)
        for (let n = 0; n < 3; n++)
          box(n % 2 ? 0xc8a66f : 0xebcd93, -0.27 + n * 0.05, 0.07 + n * 0.035, -0.3, 0.4, 0.04, 0.13, 0.22)
        box(0x6d5b43, 0.3, 0.06, -0.3, 0.28, 0.05, 0.24)
      } else {
        box(0xd8b77a, 0, 0.018, 0, 1, 0.036, 1)
        for (let n = 0; n < 3; n++)
          box(
            n === 1 ? 0xebcd93 : 0xc8a66f,
            0.29 - n * 0.29,
            0.04,
            Math.sin(b.i * 3 + n) * 0.32,
            0.21,
            0.016,
            0.115,
            0.2 * n,
          )
      }
      break
    }
    case 'bridge':
      for (const j of [-1, 1]) box(wood, j * 0.4, 0.16, 0, 0.1, 0.36, 1)
      for (let n = 0; n < 6; n++) box(oak, 0, 0.32, n / 6 - 0.42, 1, 0.08, 0.15)
      break
    case 'keep':
      box(rock, 0, 0.11, 0, 2.95, 0.22, 2.92)
      box(0xc4ae84, 0, 0.24, 0, 2.81, 0.12, 2.81)
      house(0, -0.32, 1.65, 1.15, 1.78, blue, wall)
      tower(-0.23, -0.54, 0.94, 2.46, true)
      pennant(-0.23, 3.45, -0.54)
      for (const j of [-1, 1]) {
        box(wall, j * 1.16, 0.5, 0, 0.31, 0.88, 2.15)
        box(rock, j * 1.16, 0.91, 0, 0.36, 0.1, 2)
        box(wall, j * 0.85, 0.48, 1.19, 0.86, 0.76, 0.34)
        for (let n = -2; n <= 2; n++) box(wall, j * 1.16, 1.04, n * 0.34, 0.32, 0.21, 0.18)
        tower(j * 1.12, -1.06, 0.61, 1.55, true)
        tower(j * 1.12, 1.1, 0.64, 1.24)
        box(blue, j * 0.61, 0.84, 1.38, 0.18, 0.54, 0.045)
        box(gold, j * 0.61, 0.98, 1.41, 0.08, 0.08, 0.025)
      }
      box(dark, 0, 0.52, 1.15, 0.76, 0.84, 0.21)
      box(oak, 0, 0.51, 1.27, 0.61, 0.73, 0.08)
      for (let n = -2; n <= 2; n++) box(wood, 0.12 * n, 0.49, 1.33, 0.034, 0.72, 0.04)
      for (const y of [0.32, 0.74]) box(dark, 0, y, 1.36, 0.62, 0.05, 0.04)
      roof(0, 0.99, 1.13, 1.56, 0.7, 0.36, blue)
      // Each completed castle building makes the Keep grow visibly, like the original's stacked castle.
      if (tier >= 1) {
        tower(-1.16, 0.92, 0.51, 1.92, true)
        tower(1.16, 0.92, 0.51, 1.92, true)
        pennant(1.16, 3.13, 0.92)
        box(gold, 0, 1.02, -1.09, 0.84, 0.1, 0.12)
      }
      if (tier >= 2) {
        tower(0.93, -0.45, 0.57, 2.42, true)
        tower(-0.93, -0.45, 0.43, 2.08, true)
        pennant(0.93, 3.65, -0.45)
        box(blue, 0.93, 1.82, -1.03, 0.17, 0.48, 0.045)
      }
      if (tier >= 3) {
        tower(0, -1.17, 0.6, 2.62, true)
        pennant(0, 3.96, -1.17)
        box(gold, 0, 1.08, 1.33, 1.04, 0.16, 0.12)
        for (const j of [-1, 1]) part(cone, gold, j * 1.26, 2.55, 1.02, 0.13, 0.23, 0.13)
      }
      break
    case 'farm':
      box(0x955b30, 0, 0.025, 0, 1.96, 0.05, 1.96)
      for (let n = 0; n < 9; n++)
        for (let j = 0; j < 5; j++) {
          const y = 0.13 + 0.065 * Math.sin(n * 3 + j * 4)
          box(
            [0xe8a326, 0xffd147, 0xf4bd31][(n + j) % 3],
            (n - 4) * 0.21,
            0.07 + y / 2,
            (j - 2) * 0.37,
            0.17,
            y,
            0.345,
          )
        }
      fence(1.94, 1.94)
      break
    case 'orchard':
      fence(1.91, 1.91)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const u = i * 0.62,
            v = j * 0.62
          pole(wood, u, 0.22, v, 0.07, 0.44)
          part(stone, leaf, u, 0.54, v, 0.58, 0.6)
          for (let n = 0; n < 3; n++)
            part(
              stone,
              red,
              u + 0.23 * Math.cos(n * 2),
              0.6 + 0.11 * Math.sin(n * 4),
              v + 0.22 * Math.sin(n * 2),
              0.12,
              0.13,
            )
        }
      break
    case 'mill':
      pole(rock, 0, 0.13, 0, 0.86, 0.26)
      pole(cream, 0, 0.74, 0, 0.7, 1.2)
      pole(wood, 0, 1.22, 0, 0.78, 0.12)
      part(cone, red, 0, 1.56, 0, 0.83, 0.65)
      box(wood, 0, 0.21, 0.355, 0.22, 0.42, 0.06)
      break
    case 'well':
      // Round stone shaft with a little shingle roof, crossbeam, rope and bucket.
      part(round, rock, 0, 0.17, 0, 0.86, 0.34, 0.86)
      part(round, 0x6e6b61, 0, 0.32, 0, 0.68, 0.12, 0.68)
      part(round, 0x2f8096, 0, 0.385, 0, 0.54, 0.03, 0.54)
      for (const j of [-1, 1]) {
        pole(wood, j * 0.34, 0.72, 0, 0.075, 1.16)
        box(rock, j * 0.46, 0.14, 0.12, 0.2, 0.26, 0.46)
      }
      box(wood, 0, 1.14, 0, 0.82, 0.075, 0.075)
      part(round, oak, 0, 1.14, 0, 0.15, 0.1, 0.15, 0, 0, Math.PI / 2)
      roof(0, 1.22, 0, 0.94, 0.78, 0.3, red)
      pole(oak, 0, 0.92, 0, 0.04, 0.38)
      box(oak, 0, 0.66, 0, 0.22, 0.2, 0.22)
      box(0x8a5a34, 0, 0.58, 0, 0.17, 0.05, 0.17)
      break
    case 'tower': {
      const up = (b.level - 1) * 0.75
      tower(0, 0, 0.78, 1.57 + up)
      roof(0, 1.96 + up, 0, 1.02, 1.02, 0.48, teal)
      for (const j of [-1, 1]) box(wood, j * 0.34, 1.75 + up, 0, 0.065, 0.6)
      pennant(0, 2.44 + up, 0)
      break
    }
    case 'ballista': {
      const up = (b.level - 1) * 0.75
      tower(0, 0, 0.84, 1.27 + up)
      box(wood, 0, 1.61 + up, 0, 0.18, 0.16, 1.4)
      box(dark, 0, 1.66 + up, 0.26, 1.36, 0.11, 0.1)
      box(rock, 0, 1.77 + up, 0, 0.07, 0.06, 1.6)
      pole(wood, 0, 1.58 + up, -0.44, 0.11, 1.04)
      box(oak, 0, 1.46 + up, -0.34, 1.3, 0.13, 0.11)
      box(0x68503b, 0, 1.77 + up, 0, 0.055, 0.055, 1.29, 0, 0, 0.08)
      break
    }
    case 'wall':
      box(0x9f9c8e, 0, 0.09, 0, 0.98, 0.18, 0.98)
      tower(0, 0, 0.94, 0.99 + (b.level - 1) * 0.75)
      for (let n = -1; n <= 1; n++) box(0xd0c9b4, n * 0.28, 1.1 + (b.level - 1) * 0.75, 0.07, 0.2, 0.32, 0.2)
      break
    case 'gate':
      for (const v of [-1.12, 1.12]) {
        tower(-0.2, v, 0.46, 1.36, true)
        tower(0.2, v, 0.46, 1.36, true)
      }
      for (const j of [-1, 1]) {
        box(wall, j * 0.28, 0.73, 0, 0.35, 1.28, 1.95)
        box(rock, j * 0.28, 1.4, 0, 0.42, 0.14, 2.03)
        for (let n = -2; n <= 2; n++) box(wall, j * 0.28, 1.54, n * 0.4, 0.21, 0.2, 0.22)
      }
      box(wall, 0, 1.42, 0, 0.45, 0.23, 1.95)
      for (const v of [-1.03, 1.03]) {
        box(dark, 0, 0.55, v * 1.015, 0.43, 0.88, 0.055)
        box(oak, 0, 0.54, v * 1.04, 0.34, 0.78, 0.035)
        for (let n = -3; n <= 3; n++) box(wood, n * 0.05, 0.54, v * 1.06, 0.024, 0.8, 0.03)
      }
      roof(0, 1.58, 0, 0.84, 2.46, 0.35, blue)
      break
    case 'kiln':
      part(stone, 0x574439, 0, 0.29, 0, 0.99, 0.91)
      pole(dark, 0, 0.77, 0, 0.26, 0.48)
      box(red, 0, 0.17, 0.44, 0.3, 0.24, 0.06)
      break
    case 'square':
      // Paved 2x2 plaza: checkered paving, central medallion, stalls, benches, planter and bunting.
      box(rock, 0, 0.05, 0, 1.95, 0.1, 1.95)
      for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
        box((r + c) % 2 ? 0xcfc7b0 : 0xb9b19a, -0.72 + c * 0.48, 0.115, -0.72 + r * 0.48, 0.46, 0.04, 0.46)
      part(round, 0xdcd4bc, 0, 0.14, 0, 1.06, 0.045, 1.06)
      part(round, 0xc2b99f, 0, 0.15, 0, 0.76, 0.045, 0.76)
      // Flower planter and notice board in the far corners.
      box(wood, 0.68, 0.28, -0.68, 0.46, 0.28, 0.46)
      for (let n = 0; n < 4; n++)
        part(stone, [0xd85f54, 0xf0c64e, 0xe9e2cf, 0x9d5fae][n], 0.56 + (n % 2) * 0.24, 0.48, -0.8 + Math.floor(n / 2) * 0.24, 0.17, 0.16, 0.17)
      pole(wood, -0.66, 0.52, -0.68, 0.06, 0.9)
      box(oak, -0.66, 0.74, -0.68, 0.42, 0.32, 0.07)
      // Two striped market stalls facing the open middle.
      for (const j of [-1, 1]) {
        const u = j * 0.7
        for (const q of [-1, 1]) pole(wood, u, 0.36, q * 0.3, 0.055, 0.6)
        for (let n = 0; n < 4; n++)
          box(n % 2 ? (j > 0 ? 0x3e7f8e : 0xb94a3b) : cream, u, 0.7, -0.26 + n * 0.17, 0.48, 0.075, 0.18, 0, 0, j * -0.12)
        box(oak, u, 0.27, 0, 0.32, 0.22, 0.58)
        for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xe7b34a : 0x88a83f, u, 0.44, -0.2 + n * 0.2, 0.17, 0.16, 0.17)
      }
      // Benches along the near edge.
      for (const j of [-1, 1]) {
        box(wood, j * 0.26, 0.26, 0.68, 0.5, 0.065, 0.16)
        for (const q of [-1, 1]) box(dark, j * 0.26 + q * 0.19, 0.16, 0.68, 0.05, 0.2, 0.13)
      }
      // Bunting poles with pennants.
      for (const [u, v] of [[-0.84, 0.84], [0.84, 0.84]]) {
        pole(wood, u, 0.96, v, 0.055, 1.55)
        for (let n = 0; n < 3; n++) box([0xd94a32, 0xf0c64e, 0x3e7f8e][n], u + 0.11, 1.5 - n * 0.11, v, 0.2, 0.15, 0.03)
      }
      break
    case 'sty':
      fence(1.93, 0.92)
      house(-0.5, -0.1, 0.7, 0.52, 0.4, oak)
      for (let j = 0; j < 3; j++)
        part(stone, 0xffa89b, 0.2 + 0.24 * j, 0.18, Math.sin(j * 4) * 0.22, 0.34, 0.32, 0.43)
      break
    case 'dock':
      for (let j = 0; j < 9; j++) box(oak, 0, 0.11, (j - 4) * 0.21, 1.94, 0.16, 0.195)
      house(-0.32, -0.4, 1, 0.68, 0.58, teal, oak)
      pennant(0.64, 0.62, -0.61)
      for (const j of [-1, 1]) pole(wood, 0.82 * j, 0.31, 0.82, 0.16, 0.64)
      // Cargo crates, barrels and a small hoist arm make the Dock read as a working port.
      for (const [u, v] of [[0.5, 0.16], [0.66, 0.46], [0.38, 0.52]]) {
        box(oak, u, 0.29, v, 0.25, 0.24, 0.25)
        box(0xd4b15c, u, 0.42, v, 0.19, 0.035, 0.19)
      }
      for (const [u, v] of [[0.16, 0.68], [0.42, 0.72]]) part(round, 0x8a5a34, u, 0.3, v, 0.2, 0.25, 0.2)
      pole(wood, 0.74, 0.74, -0.42, 0.08, 1.18)
      box(wood, 0.57, 1.28, -0.42, 0.46, 0.07, 0.07)
      box(dark, 0.38, 1.12, -0.42, 0.03, 0.34, 0.03)
      break
    case 'throne':
      box(rock, 0, 0.11, 0, 0.94, 0.22, 0.94)
      box(0xc8bea6, 0, 0.5, 0, 0.82, 0.58, 0.82)
      box(wood, 0, 0.44, 0.41, 0.37, 0.54, 0.055)
      box(gold, 0, 0.64, 0.45, 0.22, 0.07, 0.035)
      box(gold, 0, 0.44, 0.45, 0.075, 0.075, 0.035)
      box(dark, 0.29, 0.68, 0.335, 0.17, 0.2, 0.035)
      for (let n = 0; n < 4; n++) box(0xa59d88, n * 0.2 - 0.3, 0.8, 0.275, 0.18, 0.12, 0.15)
      for (let n = 0; n < 3; n++) part(round, gold + n * 0x060301, n * 0.17 - 0.17, 0.85, 0.02, 0.17, 0.09, 0.17)
      break
    case 'archery':
      fence(1.9, 1.9)
      house(0, -0.49, 1.54, 0.74, 0.68, teal)
      for (const j of [-1, 1]) {
        box(wood, j * 0.52, 0.34, 0.42, 0.07, 0.68)
        for (let n = 0; n < 3; n++)
          part(
            round,
            n % 2 ? cream : red,
            j * 0.52,
            0.59,
            0.45 + n * 0.045,
            0.53 - n * 0.16,
            0.05,
            0.53 - n * 0.16,
            0,
            0,
            Math.PI / 2,
          )
      }
      break
    case 'firebrigade':
      house(-0.28, 0, 1.1, 0.7, 0.8, red, wall)
      tower(0.59, 0, 0.44, 1.51)
      pole(gold, 0.59, 1.8, 0, 0.24, 0.31)
      break
    case 'market':
      box(rock, 0, 0.04, 0, 1.94, 0.08, 1.94)
      for (let r = 0; r < 2; r++)
        for (let c = 0; c < 2; c++) {
          const u = r * 0.89 - 0.45,
            v = c * 0.89 - 0.45
          for (const j of [-1, 1]) pole(wood, u + j * 0.34, 0.46, v, 0.065, 0.92)
          for (let n = 0; n < 5; n++) {
            box(n % 2 ? 0xc34432 : cream, u + (n - 2) * 0.16, 0.95, v, 0.16, 0.09, 0.73, 0, 0, 0.2)
            box(n % 2 ? 0xc34432 : cream, u + (n - 2) * 0.16, 0.81, v + 0.36, 0.16, 0.14, 0.045)
          }
          box(oak, u, 0.3, v, 0.68, 0.27, 0.4)
          for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xe7b34a : 0x88a83f, u + (n - 1) * 0.19, 0.49, v, 0.19, 0.19, 0.23)
        }
      break
    case 'fishmonger':
      box(rock, 0, 0.07, 0, 0.9, 0.14, 1.92)
      box(blue, 0, 0.55, -0.14, 0.79, 0.68, 1.33)
      roof(0, 0.95, -0.14, 0.93, 1.45, 0.4, 0x225d7b)
      for (const j of [-1, 1]) pole(wood, j * 0.38, 0.68, 0.55, 0.06, 1.34)
      for (let n = 0; n < 5; n++) box(n % 2 ? 0x5d8da5 : cream, (n - 2) * 0.17, 1.34, 0.55, 0.16, 0.09, 0.64)
      box(wood, 0, 0.34, 0.55, 0.83, 0.24, 0.38)
      for (let n = 0; n < 4; n++) part(stone, n % 2 ? 0x94cee0 : 0xb6dce7, (n - 1.5) * 0.19, 0.5, 0.57, 0.18, 0.13, 0.31)
      box(0x49606c, -0.31, 0.87, 0.52, 0.32, 0.075, 0.2, 0, 0.28)
      break
    case 'produce':
      box(rock, 0, 0.07, 0, 0.9, 0.14, 0.91)
      box(0xe5d3a2, 0, 0.47, 0, 0.78, 0.66, 0.75)
      roof(0, 0.8, 0, 0.9, 0.88, 0.4, 0x628b3d)
      box(dark, 0, 0.38, 0.38, 0.29, 0.53, 0.055)
      box(oak, -0.44, 0.22, 0.45, 0.35, 0.28, 0.27)
      for (let n = 0; n < 4; n++) part(stone, n % 2 ? 0xe7a83d : 0xbd3e2c, -0.28 + (n % 2) * 0.16, 0.38 + Math.floor(n / 2) * 0.12, 0.48, 0.15, 0.14, 0.17)
      box(wood, 0.44, 0.52, 0.43, 0.15, 0.46, 0.15)
      break
    case 'stoneroad': {
      if (stage < 1) {
        const laid = Math.max(0.08, Math.min(1, stage))
        box(0x8a7c62, 0, 0.018, 0, 0.98, 0.036, 0.98)
        box(0xa9a79a, 0, 0.055, 0.5 - laid * 0.48, 0.88, 0.06, laid * 0.94)
        for (let n = 0; n < 6; n++) {
          const p = -0.42 + n * 0.165
          if (p < -0.46 + laid * 0.94)
            box(n % 2 ? 0xc2bfae : 0xaead9f, (n % 3 - 1) * 0.26, 0.092, p, 0.25, 0.02, 0.12)
        }
        const z0 = -0.46 + laid * 0.94
        for (let n = 0; n < 3; n++) {
          const zv = z0 + 0.1 + n * 0.16
          if (zv < 0.42) for (const j of [-1, 1]) box(0xf6edcf, j * 0.42, 0.03, zv, 0.07, 0.012, 0.09)
        }
        for (const j of [-1, 1]) box(0xf3e9c8, j * 0.4, 0.12, 0.4, 0.05, 0.2, 0.05)
        for (let n = 0; n < 4; n++)
          part(stone, n % 2 ? 0xb9b29d : 0x958e7e, -0.26 + (n % 2) * 0.24, 0.12 + Math.floor(n / 2) * 0.14, -0.3, 0.24, 0.2, 0.22)
      } else {
        box(0x9d9c91, 0, 0.028, 0, 1, 0.055, 1)
        for (let n = 0; n < 5; n++)
          box(n % 2 ? 0xc2bfae : 0xaead9f, (n % 3 - 1) * 0.29, 0.065, (Math.floor(n / 3) - 0.5) * 0.43, 0.26, 0.018, 0.3)
      }
      break
    }
    case 'woodwall':
      box(0x4c3025, 0, 0.06, 0, 0.97, 0.12, 0.94)
      for (let n = 0; n < 5; n++) {
        const u = (n - 2) * 0.195
        part(round, n % 2 ? 0x875336 : 0xa16e43, u, 0.61 + (n % 2) * 0.035, 0, 0.175, 1.12, 0.2)
        part(cone, 0x70482f, u, 1.22 + (n % 2) * 0.035, 0, 0.185, 0.21, 0.2)
      }
      for (const y of [0.34, 0.96]) box(0x50352b, 0, y, 0.095, 0.95, 0.085, 0.035)
      break
    case 'woodgate':
      for (const j of [-1, 1]) {
        for (let n = 0; n < 3; n++) part(round, n % 2 ? 0x875336 : 0xa16e43, j * 0.42, 0.63, (n - 1) * 0.24, 0.2, 1.17, 0.23)
        part(cone, 0x70482f, j * 0.42, 1.28, 0, 0.2, 0.25, 0.72)
      }
      box(0x5b3a29, 0, 0.92, -0.22, 0.66, 0.13, 0.16)
      box(dark, 0, 0.52, -0.22, 0.5, 0.82, 0.12)
      for (let n = -2; n <= 2; n++) box(oak, n * 0.095, 0.52, -0.14, 0.035, 0.79, 0.035)
      for (const y of [0.32, 0.73]) box(0x3e2a22, 0, y, -0.12, 0.56, 0.05, 0.03)
      break
    case 'stairs':
      box(0x8e8c80, 0, 0.08, 0, 0.97, 0.16, 0.97)
      for (let n = 0; n < 6; n++)
        box(0xc9c2ad, 0, 0.2 + n * 0.15, -0.4 + n * 0.15, 0.72, 0.16, 0.22)
      for (const j of [-1, 1]) box(0xb4ae9b, j * 0.41, 0.56, 0, 0.12, 0.89, 0.9)
      box(wood, 0.41, 1.06, 0, 0.06, 0.51, 0.88)
      break
    case 'greekfire':
      // Reinforced fire platform: bronze siphon over the parapet, charcoal brazier and fuel basket.
      tower(0, 0, 0.9, 1.32)
      box(0x44474d, 0, 1.44, 0, 1.06, 0.15, 1.06)
      for (const j of [-1, 1]) box(0x8d9196, j * 0.47, 1.62, 0.1, 0.1, 0.24, 0.8)
      part(round, 0x8c6a3a, 0, 1.7, 0.06, 0.26, 0.95, 0.26, 0, 0, Math.PI / 2 - 0.24)
      part(round, 0xc49a4e, 0, 1.82, 0.5, 0.36, 0.17, 0.36, 0, 0, Math.PI / 2 - 0.24)
      part(cone, 0xff8a2a, 0, 1.87, 0.72, 0.26, 0.36, 0.26, 0, 0, Math.PI / 2 - 0.24)
      part(cone, 0xffd95a, 0, 1.87, 0.77, 0.13, 0.24, 0.13, 0, 0, Math.PI / 2 - 0.24)
      part(round, dark, -0.33, 1.6, -0.3, 0.38, 0.16, 0.38)
      part(stone, 0xff6a1f, -0.33, 1.74, -0.3, 0.28, 0.22, 0.28)
      box(oak, 0.33, 1.57, -0.3, 0.36, 0.22, 0.36)
      for (let n = 0; n < 4; n++)
        part(stone, 0x2e2d30, 0.24 + (n % 2) * 0.17, 1.72, -0.38 + Math.floor(n / 2) * 0.17, 0.14, 0.14, 0.14)
      break
    case 'bigtreasure':
      box(rock, 0, 0.13, 0, 1.92, 0.26, 0.93)
      box(0xc9c0a8, 0, 0.7, 0, 1.73, 1.12, 0.76)
      for (const j of [-1, 1]) box(0xb3aa92, j * 0.78, 0.93, 0, 0.23, 0.37, 0.84)
      box(dark, 0, 0.56, 0.39, 0.55, 0.7, 0.075)
      box(gold, 0, 0.81, 0.43, 0.31, 0.08, 0.035)
      box(gold, 0, 0.57, 0.43, 0.1, 0.1, 0.04)
      box(dark, 0.54, 1.16, 0, 0.28, 0.2, 0.78)
      box(gold, -0.19, 1.36, 0, 1.14, 0.07, 0.81)
      for (let n = 0; n < 4; n++) part(round, gold + n * 0x040201, -0.55 + n * 0.34, 1.44, 0.08, 0.22, 0.11, 0.22)
      box(0xb9ad8d, 0, 1.4, -0.14, 0.62, 0.07, 0.49)
      break
    case 'chamber':
      house(0, 0.13, 0.86, 2.12, 1.18, 0x7a573f, wall)
      for (const j of [-1, 1]) {
        box(wall, j * 0.39, 0.7, -1.42, 0.2, 1.45, 0.25)
        pennant(j * 0.4, 1.68, -1.46)
      }
      box(dark, 0, 0.59, -1.03, 0.42, 0.82, 0.06)
      box(gold, 0, 1.08, -1.04, 0.52, 0.08, 0.07)
      box(0xb7b09c, 0, 0.27, 0.78, 0.74, 0.24, 0.24)
      break
    case 'greathall':
      house(0, 0, 1.78, 2.6, 1.42, 0x8d3b2d, wall)
      for (let n = -2; n <= 2; n++) box(0xd3c8ab, n * 0.43, 1.03, -1.43, 0.16, 1.36, 0.18)
      roof(0, 1.49, -1.42, 1.52, 0.65, 0.32, 0x8d3b2d)
      box(dark, 0, 0.62, -1.32, 0.65, 0.92, 0.08)
      box(gold, 0, 1.19, -1.34, 0.78, 0.09, 0.08)
      for (const j of [-1, 1]) {
        pennant(j * 0.78, 2.25, -0.95)
        box(0x6c3327, j * 0.54, 1.35, -1.35, 0.42, 0.45, 0.045)
      }
      break
    case 'diplomacy':
      house(0, 0.08, 1.76, 2.54, 1.2, blue, 0xf0e7ce)
      for (let n = -2; n <= 2; n++) {
        pole(0xe8dfc6, n * 0.43, 0.96, -1.43, 0.2, 1.31)
        box(0xb8ad91, n * 0.43, 0.17, -1.43, 0.28, 0.19, 0.28)
      }
      part(cone, 0xd7ccb0, 0, 1.79, -1.42, 1.9, 0.45)
      box(0x7a5a3d, 0, 0.63, -1.29, 0.52, 0.92, 0.08)
      pole(wood, 0.92, 1.6, 0.92, 0.045, 1.3)
      box(0x2c8b75, 0.92 + 0.23, 1.95, 0.92, 0.42, 0.25, 0.045)
      part(round, 0xd6b346, 0, 1.56, -1.5, 0.45, 0.07, 0.45, 0, Math.PI / 2)
      break
    case 'moat':
      box(0x2b9eb4, 0, 0.036, 0, 1, 0.055, 1)
      box(0x51c6d4, 0, 0.07, 0, 0.9, 0.02, 0.9)
      for (let n = 0; n < 3; n++)
        box(0xa7ebea, Math.sin(n * 19 + b.i) * 0.29, 0.085, -0.28 + n * 0.27, 0.36, 0.012, 0.045)
      break
    case 'siege':
      box(0x8b6c48, 0, 0.045, 0, 1.87, 0.09, 2.72)
      for (const j of [-1, 1]) for (const v of [-1.1, 1.1]) pole(wood, j * 0.77, 0.72, v, 0.12, 1.42)
      for (const j of [-1, 1]) box(oak, j * 0.77, 1.43, 0, 0.11, 0.11, 2.5)
      for (let n = 0; n < 5; n++) box(n % 2 ? 0x9a522c : 0xb96b3d, 0, 1.5, -1.05 + n * 0.51, 1.82, 0.08, 0.48)
      box(wood, 0, 0.35, 0.18, 0.21, 0.17, 1.8)
      box(dark, 0, 0.51, 0.35, 0.9, 0.12, 0.14)
      box(oak, 0.15, 0.78, -0.42, 0.11, 1.45, 0.12, 0, -0.38)
      box(wood, 0.5, 0.55, 0.15, 0.12, 0.28, 1.2)
      for (let n = 0; n < 4; n++) part(stone, rock, -0.55 + n * 0.26, 0.19, 1.07, 0.34, 0.3, 0.34)
      break
    case 'biggranary':
      box(rock, 0, 0.13, 0, 1.95, 0.26, 1.95)
      box(0xcda86f, 0, 0.68, 0, 1.75, 0.9, 1.75)
      roof(0, 1.13, 0, 1.86, 1.9, 0.62, 0x9a452c)
      box(dark, 0, 0.55, 0.9, 0.68, 0.82, 0.055)
      box(wood, 0, 0.55, 0.93, 0.06, 0.82, 0.04)
      box(wood, 0, 0.55, 0.93, 0.68, 0.055, 0.04)
      for (const j of [-1, 1])
        for (let n = 0; n < 3; n++) part(round, n % 2 ? 0xcba66a : 0xe0be7e, j * 0.57, 0.29, -0.6 + n * 0.28, 0.29, 0.5, 0.3)
      for (const j of [-1, 1]) box(cream, j * 0.48, 0.88, 0.9, 0.22, 0.25, 0.012)
      break
    case 'granary':
      box(rock, 0, 0.1, 0, 0.92, 0.2, 1.92)
      box(0xc59f63, 0, 0.6, 0, 0.82, 0.84, 1.78)
      roof(0, 1.02, 0, 0.94, 1.9, 0.49, 0x9a452c)
      box(dark, 0, 0.5, 0.86, 0.52, 0.74, 0.055)
      box(wood, 0, 0.5, 0.9, 0.055, 0.74, 0.035)
      for (let n = 0; n < 3; n++) part(round, 0xd7b471, (n - 1) * 0.24, 0.25, -0.67, 0.23, 0.42, 0.28)
      break
    case 'bigproduce':
      box(rock, 0, 0.08, 0, 1.94, 0.16, 0.88)
      box(0xe4d3a6, 0, 0.49, 0, 1.76, 0.68, 0.74)
      roof(0, 0.84, 0, 1.84, 0.9, 0.4, 0x638b3c)
      box(dark, 0, 0.42, 0.38, 0.54, 0.6, 0.055)
      for (const u of [-0.63, 0.63]) {
        box(oak, u, 0.25, 0.63, 0.42, 0.32, 0.3)
        for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xe7a93f : 0xc9402b, u - 0.12 + n * 0.12, 0.45, 0.63, 0.13, 0.13, 0.13)
      }
      break
    case 'smallmarket':
      for (const j of [-1, 1]) pole(wood, j * 0.38, 0.55, -0.22, 0.06, 1.1)
      for (let n = 0; n < 4; n++) {
        box(n % 2 ? 0xc64d28 : cream, (n - 1.5) * 0.21, 1.02, -0.22, 0.212, 0.1, 0.81, 0, 0, 0.18)
        box(n % 2 ? 0xc64d28 : cream, (n - 1.5) * 0.21, 0.86, 0.14, 0.21, 0.17, 0.045)
      }
      box(oak, 0, 0.37, 0.2, 0.82, 0.28, 0.38)
      for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xe7b03e : 0x87a63d, (n - 1) * 0.25, 0.58, 0.2, 0.2, 0.19, 0.24)
      break
    case 'largetavern':
      box(rock, 0, 0.1, 0, 1.93, 0.2, 1.93)
      box(0xf0dcae, 0, 0.72, 0, 1.76, 1.15, 1.72)
      box(0x7a4e32, 0, 1.29, 0, 1.78, 0.15, 1.74)
      roof(0, 1.41, 0, 1.86, 1.88, 0.62, 0x84334a)
      for (const j of [-1, 1]) for (const u of [-0.6, -0.2, 0.2, 0.6]) {
        box(wood, u, 0.75, j * 0.86, 0.07, 1.15, 0.04)
        box(dark, u, 0.96, j * 0.89, 0.17, 0.22, 0.035)
        box(gold, u, 0.98, j * 0.91, 0.1, 0.11, 0.022)
      }
      box(dark, 0, 0.56, 0.9, 0.65, 0.82, 0.06)
      box(oak, 0, 0.55, 0.93, 0.5, 0.75, 0.04)
      box(0xb08043, 0.62, 1.85, 0.3, 0.2, 0.66, 0.2)
      box(wood, -0.72, 1.45, 0.9, 0.09, 0.62, 0.09)
      box(0xf2d079, -0.54, 1.45, 0.9, 0.42, 0.36, 0.07)
      for (let n = 0; n < 3; n++) part(round, n % 2 ? 0xb97b42 : 0xd39c5d, 0.52 + n * 0.25, 0.29, 0.95, 0.25, 0.43, 0.25)
      break
    case 'library':
      box(rock, 0, 0.1, 0, 0.94, 0.2, 0.94)
      box(0xe4d7b4, 0, 0.66, 0, 0.82, 0.92, 0.82)
      roof(0, 1.12, 0, 0.95, 0.95, 0.46, blue)
      box(dark, 0, 0.61, 0.43, 0.26, 0.55, 0.055)
      box(gold, 0, 1.34, 0.28, 0.23, 0.18, 0.045)
      box(0xf3e7c7, 0, 1.34, 0.31, 0.15, 0.11, 0.02)
      box(0x9f452c, 0.44, 0.85, 0.15, 0.035, 0.24, 0.2)
      break
    case 'greatlibrary':
      box(rock, 0, 0.1, 0, 3.94, 0.2, 3.94)
      box(0xdfd1ab, 0, 0.62, 0, 3.62, 0.86, 3.62)
      box(0xece0bf, 0, 1.56, 0, 2.94, 1.02, 2.94)
      // Stepped drum and a great sage-green library dome instead of a spire roof.
      part(round, 0xd8ccae, 0, 2.12, 0, 2.66, 0.22, 2.66)
      part(stone, 0x3f7c7a, 0, 2.6, 0, 2.5, 1.9, 2.5)
      pole(0xe6d7a8, 0, 3.66, 0, 0.32, 0.48)
      box(gold, 0, 3.95, 0, 0.13, 0.24, 0.13)
      for (const j of [-1, 1]) {
        for (let n = 0; n < 5; n++) {
          const u = (n - 2) * 0.62
          pole(0xf0e4c3, u, 0.65, j * 1.9, 0.17, 1.0)
          box(0x8e7d60, u, 0.18, j * 1.9, 0.24, 0.18, 0.24)
        }
        for (let n = 0; n < 4; n++) box(dark, (n - 1.5) * 0.62, 1.63, j * 1.48, 0.25, 0.49, 0.03)
      }
      for (const j of [-1, 1]) {
        tower(j * 1.15, -1.43, 0.64, 2.26, true)
        box(gold, j * 1.15, 1.84, -1.82, 0.36, 0.8, 0.04)
      }
      for (let n = 0; n < 5; n++) box(0xd4c7a5, 0, 0.18 + n * 0.1, 1.86 + n * 0.065, 1.9 - n * 0.15, 0.11, 0.24)
      break
    case 'chapel':
      box(rock, 0, 0.08, 0, 1.88, 0.16, 0.9)
      box(wall, -0.15, 0.55, 0, 1.34, 0.78, 0.7)
      roof(-0.15, 0.95, 0, 1.4, 0.84, 0.38, 0x305c77)
      part(cone, 0x305c77, 0.61, 0.72, 0, 0.3, 0.9, 0.3)
      box(0xf3e2a1, 0.61, 1.13, 0, 0.035, 0.36, 0.035)
      box(gold, 0.61, 1.17, 0, 0.2, 0.04, 0.04)
      box(dark, -0.15, 0.44, 0.36, 0.27, 0.56, 0.04)
      for (const j of [-1, 1]) box(0x7ed3e1, j * 0.35, 0.64, 0.36, 0.13, 0.29, 0.025)
      break
    case 'church':
      box(rock, 0, 0.1, 0, 1.93, 0.2, 2.92)
      box(wall, 0, 0.59, 0.22, 1.62, 1.0, 2.22)
      roof(0, 1.08, 0.22, 1.88, 2.38, 0.64, 0x355b78)
      tower(0, -1.18, 0.76, 1.65, true)
      box(gold, 0, 2.6, -1.18, 0.05, 0.62, 0.05)
      box(gold, 0, 2.68, -1.18, 0.38, 0.055, 0.055)
      box(dark, 0, 0.55, -0.79, 0.5, 0.8, 0.07)
      for (const j of [-1, 1]) for (let n = 0; n < 3; n++) box(0x7cc9df, j * 0.82, 0.69, -0.28 + n * 0.64, 0.03, 0.52, 0.23)
      for (const j of [-1, 1]) box(0x3c6a84, j * 0.7, 0.37, -0.38, 0.41, 0.56, 0.48)
      break
    case 'cathedral':
      box(rock, 0, 0.12, 0, 2.95, 0.24, 4.94)
      box(0xc7bd9f, 0, 0.25, 0, 2.73, 0.17, 4.72)
      box(wall, 0, 0.86, 0.48, 2.44, 1.28, 3.5)
      roof(0, 1.5, 0.52, 2.72, 3.68, 1.15, 0x335c77)
      for (let n = 0; n < 6; n++) {
        const v = -1.02 + n * 0.6
        box(0x80d2e1, 1.22, 0.92, v, 0.025, 0.65, 0.29)
        box(0x80d2e1, -1.22, 0.92, v, 0.025, 0.65, 0.29)
      }
      for (const j of [-1, 1]) {
        tower(j * 0.97, -1.75, 0.69, 2.26, true)
        box(gold, j * 0.97, 3.02, -1.75, 0.045, 0.55, 0.045)
        part(cone, 0x7c3f34, j * 0.97, 3.68, -1.75, 0.74, 0.95)
        part(stone, gold, j * 0.97, 4.17, -1.75, 0.08, 0.12)
      }
      part(round, 0x4c9bc3, 0, 1.2, -2.13, 0.56, 0.06, 0.56, 0, Math.PI / 2)
      box(dark, 0, 0.71, -2.1, 0.81, 1.14, 0.08)
      box(oak, 0, 0.7, -2.06, 0.64, 1.02, 0.04)
      for (const j of [-1, 1]) for (let n = 0; n < 4; n++) box(0xbcb398, j * 1.37, 0.69, -0.6 + n * 0.8, 0.18, 0.77, 0.26)
      for (let n = 0; n < 5; n++) box(0xd0c5a6, 0, 0.16 + n * 0.085, 2.33 + n * 0.055, 2.2 - n * 0.2, 0.1, 0.2)
      // Central crossing tower with a tall blue spire and gold cross.
      box(0xd6ccb0, 0, 2.1, 0.62, 0.98, 1.15, 0.98)
      for (const j of [-1, 1]) {
        box(0xc4baa0, j * 0.4, 2.74, 0.62, 0.2, 0.22, 1.04)
        box(0xc4baa0, 0, 2.74, 0.62 + j * 0.4, 0.76, 0.22, 0.2)
      }
      part(cone, 0x2d5472, 0, 3.36, 0.62, 1.08, 1.75)
      box(gold, 0, 4.32, 0.62, 0.05, 0.46, 0.05)
      box(gold, 0, 4.42, 0.62, 0.3, 0.05, 0.05)
      break
    case 'clinic':
      box(rock, 0, 0.09, 0, 0.94, 0.18, 0.94)
      box(white, 0, 0.56, 0, 0.84, 0.8, 0.84)
      roof(0, 0.96, 0, 0.98, 0.98, 0.4, 0x2b8d83)
      box(dark, 0, 0.47, 0.46, 0.24, 0.53, 0.04)
      box(red, 0, 0.84, 0.45, 0.12, 0.36, 0.035)
      box(red, 0, 0.84, 0.45, 0.32, 0.12, 0.035)
      for (const j of [-1, 1]) part(stone, 0x78a63d, j * 0.29, 0.1, 0.62, 0.24, 0.2, 0.26)
      break
    case 'hospital':
      box(rock, 0, 0.1, 0, 1.94, 0.2, 1.94)
      box(white, 0, 0.72, 0, 1.76, 1.08, 1.76)
      roof(0, 1.25, 0, 1.88, 1.9, 0.56, 0x2b8d83)
      tower(-0.63, -0.58, 0.4, 1.66)
      box(red, 0, 1.09, 0.9, 0.52, 0.37, 0.04)
      box(red, 0, 1.09, 0.93, 0.16, 0.74, 0.04)
      box(dark, 0.31, 0.54, 0.9, 0.36, 0.78, 0.05)
      for (const j of [-1, 1]) for (let n = 0; n < 2; n++) box(0x7cc9df, j * (0.45 + n * 0.31), 0.8, 0.9, 0.2, 0.28, 0.028)
      break
    case 'tavern':
      box(rock, 0, 0.08, 0, 0.9, 0.16, 1.92)
      box(0xf1dcaa, 0, 0.57, 0, 0.8, 0.85, 1.78)
      roof(0, 0.98, 0, 0.94, 1.88, 0.45, 0x873750)
      for (const v of [-0.61, 0.61]) {
        box(wood, 0, 0.57, v, 0.86, 0.067, 0.05)
        box(dark, 0, 0.68, v + 0.045, 0.2, 0.26, 0.035)
        box(gold, 0, 0.7, v + 0.07, 0.1, 0.12, 0.025)
      }
      box(dark, 0, 0.43, 0.76, 0.26, 0.5, 0.055)
      for (let n = 0; n < 2; n++) part(round, 0xc48c51, 0.55, 0.26, -0.56 + n * 0.27, 0.25, 0.42, 0.25)
      box(wood, -0.46, 0.99, 0.76, 0.075, 0.51, 0.075)
      box(gold, -0.46, 1.11, 0.76, 0.3, 0.24, 0.05)
      break
    case 'bakery':
      box(rock, 0, 0.08, 0, 0.9, 0.16, 1.92)
      box(0xf0d9a9, 0, 0.53, 0, 0.8, 0.78, 1.76)
      roof(0, 0.9, 0, 0.94, 1.88, 0.44, 0xd68437)
      box(0x9f6c50, 0.44, 0.72, -0.28, 0.4, 0.86, 0.4)
      box(0x5a4e48, 0.44, 1.21, -0.28, 0.25, 0.25, 0.25)
      part(stone, 0xd99558, -0.35, 0.24, 0.48, 0.5, 0.39, 0.48)
      box(0x4e382b, -0.35, 0.21, 0.74, 0.25, 0.22, 0.04)
      box(wood, -0.45, 0.92, 0.88, 0.08, 0.48, 0.07)
      box(gold, -0.45, 1.02, 0.88, 0.28, 0.22, 0.045)
      break
    case 'smith':
      box(rock, 0, 0.12, 0, 1.94, 0.24, 1.94)
      box(0x6d6a63, 0, 0.68, 0, 1.76, 1.04, 1.76)
      roof(0, 1.17, 0, 1.86, 1.86, 0.5, 0x424752)
      box(0x393a40, 0, 1.14, -0.52, 0.52, 1.25, 0.52)
      box(0x5b5e64, 0, 1.77, -0.52, 0.68, 0.2, 0.68)
      part(stone, 0xff8d25, 0, 0.35, 0.76, 0.61, 0.47, 0.28)
      box(0x292a2f, 0, 0.27, 0.93, 0.39, 0.26, 0.07)
      for (const n of [-1, 1]) box(0x494b51, 0.55 + n * 0.13, 0.36, 0.99, 0.16, 0.25, 0.26)
      box(wood, 0.56, 0.64, 0.92, 0.14, 0.28, 0.14)
      for (let n = 0; n < 3; n++) part(round, 0xadb1b4, -0.6 + n * 0.12, 0.4, 0.92, 0.055, 0.6, 0.055, 0, 0.2)
      break
    case 'barracks':
      box(rock, 0, 0.1, 0, 1.94, 0.2, 2.92)
      box(wall, -0.1, 0.61, 0, 1.48, 1.02, 1.42)
      roof(-0.1, 1.08, 0, 1.66, 1.62, 0.53, blue)
      tower(0.65, -0.84, 0.55, 1.58, true)
      box(dark, -0.1, 0.54, 0.75, 0.5, 0.8, 0.06)
      pennant(-0.1, 1.72, 0.4)
      for (const j of [-1, 1]) box(wood, j * 0.54, 0.39, 1.18, 0.085, 0.68, 0.085)
      for (let n = 0; n < 4; n++) box(rock, 0.33 + n * 0.11, 0.8, 1.18, 0.045, 0.98, 0.045, 0, -0.13)
      box(oak, 0.56, 0.21, 1.18, 0.3, 0.18, 0.3)
      box(0xc5c1b0, -0.67, 0.56, 1.03, 0.45, 0.72, 0.2)
      box(0x9d9788, -0.67, 0.77, 1.15, 0.22, 0.22, 0.06)
      break
    case 'outpost':
      box(rock, 0, 0.12, 0, 2.94, 0.24, 2.94)
      box(wall, 0, 0.86, 0, 2.56, 1.24, 2.56)
      box(rock, 0, 1.5, 0, 2.66, 0.13, 2.66)
      for (let n = -2; n <= 2; n++) {
        box(wall, n * 0.55, 1.66, 1.15, 0.29, 0.28, 0.27)
        box(wall, n * 0.55, 1.66, -1.15, 0.29, 0.28, 0.27)
        box(wall, 1.15, 1.66, n * 0.55, 0.27, 0.28, 0.29)
        box(wall, -1.15, 1.66, n * 0.55, 0.27, 0.28, 0.29)
      }
      for (const j of [-1, 1]) for (const v of [-1, 1]) tower(j * 0.97, v * 0.97, 0.52, 1.66)
      // Central keep tower so the Outpost reads as a compact mini-Keep.
      tower(0, -0.2, 1.0, 2.5, true)
      pennant(0, 3.12, -0.2)
      box(dark, 0, 0.58, 1.29, 0.66, 0.93, 0.07)
      box(oak, 0, 0.56, 1.34, 0.5, 0.82, 0.05)
      break
    case 'pier':
      for (let n = 0; n < 6; n++) box(n % 2 ? 0xa97840 : 0x936532, 0, 0.13, (n - 2.5) * 0.17, 0.96, 0.075, 0.175)
      for (const j of [-1, 1]) for (const v of [-0.42, 0.42]) pole(wood, j * 0.38, 0.25, v, 0.11, 0.62)
      box(0x6b4a30, 0, 0.16, 0.47, 0.92, 0.07, 0.055)
      break
    case 'drawbridge':
      for (const j of [-1, 1]) {
        box(rock, j * 0.72, 0.16, 0, 0.48, 0.31, 0.9)
        box(wall, j * 0.72, 0.31, 0, 0.43, 0.12, 0.84)
        pole(wood, j * 0.62, 0.74, 0.3, 0.075, 0.98)
      }
      for (let n = 0; n < 7; n++) box(n % 2 ? 0xa67540 : 0xbc8a4d, -0.43 + n * 0.143, 0.34, 0, 0.14, 0.09, 0.78)
      for (const j of [-1, 1]) box(wood, 0, 0.55, j * 0.39, 0.89, 0.05, 0.05)
      for (const j of [-1, 1]) box(dark, j * 0.6, 0.64, 0.1, 0.025, 0.13, 0.49, 0, j * 0.25)
      break
    case 'stonebridge':
      box(0x8d8b80, 0, 0.13, 0, 1, 0.26, 1)
      for (let n = 0; n < 4; n++) box(n % 2 ? 0xb9b5a2 : 0xa7a391, 0, 0.29, (n - 1.5) * 0.25, 0.89, 0.075, 0.24)
      for (const j of [-1, 1]) box(0xc6c1ac, j * 0.44, 0.45, 0, 0.1, 0.27, 0.94)
      box(0x4d5f5e, 0, 0.02, 0, 0.68, 0.05, 0.67)
      break
    case 'seagate':
      for (const j of [-1, 1]) {
        box(rock, j * 0.33, 0.2, 0, 0.39, 0.4, 0.88)
        box(wall, j * 0.33, 0.79, 0, 0.33, 0.9, 0.78)
        for (let n = -1; n <= 1; n++) box(wall, j * 0.33, 1.33, n * 0.25, 0.25, 0.19, 0.19)
      }
      box(wall, 0, 1.18, 0, 0.43, 0.22, 0.72)
      for (let n = -2; n <= 2; n++) box(0x4d4f58, n * 0.11, 0.64, 0, 0.038, 1.05, 0.045)
      for (const y of [0.38, 0.85]) box(dark, 0, y, 0, 0.38, 0.045, 0.05)
      break
    case 'cargoship':
      // Broad timber freighter: open hold with crates and barrels, single cream sail.
      box(0x7c4b2d, 0, 0.17, 0, 0.68, 0.24, 0.92)
      box(0xa5763f, 0, 0.31, 0, 0.8, 0.08, 1.0)
      part(cone, 0x7c4b2d, 0, 0.29, 0.58, 0.55, 0.36, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x7c4b2d, 0, 0.29, -0.58, 0.55, 0.32, 0.48, 0, 0, -Math.PI / 2)
      box(0x4e3222, 0, 0.36, -0.08, 0.58, 0.06, 0.52)
      for (const [u, v] of [[-0.15, 0.04], [0.15, 0.08], [0, -0.24]]) {
        box(oak, u, 0.45, v, 0.25, 0.2, 0.25)
        box(0xd9b55c, u, 0.57, v, 0.2, 0.045, 0.2)
      }
      part(round, 0x8a5a34, -0.29, 0.42, -0.26, 0.19, 0.26, 0.19)
      pole(wood, 0, 0.95, -0.42, 0.07, 1.32)
      box(0xe8dfc5, 0, 1.08, -0.42, 0.7, 0.56, 0.035)
      box(0xe8dfc5, 0, 1.08, -0.4, 0.1, 0.56, 0.045)
      box(blue, 0, 1.64, -0.58, 0.28, 0.15, 0.03)
      break
    case 'troopship':
      // Slate-hulled troop carrier: shield-lined rails, raised deck, red war sail.
      box(0x46596a, 0, 0.17, 0, 0.68, 0.25, 0.92)
      box(0x8796a3, 0, 0.32, 0, 0.8, 0.09, 1.0)
      part(cone, 0x46596a, 0, 0.29, 0.58, 0.55, 0.36, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x46596a, 0, 0.29, -0.58, 0.55, 0.32, 0.48, 0, 0, -Math.PI / 2)
      box(0xb07842, 0, 0.4, 0.0, 0.6, 0.05, 0.9)
      for (const j of [-1, 1]) for (let n = 0; n < 3; n++)
        part(round, n % 2 ? 0xc24b3c : 0xd8c07a, j * 0.35, 0.48, -0.26 + n * 0.26, 0.22, 0.05, 0.22, 0, Math.PI / 2)
      pole(wood, 0, 0.98, -0.1, 0.075, 1.42)
      box(0xb84b3e, 0, 1.12, -0.1, 0.72, 0.6, 0.035)
      box(gold, 0, 1.12, -0.08, 0.26, 0.12, 0.045)
      box(gold, 0, 1.12, -0.08, 0.12, 0.28, 0.045)
      box(0x8796a3, 0, 0.31, 0.54, 0.42, 0.2, 0.22)
      break
    case 'merchantship':
      // Rich two-masted trader: red hull with gold strake, stern castle, gold sails and banner.
      box(0x8f3f2f, 0, 0.17, 0, 0.68, 0.26, 0.92)
      box(0xd8b25a, 0, 0.33, 0, 0.8, 0.05, 1.0)
      box(0x8f3f2f, 0, 0.37, 0, 0.74, 0.08, 0.94)
      part(cone, 0x8f3f2f, 0, 0.29, 0.58, 0.55, 0.38, 0.48, 0, 0, Math.PI / 2)
      part(cone, 0x8f3f2f, 0, 0.29, -0.58, 0.55, 0.34, 0.48, 0, 0, -Math.PI / 2)
      box(0x6f2f24, 0, 0.5, -0.34, 0.56, 0.32, 0.26)
      box(0xd8b25a, 0, 0.68, -0.34, 0.6, 0.04, 0.28)
      pole(wood, 0, 0.99, -0.12, 0.07, 1.44)
      box(0xf0ca63, 0, 1.13, -0.12, 0.7, 0.58, 0.035)
      box(0xf0ca63, 0, 1.13, -0.1, 0.1, 0.58, 0.045)
      pole(wood, 0, 0.84, 0.38, 0.055, 0.9)
      box(0xf0ca63, 0, 0.98, 0.38, 0.46, 0.36, 0.03)
      box(gold, 0, 1.68, -0.12, 0.1, 0.1, 0.1)
      box(flag, 0, 1.52, -0.28, 0.3, 0.16, 0.03)
      break
    case 'noria':
      water(0, 0.08, 1.94, 1.75, 0.12, 0x43b7c7)
      for (const j of [-1, 1]) {
        box(rock, j * 0.62, 0.38, 0, 0.22, 0.66, 0.92)
        box(oak, j * 0.62, 0.78, 0, 0.12, 1.08, 0.12)
      }
      part(round, 0x8e5d37, 0, 0.96, 0, 1.04, 0.15, 1.04, 0, Math.PI / 2)
      for (let n = 0; n < 4; n++) {
        const ang = (n * Math.PI) / 4
        box(oak, 0, 0.96 + Math.sin(ang) * 0.4, Math.cos(ang) * 0.4, 0.1, 0.095, 0.88, 0, 0, ang)
        box(oak, 0, 0.96 - Math.sin(ang) * 0.4, -Math.cos(ang) * 0.4, 0.1, 0.095, 0.88, 0, 0, ang)
      }
      box(wood, 0, 0.96, -0.09, 0.15, 0.15, 0.95)
      box(0x5c9fb0, 0, 0.83, 0.63, 0.48, 0.32, 0.08)
      break
    case 'aqueduct':
      // Elevated stone channel on arched piers; runs the full tile so neighbours join into a line.
      for (const v of [-0.36, 0.36]) {
        box(rock, 0, 0.08, v, 0.78, 0.16, 0.22)
        box(0xb3ad9a, 0, 0.42, v, 0.54, 0.6, 0.18)
        box(0x857f72, 0, 0.3, v, 0.26, 0.28, 0.14)
      }
      box(0xbdb7a3, 0, 0.76, 0, 0.74, 0.15, 1.0)
      box(0x3896b2, 0, 0.85, 0, 0.5, 0.045, 1.0)
      for (const j of [-1, 1]) box(0xd0c9b4, j * 0.33, 0.9, 0, 0.1, 0.2, 1.0)
      for (const v of [-0.5, 0.5]) box(0xd0c9b4, 0, 0.86, v, 0.74, 0.17, 0.07)
      break
    case 'reservoir':
      box(rock, 0, 0.1, 0, 0.93, 0.2, 0.93)
      box(0xa9a594, 0, 0.31, 0, 0.82, 0.26, 0.82)
      water(0, 0, 0.66, 0.66, 0.47, 0x3bb4cb)
      pole(0xb8b19e, 0, 0.6, -0.27, 0.17, 0.52)
      part(round, 0x55c5dc, 0, 0.75, -0.27, 0.22, 0.06, 0.22, 0, Math.PI / 2)
      break
    case 'bigreservoir':
      box(rock, 0, 0.12, 0, 1.93, 0.24, 1.93)
      box(0xb5ae98, 0, 0.37, 0, 1.78, 0.3, 1.78)
      water(0, 0, 1.56, 1.56, 0.55, 0x3fb6cc)
      for (const j of [-1, 1]) {
        box(0xc8c1aa, j * 0.84, 0.55, 0, 0.15, 0.45, 1.73)
        box(0xc8c1aa, 0, 0.55, j * 0.84, 1.69, 0.45, 0.15)
      }
      pole(0xcfc8b0, 0, 0.65, 0, 0.24, 0.61)
      part(round, 0x58c9de, 0, 0.85, 0, 0.62, 0.05, 0.62, 0, Math.PI / 2)
      for (const [u, v] of [[0.55, 0.4], [-0.52, 0.45], [0.06, -0.52]]) {
        pole(0x9e9887, u, 0.69, v, 0.12, 0.28)
        part(round, 0x5cc4d8, u, 0.86, v, 0.27, 0.04, 0.27, 0, Math.PI / 2)
      }
      break
    case 'quarry':
      box(0x958b77, 0, 0.08, 0, 0.93, 0.16, 0.93)
      part(stone, 0xc2beac, -0.2, 0.34, -0.16, 0.55, 0.48, 0.54)
      part(stone, 0xaba795, -0.1, 0.4, 0.25, 0.44, 0.4, 0.43)
      for (const j of [-1, 1]) pole(wood, j * 0.21, 0.49, 0, 0.07, 0.95)
      box(oak, 0.04, 0.96, 0, 0.88, 0.08, 0.09, 0, -0.2)
      box(wood, 0.34, 0.66, 0, 0.09, 0.55, 0.09)
      box(0x4a4640, 0.34, 0.48, 0.14, 0.07, 0.26, 0.28, 0, 0.5)
      for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xc8c2ac : 0x9c9684, 0.28 + n * 0.15, 0.16, 0.32, 0.25, 0.21, 0.25)
      break
    case 'mine':
      box(rock, 0, 0.08, 0, 0.92, 0.16, 0.92)
      part(stone, 0x835238, -0.18, 0.42, -0.16, 0.58, 0.73, 0.66)
      box(dark, -0.12, 0.37, 0.2, 0.42, 0.55, 0.08)
      for (const j of [-1, 1]) box(wood, j * 0.23, 0.43, 0.23, 0.085, 0.72, 0.09)
      box(oak, 0, 0.8, 0.25, 0.66, 0.085, 0.1)
      for (const j of [-1, 1]) box(0x434447, j * 0.19, 0.08, 0.47, 0.045, 0.05, 0.91)
      box(0x55585d, 0.14, 0.22, 0.34, 0.3, 0.25, 0.39)
      for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xb4643a : 0x935432, 0.32 + n * 0.11, 0.17, -0.26, 0.23, 0.24, 0.24)
      break
    case 'bigquarry':
      box(0x8f836e, 0, 0.07, 0, 2.94, 0.14, 2.94)
      box(0xb0aa96, 0, 0.15, 0, 2.55, 0.14, 2.55)
      for (let n = 0; n < 4; n++) {
        const u = -0.95 + n * 0.63
        box(n % 2 ? 0xbab5a2 : 0x9e9988, u, 0.33, -0.61, 0.57, 0.35, 0.54)
        box(n % 2 ? 0xa9a593 : 0xc4bfaa, u, 0.33, 0.48, 0.58, 0.35, 0.58)
      }
      for (const j of [-1, 1]) pole(wood, j * 0.65, 0.97, 0, 0.13, 1.72)
      box(oak, 0, 1.87, 0, 1.58, 0.13, 0.14)
      box(wood, 0, 1.72, 0, 1.48, 0.11, 0.12, 0, 0.35)
      for (const j of [-1, 1]) box(wood, j * 0.36, 1.35, 0, 0.08, 1.28, 0.08, 0, j * 0.29)
      pole(dark, 0.2, 1.45, 0, 0.03, 0.72)
      box(rock, 0.2, 1.12, 0, 0.46, 0.32, 0.32)
      for (let n = 0; n < 5; n++) box(oak, n * 2.2 - 2.03, 0.63 - (n % 2) * 0.4, 0.96, 0.06, 1.1, 0.06)
      for (let n = 0; n < 3; n++) part(stone, 0xc9c3ad, -0.95 + n * 0.24, 0.28, 1.06, 0.31, 0.26, 0.31)
      break
    case 'bigmine':
      box(0x5c4c3e, 0, 0.08, 0, 2.93, 0.16, 2.93)
      part(stone, 0x7b4c36, -0.22, 0.56, -0.42, 1.46, 1.05, 1.16)
      box(dark, 0.12, 0.6, 0.11, 1.02, 1.04, 0.19)
      for (let n = -2; n <= 2; n++) box(wood, n * 0.44, 1.26, 0.14, 0.12, 0.18, 1.4)
      for (const j of [-1, 1]) box(wood, j * 0.7, 0.82, 0.2, 0.15, 1.31, 0.17)
      for (const j of [-1, 1]) box(0x444547, j * 0.27, 0.12, 0.64, 0.075, 0.08, 2.37)
      for (let n = 0; n < 5; n++) box(0x655b4d, 0, 0.11, -0.51 + n * 0.25, 0.93, 0.07, 0.08)
      for (const u of [-0.33, 0.32]) {
        box(0x57595d, u, 0.29, 0.7, 0.39, 0.31, 0.53)
        for (let n = 0; n < 3; n++) part(stone, n % 2 ? 0xae633b : 0x8f5536, u - 0.1 + n * 0.1, 0.48, 0.7, 0.2, 0.2, 0.22)
      }
      for (let n = 0; n < 4; n++) part(stone, n % 2 ? 0xa35c35 : 0x824b32, -1.04 + n * 0.11, 0.2, 0.54 + (n % 2) * 0.17, 0.33, 0.3, 0.33)
      break
    case 'bigkiln':
      box(0x5a5145, 0, 0.08, 0, 1.93, 0.16, 1.93)
      for (const [u, v, r] of [[-0.45, -0.43, 0], [0.44, -0.42, Math.PI / 2], [-0.44, 0.42, Math.PI / 2], [0.45, 0.43, 0]]) {
        part(round, 0x64584b, u, 0.35, v, 0.65, 0.55, 0.65)
        part(cone, 0x514a41, u, 0.77, v, 0.7, 0.36, 0.7, r)
        part(stone, 0x28292d, u, 0.35, v + 0.27, 0.24, 0.25, 0.06)
        part(stone, 0xff8e2e, u, 0.33, v + 0.31, 0.15, 0.15, 0.04)
      }
      for (let n = 0; n < 4; n++) part(round, n % 2 ? 0x8d5a35 : 0xb27b49, -0.3 + n * 0.12, 0.21, 0.92, 0.11, 0.68, 0.12, 0, Math.PI / 2)
      break
    case 'mason':
      box(0x938e80, 0, 0.07, 0, 0.9, 0.14, 1.9)
      for (let n = 0; n < 4; n++) part(stone, n % 2 ? 0xc9c3af : 0xaca694, (n % 2 - 0.5) * 0.39, 0.16, -0.75 + n * 0.27, 0.38, 0.28, 0.34)
      for (let n = 0; n < 4; n++) box(0xb7b09a, 0.29, 0.26 + n * 0.18, 0.43, 0.57 - n * 0.09, 0.18, 0.27)
      box(oak, -0.23, 0.44, 0.14, 0.09, 1.0, 0.09)
      box(wood, -0.13, 0.93, 0.14, 0.21, 0.09, 0.09, 0, 0.52)
      box(0x52525a, 0.2, 0.3, 0.78, 0.39, 0.18, 0.12)
      box(0xa6a08e, 0.2, 0.36, 0.94, 0.31, 0.15, 0.25)
      break
    case 'remove':
      box(0x875b38, -0.31, 0.86, 0.26, 0.085, 1.52, 0.085)
      box(0x875b38, 0.31, 0.86, 0.26, 0.085, 1.52, 0.085)
      box(oak, 0, 1.54, 0.26, 0.74, 0.09, 0.09)
      box(oak, 0, 0.86, 0.26, 0.72, 0.08, 0.08, 0, 0.35)
      box(dark, 0, 1.16, 0.23, 0.025, 0.69, 0.025)
      box(rock, 0, 0.6, 0.2, 0.23, 0.19, 0.15)
      box(0x9a9180, 0, 0.82, -0.17, 0.6, 0.14, 0.48)
      break
    case 'garden':
      box(0x7aa764, 0, 0.035, 0, 0.99, 0.07, 0.99)
      box(0xbba77b, 0, 0.076, 0, 0.25, 0.025, 0.99)
      for (const j of [-1, 1]) {
        box(0x4f7f44, j * 0.4, 0.16, 0, 0.21, 0.22, 0.82)
        box(0x3f6f3e, 0, 0.17, j * 0.42, 0.78, 0.25, 0.17)
      }
      for (const [u, v] of [[0.29, -0.24], [-0.28, -0.27], [0.3, 0.23], [-0.27, 0.26]]) {
        pole(0x5e9444, u, 0.13, v, 0.045, 0.24)
        part(stone, 0xdb5350, u, 0.28, v, 0.13, 0.12, 0.13)
        part(stone, 0xf2c64c, u + 0.09, 0.25, v - 0.08, 0.08, 0.08, 0.08)
      }
      break
    case 'caretaker':
      box(0x777061, 0, 0.075, 0, 0.93, 0.15, 0.93)
      box(0x6e6657, 0, 0.44, 0, 0.64, 0.66, 0.69)
      roof(0, 0.78, 0, 0.76, 0.8, 0.37, 0x3e4247)
      box(dark, 0, 0.36, 0.35, 0.22, 0.47, 0.045)
      box(0xb9b5a7, -0.42, 0.28, 0.41, 0.17, 0.36, 0.1)
      box(0x8d8b80, -0.42, 0.42, 0.42, 0.24, 0.08, 0.12)
      box(0x5a5449, 0.25, 0.76, 0.14, 0.085, 0.84, 0.085, 0, 0.32)
      box(0xb9b1a0, 0.4, 0.25, 0.33, 0.3, 0.23, 0.11, 0, 0.55)
      break
    case 'cemetery':
      box(0x78975d, 0, 0.04, 0, 0.99, 0.08, 0.99)
      for (const [u, v] of [[-0.59, -0.59], [0.59, -0.59], [-0.59, 0.59], [0.59, 0.59]]) {
        box(0xb5ad97, u, 0.13, v, 0.22, 0.2, 0.22)
        box(0xc6bea7, u, 0.28, v, 0.27, 0.11, 0.27)
      }
      for (let n = 0; n < 6; n++) {
        const u = (n % 3 - 1) * 0.36, v = (Math.floor(n / 3) - 0.5) * 0.62
        box(n === 4 ? 0xbfb8a6 : 0xa7a391, u, 0.25, v, 0.15, 0.35, 0.09, 0, (n % 3 - 1) * 0.04)
        box(n === 4 ? 0xb5aa98 : 0x908e80, u, 0.42, v, 0.22, 0.07, 0.11)
      }
      box(0x6e7056, 0, 0.08, 0.36, 0.2, 0.035, 0.2)
      break
    case 'fountain':
      part(round, 0xa8a391, 0, 0.18, 0, 0.87, 0.28, 0.87)
      part(round, 0x53c6d8, 0, 0.32, 0, 0.72, 0.03, 0.72)
      pole(0xb8b29e, 0, 0.55, 0, 0.19, 0.53)
      part(round, 0xcac4ad, 0, 0.68, 0, 0.46, 0.11, 0.46)
      pole(0x69d8e6, 0, 0.9, 0, 0.075, 0.33)
      for (const [u, v] of [[0.17, 0.04], [-0.17, -0.04], [0.04, 0.17], [-0.04, -0.17]])
        part(stone, 0x99e4ef, u, 0.47, v, 0.085, 0.21, 0.085)
      break
    case 'bigfountain':
      part(round, 0xa39e8c, 0, 0.19, 0, 1.7, 0.3, 1.7)
      part(round, 0x4cc1d5, 0, 0.35, 0, 1.5, 0.035, 1.5)
      part(round, 0xb8b29d, 0, 0.55, 0, 0.71, 0.13, 0.71)
      pole(0xb9b3a0, 0, 0.77, 0, 0.26, 0.85)
      part(round, 0xccc5af, 0, 1.04, 0, 0.92, 0.13, 0.92)
      part(round, 0x59cce0, 0, 1.12, 0, 0.77, 0.025, 0.77)
      pole(0x7be3ee, 0, 1.31, 0, 0.095, 0.36)
      for (const [u, v] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]])
        part(stone, 0x8fe2ed, u, 0.72, v, 0.1, 0.29, 0.1)
      break
    case 'bathhouse':
      box(rock, 0, 0.1, 0, 2.94, 0.2, 2.94)
      box(0xd4c8aa, 0, 0.73, -0.38, 2.68, 1.1, 1.38)
      roof(0, 1.28, -0.38, 2.82, 1.6, 0.62, 0x8f5c47)
      box(0xd0c6ac, -0.68, 0.85, 0.96, 0.41, 1.35, 0.43)
      box(0xd0c6ac, 0.68, 0.85, 0.96, 0.41, 1.35, 0.43)
      box(0xc5ba9f, 0, 1.44, 0.96, 1.45, 0.29, 0.52)
      for (let n = 0; n < 4; n++) box(0x6fc0d0, n * 0.53 - 0.8, 1.5, 0.68, 0.27, 0.8, 0.06)
      water(0, 0.94, 1.58, 0.64, 0.35, 0x49bdd1)
      for (let n = 0; n < 3; n++) {
        box(0xb7af99, n * 0.48 - 0.48, 0.45, 1.51, 0.35, 0.36, 0.17)
        part(round, 0x99927f, n * 0.48 - 0.48, 0.5, 1.51, 0.28, 0.12, 0.28)
      }
      for (const j of [-1, 1]) box(0x8a806e, j * 1.16, 1.16, 0.73, 0.23, 0.6, 0.28)
      break
    case 'theatre':
      box(0x99774e, 0, 0.07, 0, 2.94, 0.14, 2.94)
      box(0x8a653f, 0, 0.22, -0.94, 2.6, 0.24, 1.05)
      for (const j of [-1, 1]) pole(wood, j * 1.12, 1.12, -1.31, 0.11, 1.95)
      box(oak, 0, 2.02, -1.31, 2.55, 0.15, 0.17)
      for (let n = 0; n < 7; n++) box(n % 2 ? 0xb7423a : 0xe8d9b8, (n - 3) * 0.35, 2.0, -1.17, 0.35, 0.07, 0.65, 0, 0, 0.27)
      for (const j of [-1, 1]) box(0x6d3f37, j * 0.87, 1.1, -1.06, 0.5, 1.5, 0.055)
      box(0xcbb37c, 0, 0.43, -0.82, 1.9, 0.21, 0.58)
      for (let r = 0; r < 4; r++) {
        box(0x6d5239, 0, 0.29 + r * 0.1, 0.03 + r * 0.42, 2.67 - r * 0.16, 0.15, 0.29)
        for (let n = -2; n <= 2; n++) box(0xb18a54, n * 0.49, 0.41 + r * 0.1, 0.1 + r * 0.42, 0.34, 0.07, 0.23)
      }
      for (const j of [-1, 1]) pennant(j * 1.14, 1.82, -1.15)
      break
    case 'jousting':
      box(0xcfb87e, 0, 0.05, 0, 5.82, 0.1, 3.82)
      box(0xa9824c, 0, 0.14, 0, 5.2, 0.09, 0.35)
      for (let n = 0; n < 9; n++) {
        box(0xb7b09e, -2.5 + n * 0.63, 0.18, 0, 0.22, 0.075, 0.37)
        box(wood, -2.5 + n * 0.63, 0.48, 0, 0.065, 0.6, 0.065)
      }
      for (const j of [-1, 1]) for (let n = 0; n < 4; n++) {
        box(n % 2 ? 0xb74136 : 0xe8d5a7, -2.2 + n * 0.8, 0.36, j * 1.52, 0.78, 0.21, 0.72)
        box(oak, -2.2 + n * 0.8, 0.6, j * 1.68, 0.83, 0.09, 0.09)
      }
      for (const j of [-1, 1]) {
        part(cone, j < 0 ? 0x386b86 : 0xb54237, j * 2.48, 1.12, j * 1.35, 1.02, 1.52, 1.02)
        box(gold, j * 2.48, 1.9, j * 1.35, 0.055, 0.45, 0.055)
      }
      for (const u of [-2.68, 2.68]) for (const v of [-1.68, 1.68]) pennant(u, 1.35, v)
      break
    case 'lordlevi':
      // Robed Lord of the Forest: tall staff and guardian trees on a 2x2 plinth.
      statueAt(0, 0, 'levi', 2.05)
      pole(0x8a8474, 0.66, 1.15, 0.12, 0.08, 2.0)
      part(round, 0xc7c1ac, 0.66, 2.24, 0.12, 0.24, 0.24, 0.24)
      for (const [u, v, h] of [[-0.74, -0.5, 0.85], [0.74, -0.42, 1.0], [-0.56, 0.66, 0.72]]) treeAt(u, v, h, 0x6f9c41, true)
      break
    case 'queenbarbara':
      // Crowned queen in a long gown with a basket of figs at her feet.
      statueAt(0, 0, 'queen', 2.05)
      for (const u of [-0.19, 0, 0.19]) box(0xb9b4a2, u, 1.28, 0.2, 0.065, 1.12, 0.08)
      box(gold, 0, 2.86, 0, 0.42, 0.14, 0.42)
      for (const u of [-0.15, 0, 0.15]) part(cone, gold, u, 2.99, 0, 0.09, 0.18, 0.09)
      part(round, 0x9a7a48, -0.62, 0.36, 0.52, 0.42, 0.24, 0.42)
      for (let n = 0; n < 4; n++)
        part(stone, 0x7d3f66, -0.62 + ((n % 2) - 0.5) * 0.17, 0.5, 0.52 + (Math.floor(n / 2) - 0.5) * 0.17, 0.13, 0.13, 0.13)
      break
    case 'lordnextraztus':
      // Great winged dragon statue on a plinth — the most sculptural of the three.
      box(rock, 0, 0.1, 0, 1.72, 0.2, 1.72)
      box(0xb8b2a2, 0, 0.26, 0, 1.52, 0.16, 1.52)
      part(stone, 0x9b9889, 0, 0.72, 0.06, 0.7, 0.56, 1.02)
      part(stone, 0xaaa797, 0, 1.06, -0.42, 0.34, 0.92, 0.38)
      part(stone, 0xb3b0a0, 0, 1.56, -0.54, 0.48, 0.34, 0.6)
      box(0xc7c3b2, 0, 1.5, -0.9, 0.27, 0.16, 0.34)
      for (const u of [-0.14, 0, 0.14]) part(cone, 0x8f8c80, u, 1.83, -0.5, 0.12, 0.28, 0.12)
      for (const j of [-1, 1]) {
        part(cone, 0x8f8c80, j * 1.0, 1.44, 0.08, 0.82, 1.42, 0.2, 0, j * 0.92)
        part(cone, 0x7f7c72, j * 1.28, 1.14, 0.16, 0.56, 1.0, 0.16, 0, j * 1.16)
      }
      part(cone, 0x9b9889, 0, 0.62, 1.02, 0.28, 0.3, 0.92, 0, 0, -1.05)
      break
    case 'valkyrie':
      // Winged 1x1 warrior with spear and round shield.
      statueAt(0, 0, 'valkyrie', 1.25)
      for (const j of [-1, 1]) part(cone, 0xcfc9b6, j * 0.4, 1.3, -0.14, 0.5, 0.92, 0.16, 0, j * 0.8)
      pole(0x9d9a8c, 0.46, 1.2, 0.16, 0.055, 1.95)
      box(0xd8d2bd, 0.46, 2.2, 0.16, 0.24, 0.24, 0.08)
      part(round, gold, -0.34, 1.04, 0.24, 0.5, 0.07, 0.5, 0, Math.PI / 2)
      break
    case 'dragonnest':
      box(0x6d5e4f, 0, 0.045, 0, 4.9, 0.09, 4.9)
      for (let n = 0; n < 16; n++) {
        const a = (n / 16) * Math.PI * 2
        part(stone, n % 2 ? 0x7c6f5c : 0x998b7b, Math.cos(a) * 1.78, 0.3, Math.sin(a) * 1.78, 0.6, 0.48, 0.6, a)
      }
      water(0, 0, 3.0, 3.0, 0.19, 0x5d7576)
      for (const [u, v, sc] of [[-0.5, 0.15, 0.52], [0.42, 0.32, 0.48], [0.02, -0.44, 0.42]]) {
        part(stone, 0xe4d1aa, u, 0.47, v, sc, sc * 1.31, sc)
        part(stone, 0xb9976d, u + sc * 0.1, 0.5, v - sc * 0.1, sc * 0.21, sc * 0.23, sc * 0.17)
      }
      for (const [u, v] of [[-1.4, -1.1], [1.42, 1.0], [1.1, -1.32]]) {
        for (let n = 0; n < 4; n++) part(round, gold + n * 0x050100, u + (n % 2) * 0.15, 0.22 + Math.floor(n / 2) * 0.13, v + Math.floor(n / 2) * 0.05, 0.2, 0.1, 0.2)
      }
      for (const j of [-1, 1]) {
        box(0x6e4d36, j * 2.12, 0.35, 0.35, 0.37, 0.65, 0.52)
        for (let n = 0; n < 4; n++) part(cone, 0x8b5c3c, j * 2.12, 0.89, -0.16 + n * 0.34, 0.41, 0.51, 0.3)
      }
      for (let n = 0; n < 5; n++) box(wood, -1.5 + n * 0.75, 0.19, 2.35, 0.085, 0.22, 0.72, 0.3)
      break
    case 'dragonbath':
      box(0x7a6e5e, 0, 0.1, 0, 1.92, 0.2, 1.92)
      part(round, 0x989283, 0, 0.33, 0, 1.66, 0.25, 1.66)
      water(0, 0, 1.35, 1.35, 0.45, 0x36afc8)
      for (const j of [-1, 1]) {
        part(round, 0x5d5650, j * 0.59, 0.67, -0.47, 0.26, 0.62, 0.26)
        part(round, 0xaea38d, j * 0.59, 0.94, -0.26, 0.2, 0.32, 0.2, 0, 0, Math.PI / 2)
      }
      part(round, 0x675f56, 0, 0.66, -0.9, 0.72, 0.44, 0.72)
      box(0x79dbea, 0, 0.96, -0.9, 0.26, 0.05, 0.26)
      for (let n = 0; n < 3; n++) part(round, 0x93e4ec, -0.38 + n * 0.38, 0.7, 0.78, 0.12, 0.3, 0.12)
      break
    case 'dragonflight':
      box(0x8e8b68, 0, 0.05, 0, 2.93, 0.1, 2.93)
      for (let n = 0; n < 3; n++) {
        const v = -1.02 + n * 0.92
        for (const j of [-1, 1]) pole(oak, j * (0.8 + n * 0.17), 0.83, v, 0.095, 1.6)
        box(0xd8b557, 0, 1.5 + n * 0.08, v, 1.72 + n * 0.33, 0.12, 0.12)
        for (const j of [-1, 1]) part(round, 0xc14d3f, j * (0.45 + n * 0.2), 1.5 + n * 0.08, v, 0.27, 0.055, 0.27, 0, Math.PI / 2)
      }
      for (const j of [-1, 1]) for (let n = 0; n < 2; n++) box(n % 2 ? 0xb3483c : 0xe8d7ad, j * 0.48, 0.25 + n * 0.18, 1.11, 0.7, 0.16, 0.36)
      pennant(-1.1, 1.71, -1.16)
      break
    case 'dragondoctor':
      box(0x8c866e, 0, 0.07, 0, 2.92, 0.14, 2.92)
      box(0xd8d0b5, 0, 0.57, -0.45, 2.1, 0.83, 1.18)
      roof(0, 0.98, -0.45, 2.25, 1.38, 0.49, 0x4a9162)
      box(red, 0, 0.94, 0.5, 0.22, 0.65, 0.04)
      box(red, 0, 0.94, 0.53, 0.62, 0.21, 0.04)
      box(dark, -0.57, 0.41, 0.26, 0.4, 0.64, 0.055)
      for (let n = 0; n < 3; n++) part(round, n % 2 ? 0xe9e0c4 : 0xc4ad7c, 0.3 + n * 0.27, 0.26, 0.62, 0.23, 0.43, 0.23)
      box(0xe7e0c2, 0.72, 1.08, 0.45, 0.59, 0.29, 0.59)
      part(cone, 0x9c9380, 0.72, 1.33, 0.45, 0.42, 0.52, 0.43, 0, 0, Math.PI / 2)
      break
    case 'warehouse':
      box(rock, 0, 0.1, 0, 1.94, 0.2, 0.93)
      box(0xb77b3d, 0, 0.62, 0, 1.8, 0.91, 0.8)
      roof(0, 1.07, 0, 1.9, 0.93, 0.45, blue)
      box(dark, 0, 0.51, 0.43, 0.7, 0.77, 0.065)
      for (const u of [-0.32, 0.32]) box(oak, u, 0.53, 0.47, 0.26, 0.71, 0.04)
      for (const [u, v] of [[-0.64, 0.59], [0.64, 0.59]]) box(oak, u, 0.22, v, 0.33, 0.28, 0.29)
      pole(wood, 0.86, 1.34, -0.2, 0.075, 1.2)
      box(oak, 0.62, 1.67, -0.2, 0.55, 0.09, 0.09, 0, -0.36)
      box(dark, 0.4, 1.46, -0.2, 0.045, 0.4, 0.045)
      break
    case 'logger':
      for (const j of [-1, 1]) pole(wood, j * 0.31, 0.42, -0.22, 0.09, 0.82)
      box(oak, 0, 0.83, -0.22, 0.75, 0.09, 0.72, 0, 0, 0.2)
      box(wood, -0.31, 0.48, -0.22, 0.08, 0.88, 0.08)
      for (let n = 0; n < 4; n++) part(round, n % 2 ? 0x9f653c : 0x7e4c2d, -0.29 + (n % 2) * 0.15, 0.13 + Math.floor(n / 2) * 0.16, 0.2, 0.17, 0.78, 0.17, 0, Math.PI / 2)
      part(round, 0x7e4c2d, 0.28, 0.2, 0.08, 0.43, 0.26, 0.43)
      box(0xc7ae82, 0.28, 0.34, 0.08, 0.33, 0.025, 0.33)
      box(wood, 0.4, 0.67, 0.09, 0.09, 0.71, 0.09, 0, -0.35)
      box(rock, 0.56, 0.68, 0.09, 0.26, 0.16, 0.08)
      break
    case 'nursery':
      box(0x6c8a4e, 0, 0.04, 0, 0.96, 0.08, 0.96)
      box(0xc89f67, 0, 0.37, -0.18, 0.68, 0.62, 0.49)
      roof(0, 0.67, -0.18, 0.77, 0.58, 0.32, 0x5d8f42)
      box(dark, 0, 0.33, 0.08, 0.2, 0.42, 0.035)
      for (const [u, v, h] of [[-0.32, 0.35, 0.54], [0.02, 0.36, 0.62], [0.35, 0.34, 0.48], [0.32, -0.37, 0.57]]) treeAt(u, v, h, 0x70a340, true)
      for (let n = 0; n < 3; n++) part(round, 0x7d5435, -0.3 + n * 0.1, 0.15, -0.39, 0.075, 0.59, 0.075)
      break
    case 'fishery':
      for (const j of [-1, 1]) for (const v of [-0.38, 0.39]) pole(wood, j * 0.34, 0.3, v, 0.1, 0.6)
      box(oak, 0, 0.22, 0, 0.87, 0.12, 0.91)
      box(0x2e7d83, 0, 0.58, -0.16, 0.6, 0.63, 0.54)
      roof(0, 0.93, -0.16, 0.77, 0.75, 0.36, 0x2a606b)
      for (let n = 0; n < 3; n++) part(round, 0xa6b6ae, -0.32 + n * 0.31, 0.44, 0.36, 0.22, 0.04, 0.46, 0, 0.28)
      box(wood, 0.35, 0.81, 0.26, 0.07, 0.72, 0.07, 0, 0.25)
      box(0x557576, 0.31, 0.3, 0.42, 0.43, 0.14, 0.34)
      box(oak, 0.31, 0.4, 0.42, 0.34, 0.055, 0.26)
      break
    case 'stockpile':
      fence(1.91, 1.91)
      for (let n = 0; n < 4; n++) {
        for (let m = 0; m < 3; m++) box(n % 2 ? 0x936532 : 0xac7a44, -0.62 + n * 0.13, 0.19 + Math.floor((n * 3 + m) / 6) * 0.35, -0.56 + (n % 3) * 0.57, 0.31, 0.23, 0.64)
      }
      for (let n = 0; n < 6; n++) part(stone, n % 3 ? rock : 0xbab3a0, 0.42 + (n % 2) * 0.24, 0.17 + Math.floor(n / 2) * 0.27, -0.53 + (n % 3) * 0.42, 0.36, 0.3, 0.37)
      for (let n = 0; n < 3; n++) box(0x55585e, -0.42 - (n % 2) * 0.27, 0.17 + Math.floor(n / 2) * 0.24, 0.55, 0.33, 0.27, 0.33)
      break
    case 'smallstockpile':
      fence(0.93, 0.93)
      for (let n = 0; n < 3; n++) part(round, n % 2 ? 0xa16f3b : 0x865a31, -0.25 + n * 0.07, 0.2 + Math.floor(n / 2) * 0.14, -0.16, 0.15, 0.62, 0.15, 0, Math.PI / 2)
      for (let n = 0; n < 3; n++) part(stone, n % 2 ? rock : 0xbdb5a0, 0.24, 0.18 + Math.floor(n / 2) * 0.22, -0.22 + (n % 2) * 0.24, 0.3, 0.25, 0.3)
      box(0x55585e, 0.17, 0.19, 0.30, 0.27, 0.23, 0.27)
      break
    default: {
      if (def?.dlc) {
        if (def.kind === 'statue') {
          statueAt(0, 0, def.statue, W > 1 ? 1.16 : 1)
          break
        }
        const park = def.kind
        if (park === 'pond' || park === 'pool') {
          water(0, 0, W - 0.25, D - 0.26, 0.16, park === 'pool' ? 0x48b9d4 : 0x4dafc6)
          for (const [u, v] of [[-W * 0.27, -D * 0.22], [W * 0.27, D * 0.2]]) part(stone, 0x9b9d91, u, 0.17, v, 0.22, 0.2, 0.22)
          if (park === 'pond') for (let n = 0; n < 3; n++) part(stone, 0x5ea145, (n - 1) * 0.24, 0.2, 0.08, 0.27, 0.04, 0.27)
          break
        }
        if (park === 'goblet') {
          part(round, 0xc4bca6, 0, 0.18, 0, 0.57, 0.27, 0.57)
          pole(0xb8b09a, 0, 0.53, 0, 0.21, 0.52)
          part(round, 0xcec6b0, 0, 0.88, 0, 0.91, 0.27, 0.91)
          for (let n = 0; n < 8; n++) {
            const a = n * 0.78
            part(stone, [0xe7544f, 0xf1c44d, 0xe58abc, 0xf2eee0][n % 4], Math.cos(a) * 0.28, 1.12 + (n % 2) * 0.12, Math.sin(a) * 0.28, 0.22, 0.26, 0.22)
          }
          break
        }
        if (park === 'glorytree') {
          pole(0x795139, 0, 0.56, 0, 0.25, 1.12)
          part(stone, 0x578c3d, 0, 1.45, 0, 1.5, 1.25, 1.45)
          part(stone, 0x7ba844, -0.31, 1.67, -0.14, 0.92, 0.85, 0.92)
          for (let n = 0; n < 4; n++) part(stone, 0xc94639, Math.sin(n * 4) * 0.45, 1.13 + (n % 2) * 0.18, Math.cos(n * 4) * 0.42, 0.12, 0.12, 0.12)
          break
        }
        if (park === 'shrubrow' || park === 'spikerow') {
          for (let n = 0; n < 4; n++) {
            const u = (n - 1.5) * 0.44
            if (park === 'shrubrow') {
              part(stone, n % 2 ? 0x588b43 : 0x6c9c47, u, 0.25, 0, 0.43, 0.4, 0.44)
              part(stone, 0x8ab451, u + 0.07, 0.36, 0.09, 0.25, 0.25, 0.27)
            } else {
              part(cone, n % 2 ? 0x8d8c82 : 0xb2ac97, u, 0.42 + (n % 2) * 0.09, 0, 0.24, 0.8 + (n % 2) * 0.2, 0.24)
            }
          }
          break
        }
        if (['rowtrees', 'smalltrees', 'tree', 'pine'].includes(park)) {
          const count = park === 'rowtrees' ? 3 : park === 'smalltrees' ? 3 : 1
          const conifer = park === 'pine'
          const h = park === 'smalltrees' ? 0.55 : park === 'rowtrees' ? 0.7 : 1.05
          for (let n = 0; n < count; n++) {
            const u = count === 1 ? 0 : (n - 1) * 0.29
            treeAt(u, 0, h, conifer ? 0x2f6944 : n % 2 ? 0x5f963b : 0x78a843, conifer)
          }
          break
        }
        if (park === 'bushes') {
          for (const [u, v, k] of [[-0.21, 0.12, 0x528743], [0.18, 0.16, 0x6f9d47], [0, -0.18, 0x5d9146]]) {
            part(stone, k, u, 0.24, v, 0.39, 0.38, 0.39)
          }
          break
        }
        if (park === 'brazier') {
          pole(rock, 0, 0.27, 0, 0.33, 0.57)
          part(round, dark, 0, 0.59, 0, 0.54, 0.15, 0.54)
          part(cone, 0xff9d2d, 0, 0.83, 0, 0.31, 0.42, 0.31)
          part(cone, 0xffda55, 0, 0.82, 0, 0.16, 0.31, 0.16)
          break
        }
        if (park === 'banner') {
          pole(wood, 0, 0.72, 0, 0.075, 1.45)
          box(0xb34036, 0.23, 1.12, 0, 0.43, 0.59, 0.045)
          box(gold, 0.08, 1.42, 0.03, 0.09, 0.09, 0.025)
          part(stone, gold, 0, 1.48, 0, 0.15, 0.14, 0.14)
          break
        }
        // Stone Tile / Spike and any remaining park names.
        box(park === 'spike' ? 0x908d80 : 0xb4ad97, 0, 0.07, 0, 0.96, 0.14, 0.96)
        if (park === 'spike') {
          part(cone, 0xb1aa94, 0, 0.51, 0, 0.36, 0.85, 0.36)
        } else {
          for (let n = 0; n < 4; n++) box(n % 2 ? 0xcfc7b0 : 0xbdb59e, (n % 2 - 0.5) * 0.46, 0.15, (Math.floor(n / 2) - 0.5) * 0.46, 0.43, 0.03, 0.43)
          part(stone, 0x7b8f5a, 0.25, 0.18, -0.25, 0.18, 0.08, 0.18)
        }
        break
      }
      if (t === 'hovel') {
        box(rock, 0, 0.06, 0, 0.88, 0.12, 0.88)
        box(0xd7c293, 0, 0.31, -0.1, 0.73, 0.46, 0.66)
        roof(0, 0.55, -0.1, 0.82, 0.76, 0.42, 0xd2ac58)
        box(dark, 0, 0.26, 0.24, 0.2, 0.38, 0.045)
        box(wood, 0.23, 0.38, -0.1, 0.07, 0.64, 0.08)
        box(oak, 0, 0.27, 0.49, 0.23, 0.07, 0.22)
      } else if (t === 'cottage') {
        box(rock, 0, 0.07, 0, 0.88, 0.14, 1.88)
        house(0, 0.02, 0.79, 1.72, 0.72, 0xc56130, 0xeee0bc)
        box(rock, 0.27, 0.9, -0.56, 0.19, 0.63, 0.19)
        box(0x886a56, 0.27, 1.24, -0.56, 0.24, 0.13, 0.24)
        box(0x6b4c36, -0.41, 0.36, 0.89, 0.22, 0.53, 0.06)
        box(oak, 0, 0.22, 0.83, 0.51, 0.08, 0.24)
        for (const v of [-0.37, 0.41]) box(dark, 0.405, 0.45, v, 0.024, 0.21, 0.18)
      } else if (t === 'manor') {
        box(rock, 0, 0.11, 0, 1.92, 0.22, 1.92)
        box(0xb5ae9a, 0, 0.59, 0, 1.7, 0.81, 1.7)
        box(0xead8af, 0, 1.12, 0, 1.72, 0.34, 1.74)
        roof(0, 1.37, 0, 1.92, 1.93, 0.69, 0x2c5274)
        for (const j of [-1, 1]) {
          box(0x6e513b, 0.43, 0.99, j * 0.95, 0.13, 0.82, 0.13)
          box(0x533d2e, 0.43, 1.4, j * 0.95, 0.2, 0.13, 0.2)
          box(wood, 0, 0.93, j * 0.86, 1.61, 0.065, 0.05)
        }
        for (const u of [-0.58, -0.19, 0.19, 0.58]) for (const j of [-1, 1]) {
          box(dark, u, 0.67, j * 0.858, 0.19, 0.28, 0.03)
          box(gold, u, 0.69, j * 0.876, 0.11, 0.14, 0.025)
          box(dark, u, 1.11, j * 0.88, 0.19, 0.24, 0.03)
          box(gold, u, 1.12, j * 0.9, 0.11, 0.12, 0.02)
        }
        box(dark, 0, 0.58, 0.87, 0.47, 0.84, 0.065)
        box(wood, 0, 0.58, 0.91, 0.065, 0.83, 0.04)
        box(gold, 0, 0.86, 0.94, 0.36, 0.055, 0.035)
        for (const j of [-1, 1]) {
          box(0xd6cbb1, j * 0.55, 0.27, 1.04, 0.44, 0.17, 0.24)
          for (let n = 0; n < 3; n++) part(stone, 0x7a9d4a, j * 0.55 - 0.13 + n * 0.13, 0.42, 1.05, 0.19, 0.18, 0.22)
        }
        pennant(-0.53, 2.02, -0.56)
      } else if (t === 'butcher') {
        box(rock, 0, 0.07, 0, 0.9, 0.14, 1.9)
        box(0xead5a9, 0, 0.55, -0.19, 0.78, 0.8, 1.15)
        roof(0, 0.96, -0.19, 0.91, 1.28, 0.43, 0x8e3032)
        for (const j of [-1, 1]) pole(wood, j * 0.38, 0.69, 0.59, 0.06, 1.36)
        for (let n = 0; n < 5; n++) {
          box(n % 2 ? 0x9e3b38 : 0xf1dfba, (n - 2) * 0.17, 1.36, 0.59, 0.16, 0.09, 0.72)
          box(n % 2 ? 0x9e3b38 : 0xf1dfba, (n - 2) * 0.17, 1.24, 0.94, 0.16, 0.12, 0.04)
        }
        box(oak, 0, 0.37, 0.57, 0.82, 0.31, 0.45)
        for (let n = 0; n < 3; n++) {
          part(round, 0xb95c50, (n - 1) * 0.22, 0.64, 0.57, 0.17, 0.28, 0.17)
          part(round, 0xe2c3a2, (n - 1) * 0.22, 0.63, 0.57, 0.085, 0.3, 0.085)
        }
        box(wood, -0.34, 0.28, 0.84, 0.31, 0.26, 0.31)
        box(0x77706b, 0.36, 0.55, 0.56, 0.09, 0.6, 0.09, 0, 0.4)
      } else {
        // Fallback: a small striped survey marker makes any unmapped type visible instead of a house.
        box(rock, 0, 0.08, 0, 0.77, 0.16, 0.77)
        pole(wood, 0, 0.52, 0, 0.07, 0.88)
        box(red, 0.21, 0.82, 0, 0.42, 0.25, 0.04)
      }
    }
  }
  // Roads render their own step-by-step laying animation, so they skip the height clip and scaffold cage.
  const clip = !foreign && stage < 1 && !['road', 'stoneroad'].includes(t)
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
  // Open-ground works (fields, bridges, piers, parks, felled trees) get no timber scaffold cage.
  const cage = ![
    'bridge', 'stonebridge', 'drawbridge', 'pier', 'moat', 'farm', 'orchard', 'garden', 'cemetery', 'cut', 'remove',
    'dragonnest', 'dragonflight', 'jousting', 'theatre', 'square', 'pond', 'glorytree', 'goblet', 'reflectingpool',
  ].includes(t)
  if (cage) {
    const masonry = [
      'keep', 'wall', 'woodwall', 'gate', 'woodgate', 'stairs', 'tower', 'ballista', 'greekfire', 'barracks', 'archery',
      'chamber', 'siege', 'throne', 'bigtreasure', 'greathall', 'diplomacy', 'well', 'smith', 'mason', 'hospital', 'clinic',
      'library', 'greatlibrary', 'chapel', 'church', 'cathedral', 'bathhouse', 'fountain', 'bigfountain', 'outpost',
      'dragonbath', 'dragondoctor', 'firebrigade',
    ].includes(t)
    scaffold(add, b, H, x, z, W, D, a, c, s, cut, stage, masonry)
  }
}

function scaffold(add, b, H, x, z, W, D, a, cosA, sinA, cut, stage, masonry = false) {
  const put = (g, k, u, y, v, w, h, d = w, r = 0, roll = 0, pitch = 0) =>
    add(g, k, x + u * cosA + v * sinA, H + y, z + v * cosA - u * sinA, w, h, d, r + a, roll, pitch)
  const box = (...args) => put(cube, ...args)
  const pole = (k, u, y, v, w, h) => put(round, k, u, y, v, w, h)
  // Surveyed dirt pad, perimeter foundation, scaffold frame, ladder and material piles.
  box(0x7b6e5a, 0, 0.025, 0, W - 0.05, 0.045, D - 0.05)
  box(0xc6b48e, 0, 0.07, 0, W - 0.2, 0.07, D - 0.2)
  if (stage > 0.06) box(0xb5ad98, 0, 0.13, 0, W - 0.33, 0.08, D - 0.33)
  // Masonry sites use pale dressed-stone timbers and footings; timber/thatched sites use warm rough wood.
  const woodA = masonry ? 0xd9d3c0 : 0xb47f48
  const woodB = masonry ? 0xb3ac96 : 0x95683d
  const plank = masonry ? 0xe7e0cc : 0xab7944
  const foot = masonry ? 0xa7a08b : 0x6d4d32
  const postH = Math.min(5.2, Math.max(0.75, cut + 0.42))
  if (W <= 1.25 && D <= 1.25) {
    // Compact 1x1 site: just two trestle posts on the near side so the rising building stays readable.
    for (const j of [-1, 1]) {
      pole(j > 0 ? woodA : woodB, j * (W / 2 - 0.14), postH / 2, D / 2 - 0.12, 0.085, postH + 0.08)
      box(foot, j * (W / 2 - 0.14), 0.14, D / 2 - 0.12, 0.15, 0.09, 0.15)
    }
    for (let y = 0.72; y < postH - 0.1; y += 0.72) box(plank, 0, y, D / 2 - 0.12, W - 0.16, 0.06, 0.06)
  } else {
    const idx = W > 1.3 ? 3 : 2,
      idz = D > 1.3 ? 3 : 2
    for (let ux = 0; ux < idx; ux++)
      for (let vz = 0; vz < idz; vz++) {
        if (ux > 0 && ux < idx - 1 && vz > 0 && vz < idz - 1) continue
        const u = (ux / (idx - 1) - 0.5) * (W - 0.23),
          v = (vz / (idz - 1) - 0.5) * (D - 0.23)
        pole((ux + vz) % 2 ? woodA : woodB, u, postH / 2, v, 0.09, postH + 0.08)
        box(foot, u, 0.15, v, 0.16, 0.1, 0.16)
      }
    for (let y = 0.72; y < postH - 0.1; y += 0.68) {
      for (const v of [-D / 2 + 0.12, D / 2 - 0.12]) box(plank, 0, y, v, W - 0.2, 0.065, 0.065)
      for (const u of [-W / 2 + 0.12, W / 2 - 0.12]) box(plank, u, y, 0, 0.065, 0.065, D - 0.2)
    }
  }
  if (postH > 1.05) {
    box(0x9b6e42, 0.02, postH - 0.05, -D / 2 + 0.11, W - 0.13, 0.075, 0.21)
    box(0xbb8a52, -W * 0.18, postH - 0.17, -D / 2 + 0.23, 0.075, 0.075, Math.min(1.35, D - 0.36), 0, 0.85)
    box(0xbb8a52, W * 0.18, postH - 0.17, D / 2 - 0.22, 0.075, 0.075, Math.min(1.35, D - 0.36), 0, -0.85)
  }
  // Walking ladder and side run.
  const ux = W > 1.2 ? 0.38 : 0.27
  for (const off of [-0.11, 0.11]) pole(0x8e633d, ux + off, 0.59, D / 2 - 0.17, 0.045, 1.17)
  for (let n = 0; n < 5; n++) box(0xb58048, ux, 0.17 + n * 0.2, D / 2 - 0.17, 0.28, 0.04, 0.055)
  // Materials waiting at the edge: stone blocks and planks for masonry, logs and a few blocks for timber sites.
  const pile = Math.min(1, Math.max(0.28, 1 - stage * 0.55))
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

export function scenery(v) {
  let land,
    town,
    actors,
    prior,
    rev = -1,
    geo = -1,
    progress = '',
    mills = []
  const sails = batch()
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2
    sails.add(cube, wood, Math.cos(a) * 0.49, Math.sin(a) * 0.49, 0, 1, 0.045, 0.047, 0, a)
    sails.add(cube, 0xfff2c3, Math.cos(a) * 0.63, Math.sin(a) * 0.63, 0.04, 0.64, 0.19, 0.032, 0, a)
  }
  sails.add(stone, oak, 0, 0, 0.07, 0.2, 0.21)
  const rotor = sails.finish()
  return function sync(s, alpha, now, dayCycle) {
    const list = all(s),
      stage = list
        .filter((b) => b.work)
        .map((b) => `${b.id}/${Math.floor(b.work * 3)}/${b.work === 0 ? 0 : b.loads?.length || 0}`)
        .join('|')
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
      for (const b of list) {
        const h = s.tiles[b.i].h
        const fraction = b.work ? Math.max(0, 1 - b.work / Math.max(0.25, book[b.type].work)) : 1
        model(add, b, h, false, fraction, keepTier)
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
      for (const site of s.rival.sites) {
        const d = book[site.type]
        model(add, { ...site, w: d.w, h: d.d, rot: 0 }, s.tiles[site.i].h, true, 1)
      }
      town = v.replace(town, finish())
      rev = s.revision
      prior = s
      progress = stage
    }
    for (const { b, obj } of mills)
      obj.rotation.z = ((b.progress + (b.active ? alpha : 0)) * Math.PI * 2) / book.mill.cycle
    const { add, finish } = batch(),
      time = s.time + alpha
    for (const p of [...s.people, ...s.enemies]) {
      const i = p.i,
        j = p.path?.[0] ?? i,
        f = Math.min(1, (p.step || 0) + (i !== j ? alpha * 1.8 : 0))
      const x = X(i) * (1 - f) + X(j) * f,
        z = Z(i) * (1 - f) + Z(j) * f,
        y = (s.tiles[i].h || 0.32) + 0.055 + (i === j ? 0 : Math.abs(Math.sin(time * 10)) * 0.053)
      const k = p.kind || '',
        w = k === 'ogre' ? 0.41 : k ? 0.24 : 0.155,
        h = k === 'ogre' ? 0.68 : k ? 0.4 : 0.255
      if (k === 'drake') {
        add(stone, 0x9d2716, x, 2.75, z, 0.66, 0.66, 1.6)
        for (const u of [-1, 1])
          add(cube, red, x + u * 0.58, 2.88, z, 1.28, 0.08, 0.8, 0, u * Math.sin(time * 7) * 0.59)
      } else {
        const working = ['Building', 'Felling tree', 'Clearing rock', 'Working', 'Firing', 'In combat'].includes(p.status)
        const carrying = ['Hauling', 'Delivering'].includes(p.status)
        const walking = i !== j
        const swing = Math.sin(time * 12 + p.id * 1.7)
        const torso = k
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
        const load = s.buildings[p.job]?.loads?.[0]
        if (load?.carried && load.worker === p.id)
          add(cube, load.k === 'stone' ? rock : load.k === 'gold' ? gold : load.k === 'iron' ? 0x8e5a45 : oak, x, y + 0.59, z, carrying ? 0.43 : 0.36, 0.19, 0.23)
        if (p.cargo && Object.keys(p.cargo).length) add(cube, p.cargo.wood ? oak : p.cargo.grain ? 0xd6b354 : rock, x - 0.09, y + 0.25, z - 0.09, 0.2, 0.19, 0.19)
      }
    }
    // Chimney smoke for working ovens, forges, kilns and a completed Keep.
    const smokeTop = { bakery: 1.35, smith: 2.0, kiln: 1.12, bigkiln: 1.28, keep: 2.9 }
    for (const b of list) {
      const top = smokeTop[b.type]
      if (top == null || b.work || !(b.type === 'keep' ? true : b.staff)) continue
      const bx = X(b.i) + (b.w - 1) / 2,
        bz = Z(b.i) + (b.h - 1) / 2,
        gy = s.tiles[b.i].h
      for (let n = 0; n < 5; n++) {
        const life = (now * 0.13 + n * 0.21 + b.id * 0.17) % 1
        const drift = Math.sin(now * 0.8 + n * 2.1 + b.id) * 0.18 * life
        const size = 0.12 + life * 0.3
        add(stone, n % 2 ? 0xf0eae0 : 0xd2cec4, bx + drift, gy + top + life * 1.45, bz - life * 0.11, size, size * 1.2, size, n + life)
      }
    }
    // Dust and drifting debris while a building site is under construction.
    for (const b of list) {
      if (!b.work || b.type === 'cut') continue
      const workingHere = s.people.reduce((n, p) => n + (p.job === b.id && ['Building', 'Clearing rock', 'Waiting for materials', 'Hauling', 'Fetching'].includes(p.status) ? 1 : 0), 0)
      const count = workingHere ? Math.min(28, 12 + workingHere * 6) : 6
      const bx = X(b.i) + (b.w - 1) / 2,
        bz = Z(b.i) + (b.h - 1) / 2,
        gy = s.tiles[b.i].h
      for (let n = 0; n < count; n++) {
        const life = (now * (0.27 + (n % 3) * 0.06) + n * 0.193 + b.id * 0.31) % 1
        const ang = n * 2.399 + life * 1.8 + b.id
        const radius = (0.2 + life * 0.58) * Math.max(0.9, Math.max(b.w, b.d) * 0.56)
        const px = bx + Math.cos(ang) * radius * Math.min(1, b.w * 0.64 + 0.17)
        const pz = bz + Math.sin(ang) * radius * Math.min(1, b.d * 0.64 + 0.17)
        const size = (0.18 + life * 0.33) * (workingHere ? 1 : 0.68)
        add(stone, n % 3 === 0 ? 0xfff7e5 : n % 3 === 1 ? 0xf1e2c6 : 0xddcbaa, px, gy + 0.18 + life * (1.2 + b.w * 0.16), pz, size, size * 1.12, size, ang)
        if (workingHere && n % 4 === 0) {
          // Wood chips / stone chips kicked away from the builder's tool.
          const chip = (life * 1.6) % 1
          add(cube, n % 8 === 0 ? 0xe6c984 : 0xbfa57b, bx + Math.cos(ang * 1.7) * (0.16 + chip * 0.64), gy + 0.22 + Math.sin(chip * Math.PI) * 0.58, bz + Math.sin(ang * 1.7) * (0.16 + chip * 0.64), 0.07, 0.08, 0.07, ang, chip * 4)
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
      add(
        stone,
        shot.heavy ? red : gold,
        X(shot.from) * (1 - f) + X(shot.to) * f,
        2.2 - f * 1.8 + Math.sin(f * 3),
        Z(shot.from) * (1 - f) + Z(shot.to) * f,
        shot.heavy ? 0.31 : 0.16,
        0.15,
      )
    }
    for (let n = 0; n < 38; n++) {
      const x = 21 + ((n * 17.53 + now * 0.36) % 19),
        z = 40 + ((n * 7.46) % 10)
      add(cube, 0xb8f3ea, x, 0.043, z, 0.4 + Math.sin(now + n) * 0.34, 0.02, 0.05)
    }
    if (s.weather === 'Rain' || s.weather === 'Storm')
      for (let n = 0; n < 300; n++)
        add(
          cube,
          0xc4ebff,
          v.focus.x + Math.sin(n * 17) * 12,
          (n * 0.73 - ((now * 8) % 10) + 10) % 10,
          v.focus.z + Math.cos(n * 19) * 12,
          0.018,
          0.29,
          0.018,
          0,
          -0.23,
        )
    actors = v.replace(actors, finish())
    const sun = dayCycle
      ? Math.min(1, Math.max(0, 1.62 + Math.cos((time / 60 - 0.35) * Math.PI * 2) * 1.65))
      : 1
    v.sun.intensity = (0.28 + sun * 1.97) * (s.weather === 'Storm' ? 0.48 : 1)
    v.sky.intensity = 1 + sun * 0.65
    v.sky.color.setRGB(0.35 + 0.65 * sun, 0.52 + 0.43 * sun, 1)
    v.sea.position.y = -0.025 + 0.012 * Math.sin(now)
  }
}
