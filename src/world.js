export const N = 192,
  mid = (N - 1) / 2,
  SHOAL_MAX = 90
export const index = (x, z) => (x < 0 || z < 0 || x >= N || z >= N ? -1 : x + N * z)
export const X = (i) => i % N,
  Z = (i) => Math.floor(i / N)
export const distance = (a, b) => Math.hypot(X(a) - X(b), Z(a) - Z(b))
export function neighbors(i) {
  return [index(X(i) + 1, Z(i)), index(X(i) - 1, Z(i)), index(X(i), Z(i) + 1), index(X(i), Z(i) - 1)].filter(
    (j) => j >= 0,
  )
}
export function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
// Give every outlying island a level Keep clearing plus a stone deposit, an iron deposit and a small grove so it can be settled.
function seedIsland(s, c, known = null) {
  // Leave a small level clearing near the centre of every outlying island so a Keep can always be founded there.
  let pad = known
  for (let tries = 0; tries < 24 && !pad; tries++) {
    const a = c.a1 + tries * 0.52,
      off = tries ? 2 + (tries % 3) : 0,
      cx = Math.round(c.cx + Math.cos(a) * off),
      cz = Math.round(c.cz + Math.sin(a) * off)
    let ok = true
    for (let dz = -2; dz <= 2 && ok; dz++)
      for (let dx = -2; dx <= 2 && ok; dx++) {
        const j = index(cx + dx, cz + dz)
        if (j < 0 || !s.tiles[j].h) ok = false
      }
    if (ok) pad = [cx, cz]
  }
  if (!pad) return
  for (let dz = -2; dz <= 2; dz++)
    for (let dx = -2; dx <= 2; dx++) {
      const t = s.tiles[index(pad[0] + dx, pad[1] + dz)]
      t.kind = 'grass'
      t.h = 0.32
      t.left = 0
    }
  // Gather open grass just outside the 5x5 clearing, nearest first, for the starter deposits.
  const open = []
  for (let dz = -8; dz <= 8; dz++)
    for (let dx = -8; dx <= 8; dx++) {
      const j = index(pad[0] + dx, pad[1] + dz)
      const d = Math.hypot(dx, dz)
      if (j < 0 || Math.max(Math.abs(dx), Math.abs(dz)) < 3 || d > 7.4) continue
      const t = s.tiles[j]
      if (t.h > 0.3 && t.h < 0.4 && t.kind !== 'water' && t.kind !== 'cliff' && !t.left) open.push([d, j])
    }
  open.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const slots = open.map((a) => a[1])
  let n = 0
  const place = (kind, count) => {
    for (let k = 0; k < count; k++) {
      const j = slots[n++]
      if (j == null) return
      s.tiles[j].kind = kind
      s.tiles[j].left = kind === 'tree' ? 12 : 240
    }
  }
  // Two pale stones, one ore vein and a cluster of six trees.
  place('rock', 2)
  place('ore', 1)
  place('tree', 6)
}
const HOME_PAD = (x, z) => Math.hypot(x - 26, z - 31) <= 16.9
const HOME_CORE = (x, z) => x >= 25 && x <= 38 && z >= 27 && z <= 36

