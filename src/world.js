export const N = 128,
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
function seedIsland(s, c) {
  // Leave a small level clearing near the centre of every outlying island so a Keep can always be founded there.
  let pad = null
  for (let tries = 0; tries < 24 && !pad; tries++) {
    const a = c.a1 + tries * 0.52,
      off = tries ? 2 + (tries % 3) : 0
    const cx = Math.round(c.cx + Math.cos(a) * off),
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
export function world(seed = 71, woods = 1) {
  const s = { seed, tiles: [], revision: 0 },
    roll = () => random(s)
  const phase = roll() * 6 + roll() * 5
  // An archipelago like the original game's maps: four large islands (the home island plus three neighbours)
  // and a scatter of small outlying isles. [cx, cz, radius]
  const isles = [
    [38, 38, 25],
    [100, 34, 20],
    [92, 98, 22],
    [30, 104, 18.5],
    [66, 14, 5.5],
    [118, 64, 5.5],
    [65, 65, 5.4],
    [52, 76, 5.2],
    [14, 68, 6],
    [10, 12, 5],
    [120, 72, 4.8],
    [78, 60, 4.6],
    [78, 6, 4.4],
  ].map(([cx, cz, r], k) => ({
    cx,
    cz,
    r,
    home: k === 0,
    ph: k === 0 ? phase : roll() * 6.3,
    a1: k === 0 ? phase : roll() * 6.3,
    a2: roll() * 6.3,
    a3: roll() * 6.3,
    f1: 0.1 + roll() * 0.07,
    f2: 0.06 + roll() * 0.05,
    f3: 0.03 + roll() * 0.035,
  }))
  for (let i = 0; i < N * N; i++) {
    const x = X(i),
      z = Z(i)
    let isle = isles[0],
      shore = -1e9
    for (const c of isles) {
      const dx = x - c.cx,
        dz = z - c.cz,
        d = Math.hypot(dx, dz),
        a = Math.atan2(dz, dx)
      const edge =
        c.r * (1 + c.f1 * Math.sin(3 * a + c.a1) + c.f2 * Math.sin(5 * a + c.a2) + c.f3 * Math.sin(7 * a + c.a3))
      const sh = edge - d
      if (sh > shore) {
        shore = sh
        isle = c
      }
    }
    // Ragged shoreline so islands do not look like perfect circles.
    shore += (roll() - 0.5) * 1.1
    // Level buildable plateau for the established home settlement on the large island.
    const home = isle === isles[0] && Math.hypot(x - 26, z - 31) <= 16.9
    const hills = Math.sin(x * 0.42 + phase) + Math.cos(z * 0.33) + 0.5 * Math.sin((x + z) * 0.72)
    let h = 0
    if (home || shore > 0)
      h =
        shore < 1.2 && !home
          ? 0.18
          : hills > 1.4 && shore > 3.5 && !home
            ? 0.65 + (hills - 1.4) * 1.9
            : 0.32
    let kind = !h ? 'water' : h < 0.3 ? 'sand' : h > 0.4 ? 'cliff' : 'grass'
    const core = x >= 25 && x <= 38 && z >= 27 && z <= 36
    if (kind === 'grass' && !core) {
      const forest = Math.max(0.08, 0.3 + 0.24 * Math.cos(x * 0.56 + z * 0.2) + 0.22 * Math.sin(z * 0.73 + isle.ph))
      const r = roll()
      if (r < forest * woods) kind = 'tree'
      else if (r < forest * woods + 0.055) kind = roll() < 0.26 ? 'ore' : 'rock'
    }
    // Fixed wood and stone near the default landing used by the established hamlet.
    if (h && [[26, 28], [25, 29], [26, 27], [39, 33], [39, 34], [25, 34], [40, 30]].some(([u, v]) => x === u && z === v))
      kind = 'tree'
    if (h && ((x === 35 && z === 26) || (x === 36 && z === 26))) kind = 'rock'
    if (h && x === 38 && z === 28) kind = 'ore'
    const moisture = Math.sin(x * 0.39 + phase) + Math.cos(z * 0.48) + Math.sin((x - z) * 0.21)
    const soil = moisture > 0.6 ? 2 : moisture < -1.2 && !home ? 0 : 1
    s.tiles.push({
      kind,
      h,
      soil,
      left: kind === 'tree' ? 12 : kind === 'rock' || kind === 'ore' ? 240 : 0,
      b: 0,
    })
  }
  for (const c of isles) if (!c.home) seedIsland(s, c)
  // Coastal fishing shoals: little schools of fish in the shallows around every island.
  for (let i = 0; i < N * N; i++) {
    const t = s.tiles[i]
    if (t.h || t.kind !== 'water') continue
    if (!neighbors(i).some((j) => s.tiles[j].h)) continue
    if (roll() < 0.26) {
      t.kind = 'shoal'
      t.left = SHOAL_MAX - Math.floor(roll() * 25)
    }
  }
  s.shoals = s.tiles.map((t, i) => (t.kind === 'shoal' ? i : -1)).filter((i) => i >= 0)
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