// Roll one archipelago. Every map gets its own island count, sizes, oval stretches, rotations, ragged shorelines,
// positions and land character (woods, meadows, stone and iron outcrops), so no two worlds or islands look alike.
export function world(seed = 71, woods = 1) {
  const s = { seed, tiles: [], revision: 0 },
    roll = () => random(s),
    rnd = (a, b) => a + roll() * (b - a)
  const phase = roll() * 6 + roll() * 5
  const isles = []
  const addIsle = (o) => {
    const f1 = o.rag * 0.5,
      f2 = o.rag * 0.33,
      f3 = o.rag * 0.17
    const c = {
      cx: o.cx,
      cz: o.cz,
      r: o.r,
      stretch: o.stretch ?? 1,
      ang: o.ang ?? 0,
      home: !!o.home,
      tiny: !!o.tiny,
      ph: o.home ? phase : roll() * 6.3,
      a1: o.home ? phase : roll() * 6.3,
      a2: roll() * 6.3,
      a3: roll() * 6.3,
      f1,
      f2,
      f3,
      ext: o.r * (1 + o.rag) * (o.stretch ?? 1) + 1,
    }
    isles.push(c)
    return c
  }
  // Find a free spot for an island with an open channel around it.
  const spot = (r, rag, stretch, gapLo, gapHi) => {
    const ext = r * (1 + rag) * stretch + 1
    if (ext * 2 + 6 >= N) return null
    for (let tries = 0; tries < 500; tries++) {
      const cx = rnd(ext + 3, N - ext - 3),
        cz = rnd(ext + 3, N - ext - 3),
        reach = ext + rnd(gapLo, gapHi)
      if (isles.every((c) => Math.hypot(cx - c.cx, cz - c.cz) >= c.ext + reach)) return { cx, cz, r, rag, stretch, ang: roll() * Math.PI }
    }
    return null
  }
  // Roomiest remaining spot for a last-resort island when random spots are all taken.
  const roomiest = (r) => {
    const ext = r * 1.42 + 1
    let best = null,
      room = -1e9
    for (let z = ext + 3; z <= N - ext - 3; z += 3)
      for (let x = ext + 3; x <= N - ext - 3; x += 3) {
        const gap = Math.min(...isles.map((c) => Math.hypot(x - c.cx, z - c.cz) - c.ext - ext))
        if (gap > room) {
          room = gap
          best = { cx: x, cz: z }
        }
      }
    return room >= 2 ? { ...best, r, rag: 0.2, stretch: 1, ang: roll() * Math.PI } : null
  }
  // Home island: fully contains the old hamlet plateau (centre 26,31) while its coast, size and outline vary.
  addIsle({ cx: 30, cz: 32.5, r: rnd(23.8, 25), rag: rnd(0.04, 0.085), home: true })
  // 2–4 more large islands, each a different size and shape, anywhere on the map. Later ones shrink a little if
  // the sea is already busy so every map keeps at least three large islands.
  const bigCount = 2 + Math.floor(roll() * 3)
  for (let k = 0; k < bigCount; k++) {
    const r0 = rnd(20, 30)
    let p = null
    for (let step = 0; step < 7 && !p; step++) p = spot(Math.max(20, r0 - step * 1.6), rnd(0.14, 0.3), rnd(1, 1.25), 3, 7)
    if (!p) p = roomiest(20)
    if (!p) break
    addIsle(p)
  }
  // 6–11 medium islets that can each hold a Keep, plus a few tiny scenery skerries.
  const smallCount = 6 + Math.floor(roll() * 6)
  for (let k = 0; k < smallCount; k++) {
    const r0 = rnd(5.8, 9.8)
    let p = null
    for (let step = 0; step < 4 && !p; step++) p = spot(Math.max(5.8, r0 - step * 1.1), rnd(0.1, 0.26), rnd(1, 1.15), 2, 5)
    if (!p) p = roomiest(6.2)
    if (p) addIsle(p)
  }
  const tinyCount = 2 + Math.floor(roll() * 6)
  for (let k = 0; k < tinyCount; k++) {
    const p = spot(rnd(1.5, 2.4), rnd(0.08, 0.2), rnd(1, 1.18), 2, 4)
    if (p) addIsle({ ...p, tiny: true })
  }
  // Each island gets its own land character: base tree cover, a few solid groves, stone and iron outcrops.
  const feats = isles.map((c, k) => {
    const toWorld = (u, v) => {
      const ca = Math.cos(c.ang),
        sa = Math.sin(c.ang)
      return [c.cx + c.stretch * u * ca - v * sa, c.cz + c.stretch * u * sa + v * ca]
    }
    const inside = (q) => {
      const a = roll() * 6.283,
        rad = Math.sqrt(roll()) * q * c.r
      return toWorld(Math.cos(a) * rad, Math.sin(a) * rad)
    }
    // The home island's groves and outcrops ring the hamlet plateau so its core stays clear.
    const nearHome = (a0, lo, hi) => {
      const a = a0 + rnd(-0.5, 0.5),
        rad = rnd(lo, hi)
      return [26 + Math.cos(a) * rad, 31 + Math.sin(a) * rad]
    }
    const base = c.tiny ? rnd(0.2, 0.55) : k === 0 ? rnd(0.05, 0.13) : rnd(0.02, 0.24),
      ring = k === 0 ? rnd(0.2, 0.32) : 0
    const groves = []
    const ng = c.tiny ? 1 : k === 0 ? 2 + Math.floor(roll() * 2) : Math.max(1, Math.min(6, Math.round(c.r / 8) + Math.floor(roll() * 2)))
    for (let n = 0; n < ng; n++) {
      const [x, z] = k === 0 ? nearHome(n * 2.3 + 0.7, 10.5, 15.5) : inside(0.6)
      groves.push({ x, z, r: c.tiny ? rnd(0.9, 1.3) : Math.min(8.5, rnd(2.6, 4.2) + c.r * 0.1), d: rnd(0.62, 0.95) })
    }
    const rocks = []
    const no = c.tiny ? (roll() < 0.55 ? 1 : 0) : k === 0 ? 2 + Math.floor(roll() * 2) : 1 + Math.floor(roll() * 3)
    for (let n = 0; n < no; n++) {
      const [x, z] = k === 0 ? nearHome(n * 2.1 + 2.1, 10, 15) : inside(0.74)
      const ore = roll() < 0.28 ? rnd(0.35, 0.6) : rnd(0.03, 0.14)
      rocks.push({ x, z, r: c.tiny ? rnd(0.7, 1.1) : Math.min(4.8, rnd(1.5, 2.4) + c.r * 0.07), d: rnd(0.6, 0.92), ore })
    }
    return { base, ring, groves, rocks, scatterOre: rnd(0.003, 0.014), scatterRock: rnd(0.008, 0.032) }
  })
  // Height and shoreline of every tile: sand along each coast, grass inland, flat buildable plateau on the home island.
  const isleOf = new Int16Array(N * N).fill(-1)
  for (let i = 0; i < N * N; i++) {
    const x = X(i),
      z = Z(i)
    let best = 0,
      shore = -1e9
    for (let k = 0; k < isles.length; k++) {
      const c = isles[k],
        dx = x - c.cx,
        dz = z - c.cz
      const ca = Math.cos(c.ang),
        sa = Math.sin(c.ang),
        u = (dx * ca + dz * sa) / c.stretch,
        v = -dx * sa + dz * ca,
        d = Math.hypot(u, v),
        a = Math.atan2(v, u)
      const edge =
        c.r * (1 + c.f1 * Math.sin(3 * a + c.a1) + c.f2 * Math.sin(5 * a + c.a2) + c.f3 * Math.sin(7 * a + c.a3))
      const sh = edge - d
      if (sh > shore) {
        shore = sh
        best = k
      }
    }
    // Ragged shoreline so islands do not look like perfect ovals.
    shore += (roll() - 0.5) * 0.9
    const pad = best === 0 && HOME_PAD(x, z)
    const h = pad || shore > 0 ? (!pad && shore < 1.2 ? 0.18 : 0.32) : 0
    s.tiles.push({ kind: !h ? 'water' : h < 0.3 ? 'sand' : 'grass', h, soil: 0, left: 0, b: 0 })
    if (h) isleOf[i] = best
  }
  // Pick every outlying island's Keep clearing before the woods go in, and leave a wide open ring around it so
  // a new settlement can always walk out across its island.
  const pads = new Map()
  for (let k = 1; k < isles.length; k++) {
    const c = isles[k]
    if (c.tiny) continue
    for (let tries = 0; tries < 24 && !pads.has(k); tries++) {
      const a = c.a1 + tries * 0.52,
        off = tries ? 2 + (tries % 3) : 0,
        cx = Math.round(c.cx + Math.cos(a) * off),
        cz = Math.round(c.cz + Math.sin(a) * off)
      let ok = true
      for (let dz = -2; dz <= 2 && ok; dz++)
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const j = index(cx + dx, cz + dz)
          if (j < 0 || !s.tiles[j].h) ok = false
        }
      if (ok) pads.set(k, [cx, cz])
    }
  }
  // Trees, groves, rocks and ore: every island has its own base cover, clump positions, sizes and densities.
  for (let i = 0; i < N * N; i++) {
    const t = s.tiles[i]
    if (t.kind !== 'grass') continue
    const k = isleOf[i],
      x = X(i),
      z = Z(i)
    if (k < 0) continue
    if (k === 0 && HOME_CORE(x, z)) continue
    const pad = pads.get(k)
    if (pad && Math.hypot(x - pad[0], z - pad[1]) <= 6.2) continue
    const f = feats[k]
    let treeP = f.base
    for (const g of f.groves) {
      const d = Math.hypot(x - g.x, z - g.z)
      if (d < g.r) treeP = Math.max(treeP, g.d * Math.min(1, 0.3 + ((g.r - d) / g.r) * 1.4))
    }
    if (k === 0 && HOME_PAD(x, z)) treeP = Math.max(treeP, f.ring)
    let rockP = 0,
      oreP = 0
    for (const o of f.rocks) {
      const d = Math.hypot(x - o.x, z - o.z)
      if (d < o.r) {
        const p = o.d * Math.min(1, 0.3 + ((o.r - d) / o.r) * 1.4)
        if (p * o.ore > oreP) oreP = p * o.ore
        if (p * (1 - o.ore) > rockP) rockP = p * (1 - o.ore)
      }
    }
    const r = roll(),
      tp = Math.min(0.94, treeP * woods)
    if (r < tp) t.kind = 'tree'
    else if (r < tp + oreP + f.scatterOre) t.kind = 'ore'
    else if (r < tp + oreP + f.scatterOre + rockP + f.scatterRock) t.kind = 'rock'
  }
  // Fixed wood, stone and ore beside the established hamlet, then each outlying island's starter clearing.
  const mark = (x, z, kind) => {
    const t = s.tiles[index(x, z)]
    if (!t || !t.h) return
    t.kind = kind
    t.left = kind === 'tree' ? 12 : 240
  }
  for (const [x, z] of [
    [26, 28],
    [25, 29],
    [26, 27],
    [39, 33],
    [39, 34],
    [25, 34],
    [40, 30],
  ])
    mark(x, z, 'tree')
  mark(35, 26, 'rock')
  mark(36, 26, 'rock')
  mark(38, 28, 'ore')
  for (let k = 1; k < isles.length; k++) if (!isles[k].tiny) seedIsland(s, isles[k], pads.get(k))
  for (const t of s.tiles) if (!t.left) t.left = t.kind === 'tree' ? 12 : t.kind === 'rock' || t.kind === 'ore' ? 240 : 0
  // Soil quality: fertile pockets, ordinary grass and dry patches (never on the home plateau).
  for (let i = 0; i < N * N; i++) {
    const t = s.tiles[i]
    if (!t.h) continue
    const x = X(i),
      z = Z(i),
      moisture = Math.sin(x * 0.39 + phase) + Math.cos(z * 0.48) + Math.sin((x - z) * 0.21)
    t.soil = moisture > 0.6 ? 2 : moisture < -1.2 && !HOME_PAD(x, z) ? 0 : 1
  }
  // Coastal fishing shoals: each island's shallows hold a different share of fish.
  const shoalChance = isles.map((c) => (c.tiny ? rnd(0.08, 0.25) : c.home ? rnd(0.2, 0.38) : rnd(0.1, 0.34)))
  for (let i = 0; i < N * N; i++) {
    const t = s.tiles[i]
    if (t.h || t.kind !== 'water') continue
    const bank = neighbors(i).find((j) => s.tiles[j].h)
    if (bank == null || roll() >= (shoalChance[isleOf[bank]] ?? 0.2)) continue
    t.kind = 'shoal'
    t.left = SHOAL_MAX - Math.floor(roll() * 25)
  }
  s.shoals = s.tiles.map((t, i) => (t.kind === 'shoal' ? i : -1)).filter((i) => i >= 0)
  s.isles = isles.map((c) => ({ cx: c.cx, cz: c.cz, r: c.r }))
  return s
}
export function cells(i, w = 1, d = 1) {
  return Array.from({ length: w * d }, (_, n) => index(X(i) + (n % w), Z(i) + Math.floor(n / w)))
}
export function ground(s, area, water = false) {
  return area.every(
    (i) =>
      i >= 0 &&
      !s.tiles[i].b &&
      (water ? s.tiles[i].kind === 'water' || s.tiles[i].kind === 'shoal' : ['grass', 'sand'].includes(s.tiles[i].kind)) &&
      s.tiles[i].h === s.tiles[area[0]].h,
  )
}
