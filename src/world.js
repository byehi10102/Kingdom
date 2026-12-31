// Large island: radius 18 tiles (area >= 1018). The picker, rival placement and tests all use r >= 18.
const BIG_RADIUS = 18
export const BIG_ISLAND = Math.ceil(Math.PI * BIG_RADIUS * BIG_RADIUS)
export const N = 256,
  mid = (N - 1) / 2,
  SHOAL_MAX = 90
// Water classes, following the Kingdoms and Castles Tiles reference: fresh water (rivers and lakes), salt water
// (coastal sea shallows you can build on, bridge across and fish) and deep water (open sea: no buildings at all).
export const WATER_FRESH = 0,
  WATER_SALT = 1,
  WATER_DEEP = 2
const DEEP_WATER = 8 // sea water further than this many tiles from land is deep water (channels stay bridgeable)
export const isWater = (t) => !!t && (t.kind === 'water' || t.kind === 'shoal')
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

// ---------------------------------------------------------------------------------------------------------
// Shared generation constants.
// ---------------------------------------------------------------------------------------------------------
const SMALL_ISLAND = 30, // landmasses this size or smaller get no Keep pad
  PAD_BIG_R = 6, // large islands: 13x13 level clearing (Greyhaven's outposts fit)
  PAD_SMALL_R = 2, // small islets: 5x5 level clearing
  PAD_NEAR_R = 8, // no trees, rocks or ore within this radius of a pad centre
  WARP_FREQ = 0.02, // domain-warp noise frequency
  CELL = 8, // bump bucket size for the heightfield pass
  FLAT_H = 0.32, // ground height of all grass (plateau, pads, opened cliffs)
  CLIFF_H = 0.56,
  HOME_MIN_SIZE = 2828, // the home landmass must reach r >= 30 (area pi * 30^2)
  HOME_MIN_FLAT = 190, // level buildable tiles on the home plateau
  KEEP_OPEN_TARGET = 86, // keep opening cliff bands until this many tiles are reachable ...
  KEEP_WALK_BIG = 85, // ... and a large island must end up with at least this many
  KEEP_WALK_SMALL = 55, // small islets only need a walkable clearing and shore
  MAIN_ISLANDS = 4, // landmasses bigger than SMALL_ISLAND: one dominant home island + three secondary islands
  EDGE_KEEP = 6, // no land tile lies closer than this to the map border
  DOM_SHARE_MIN = 0.42, // the dominant (home) island's share of all land
  DOM_SHARE_MAX = 0.65,
  SECOND_SHARE_MIN = 0.09, // each secondary island's share of all land
  SECOND_SHARE_MAX = 0.23,
  ISLAND_ELONG_MIN = 1.18, // long axis / short axis of every main island
  ISLAND_ELONG_MAX = 2.35, // ... thick-armed islands, never snakes
  BAY_DEPTH_MIN = 0.32, // a deep bay reaches this share of the island's width toward its centre
  CHANNEL_MIN = 10, // every pair of main islands is at least this many tiles of water apart
  CHANNEL_MAX = 34, // ... and every island has a neighbour within this gap
  MIN_PLAN_GAP = 16, // planned coast-ellipse gap between island bodies (noise closes a few tiles of it)
  LAND_MIN = 0.22, // share of the map covered by land
  LAND_MAX = 0.36,
  TREE_MIN = 0.15, // share of land covered by trees at the default land character
  TREE_MAX = 0.26,
  FERTILE_MIN = 0.57, // share of all land that is open grass with fertile or very fertile soil
  VERY_FERTILE_MIN = 0.17, // share of all land that is open grass with very fertile soil
  BARREN_MAX = 0.2, // share of all land with barren soil
  ROCK_MIN = 300, // stone outcrop tiles on the map
  ROCK_MAX = 600,
  ORE_MIN = 150, // iron outcrop tiles on the map
  ORE_MAX = 350,
  CLIFF_SHARE_MAX = 0.095, // tall unusable stone stays below ~10% of the land so no island is choked by cliffs
  SHOAL_MIN = 20
const DIRS4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ],
  DIRS8 = [...DIRS4, [1, 1], [1, -1], [-1, 1], [-1, -1]]

// ---------------------------------------------------------------------------------------------------------
// Seeded 2D value noise and fBm. Nothing here keeps state after construction, so the same seed always builds
// the same world. fBm uses lacunarity 2, rolled per-octave weights and returns roughly [-1, 1]. The main
// height noise passes a high gain (0.55-0.6) so small octaves still shape coasts at 1-4 tile scale.
// ---------------------------------------------------------------------------------------------------------
function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 0x27d4eb2d) ^ Math.imul(iz, 0x165667b1) ^ seed
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) * 2.3283064365386963e-10
}
function valueNoise(seed) {
  return (x, z) => {
    const ix = Math.floor(x),
      iz = Math.floor(z),
      fx = x - ix,
      fz = z - iz,
      ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
      uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10),
      a = hash2(ix, iz, seed),
      b = hash2(ix + 1, iz, seed),
      c = hash2(ix, iz + 1, seed),
      d = hash2(ix + 1, iz + 1, seed),
      top = a + (b - a) * ux,
      bot = c + (d - c) * ux
    return (top + (bot - top) * uz) * 2 - 1
  }
}
function makeFbm(roll, baseFreq, octaves, gain = 0.5) {
  const ns = [],
    wts = []
  let norm = 0
  for (let o = 0; o < octaves; o++) {
    ns.push(valueNoise(Math.floor(roll() * 2147483647)))
    const w = Math.pow(gain, o) * (0.9 + roll() * 0.2)
    wts.push(w)
    norm += w
  }
  for (let o = 0; o < octaves; o++) wts[o] /= norm
  return (x, z) => {
    let sum = 0,
      f = baseFreq
    for (let o = 0; o < octaves; o++) {
      sum += ns[o](x * f + o * 31.7, z * f - o * 17.3) * wts[o]
      f *= 2
    }
    return sum
  }
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

// The home hamlet plateau: a rounded oval that always stays dry, level and buildable. It travels with the
// rolled home island: HOME_TILE = { x, z } is the keep-centre tile of the hamlet (was (31, 31) before mapgen
// v3) and the oval is centred at (x + 1, z + 0.5).
const HOME_RX = 10.6,
  HOME_RZ = 8.8,
  HOME_FALLOFF = 1.32 // the plateau eases out over this ellipse factor
let HOME = { cx: 32, cz: 31.5, rx: HOME_RX, rz: HOME_RZ },
  HOME_TILE = { x: 31, z: 31 }
function setHome(hx, hz) {
  HOME_TILE = { x: hx, z: hz }
  HOME = { cx: hx + 1, cz: hz + 0.5, rx: HOME_RX, rz: HOME_RZ }
}
const inHome = (x, z) => ((x - HOME.cx) / HOME.rx) ** 2 + ((z - HOME.cz) / HOME.rz) ** 2 <= 1
// Soft rim around the plateau: no cliffs right behind the first farms.
const nearHome = (x, z) => ((x - HOME.cx) / (HOME.rx * HOME_FALLOFF)) ** 2 + ((z - HOME.cz) / (HOME.rz * HOME_FALLOFF)) ** 2 <= 1

// Fixed starter resources beside the hamlet, as [dx, dz] offsets from the keep-centre tile (HOME_TILE).
const HOME_MARKS = [
  [-5, -3, 'tree'],
  [-6, -2, 'tree'],
  [-5, -4, 'tree'],
  [8, 2, 'tree'],
  [8, 3, 'tree'],
  [-6, 3, 'tree'],
  [9, -1, 'tree'],
  // Two extra groves away from the hamlet and the Woodcutter: starter wood and a spot for a Forester.
  [1, -6, 'tree'],
  [2, -6, 'tree'],
  [3, -6, 'tree'],
  [2, -5, 'tree'],
  [5, 5, 'tree'],
  [6, 5, 'tree'],
  [5, 6, 'tree'],
  [6, 6, 'tree'],
  [-7, 1, 'tree'],
  [-7, 2, 'tree'],
  [-6, 1, 'tree'],
  [4, -5, 'rock'],
  [5, -5, 'rock'],
  [7, -3, 'ore'],
]

// ---------------------------------------------------------------------------------------------------------
// Step 1: roll the world's character and the noise fields that shape it.
// ---------------------------------------------------------------------------------------------------------
function rollCharacter(s) {
  const roll = () => random(s),
    rnd = (a, b) => a + roll() * (b - a),
    pickInt = (lo, hi) => lo + Math.floor(roll() * (hi - lo + 1))
  // Octave weights come from makeFbm; here the warp, sea level, noise strength and home size all roll too.
  // Warm up the LCG so neighbouring seeds do not start with near-identical rolls.
  for (let i = 0; i < 6; i++) roll()
  // One dominant home island and three secondary islands: the rolled land target and dominant share set
  // their base radii. The planner in step 2 decides where they sit, so every seed gets a different map.
  const landTarget = rnd(0.31, 0.35),
    domShare = rnd(0.5, 0.6),
    landArea = landTarget * N * N,
    bigR = clamp(Math.sqrt((landArea * domShare) / 2.9), 44, 64),
    smallR = clamp(Math.sqrt((landArea * (1 - domShare)) / (3 * 2.9)), 27, 36),
    seaLevel = rnd(0.16, 0.2),
    noiseAmp = rnd(0.55, 0.78),
    warpAmp = rnd(3.5, 6),
    bumpAmp = rnd(0.98, 1.08),
    mainFreq = rnd(0.028, 0.034),
    forestFreq = rnd(0.011, 0.024),
    moistFreq = rnd(0.018, 0.038),
    clumpFreq = rnd(0.06, 0.11),
    waterReach = rnd(7, 15),
    waterBoost = rnd(0.24, 0.44),
    moistWarp = rnd(6, 13),
    fbmMain = makeFbm(roll, mainFreq, 6, rnd(0.55, 0.6)),
    fbmForest = makeFbm(roll, forestFreq, 3),
    fbmMoist = makeFbm(roll, moistFreq, 3),
    fbmClump = makeFbm(roll, clumpFreq, 2),
    nWarpA = valueNoise(Math.floor(roll() * 2147483647)),
    nWarpB = valueNoise(Math.floor(roll() * 2147483647)),
    nMeander = valueNoise(Math.floor(roll() * 2147483647)),
    highT = rnd(0.3, 0.36),
    cliffT = highT + rnd(0.13, 0.18),
    slopeT = rnd(0.022, 0.032)
  return {
    roll,
    rnd,
    pickInt,
    home: { x: 0, z: 0 },
    homeLake: null,
    bigR,
    smallR,
    domShare,
    waterReach,
    waterBoost,
    moistWarp,
    seaLevel,
    noiseAmp,
    warpAmp,
    bumpAmp,
    fbmMain,
    fbmForest,
    fbmMoist,
    fbmClump,
    nWarpA,
    nWarpB,
    nMeander,
    highT,
    cliffT,
    slopeT,
  }
}

// ---------------------------------------------------------------------------------------------------------
// Step 2: plan the landmasses. One dominant home island and three secondary islands, each an anisotropic
// main bump with a rolled number of bent arms of thick lobes, a deep bay on a rolled side and 0-2 smaller
// coves. They sit across a rolled side and the far side of the map, so wide deep-water channels separate
// every pair. Every planned coast keeps a safety margin from the map edge. 0-2 tiny skerries fill open water.
// ---------------------------------------------------------------------------------------------------------
const TAU = Math.PI * 2,
  COAST = 0.83 // where a lone bump's contribution meets sea level, as a share of its ellipse radii

// One elliptical bump with explicit stretch: sx along ang, sz across it. r is the base radius.
const stretched = (x, z, r, a, ang, sx, sz) => ({
  x,
  z,
  r,
  a,
  rx: r * sx,
  rz: r * sz,
  c: Math.cos(ang),
  s: Math.sin(ang),
  ang,
})
const makeBump = (P, x, z, r, a, elongated = true, rot = null) => {
  const ang = rot == null ? P.roll() * Math.PI * 2 : rot + P.rnd(-0.25, 0.25)
  return elongated
    ? stretched(x, z, r, a, ang, P.rnd(1.3, 1.6), P.rnd(0.78, 0.95))
    : stretched(x, z, r, a, ang, P.rnd(0.88, 1.14), P.rnd(0.88, 1.14))
}

// Distance from a bump centre to its ellipse edge along (dx, dz).
const bumpReach = (b, dx, dz) => {
  const len = Math.hypot(dx, dz) || 1,
    lx = (dx * b.c + dz * b.s) / b.rx,
    lz = (-dx * b.s + dz * b.c) / b.rz,
    m = Math.hypot(lx, lz)
  return m > 1e-9 ? len / m : Math.max(b.rx, b.rz)
}
const coastReach = (b, dx, dz) => COAST * bumpReach(b, dx, dz)
const positiveBumps = (g) => g.bumps.filter((b) => b.a > 0)

// Smallest gap (in tiles) between the coast ellipses of two island groups; negative when they overlap.
function coastGap(g, o) {
  let gap = 1e9
  for (const b of positiveBumps(g))
    for (const q of positiveBumps(o)) {
      const dx = q.x - b.x,
        dz = q.z - b.z
      gap = Math.min(gap, Math.hypot(dx, dz) - coastReach(b, dx, dz) - coastReach(q, -dx, -dz))
    }
  return gap
}
const coastSeparated = (g, o, gap) => coastGap(g, o) >= gap

// Sample the coast ellipses of a group and measure them with a PCA: elongation and the full width across
// the short axis. Used to size bays and lakes before the heightfield exists.
function coastFrame(g) {
  const pts = []
  for (const b of positiveBumps(g))
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * TAU,
        dx = Math.cos(a),
        dz = Math.sin(a),
        r = coastReach(b, dx, dz)
      pts.push([b.x + dx * r, b.z + dz * r])
    }
  let cx = 0,
    cz = 0
  for (const [x, z] of pts) (cx += x), (cz += z)
  cx /= pts.length
  cz /= pts.length
  let sxx = 0,
    szz = 0,
    sxz = 0
  for (const [x, z] of pts) {
    const dx = x - cx,
      dz = z - cz
    sxx += dx * dx
    szz += dz * dz
    sxz += dx * dz
  }
  sxx /= pts.length
  szz /= pts.length
  sxz /= pts.length
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz),
    ux = Math.cos(ang),
    uz = Math.sin(ang),
    vx = -uz,
    vz = ux
  let minV = 1e9,
    maxV = -1e9,
    minU = 1e9,
    maxU = -1e9
  for (const [x, z] of pts) {
    const u = (x - cx) * ux + (z - cz) * uz,
      v = (x - cx) * vx + (z - cz) * vz
    minU = Math.min(minU, u)
    maxU = Math.max(maxU, u)
    minV = Math.min(minV, v)
    maxV = Math.max(maxV, v)
  }
  return { cx, cz, ang, ux, uz, vx, vz, width: maxV - minV, length: maxU - minU }
}

// A bent body: one large main bump and a rolled number of arms of thick lobes that step out from its ends
// and turn by `bend` radians per step, all toward the same side (o.side: +1 = +v, -1 = -v, where +v is
// ang + 90 degrees). The arms therefore curl around the bay on that side.
function bentBody(P, g, x, z, ang, r, o) {
  const { rnd, bumpAmp } = P,
    side = o.side ?? 1
  const main = stretched(x, z, r, bumpAmp * (o.amp ?? 1), ang, o.sx, o.sz)
  g.bumps.push(main)
  const arm = (count, dir0, sign, scale) => {
    let prev = main,
      theta = dir0
    for (let i = 0; i < count; i++) {
      theta += sign * o.bend * rnd(0.72, 1.15)
      const lr = r * o.lobe * scale * Math.pow(o.shrink ?? 0.86, i) * rnd(0.9, 1.08),
        lsx = rnd(1.3, 1.56),
        lsz = rnd(0.84, 0.98),
        step = (prev.rx + lr * lsx) * o.step * rnd(0.9, 1.1),
        nx = prev.x + Math.cos(theta) * step,
        nz = prev.z + Math.sin(theta) * step
      const cand = stretched(nx, nz, lr, bumpAmp * rnd(0.9, 1.0), theta, lsx, lsz)
      g.bumps.push(cand)
      prev = cand
    }
  }
  if (o.forward) arm(o.forward, ang, side, 1)
  if (o.back) arm(o.back, ang + Math.PI, -side, o.backScale ?? 0.88)
  return main
}

// Deep bay: an elongated negative bump on the `side` (+v or -v) side of the main bump, aimed from the coast
// inward toward the island's centre. `depth` is the distance from the main coast toward the interior, in
// tiles; the mouth is 2 * halfW tiles wide. Returns the negative bump.
function cutBay(P, g, main, depth, halfW, amp = 1, side = 1) {
  const { rnd, bumpAmp } = P
  const ang = main.ang + (side * Math.PI) / 2, // long axis across the main bump, pointing at the bay side
    vx = Math.cos(ang),
    vz = Math.sin(ang),
    reach = coastReach(main, vx, vz),
    rx = depth * 0.8,
    rz = halfW
  // The negative ellipse starts a little out at sea and reaches `depth` inward.
  const bx = main.x + vx * (reach + 0.15 * depth - rx * 0.92),
    bz = main.z + vz * (reach + 0.15 * depth - rx * 0.92)
  if (bx < -rz || bz < -rz || bx > N - 1 + rz || bz > N - 1 + rz) return null
  const bay = stretched(bx, bz, 1, -bumpAmp * amp * rnd(0.96, 1.12), ang, rx, rz)
  g.bumps.push(bay)
  // A wider funnel at the mouth turns the slot into a natural V-shaped bay.
  const fx = main.x + vx * (reach + 0.03 * depth),
    fz = main.z + vz * (reach + 0.03 * depth)
  g.bumps.push(stretched(fx, fz, 1, -bumpAmp * amp * rnd(0.5, 0.62), ang, Math.max(2.4, depth * 0.2), halfW * rnd(1.8, 2.3)))
  return bay
}

// The home island's first lake lies at most this many tiles from the hamlet (centre), so a Noria can reach
// fresh water from the starting Keep.
const HOME_LAKE_NEAR = 26

// Sum of the bump kernel at (x, z) over the bumps already placed: the height those bumps alone would give
// there, before noise and sea level.
function bumpSum(bumps, x, z) {
  let m = 0
  for (const b of bumps) {
    const dx = x - b.x,
      dz = z - b.z,
      lx = (dx * b.c + dz * b.s) / b.rx,
      lz = (-dx * b.s + dz * b.c) / b.rz,
      q = lx * lx + lz * lz
    if (q < 1) {
      const f = 1 - q
      m += b.a * f * Math.sqrt(f)
    }
  }
  return m
}

// Inland lake basin: a deep negative hollow on the solid part of the main bump, away from the hamlet, the bay
// and the outer sea. A basin is kept only when its whole rim lies inside the main bump (so the lake never
// breaks through to the sea) and its hollow clearly outweighs the bumps already placed at its centre (so the
// heightfield really drops below sea level there instead of leaving dry ground). `opts.near` also keeps the
// lake within that many tiles of the hamlet. Returns the lake bump, or null when no basin was placed.
function addLake(P, g, main, W, opts = {}) {
  const { rnd, bumpAmp, roll } = P
  for (let t = 0; t < (opts.near ? 64 : 24); t++) {
    const ang = roll() * TAU,
      cos = Math.cos(ang),
      sin = Math.sin(ang),
      r = clamp(W * rnd(0.065, 0.1), 2.2, 5.2),
      reach = coastReach(main, cos, sin),
      dist = rnd(0.28, 0.56) * reach,
      nx = main.x + cos * dist,
      nz = main.z + sin * dist
    if (nx < r + 2 || nz < r + 2 || nx > N - 3 - r || nz > N - 3 - r) continue
    if (dist + r * 1.25 + 5 > reach) continue
    if (Math.hypot(nx - HOME.cx, nz - HOME.cz) < Math.max(HOME.rx, HOME.rz) + 5 + r * 1.3) continue
    if (opts.near && Math.hypot(nx - HOME.cx, nz - HOME.cz) > opts.near) continue
    if (opts.bay && Math.hypot(nx - opts.bay.x, nz - opts.bay.z) < r * 1.2 + Math.hypot(opts.bay.rx, opts.bay.rz) * 0.55) continue
    if (opts.avoid && opts.avoid.some((l) => Math.hypot(nx - l.x, nz - l.z) < r + l.r * 1.6 + 3)) continue
    const amp = bumpAmp * rnd(0.95, 1.15),
      lsx = rnd(0.95, 1.25),
      lsz = rnd(0.78, 1.0)
    // Below sea level * 0.35 the noise gate is closed, so the basin fills with water whatever the noise rolls.
    if (bumpSum(g.bumps, nx, nz) - amp > P.seaLevel * 0.35 - 0.05) continue
    const lake = stretched(nx, nz, r, -amp, ang + Math.PI / 2, lsx, lsz)
    g.bumps.push(lake)
    ;(g.lakes ??= []).push(lake)
    return lake
  }
  return null
}

// Open meadow rim around the home island's first lake: the tiles of the lake bump grown by 4 tiles. No
// trees or outcrops grow there, so the fresh-water shore beside the hamlet stays clear for a Noria.
function onHomeLakeShore(P, x, z) {
  const l = P.homeLake
  if (!l) return false
  const dx = x - l.x,
    dz = z - l.z,
    lx = (dx * l.c + dz * l.s) / (l.rx + 4),
    lz = (-dx * l.s + dz * l.c) / (l.rz + 4)
  return lx * lx + lz * lz <= 1
}

// Coarse check of the planned bump field (no noise): what share of the sampled land sits in the largest
// connected piece. Bays that would cut the island in two are shrunk until the body stays one piece.
function bodyWhole(g, P) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
  for (const b of g.bumps) {
    x0 = Math.min(x0, b.x - b.rx)
    x1 = Math.max(x1, b.x + b.rx)
    z0 = Math.min(z0, b.z - b.rz)
    z1 = Math.max(z1, b.z + b.rz)
  }
  const step = 2,
    ox = Math.max(0, Math.floor(x0)),
    oz = Math.max(0, Math.floor(z0)),
    w = Math.min(N - 1, Math.ceil(x1)) - ox + 1,
    h = Math.min(N - 1, Math.ceil(z1)) - oz + 1
  if (w <= 0 || h <= 0) return 1
  const cw = Math.ceil(w / step), ch = Math.ceil(h / step), cell = new Int32Array(cw * ch).fill(-1),
    thr = P.seaLevel * 1.06
  let land = 0
  for (let cz = 0; cz < ch; cz++)
    for (let cx = 0; cx < cw; cx++) {
      const x = ox + cx * step, z = oz + cz * step
      let m = 0
      for (const b of g.bumps) {
        const dx = x - b.x, dz = z - b.z,
          lx = (dx * b.c + dz * b.s) / b.rx, lz = (-dx * b.s + dz * b.c) / b.rz,
          q = lx * lx + lz * lz
        if (q < 1) { const f = 1 - q; m += b.a * f * Math.sqrt(f) }
      }
      if (m > thr) { cell[cx + cw * cz] = 0; land++ }
    }
  if (!land) return 1
  let best = 0, id = 0
  for (let k = 0; k < cw * ch; k++) {
    if (cell[k] !== 0) continue
    id++
    const q = [k]
    cell[k] = id
    let size = 0
    for (let n = 0; n < q.length; n++) {
      const j = q[n],
        x = j % cw, z = (j - x) / cw
      size++
      if (x < cw - 1 && cell[j + 1] === 0) (cell[j + 1] = id), q.push(j + 1)
      if (x > 0 && cell[j - 1] === 0) (cell[j - 1] = id), q.push(j - 1)
      if (z < ch - 1 && cell[j + cw] === 0) (cell[j + cw] = id), q.push(j + cw)
      if (z > 0 && cell[j - cw] === 0) (cell[j - cw] = id), q.push(j - cw)
    }
    if (size > best) best = size
  }
  return best / land
}

// Shrink or drop a bay until the planned body stays one connected piece.
function keepWhole(P, g, bay) {
  if (!bay) return bay
  for (let k = 0; k < 4 && bodyWhole(g, P) < 0.88; k++) {
    bay.a *= 0.8
    bay.rx *= 0.88
    bay.rz *= 0.92
  }
  if (bodyWhole(g, P) < 0.88) {
    const i = g.bumps.indexOf(bay)
    if (i >= 0) g.bumps.splice(i, 1)
    return null
  }
  return bay
}

// Planned coast ellipses keep PLAN_EDGE tiles from the map border: noise and domain warp push the real
// coast a few tiles past the ellipse, and the finished map must keep EDGE_KEEP tiles of sea around the land.
const PLAN_EDGE = 13,
  // Farthest point of a bump ellipse from its centre along the x or z axis (support function).
  supportX = (b) => Math.hypot(b.rx * b.c, b.rz * b.s),
  supportZ = (b) => Math.hypot(b.rx * b.s, b.rz * b.c)
// True when every bump of a planned group keeps `edge` tiles from the map border: positive bumps are measured
// at their coast ellipse (COAST of the bump radius) and bays and lakes at their full ellipse.
function planFits(g, edge) {
  for (const b of g.bumps) {
    const k = b.a > 0 ? COAST : 1,
      rx = k * supportX(b),
      rz = k * supportZ(b)
    if (b.x - rx < edge || b.z - rz < edge || b.x + rx > N - 1 - edge || b.z + rz > N - 1 - edge) return false
  }
  return true
}

// One main island: a bent, thick, elongated body near (qx, qz) with its long axis along `baseAng`, a deep bay
// cut on a rolled side (between the arms when they curl that way), 0-1 coves on the solid side and 0-2 inland
// lakes. The home island also carries the hamlet tile on the solid side of its main bump. Returns null when
// 120 tries find no body that leaves open water to every island already planned and stays inside the map.
function planMainIsland(P, groups, qx, qz, baseAng, r, isHome) {
  const { roll, rnd, pickInt, bumpAmp } = P
  for (let attempt = 0; attempt < 120; attempt++) {
    const cx = qx + rnd(-5, 5),
      cz = qz + rnd(-5, 5),
      ang = baseAng + rnd(-0.22, 0.22),
      baySide = roll() < 0.5 ? 1 : -1,
      g = { bumps: [], main: true }
    const main = bentBody(P, g, cx, cz, ang, r * rnd(0.95, 1.05), {
      sx: isHome ? rnd(1.28, 1.45) : rnd(1.28, 1.5),
      sz: rnd(0.86, 0.98),
      lobe: rnd(0.45, 0.58),
      step: isHome ? rnd(0.26, 0.34) : rnd(0.22, 0.3),
      bend: isHome ? rnd(0.35, 0.8) : rnd(0.15, 0.5),
      shrink: 0.8,
      forward: pickInt(0, 2),
      back: pickInt(0, isHome ? 2 : 1),
      backScale: 0.82,
      side: baySide,
    })
    if (groups.some((o) => coastGap(g, o) < MIN_PLAN_GAP)) continue
    // Home island: the hamlet tile sits on the solid side of the main bump, opposite the bay.
    let homeTile = null
    if (isHome) {
      const vx = -Math.sin(ang) * baySide,
        vz = Math.cos(ang) * baySide,
        off = rnd(3, 5)
      homeTile = { x: Math.round(main.x - vx * off), z: Math.round(main.z - vz * off) }
      if (homeTile.x < 28 || homeTile.z < 28 || homeTile.x > N - 29 || homeTile.z > N - 29) continue
      setHome(homeTile.x, homeTile.z)
    }
    const fr = coastFrame(g),
      W = fr.width
    // Every main island must read as an elongated island, not a disc.
    if (fr.length / W < 1.3) continue
    const bridge = 16, // land bridge behind the bay tip: noise must never split the island in two
      reachV = coastReach(main, Math.cos(ang + (baySide * Math.PI) / 2), Math.sin(ang + (baySide * Math.PI) / 2)),
      bayDepth = Math.min(W * rnd(0.42, 0.56), 2 * reachV - bridge),
      bay = cutBay(P, g, main, Math.max(bayDepth, W * (BAY_DEPTH_MIN + 0.08)), clamp(W * rnd(0.085, 0.14), 4.5, 11), rnd(1.08, 1.2), baySide)
    if (!bay) continue
    keepWhole(P, g, bay)
    // A smaller cove on the solid side (most islands), so both sides of the coast have water features.
    if (roll() < 0.8) {
      const coveTurn = roll() < 0.5 ? 1 : -1,
        cang = ang - (baySide * Math.PI) / 2 + coveTurn * rnd(0.45, 0.85),
        cdx = Math.cos(cang),
        cdz = Math.sin(cang),
        creach = coastReach(main, cdx, cdz)
      g.bumps.push(
        stretched(main.x + cdx * (creach + 0.07 * W), main.z + cdz * (creach + 0.07 * W), 1, -bumpAmp * rnd(0.82, 1.0), cang, W * rnd(0.07, 0.11), W * rnd(0.05, 0.075)),
      )
    }
    // The home island always gets a lake within reach of the hamlet, so a Noria can draw fresh water near
    // the first Keep; every other main island rolls 0-2 lakes.
    const lakeRoll = roll(),
      lakeN = isHome ? (lakeRoll < 0.8 ? 1 : 2) : lakeRoll < 0.4 ? 0 : lakeRoll < 0.85 ? 1 : 2
    let homeLake = null
    for (let k = 0; k < lakeN; k++) {
      const lake = addLake(P, g, main, W, { bay, avoid: g.lakes, near: isHome && k === 0 ? HOME_LAKE_NEAR : 0 })
      if (isHome && k === 0) homeLake = lake
    }
    if (!planFits(g, PLAN_EDGE)) continue
    if (isHome) {
      P.home = homeTile
      P.homeLake = homeLake
    }
    return g
  }
  return null
}

// One dominant island across a rolled side of the map and three secondary islands in a row on the far side.
// The whole layout is turned by a rolled quarter-turn (north, east, south or west) and slightly tilted, so
// the home island lands in a different region of the map every seed. Wide deep-water channels separate the
// islands: the dominant island rolls its place along its side, the secondaries roll their spacing and
// headings. 0-2 tiny skerries fill gaps in open water. Returns null when the four islands cannot be placed.
function planArchipelago(P) {
  const { roll, rnd, pickInt, bigR, smallR } = P
  const groups = [],
    turn = pickInt(0, 3) * (Math.PI / 2) + rnd(-0.09, 0.09),
    ux = Math.cos(turn),
    uz = Math.sin(turn),
    vx = -Math.sin(turn),
    vz = Math.cos(turn),
    at = (lx, lz) => [mid + lx * ux + lz * vx, mid + lx * uz + lz * vz],
    R = mid - PLAN_EDGE,
    domLx = rnd(-(R - 1.35 * bigR), R - 1.35 * bigR),
    domLz = -(R - 0.88 * bigR) + rnd(-4, 6),
    [dvx, dvz] = at(domLx, domLz),
    dominant = planMainIsland(P, groups, dvx, dvz, turn, bigR * rnd(0.97, 1.03), true)
  if (!dominant) return null
  groups.push(dominant)
  const rowLz = domLz + 0.88 * bigR + rnd(12, 18) + 1.22 * smallR,
    halfSpan = R - 0.9 * smallR - rnd(12, 20)
  for (let k = 0; k < MAIN_ISLANDS - 1; k++) {
    const lx = (k - 1) * halfSpan * rnd(0.92, 1.04) + rnd(-5, 5),
      lz = rowLz + rnd(-9, 9),
      [px, pz] = at(lx, lz),
      g = planMainIsland(P, groups, px, pz, turn + Math.PI / 2, smallR * rnd(0.9, 1.1), false)
    if (!g) return null
    groups.push(g)
  }
  // A few tiny skerries (each well under 25 tiles, so they never count as islands), well inside the map.
  for (let k = 0, skerries = pickInt(0, 2); k < skerries; k++) {
    const r = rnd(1.3, 1.95)
    for (let t = 0; t < 250; t++) {
      const anchor = groups[pickInt(0, MAIN_ISLANDS - 1)].bumps[0],
        ang = roll() * TAU,
        cos = Math.cos(ang),
        sin = Math.sin(ang),
        dist = coastReach(anchor, cos, sin) + r * 1.2 + rnd(5, 10),
        x = anchor.x + cos * dist,
        z = anchor.z + sin * dist
      if (x < PLAN_EDGE + r || z < PLAN_EDGE + r || x > N - 1 - PLAN_EDGE - r || z > N - 1 - PLAN_EDGE - r) continue
      const b = makeBump(P, x, z, r, P.bumpAmp * rnd(1.5, 1.8), false)
      if (groups.every((o) => coastSeparated({ bumps: [b] }, o, 6))) {
        groups.push({ bumps: [b], tiny: true })
        break
      }
    }
  }
  return groups
}

// ---------------------------------------------------------------------------------------------------------
// Step 3: heightfield. Warped domain -> island mask + fBm - sea level; land where H > 0. Bumps are bucketed
// into a CELL-tile grid so each tile only tests the bumps that can reach it.
// ---------------------------------------------------------------------------------------------------------
function shapeHeightfield(w, groups) {
  const { P } = w
  const { warpAmp, nWarpA, nWarpB, noiseAmp, fbmMain, seaLevel } = P
  const bumps = []
  for (const g of groups) for (const b of g.bumps) bumps.push(b)
  const CG = Math.ceil(N / CELL),
    cellBumps = Array.from({ length: CG * CG }, () => [])
  const reach = warpAmp * 1.15 + 1
  bumps.forEach((b, bi) => {
    const br = Math.max(b.rx, b.rz)
    const x0 = Math.max(0, Math.floor((b.x - br - reach) / CELL)),
      x1 = Math.min(CG - 1, Math.floor((b.x + br + reach) / CELL)),
      z0 = Math.max(0, Math.floor((b.z - br - reach) / CELL)),
      z1 = Math.min(CG - 1, Math.floor((b.z + br + reach) / CELL))
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) cellBumps[cx + CG * cz].push(bi)
  })
  const H = new Float32Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const wx = x + warpAmp * nWarpA(x * WARP_FREQ, z * WARP_FREQ),
        wz = z + warpAmp * nWarpB(x * WARP_FREQ + 51.3, z * WARP_FREQ - 27.1),
        cand = cellBumps[Math.floor(x / CELL) + CG * Math.floor(z / CELL)]
      let m = 0
      for (let k = 0; k < cand.length; k++) {
        const b = bumps[cand[k]],
          dx = wx - b.x,
          dz = wz - b.z,
          lx = (dx * b.c + dz * b.s) / b.rx,
          lz = (-dx * b.s + dz * b.c) / b.rz,
          q = lx * lx + lz * lz
        if (q < 1) {
          const f = 1 - q
          m += b.a * f * Math.sqrt(f)
        }
      }
      // Gate the noise by the island mask so open sea stays open water while coasts (m near sea level)
      // still get the full fractal noise and wobble at every scale.
      const gate = clamp((m - seaLevel * 0.35) / (seaLevel * 0.65), 0, 1)
      H[x + N * z] = m + noiseAmp * fbmMain(x, z) * gate - seaLevel
    }
  // Elevation is compressed with e = 1 - 1/(1 + 0.75 H) so overlapping bumps read as hills without spiking.
  const elev = new Float32Array(N * N)
  for (let i = 0; i < N * N; i++) elev[i] = H[i] > 0 ? 1 - 1 / (1 + 0.75 * H[i]) : 0
  w.H = H
  w.elev = elev
}

// ---------------------------------------------------------------------------------------------------------
// Step 4: terrain kinds from the same field: grass on all land (its fertility shows in the soil colour:
// yellow barren, green fertile, dark green very fertile) and dark unusable stone on the highest, steepest
// ground where nothing can be built. Then the home hamlet plateau: forced level grass with a soft grassy rim.
// ---------------------------------------------------------------------------------------------------------
function paintTerrain(w) {
  const { P, H, elev, tiles } = w
  const { cliffT, highT, slopeT } = P
  const raw = new Uint8Array(N * N) // 0 grass, 2 high cliff, 3 slope cliff
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        e = elev[i]
      if (H[i] <= 0) {
        tiles.push({ kind: 'water', h: 0, soil: 0, left: 0, b: 0 })
        continue
      }
      let kind = 'grass',
        th = FLAT_H,
        flag = 0
      const gx = (elev[i + (x < N - 1 ? 1 : 0)] - elev[i - (x > 0 ? 1 : 0)]) * 0.5,
        gz = (elev[i + (z < N - 1 ? N : 0)] - elev[i - (z > 0 ? N : 0)]) * 0.5,
        slope = Math.sqrt(gx * gx + gz * gz)
      if (e > cliffT + 0.06) {
        kind = 'cliff'
        th = CLIFF_H
        flag = 2
      } else if (e > highT + 0.06 && slope > slopeT * 1.75 && H[i] > 0.34) {
        kind = 'cliff'
        th = CLIFF_H
        flag = 3
      }
      tiles.push({ kind, h: th, soil: 0, left: 0, b: 0 })
      raw[i] = flag
    }
  // Cliff cleanup: slope cliffs need a cliff neighbour and lone high specks drop to grass, so cliffs read as
  // connected rock patches instead of noise.
  for (let z = 1; z < N - 1; z++)
    for (let x = 1; x < N - 1; x++) {
      const i = x + N * z
      if (raw[i] !== 2 && raw[i] !== 3) continue
      let n = 0
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++)
          if ((dx || dz) && (raw[i + dx + N * dz] === 2 || raw[i + dx + N * dz] === 3)) n++
      if ((raw[i] === 3 && n < 2) || (raw[i] === 2 && n === 0)) {
        const t = tiles[i]
        t.kind = 'grass'
        t.h = FLAT_H
        raw[i] = 0
      }
    }
  // Flatten only the hamlet plateau and soften its rim: the coast keeps all of its noise and bays.
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        hd = Math.hypot((x - HOME.cx) / HOME.rx, (z - HOME.cz) / HOME.rz)
      if (hd <= 1) {
        const t = tiles[i]
        t.kind = 'grass'
        t.h = FLAT_H
        t.left = 0
        H[i] = Math.max(H[i], 0.34)
      } else if (hd <= HOME_FALLOFF && tiles[i].h > 0 && tiles[i].kind === 'cliff') {
        const t = tiles[i]
        t.kind = 'grass'
        t.h = FLAT_H
        t.left = 0
      }
    }
}

// ---------------------------------------------------------------------------------------------------------
// Step 5: rivers. 1-3 streams start on high ground and follow the downhill gradient to the sea.
// ---------------------------------------------------------------------------------------------------------
// Follow the steepest downhill neighbour (with a little meander) until the stream reaches the sea.
// Returns the land tiles of the stream, or null when it gets stuck or runs uphill.
function traceRiver(P, start, w) {
  const { H, river } = w
  const { roll, nMeander } = P
  const path = [start],
    seen = new Set([start])
  let cx = X(start),
    cz = Z(start),
    cur = H[start]
  for (let step = 0; step < 180; step++) {
    let best = -1,
      bestX = 0,
      bestZ = 0,
      bestScore = 1e9,
      exit = false
    for (let di = 0; di < DIRS8.length; di++) {
      const dx = DIRS8[di][0],
        dz = DIRS8[di][1],
        nx = cx + dx,
        nz = cz + dz,
        j = index(nx, nz)
      if (j < 0 || seen.has(j) || inHome(nx, nz) || river[j]) continue
      if (H[j] <= 0) {
        exit = true
        best = j
        bestX = nx
        bestZ = nz
        break
      }
      const score = H[j] + 0.055 * nMeander(nx * 0.32, nz * 0.32) + (dx && dz ? 0.012 : 0) + roll() * 0.012
      if (score < bestScore) {
        bestScore = score
        best = j
        bestX = nx
        bestZ = nz
      }
    }
    if (best < 0) return null
    if (exit) return path
    if (H[best] > cur + 0.05) return null
    path.push(best)
    seen.add(best)
    cx = bestX
    cz = bestZ
    cur = H[best]
  }
  return null
}

// Widen the lower third a little so rivers read from afar. Returns extra tiles beside the stream.
function riverBranches(P, path, w) {
  const { H, river } = w
  const { roll } = P
  const trail = new Set(path),
    extra = []
  for (let k = Math.floor(path.length * 0.66); k < path.length; k++) {
    if (roll() > 0.34) continue
    const px = X(path[k]),
      pz = Z(path[k])
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = px + dx,
        nz = pz + dz,
        j = index(nx, nz)
      if (j < 0 || H[j] <= 0.02 || river[j] || inHome(nx, nz) || trail.has(j)) continue
      extra.push(j)
      break
    }
  }
  return extra
}

// Turn a tile into river water: flat, empty and at sea level in the heightfield.
function stampRiver(tiles, river, H, j) {
  if (river[j]) return
  river[j] = 1
  const t = tiles[j]
  t.kind = 'water'
  t.h = 0
  t.left = 0
  H[j] = 0
}

function carveRivers(w) {
  const { P, H, elev, tiles } = w
  const { roll, highT } = P
  const river = new Uint8Array(N * N),
    riverPaths = []
  w.river = river
  w.riverPaths = riverPaths
  const sources = []
  for (let i = 0; i < N * N; i++)
    if (elev[i] > highT - 0.03 && !inHome(X(i), Z(i))) sources.push([elev[i] + (hash2(X(i), Z(i), 991) - 0.5) * 0.08, i])
  sources.sort((a, b) => b[0] - a[0])
  // Every map gets 1-3 rivers; the first one always gets a wider search so no landmass is left dry.
  const want = 1 + (roll() < 0.6 ? 1 : 0) + (roll() < 0.3 ? 1 : 0)
  for (let r = 0; r < want; r++) {
    // Try a handful of high sources; keep the first path that reaches water without touching the plateau.
    for (let attempt = 0; attempt < (r === 0 && riverPaths.length === 0 ? 70 : 30); attempt++) {
      const src = sources[Math.floor(roll() * Math.min(sources.length, 110 + attempt * 55))]
      if (!src) break
      const start = src[1]
      if (river[start] || !tiles[start].h || tiles[start].kind !== 'grass') continue
      const path = traceRiver(P, start, w)
      if (!path || path.length < (r === 0 ? 6 : 9)) continue
      for (const j of [...path, ...riverBranches(P, path, w)]) stampRiver(tiles, river, H, j)
      riverPaths.push(path)
      break
    }
  }
}

// ---------------------------------------------------------------------------------------------------------
// Land labelling and Keep pads.
// ---------------------------------------------------------------------------------------------------------
// 4-connected land components: id per tile plus size and centre of each landmass.
function labelLand(tiles) {
  const compOf = new Int32Array(N * N).fill(-1),
    comps = []
  for (let i = 0; i < N * N; i++) {
    if (compOf[i] >= 0 || !tiles[i].h) continue
    const id = comps.length,
      list = [i]
    compOf[i] = id
    let sx = 0,
      sz = 0
    for (let n = 0; n < list.length; n++) {
      const j = list[n]
      sx += X(j)
      sz += Z(j)
      for (let k = 0; k < 4; k++) {
        const q = k === 0 ? j + 1 : k === 1 ? j - 1 : k === 2 ? j + N : j - N
        if (q < 0 || q >= N * N || compOf[q] >= 0 || !tiles[q].h) continue
        if ((k === 0 && j % N === N - 1) || (k === 1 && j % N === 0)) continue
        compOf[q] = id
        list.push(q)
      }
    }
    comps.push({ id, list, size: list.length, cx: sx / list.length, cz: sz / list.length })
  }
  return { compOf, comps }
}

// Drop one- to four-tile land specks left by noise at the edge of the heightfield, so the map reads as a
// few real landmasses plus the rolled skerries. Returns true when any tile was cleared.
function pruneSpecks(w) {
  const { tiles, H, elev } = w
  const { comps } = labelLand(tiles)
  let changed = false
  for (const c of comps) {
    if (c.size > 4) continue
    for (const i of c.list) {
      const t = tiles[i]
      t.kind = 'water'
      t.h = 0
      t.left = 0
      t.soil = 0
      H[i] = 0
      elev[i] = 0
      changed = true
    }
  }
  return changed
}

// Turn a tile into level grass; dry land keeps its height at FLAT_H and water is filled up to just below it.
function flattenTile(tiles, H, j) {
  if (j < 0) return
  const t = tiles[j]
  if (!t.h) H[j] = 0.3
  t.kind = 'grass'
  t.h = FLAT_H
  t.left = 0
}

// Best level clearing of radius R centred on a tile of component c, or null. With centreOnly the search
// stays near the island centre. A clearing never swallows a river (the stream must stay whole and reach the
// sea) and never needs more than maxReclaim reclaimed water tiles. Candidates score land * landWeight minus
// distance * distWeight, so each rule sets its own trade-off between dry ground and closeness to the centre.
function padSite(c, { R, maxReclaim, landWeight, distWeight, centreOnly }, w) {
  const { tiles, river } = w
  const side = 2 * R + 1
  let best = null,
    bestScore = -1e9
  for (const i of c.list) {
    const x = X(i),
      z = Z(i)
    if (centreOnly && (Math.abs(x - c.cx) > 9.5 || Math.abs(z - c.cz) > 9.5)) continue
    let land = 0,
      hasRiver = false
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const j = index(x + dx, z + dz)
        if (j < 0) continue
        if (river[j]) hasRiver = true
        else if (tiles[j].h > 0) land++
      }
    if (hasRiver || side * side - land > maxReclaim) continue
    const score = land * landWeight - Math.hypot(x - c.cx, z - c.cz) * distWeight
    if (score > bestScore) {
      bestScore = score
      best = [x, z]
    }
  }
  return best
}

// Small islets: open the grassy ring just outside the 5x5 pad so a Keep can always walk out.
function openIsletGround(w, px, pz) {
  const { tiles, river } = w
  for (let dz = -6; dz <= 6; dz++)
    for (let dx = -6; dx <= 6; dx++) {
      if (dx * dx + dz * dz > 30) continue
      const j = index(px + dx, pz + dz)
      if (j < 0) continue
      const t = tiles[j]
      if (t.h > 0 && t.h < 0.4 && !river[j] && !inHome(px + dx, pz + dz)) {
        t.kind = 'grass'
        t.h = FLAT_H
        t.left = 0
      }
    }
}

// Every landmass bigger than SMALL_ISLAND gets a level clearing near its centre: 13x13 on large islands so
// Greyhaven's outposts fit, 5x5 on small islets. Also marks padNear (no trees or rocks near a pad).
// Returns the pad list, or null when an island has no valid site.
function clearKeepPads(w) {
  const { tiles, H, comps, homeId } = w
  const pads = [],
    padNear = new Uint8Array(N * N)
  for (const c of comps) {
    if (c.id === homeId || c.size <= SMALL_ISLAND) continue
    const big = c.size >= BIG_ISLAND,
      R = big ? PAD_BIG_R : PAD_SMALL_R,
      side = 2 * R + 1
    // Main rule: near the centre, a fully dry clearing scores 10 points (landWeight = 10 / side^2) and each
    // tile of distance costs 0.4. Small islets that fail may use any open ground instead: dry land scores 10
    // points per tile, distance costs only 0.05, and up to 10 water tiles may be reclaimed.
    const nearCentre = { R, maxReclaim: big ? side * side : 8, landWeight: 10 / (side * side), distWeight: 0.4, centreOnly: true },
      anywhere = { R: PAD_SMALL_R, maxReclaim: 10, landWeight: 10, distWeight: 0.05, centreOnly: false }
    const best = padSite(c, nearCentre, w) || (!big && padSite(c, anywhere, w))
    if (!best) return null
    const [px, pz] = best
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) flattenTile(tiles, H, index(px + dx, pz + dz))
    if (!big) openIsletGround(w, px, pz)
    pads.push({ x: px, z: pz, big, comp: c.id })
  }
  for (const p of pads)
    for (let dz = -PAD_NEAR_R; dz <= PAD_NEAR_R; dz++)
      for (let dx = -PAD_NEAR_R; dx <= PAD_NEAR_R; dx++) {
        if (dx * dx + dz * dz > PAD_NEAR_R * PAD_NEAR_R) continue
        const j = index(p.x + dx, p.z + dz)
        if (j >= 0) padNear[j] = 1
      }
  w.pads = pads
  w.padNear = padNear
  return pads
}

// ---------------------------------------------------------------------------------------------------------
// Step 6: water adjacency, tree cover, forests, ore, rocks and soil.
// ---------------------------------------------------------------------------------------------------------
// Unusable stone: 2-4 small dark rock patches on every main island, grown on high ground, spread out and kept
// off the home plateau and Keep pads. They are the one land obstacle that has to be cleared with Rock Removal.
function scatterCliffs(w) {
  const { P, tiles, elev, compOf, comps, padNear } = w
  const { rnd, pickInt } = P
  const lists = comps.map(() => [])
  for (let i = 0; i < N * N; i++) if (compOf[i] >= 0 && tiles[i].kind === 'grass' && !tiles[i].left) lists[compOf[i]].push(i)
  for (const c of comps) {
    if (c.size <= SMALL_ISLAND) continue
    const list = lists[c.id],
      placed = []
    for (let k = 0, n = pickInt(2, 4); k < n; k++) {
      const r = rnd(2.1, 3.6),
        density = rnd(0.55, 0.78)
      let spot = null
      for (let pass = 0; pass < 80 && !spot; pass++) {
        const i = list[Math.floor(rnd(0, list.length))],
          x = X(i),
          z = Z(i)
        if (tiles[i].kind !== 'grass' || padNear[i] || nearHome(x, z)) continue
        if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < r + q.r + 3)) continue
        // High ground is preferred; a low spot still gets a patch every few tries.
        if (pass < 40 && rnd(0, 1) > 0.2 + (elev[i] - 0.3) * 2.4) continue
        spot = { x, z, r, i }
      }
      if (!spot) continue
      placed.push(spot)
      for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++)
        for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
          const j = index(spot.x + dx, spot.z + dz)
          if (j < 0 || compOf[j] !== c.id) continue
          const t = tiles[j],
            d = Math.hypot(dx, dz) / r
          if (t.kind !== 'grass' || t.left || padNear[j] || nearHome(X(j), Z(j)) || d > 1) continue
          if (rnd(0, 1) > density + (0.75 - d) * 0.35) continue
          t.kind = 'cliff'
          t.h = CLIFF_H
        }
    }
  }
}

// Per-island tree cover rolled from the seed so each island has its own character.
function rollCover(w) {
  const { P, comps, homeId } = w
  const { rnd } = P
  const coverOf = new Float32Array(comps.length)
  for (const c of comps) {
    if (c.id === homeId) coverOf[c.id] = rnd(0.16, 0.23)
    else if (c.size >= BIG_ISLAND) coverOf[c.id] = rnd(0.16, 0.24)
    else if (c.size > SMALL_ISLAND) coverOf[c.id] = rnd(0.15, 0.22)
    else coverOf[c.id] = rnd(0.12, 0.19)
  }
  return { coverOf }
}

// Stone and iron outcrops: many small stone patches (radius 1.6-2.8, density 0.55-0.8) and 1-3 larger iron
// clusters per settleable island, biased to high ground and coastal edges. Stone is scattered in lots of
// little heaps across the island instead of a few large clusters. Clusters are irregular noise blobs.
//
// Deposits spread out: the clusters are placed one after another on each island (stone first, then
// iron), and every cluster already on an island pushes the next pick away. Clusters of the same
// type keep a wide gap; iron keeps a narrower gap from stone. Iron is placed last, so when two
// clusters still compete for the same ground, stone wins and iron moves. Gaps shrink over four
// passes, so narrow islands still get their rolled count. Each tile belongs to the cluster that
// painted it, so two clusters of the same kind never join back into one big heap.
function scatterOutcrops(w) {
  const { P, tiles, elev, compOf, comps, padNear, homeId } = w
  const { roll, rnd, pickInt, highT } = P
  // Distance to any water: used to bias outcrops toward island edges.
  const dist = new Int16Array(N * N).fill(-1),
    queue = []
  for (let i = 0; i < N * N; i++)
    if (!tiles[i].h) {
      dist[i] = 0
      queue.push(i)
    }
  for (let n = 0; n < queue.length; n++) {
    const j = queue[n],
      x = j % N,
      z = (j - x) / N
    for (let k = 0; k < 4; k++) {
      const q = k === 0 ? (x < N - 1 ? j + 1 : -1) : k === 1 ? (x > 0 ? j - 1 : -1) : k === 2 ? (z < N - 1 ? j + N : -1) : z > 0 ? j - N : -1
      if (q >= 0 && dist[q] < 0) {
        dist[q] = dist[j] + 1
        queue.push(q)
      }
    }
  }
  const lists = comps.map(() => []),
    placed = [],
    own = { rock: new Int32Array(N * N).fill(-1), ore: new Int32Array(N * N).fill(-1) }
  for (let i = 0; i < N * N; i++) if (tiles[i].h && compOf[i] >= 0) lists[compOf[i]].push(i)
  for (const c of comps) {
    if (c.size <= SMALL_ISLAND) continue
    const big = c.size >= BIG_ISLAND,
      crad = Math.sqrt(c.size / Math.PI),
      maxR = Math.min(5, Math.max(2.8, crad * 0.3)),
      // Four similar main islands share the outcrops: stone 300-600 and iron 150-350 tiles per map. Stone
      // comes in many small scattered patches so boulders dot the whole island; iron stays in fewer veins.
      stoneN = big ? pickInt(17, 21) : pickInt(10, 12),
      oreN = big ? pickInt(3, 5) : pickInt(2, 4),
      gap = crad * 0.34
    placed.length = 0
    const same = (kind) => placed.filter((q) => q.kind === kind),
      isOpen = (i) => {
        const x = X(i),
          z = Z(i)
        return tiles[i].kind === 'grass' && !inHome(x, z) && !nearHome(x, z) && !padNear[i] && !onHomeLakeShore(P, x, z)
      },
      // Is (x,z) far enough from every placed cluster? Same kind needs the full gap, other kind a
      // narrower one; neither may touch. f scales the gap (1 full, 0.5 for a tight fit, 0 off).
      clear = (x, z, kind, rad, f) => {
        const i = index(x, z)
        if (i < 0 || compOf[i] !== c.id || !isOpen(i)) return false
        for (const q of placed) {
          const d = Math.hypot(q.x - x, q.z - z)
          if (d < rad + q.rad + 1.5) return false
          if (f > 0 && d < gap * f * (q.kind === kind ? 1 : 0.55) + rad + q.rad) return false
        }
        return true
      },
      // Open ground of this island, sampled for cluster centres instead of scanning every tile.
      open = lists[c.id].filter(isOpen),
      cands = Math.min(open.length, 420)
    for (const [kind, count, rmin, rmax] of [
      ['rock', stoneN, 1.6, Math.min(2.6, maxR)],
      ['ore', oreN, 2.4, Math.min(4, maxR)],
    ]) {
      for (let k = 0; k < count; k++) {
        const rad = rnd(rmin, Math.max(rmin, rmax)),
          density = kind === 'rock' ? rnd(0.55, 0.75) : rnd(0.6, 0.88)
        // Weighted pick of a cluster centre: high ground and coastal edges win, with some luck.
        // Earlier clusters add a crowd penalty around their spot.
        let cx = -1,
          cz = -1
        for (let pass = 0; pass < 4 && cx < 0; pass++) {
          const f = [1, 0.75, 0.5, 0][pass]
          let best = -1e9
          for (let s = 0; s < cands; s++) {
            const i = open[Math.floor(roll() * open.length)],
              x = X(i),
              z = Z(i)
            let crowd = 0,
              clash = false
            for (const q of placed) {
              const d = Math.hypot(q.x - x, q.z - z) + 1e-6,
                need = gap * f * (q.kind === kind ? 1 : 0.55) + rad + q.rad
              if (pass < 3 && q.kind === kind && d < need) {
                clash = true
                break
              }
              if (f === 0 && d < rad + q.rad + 1.5) {
                clash = true
                break
              }
              if (d < need * 2) crowd += (1 - (d - need) / need) * (q.kind === kind ? 1.3 : 0.6)
            }
            if (clash) continue
            const high = clamp((elev[i] - highT * 0.55) * 3, 0, 1),
              edge = clamp(1 - dist[i] / 5, 0, 1),
              score = high * 0.45 + edge * 0.25 + roll() * 0.75 - crowd
            if (score > best) {
              best = score
              cx = x
              cz = z
            }
          }
        }
        if (cx < 0) {
          // The four passes found no spot. Take the open tile of this island furthest from the placed
          // clusters of this kind, so the rolled count is kept while there is room.
          let fx = -1,
            fz = -1,
            fd = -1
          for (const i of lists[c.id]) {
            const x = X(i),
              z = Z(i)
            if (!isOpen(i)) continue
            if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < rad + q.rad + 1.5)) continue
            let dmin = 1e9
            for (const q of same(kind)) dmin = Math.min(dmin, Math.hypot(q.x - x, q.z - z) - q.rad - rad)
            if (dmin > fd) {
              fd = dmin
              fx = x
              fz = z
            }
          }
          if (fx < 0) continue
          cx = fx
          cz = fz
        }
        // An earlier pick can sit too close when the gap shrank: slide the centre to the nearest tile
        // that keeps the gap, so the two deposits stay apart.
        if (!clear(cx, cz, kind, rad, 0.5)) {
          const ox = cx,
            oz = cz
          cx = -1
          // First try around the old centre; if the island is crowded, search the whole island for
          // the nearest tile that keeps the gap, so the cluster is not dropped.
          for (let ring = 1; ring <= 24 && cx < 0; ring += 1)
            for (let a = 0; a < 32 && cx < 0; a++) {
              const ang = (a / 32) * Math.PI * 2,
                x = Math.round(ox + Math.cos(ang) * ring),
                z = Math.round(oz + Math.sin(ang) * ring),
                i = index(x, z)
              if (clear(x, z, kind, rad, 0.5)) {
                cx = x
                cz = z
              }
            }
          if (cx < 0) {
            let bd = 1e9
            for (const i of lists[c.id]) {
              const x = X(i),
                z = Z(i)
              if (!clear(x, z, kind, rad, 0.5)) continue
              const d = Math.hypot(x - ox, z - oz)
              if (d < bd) {
                bd = d
                cx = x
                cz = z
              }
            }
          }
        }
        // A pick that still touches an earlier cluster of its kind would merge with it into one heap.
        // Try any open tile on the island first; drop the cluster only if the island has no room.
        if (same(kind).some((q) => Math.hypot(q.x - cx, q.z - cz) < q.rad + rad + 1)) {
          // Last try: any open tile on the island that keeps the full gap and does not touch.
          let fx = -1,
            fz = -1,
            fd = 1e9
          for (const i of lists[c.id]) {
            const x = X(i),
              z = Z(i)
            if (!isOpen(i)) continue
            if (same(kind).some((q) => Math.hypot(q.x - x, q.z - z) < gap * 0.5 + q.rad + rad)) continue
            if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < q.rad + rad + 1.5)) continue
            const d = Math.hypot(x - cx, z - cz)
            if (d < fd) {
              fd = d
              fx = x
              fz = z
            }
          }
          if (fx < 0) continue
          cx = fx
          cz = fz
          if (same(kind).some((q) => Math.hypot(q.x - cx, q.z - cz) < q.rad + rad + 1)) continue
        }

        const me = { kind, x: cx, z: cz, rad }
        placed.push(me)
        const R = Math.ceil(rad + 1)
        for (let dz = -R; dz <= R; dz++)
          for (let dx = -R; dx <= R; dx++) {
            const x = cx + dx,
              z = cz + dz,
              j = index(x, z)
            if (j < 0 || compOf[j] !== c.id || !tiles[j].h) continue
            const t = tiles[j]
            if (t.kind !== 'grass' || inHome(x, z) || nearHome(x, z) || padNear[j] || onHomeLakeShore(P, x, z)) continue
            const d = Math.hypot(dx, dz),
              jitter = (hash2(x, z, 401 + (kind === 'ore' ? 17 : 0)) - 0.5) * 0.5
            if (d / rad + jitter > 1) continue
            if (own[kind][j] >= 0) continue
            // Never rebuild a heap: a tile that touches another cluster of its kind is left as grass.
            let touch = false
            for (let az = -1; az <= 1 && !touch; az++)
              for (let ax = -1; ax <= 1 && !touch; ax++) {
                const q = index(x + ax, z + az)
                if (q >= 0 && own[kind][q] >= 0 && own[kind][q] !== placed.length) touch = true
              }
            if (touch) continue
            if (hash2(x, z, 733 + (kind === 'ore' ? 29 : 0)) < density * (1 - 0.2 * (d / rad))) {
              t.kind = kind
              t.left = 240
              own[kind][j] = placed.length
            }
          }
      }
    }
  }
}

// Distance (in tiles) from every tile to the nearest water tile (0 on water), by BFS.
function waterDistOf(tiles) {
  const dist = new Int16Array(N * N).fill(-1),
    q = []
  for (let i = 0; i < N * N; i++)
    if (!tiles[i].h) {
      dist[i] = 0
      q.push(i)
    }
  for (let n = 0; n < q.length; n++) {
    const j = q[n],
      x = j % N,
      z = (j - x) / N,
      d = dist[j] + 1
    for (let k = 0; k < 4; k++) {
      const r = k === 0 ? (x < N - 1 ? j + 1 : -1) : k === 1 ? (x > 0 ? j - 1 : -1) : k === 2 ? (z < N - 1 ? j + N : -1) : z > 0 ? j - N : -1
      if (r >= 0 && dist[r] < 0) {
        dist[r] = d
        q.push(r)
      }
    }
  }
  return dist
}

// Moisture and forest cover. Moisture is a low-frequency field warped for blobby patches, pushed up near
// water (fertile ground follows the shore) and rolled fresh for every seed. Each island's best forest score
// tiles (low-frequency forest districts + clumps + moisture) become trees, up to its rolled cover share.
function scatterFlora(w, { coverOf }, waterDist) {
  const { P, tiles, compOf, comps, woods, padNear } = w
  const { fbmMoist, fbmForest, fbmClump, nWarpA, nWarpB, moistWarp, waterReach, waterBoost } = P
  const moist = new Float32Array(N * N),
    score = new Float32Array(N * N),
    byComp = comps.map(() => []),
    eligible = new Uint8Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (!t.h) continue
      const wx = moistWarp * nWarpA(x * 0.05 + 11.3, z * 0.05 - 7.1),
        wz = moistWarp * nWarpB(x * 0.05 - 23.9, z * 0.05 + 41.7),
        wet = waterDist[i] >= waterReach ? 0 : 1 - waterDist[i] / waterReach,
        m = fbmMoist(x + wx, z + wz) + waterBoost * wet * wet
      moist[i] = m
      if (t.kind !== 'grass' || inHome(x, z) || padNear[i] || onHomeLakeShore(P, x, z)) continue
      if (compOf[i] < 0) continue
      // Forest districts and clumps dominate; only a small per-tile jitter keeps edges from being straight.
      score[i] = fbmForest(x, z) * 0.62 + fbmClump(x, z) * 0.26 + m * 0.3 + (hash2(x, z, 777) - 0.5) * 0.04
      byComp[compOf[i]].push(i)
      eligible[i] = 1
    }
  const mask = new Uint8Array(N * N)
  for (const c of comps) {
    const list = byComp[c.id]
    if (!list.length) continue
    list.sort((a, b) => score[b] - score[a] || a - b)
    const share = clamp(coverOf[c.id] * (woods ?? 1), 0, 0.95),
      k = Math.min(list.length, Math.round(share * c.size))
    for (let n = 0; n < k; n++) mask[list[n]] = 1
  }
  // Majority pass: forests read as regions with cleaner edges. Lone trees (<= 2 tree neighbours) fall back to
  // grass and holes (>= 6 tree neighbours) fill in, twice. Only eligible open grass can turn into trees.
  const around = (m, i) => {
    const x = X(i),
      z = Z(i)
    let n = 0
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue
        const xx = x + dx,
          zz = z + dz
        if (xx >= 0 && zz >= 0 && xx < N && zz < N && m[xx + N * zz]) n++
      }
    return n
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = mask.slice()
    for (let i = 0; i < N * N; i++) {
      if (!mask[i] && !eligible[i]) continue
      const n = around(mask, i)
      if (mask[i] && n <= 2) next[i] = 0
      else if (!mask[i] && n >= 6) next[i] = 1
    }
    mask.set(next)
  }
  for (let i = 0; i < N * N; i++)
    if (mask[i]) {
      const t = tiles[i]
      t.kind = 'tree'
      t.left = 12
    }
  return moist
}

// Keep the home island walkable: after forests and outcrops are placed, clear the shortest path through
// trees, rocks or cliffs to any open ground cut off from the plateau. This keeps every home building site
// reachable on foot without flattening the island or thinning its woods beyond the few path tiles.
function openHomeWalkways(w) {
  const { tiles, compOf, homeId } = w
  if (homeId < 0) return
  const openTile = (t) => t.kind === 'grass',
    blockedTile = (t) => t.h > 0 && !openTile(t),
    start = index(HOME.cx | 0, HOME.cz | 0),
    seen = new Uint8Array(N * N),
    prev = new Int32Array(N * N),
    q = new Int32Array(N * N),
    bq = new Int32Array(N * N),
    around = (j, k) => {
      const x = j % N,
        z = (j - x) / N
      return k === 0 ? (x < N - 1 ? j + 1 : -1) : k === 1 ? (x > 0 ? j - 1 : -1) : k === 2 ? (z < N - 1 ? j + N : -1) : z > 0 ? j - N : -1
    }
  for (let round = 0; round < 80; round++) {
    seen.fill(0)
    prev.fill(-2)
    let tail = 0
    q[tail++] = start
    seen[start] = 1
    for (let head = 0; head < tail; head++) {
      const j = q[head]
      for (let k = 0; k < 4; k++) {
        const r = around(j, k)
        if (r < 0 || seen[r] || compOf[r] !== homeId || !openTile(tiles[r])) continue
        seen[r] = 1
        q[tail++] = r
      }
    }
    // Every blocked tile beside the reachable open ground is a root for the search through blocked tiles.
    let btail = 0
    for (let n = 0; n < tail; n++) {
      const j = q[n]
      for (let k = 0; k < 4; k++) {
        const r = around(j, k)
        if (r < 0 || seen[r] || compOf[r] !== homeId || prev[r] !== -2 || !blockedTile(tiles[r])) continue
        prev[r] = -1
        bq[btail++] = r
      }
    }
    let hit = -1
    for (let n = 0; n < btail && hit < 0; n++) {
      const j = bq[n]
      for (let k = 0; k < 4 && hit < 0; k++) {
        const r = around(j, k)
        if (r < 0 || compOf[r] !== homeId) continue
        if (openTile(tiles[r])) {
          if (!seen[r]) hit = j
        } else if (blockedTile(tiles[r]) && prev[r] === -2) {
          prev[r] = j
          bq[btail++] = r
        }
      }
    }
    if (hit < 0) return
    for (let j = hit; j >= 0; j = prev[j]) {
      const t = tiles[j]
      if (t.h > 0 && !openTile(t)) {
        t.kind = 'grass'
        t.h = FLAT_H
        t.left = 0
      }
    }
  }
}

// Starter deposits around each pad: 2 stone, 1 iron, 6 trees, on the nearest open ground just outside the
// flattened clearing (outside the 5x5 small pad or the 13x13 big pad).
function placeStarterDeposits(w) {
  const { tiles, pads } = w
  for (const p of pads) {
    const open = []
    for (let dz = -11; dz <= 11; dz++)
      for (let dx = -11; dx <= 11; dx++) {
        const j = index(p.x + dx, p.z + dz)
        const d = Math.hypot(dx, dz)
        if (j < 0 || Math.max(Math.abs(dx), Math.abs(dz)) <= (p.big ? PAD_BIG_R : PAD_SMALL_R) || d > 10.6) continue
        const t = tiles[j]
        if (t.kind === 'grass' && t.h < 0.45 && !t.left && !inHome(p.x + dx, p.z + dz))
          open.push([d, j])
      }
    open.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    let n = 0
    for (const [kind, count] of [['rock', 2], ['ore', 1], ['tree', 6]])
      for (let k = 0; k < count; k++) {
        const slot = open[n++]
        if (!slot) break
        const t = tiles[slot[1]]
        t.kind = kind
        t.left = kind === 'tree' ? 12 : 240
      }
  }
}

// Fixed wood, stone and ore beside the established hamlet. Returns false if a mark sits on water.
function applyHomeMarks(tiles) {
  for (const [dx, dz, kind] of HOME_MARKS) {
    const t = tiles[index(HOME_TILE.x + dx, HOME_TILE.z + dz)]
    if (!t || !t.h) return false
    t.kind = kind
    t.left = kind === 'tree' ? 12 : 240
  }
  return true
}

// Every resource tile holds its full stock: 12 wood per tree, 240 stone or ore.
function fillResourceLeft(tiles) {
  for (const t of tiles) if (!t.left) t.left = t.kind === 'tree' ? 12 : t.kind === 'rock' || t.kind === 'ore' ? 240 : 0
}

// Soil quality from the moisture field. Every island rolls its own share of very fertile and ordinary fertile
// ground (lush islands are mostly very fertile, drier ones more ordinary fertile ground), so each map mixes
// lush and lean islands while the patches follow the same blobby, low-frequency moisture field. New maps have
// no muddy brown barren tiles: every land tile is fertile (green) or very fertile (dark green). The barren
// (soil 0) rules remain for older saves.
function paintSoil(w, moist) {
  const { P, tiles, compOf, comps } = w
  const { rnd } = P
  const lists = comps.map(() => [])
  for (let i = 0; i < N * N; i++) {
    if (!tiles[i].h) continue
    if (compOf[i] >= 0) lists[compOf[i]].push(i)
    else tiles[i].soil = 1 // pad tiles reclaimed from water are level fertile ground
  }
  for (const c of comps) {
    const list = lists[c.id]
    if (!list.length) continue
    const lush = rnd(-1, 1),
      vShare = clamp(0.36 + 0.06 * lush + rnd(-0.02, 0.02), 0.29, 0.43),
      order = list.slice().sort((a, b) => moist[a] - moist[b] || a - b),
      veryStart = order.length - Math.floor(order.length * vShare)
    for (let n = 0; n < order.length; n++) tiles[order[n]].soil = n >= veryStart ? 2 : 1
  }
}

// ---------------------------------------------------------------------------------------------------------
// Step 7: shoals. Coastal shallows, inland lakes and rivers all hold fish.
// ---------------------------------------------------------------------------------------------------------
// Inland lakes: water bodies not joined to the open sea and not part of a river.
function findLakes(w) {
  const { tiles, river } = w
  const waterSeen = new Uint8Array(N * N),
    lakes = []
  for (let i = 0; i < N * N; i++) {
    if (waterSeen[i] || tiles[i].h) continue
    const q = [i],
      body = []
    waterSeen[i] = 1
    let sea = false,
      touchesRiver = false
    for (let n = 0; n < q.length; n++) {
      const j = q[n]
      body.push(j)
      const x = X(j),
        z = Z(j)
      if (x === 0 || z === 0 || x === N - 1 || z === N - 1) sea = true
      if (river[j]) touchesRiver = true
      if (x < N - 1 && !waterSeen[j + 1] && !tiles[j + 1].h) (waterSeen[j + 1] = 1), q.push(j + 1)
      if (x > 0 && !waterSeen[j - 1] && !tiles[j - 1].h) (waterSeen[j - 1] = 1), q.push(j - 1)
      if (z < N - 1 && !waterSeen[j + N] && !tiles[j + N].h) (waterSeen[j + N] = 1), q.push(j + N)
      if (z > 0 && !waterSeen[j - N] && !tiles[j - N].h) (waterSeen[j - N] = 1), q.push(j - N)
    }
    if (!sea && !touchesRiver && body.length >= 2) lakes.push(body)
  }
  return lakes
}

function stockWaters(w, lakes) {
  const { P, tiles, river, comps, compOf, homeId, riverPaths } = w
  const { roll, rnd } = P
  // Lake fish: most of each lake, at least one shoal per lake.
  for (const lake of lakes) {
    const share = rnd(0.3, 0.55)
    let fish = false
    for (const j of lake)
      if (roll() < share) {
        tiles[j].kind = 'shoal'
        tiles[j].left = 30 + Math.floor(roll() * 35)
        fish = true
      }
    if (!fish) {
      const j = lake[Math.floor(roll() * lake.length)]
      tiles[j].kind = 'shoal'
      tiles[j].left = 30 + Math.floor(roll() * 30)
    }
  }
  // River fish: the odd shoal along each stream, at least one per river.
  for (const path of riverPaths) {
    const share = rnd(0.12, 0.24)
    let fish = false
    for (const j of path)
      if (tiles[j].kind === 'water' && roll() < share) {
        tiles[j].kind = 'shoal'
        tiles[j].left = 20 + Math.floor(roll() * 26)
        fish = true
      }
    if (!fish) {
      const j = path[Math.floor(path.length * rnd(0.35, 0.65))]
      if (tiles[j].kind === 'water') {
        tiles[j].kind = 'shoal'
        tiles[j].left = 24 + Math.floor(roll() * 20)
      }
    }
  }
  // Coastal shoals: shallows beside every shore, with a different share of fish for each island.
  const shoalChance = new Float32Array(comps.length)
  for (const c of comps)
    shoalChance[c.id] = c.id === homeId ? rnd(0.22, 0.38) : c.size >= BIG_ISLAND ? rnd(0.12, 0.32) : rnd(0.1, 0.3)
  const isShoal = new Uint8Array(N * N)
  for (let i = 0; i < N * N; i++) if (tiles[i].kind === 'shoal') isShoal[i] = 1
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (t.h || t.kind !== 'water' || river[i]) continue
      const bank =
        (x < N - 1 && tiles[i + 1].h && i + 1) || (x > 0 && tiles[i - 1].h && i - 1) || (z < N - 1 && tiles[i + N].h && i + N) || (z > 0 && tiles[i - N].h && i - N)
      if (!bank || roll() >= shoalChance[compOf[bank]]) continue
      t.kind = 'shoal'
      t.left = SHOAL_MAX - Math.floor(roll() * 25)
      isShoal[i] = 1
    }
  // A thinner ring of shoals just beyond the first, so schools spread a little into deeper water.
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (t.h || t.kind !== 'water' || river[i]) continue
      const near = (x < N - 1 && isShoal[i + 1]) || (x > 0 && isShoal[i - 1]) || (z < N - 1 && isShoal[i + N]) || (z > 0 && isShoal[i - N])
      if (near && roll() < 0.14) {
        t.kind = 'shoal'
        t.left = SHOAL_MAX - Math.floor(roll() * 30)
      }
    }
}

// ---------------------------------------------------------------------------------------------------------
// Step 8: final land components, trees on tiny skerries, and validation of every gameplay invariant.
// ---------------------------------------------------------------------------------------------------------
// Open cliff tiles that touch the cleared ground, so the Keep can reach the rest of its island.
function openCliffRing(c, tiles, walk) {
  const open = new Uint8Array(N * N)
  for (const j of walk) open[j] = 1
  let changed = false
  for (const i of c.list) {
    const t = tiles[i]
    if (t.kind !== 'cliff' || inHome(X(i), Z(i))) continue
    const x = X(i),
      z = Z(i)
    if (!((x < N - 1 && open[i + 1]) || (x > 0 && open[i - 1]) || (z < N - 1 && open[i + N]) || (z > 0 && open[i - N]))) continue
    t.kind = 'grass'
    t.h = FLAT_H
    t.left = 0
    changed = true
  }
  return changed
}

// A Keep clearing: a 3x3 block of level grass, then cliff bands are opened until the clearing reaches the
// rest of the island. Large islands must open up almost completely; small islets need a clearing and shore.
function checkKeepClearing(c, p, tiles, compOf) {
  if (!p || (c.size >= BIG_ISLAND && !p.big)) return false
  for (let dz = -1; dz <= 1; dz++)
    for (let dx = -1; dx <= 1; dx++) {
      const j = index(p.x + dx, p.z + dz)
      if (j < 0) return false
      const t = tiles[j]
      if (t.h !== FLAT_H || t.kind !== 'grass' || t.left) return false
    }
  const reachTiles = () => {
    const start = index(p.x, p.z),
      seen = new Uint8Array(N * N),
      q = [start]
    seen[start] = 1
    for (let n = 0; n < q.length; n++) {
      const j = q[n],
        x = X(j),
        z = Z(j)
      for (let k = 0; k < 4; k++) {
        const r = k === 0 ? (x < N - 1 ? j + 1 : -1) : k === 1 ? (x > 0 ? j - 1 : -1) : k === 2 ? (z < N - 1 ? j + N : -1) : z > 0 ? j - N : -1
        if (r < 0 || seen[r] || compOf[r] !== c.id) continue
        const t = tiles[r]
        if (t.kind !== 'grass') continue
        seen[r] = 1
        q.push(r)
      }
    }
    return q
  }
  let walk = reachTiles()
  for (let pass = 0; pass < 6 && walk.length < KEEP_OPEN_TARGET; pass++) {
    if (!openCliffRing(c, tiles, walk)) break
    walk = reachTiles()
  }
  return walk.length >= (c.size >= BIG_ISLAND ? KEEP_WALK_BIG : KEEP_WALK_SMALL)
}

// Count level buildable tiles on the home plateau (an oval around the hamlet centre at (32, 32)).
function countHomeFlat(tiles) {
  let flat = 0
  for (let dz = -10; dz <= 10; dz++)
    for (let dx = -10; dx <= 10; dx++) {
      if ((dx * dx) / 110 + (dz * dz) / 80 > 1) continue
      const i = index(HOME_TILE.x + 1 + dx, HOME_TILE.z + 1 + dz)
      if (i < 0) continue
      const t = tiles[i]
      if (t.h === FLAT_H && t.kind === 'grass' && !t.left) flat++
    }
  return flat
}

// Trees on tiny skerries (landmasses small enough to hold no Keep).
function plantSkerryTrees(w) {
  const { P, tiles, homeId } = w
  const { roll } = P
  for (const c of w.comps) {
    if (c.size > SMALL_ISLAND || c.id === homeId) continue
    for (const i of c.list) {
      const t = tiles[i]
      if (t.kind === 'grass' && Math.hypot(X(i) - c.cx, Z(i) - c.cz) < Math.sqrt(c.size / Math.PI) * 0.55 && roll() < 0.55) {
        t.kind = 'tree'
        t.left = 12
      }
    }
  }
}

// --- Composition metrics (the same rules the tests assert) ----------------------------------------------
// PCA of a land component: elongation = sqrt(long / short second moment) and its long axis.
function compPca(c) {
  let sxx = 0,
    szz = 0,
    sxz = 0
  for (const i of c.list) {
    const dx = X(i) - c.cx,
      dz = Z(i) - c.cz
    sxx += dx * dx
    szz += dz * dz
    sxz += dx * dz
  }
  const n = c.size
  sxx /= n
  szz /= n
  sxz /= n
  const tr = sxx + szz,
    det = sxx * szz - sxz * sxz,
    disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det)),
    l1 = tr / 2 + disc,
    l2 = Math.max(1e-9, tr / 2 - disc),
    ang = 0.5 * Math.atan2(2 * sxz, sxx - szz)
  return { ang, ux: Math.cos(ang), uz: Math.sin(ang), elong: Math.sqrt(l1 / l2) }
}
// Convex hull of [x, z] tile centres, counter-clockwise (monotone chain).
function hullOf(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    lower = []
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop()
    lower.push(p)
  }
  const upper = []
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop()
    upper.push(p)
  }
  lower.pop()
  upper.pop()
  return lower.concat(upper)
}
// Water connected to the open sea (4-way flood from the map border); inland lakes are excluded.
function seaMaskOf(tiles) {
  const sea = new Uint8Array(N * N),
    q = []
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      if (x !== 0 && z !== 0 && x !== N - 1 && z !== N - 1) continue
      const i = x + N * z
      if (!tiles[i].h && !sea[i]) (sea[i] = 1), q.push(i)
    }
  for (let k = 0; k < q.length; k++) {
    const j = q[k],
      x = X(j),
      z = Z(j)
    for (const r of [x < N - 1 ? j + 1 : -1, x > 0 ? j - 1 : -1, z < N - 1 ? j + N : -1, z > 0 ? j - N : -1])
      if (r >= 0 && !sea[r] && !tiles[r].h) (sea[r] = 1), q.push(r)
  }
  return sea
}
// Deep bay metric: sea water inside the island's convex hull (water the hull bridges over). Penetration is the
// distance from the water tile to the hull edge; depth = max penetration / island width W (across the short
// axis). A deep bay reaches >= 0.35 W toward the centre. `deep` counts connected hull-water regions >= 0.35 W.
function bayMetrics(tiles, c, sea, minRatio = 0.35) {
  const pa = compPca(c)
  let minV = 1e9,
    maxV = -1e9
  for (const i of c.list) {
    const v = (X(i) - c.cx) * -pa.uz + (Z(i) - c.cz) * pa.ux
    if (v < minV) minV = v
    if (v > maxV) maxV = v
  }
  const W = Math.max(1, maxV - minV),
    hull = hullOf(c.list.map((i) => [X(i), Z(i)])),
    H = hull.length
  let hx0 = 1e9,
    hx1 = -1e9,
    hz0 = 1e9,
    hz1 = -1e9
  for (const [x, z] of hull) {
    hx0 = Math.min(hx0, x)
    hx1 = Math.max(hx1, x)
    hz0 = Math.min(hz0, z)
    hz1 = Math.max(hz1, z)
  }
  const insideDist = (x, z) => {
    let best = 1e9
    for (let k = 0; k < H; k++) {
      const ax = hull[k][0],
        az = hull[k][1],
        bx = hull[(k + 1) % H][0],
        bz = hull[(k + 1) % H][1],
        ex = bx - ax,
        ez = bz - az,
        px = x - ax,
        pz = z - az
      if (ex * pz - ez * px < -0.01) return 0
      const len2 = ex * ex + ez * ez || 1,
        t = Math.max(0, Math.min(1, (px * ex + pz * ez) / len2)),
        dx = x - (ax + ex * t),
        dz = z - (az + ez * t),
        d = Math.sqrt(dx * dx + dz * dz)
      if (d < best) best = d
    }
    return best
  }
  const depth = new Float32Array(N * N)
  let maxRatio = 0
  for (let z = Math.max(0, Math.floor(hz0)); z <= Math.min(N - 1, Math.ceil(hz1)); z++)
    for (let x = Math.max(0, Math.floor(hx0)); x <= Math.min(N - 1, Math.ceil(hx1)); x++) {
      const i = x + N * z
      if (tiles[i].h || !sea[i]) continue
      const d = insideDist(x, z)
      if (d > 1.5) depth[i] = d
      if (d / W > maxRatio) maxRatio = d / W
    }
  const seen = new Uint8Array(N * N)
  let deep = 0
  for (let i = 0; i < N * N; i++) {
    if (seen[i] || depth[i] <= 0) continue
    const q = [i]
    seen[i] = 1
    let best = 0
    for (let n = 0; n < q.length; n++) {
      const j = q[n]
      if (depth[j] > best) best = depth[j]
      const x = X(j),
        z = Z(j)
      for (const k of [x < N - 1 ? j + 1 : -1, x > 0 ? j - 1 : -1, z < N - 1 ? j + N : -1, z > 0 ? j - N : -1])
        if (k >= 0 && !seen[k] && depth[k] > 0) (seen[k] = 1), q.push(k)
    }
    if (best / W >= minRatio) deep++
  }
  return { depth: maxRatio, deep }
}
// Narrowest water channel (in tiles) between two land components: 8-way BFS over water from a's coast tiles.
function compGap(tiles, a, b) {
  const owner = new Int8Array(N * N).fill(-1),
    dist = new Int16Array(N * N).fill(-1),
    q = []
  for (const i of a.list) owner[i] = 0
  for (const i of b.list) owner[i] = 1
  for (const i of a.list) {
    const x = X(i),
      z = Z(i)
    let coast = false
    for (let dz = -1; dz <= 1 && !coast; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx,
          zz = z + dz
        if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue
        if (!tiles[xx + N * zz].h) coast = true
      }
    if (coast) (dist[i] = 0), q.push(i)
  }
  let best = 1e9
  for (let k = 0; k < q.length; k++) {
    const j = q[k],
      d = dist[j]
    if (d >= best) continue
    const x = X(j),
      z = Z(j)
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue
        const xx = x + dx,
          zz = z + dz
        if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue
        const r = xx + N * zz
        if (owner[r] === 1) {
          if (d < best) best = d
          if (best === 0) return 0
          continue
        }
        if (tiles[r].h || dist[r] >= 0) continue
        dist[r] = d + 1
        q.push(r)
      }
  }
  return best
}

// The land component that surrounds a lake body (-1 for a stray water tile).
function lakeOwner(final, body, tiles) {
  for (const i of body)
    for (const j of neighbors(i)) if (tiles[j]?.h && final.compOf[j] >= 0) return final.compOf[j]
  return -1
}

// Tag every water tile with its class: fresh (rivers and lakes), salt (coastal sea) or deep (open sea).
// Distance to land uses a two-pass chamfer pass, so a channel up to 2 * DEEP_WATER tiles wide can still be bridged.
function markWaterClasses(w, lakes) {
  const { tiles, river } = w
  const total = N * N
  const fresh = new Uint8Array(total)
  if (river) for (let i = 0; i < total; i++) if (river[i] && !tiles[i].h) fresh[i] = 1
  for (const body of lakes) for (const j of body) if (!tiles[j].h) fresh[j] = 1
  const dist = new Float32Array(total)
  const INF = 1e6,
    DIAG = Math.SQRT2
  for (let i = 0; i < total; i++) dist[i] = tiles[i].h ? 0 : INF
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      let d = dist[i]
      if (d === 0) continue
      if (x > 0) d = Math.min(d, dist[i - 1] + 1)
      if (z > 0) d = Math.min(d, dist[i - N] + 1)
      if (x > 0 && z > 0) d = Math.min(d, dist[i - N - 1] + DIAG)
      if (x < N - 1 && z > 0) d = Math.min(d, dist[i - N + 1] + DIAG)
      dist[i] = d
    }
  for (let z = N - 1; z >= 0; z--)
    for (let x = N - 1; x >= 0; x--) {
      const i = x + N * z
      let d = dist[i]
      if (d === 0) continue
      if (x < N - 1) d = Math.min(d, dist[i + 1] + 1)
      if (z < N - 1) d = Math.min(d, dist[i + N] + 1)
      if (x < N - 1 && z < N - 1) d = Math.min(d, dist[i + N + 1] + DIAG)
      if (x > 0 && z < N - 1) d = Math.min(d, dist[i + N - 1] + DIAG)
      dist[i] = d
    }
  for (let i = 0; i < total; i++) {
    const t = tiles[i]
    if (t.h) continue
    t.water = fresh[i] ? WATER_FRESH : dist[i] > DEEP_WATER ? WATER_DEEP : WATER_SALT
  }
}

// Validate every gameplay invariant and the mapgen v5 composition targets, then build the save-ready state.
// Returns null when the map must be re-rolled. The river paths and lake bodies are returned beside the state
// for tests only; they are not part of the game state.
function finishWorld(w, lakes) {
  const { tiles, pads, s, P } = w
  plantSkerryTrees(w)
  // Cleanup: drop stray landmasses larger than a skerry (noise can cut a headland loose). The four biggest
  // landmasses and the home island are always kept, beside up to three tiny skerries; every other piece
  // becomes open water, so every map reads as one dominant island, three secondary islands and a few islets.
  let final = null
  for (let pass = 0; pass < 3 && !final; pass++) {
    const lab = labelLand(tiles),
      homeC = lab.comps[lab.compOf[index(P.home.x, P.home.z)]],
      keep = new Set(lab.comps.slice().sort((a, b) => b.size - a.size).slice(0, MAIN_ISLANDS).map((c) => c.id))
    if (homeC) keep.add(homeC.id)
    const strays = lab.comps.filter((c) => !keep.has(c.id) && c.size <= 25).sort((a, b) => b.size - a.size)
    let dropped = false
    for (const c of lab.comps) {
      if (keep.has(c.id)) continue
      if (c.size <= 25 && strays.indexOf(c) < 3) continue // up to three tiny skerries stay
      for (const i of c.list) {
        const t = tiles[i]
        t.kind = 'water'
        t.h = 0
        t.left = 0
        t.soil = 0
        w.H[i] = 0
        w.elev[i] = 0
      }
      dropped = true
    }
    if (!dropped) final = lab
  }
  if (!final) final = labelLand(tiles)
  const homeComp = final.comps[final.compOf[index(P.home.x, P.home.z)]]
  if (!homeComp || homeComp.size < HOME_MIN_SIZE) return null
  if (countHomeFlat(tiles) < HOME_MIN_FLAT) return null
  const padded = new Map()
  for (const p of pads) {
    const cid = final.compOf[index(p.x, p.z)]
    if (cid >= 0 && !padded.has(cid)) padded.set(cid, p)
  }
  // Four main islands (all larger than SMALL_ISLAND); every other landmass is a tiny skerry.
  const islands = final.comps.filter((c) => c.size > SMALL_ISLAND).sort((a, b) => b.size - a.size)
  if (islands.length !== MAIN_ISLANDS) return null
  if (final.comps.length - islands.length > 3) return null
  for (const c of islands) {
    // Every main island can host the island picker and Greyhaven (r >= 18) ...
    if (c.size < BIG_ISLAND) return null
    // ... and every island except the home one has a level Keep clearing with open ground around it.
    if (c.id !== homeComp.id && !checkKeepClearing(c, padded.get(c.id), tiles, final.compOf)) return null
  }
  // No island is cut off by the map border: the whole coast of every landmass sits inside the map.
  for (const c of final.comps)
    for (const i of c.list) {
      const x = X(i),
        z = Z(i)
      if (x < EDGE_KEEP || z < EDGE_KEEP || x > N - 1 - EDGE_KEEP || z > N - 1 - EDGE_KEEP) return null
    }
  let land = 0,
    trees = 0,
    rock = 0,
    ore = 0,
    cliff = 0,
    openFertile = 0,
    openVery = 0,
    barren = 0
  for (let i = 0; i < N * N; i++) {
    const t = tiles[i]
    if (t.h) {
      land++
      if (t.soil === 0) barren++
      else if (t.kind === 'grass') {
        openFertile++
        if (t.soil === 2) openVery++
      }
    }
    if (t.kind === 'tree') trees++
    else if (t.kind === 'rock') rock++
    else if (t.kind === 'ore') ore++
    else if (t.kind === 'cliff') cliff++
  }
  if (cliff > land * CLIFF_SHARE_MAX) return null
  const share = land / (N * N)
  if (share < LAND_MIN || share > LAND_MAX) return null
  // Fertility: most open ground is fertile or very fertile, very fertile patches are common, and barren soil
  // stays a minority. Dense forest hides more soil under trees, so the open-ground target scales down with
  // the tree cover the player asked for.
  const dense = Math.max(0, (w.woods ?? 1) - 1)
  if (openFertile / land < FERTILE_MIN - dense * 0.3 || openVery / land < VERY_FERTILE_MIN - dense * 0.15 || barren / land > BARREN_MAX) return null
  // Four main islands: one dominant home island (40-56% of the land) and three secondary islands (12-25%
  // each). They sit far apart: every pair of main islands is at least CHANNEL_MIN tiles of water apart, and
  // every island has a neighbour within CHANNEL_MAX tiles. All are elongated, though thick-armed, not snakes.
  if (homeComp.id !== islands[0].id) return null
  if (islands[0].size / land < DOM_SHARE_MIN || islands[0].size / land > DOM_SHARE_MAX) return null
  for (let k = 0; k < islands.length; k++) {
    const c = islands[k],
      f = c.size / land,
      e = compPca(c).elong
    if (k > 0 && (f < SECOND_SHARE_MIN || f > SECOND_SHARE_MAX)) return null
    if (e < ISLAND_ELONG_MIN || e > ISLAND_ELONG_MAX) return null
  }
  // Big negative shapes: 1-2 deep bays reaching >= BAY_DEPTH_MIN of the width on every main island, and at most 3 lakes.
  const sea = seaMaskOf(tiles)
  for (const c of islands) {
    const bay = bayMetrics(tiles, c, sea, BAY_DEPTH_MIN)
    if (bay.depth < BAY_DEPTH_MIN || bay.deep < 1 || bay.deep > 2) return null
    const n = lakes.filter((body) => lakeOwner(final, body, tiles) === c.id).length
    if (n > 4) return null
  }
  // Wide deep-water channels: every pair of main islands is at least CHANNEL_MIN tiles apart, and every
  // island has a neighbour within CHANNEL_MAX tiles.
  for (let a = 0; a < islands.length; a++) {
    let nearest = 1e9
    for (let b = 0; b < islands.length; b++) {
      if (a === b) continue
      const g = compGap(tiles, islands[a], islands[b])
      if (g < CHANNEL_MIN) return null
      if (g < nearest) nearest = g
    }
    if (nearest > CHANNEL_MAX) return null
  }
  if ((w.woods ?? 1) === 1 && (trees / land < TREE_MIN || trees / land > TREE_MAX)) return null
  if (rock < ROCK_MIN || rock > ROCK_MAX) return null
  if (ore < ORE_MIN || ore > ORE_MAX) return null
  const shoals = []
  for (let i = 0; i < N * N; i++) if (tiles[i].kind === 'shoal') shoals.push(i)
  if (shoals.length < SHOAL_MIN) return null
  s.home = { x: P.home.x, z: P.home.z }
  s.shoals = shoals
  s.isles = islands.map((c) => ({ cx: c.cx, cz: c.cz, r: Math.sqrt(c.size / Math.PI) }))
  markWaterClasses(w, lakes)
  return { world: s, rivers: w.riverPaths.map((p) => p.slice()), lakes: lakes.map((b) => b.slice()) }
}

// ---------------------------------------------------------------------------------------------------------
// One build attempt: roll parameters, build the heightfield, carve rivers, place forests, soil and shoals,
// seed every island that can hold a Keep, then validate. Returns null when the map fails a gameplay
// invariant so rollWorld() can simply roll the next seed.
// ---------------------------------------------------------------------------------------------------------
function build(seedIn, woods) {
  const s = { seed: seedIn >>> 0, tiles: [], revision: 0 }
  const P = rollCharacter(s)
  // Working state shared by the steps, in pipeline order: heightfield and terrain from "shape"/"paint",
  // rivers, land components, Keep pads, then trees and soil.
  const w = { s, P, woods, tiles: s.tiles, H: null, elev: null }
  const groups = planArchipelago(P)
  if (!groups) return null
  shapeHeightfield(w, groups)
  paintTerrain(w)
  pruneSpecks(w)
  carveRivers(w)
  const land = labelLand(w.tiles)
  w.compOf = land.compOf
  w.comps = land.comps
  w.homeId = w.compOf[index(HOME.cx | 0, HOME.cz | 0)]
  if (w.homeId < 0) return null
  if (!clearKeepPads(w)) return null
  scatterCliffs(w)
  const waterDist = waterDistOf(w.tiles)
  const cover = rollCover(w)
  scatterOutcrops(w)
  const moist = scatterFlora(w, cover, waterDist)
  openHomeWalkways(w)
  placeStarterDeposits(w)
  if (!applyHomeMarks(w.tiles)) return null
  fillResourceLeft(w.tiles)
  paintSoil(w, moist)
  const lakes = findLakes(w)
  stockWaters(w, lakes)
  return finishWorld(w, lakes)
}

function rollWorld(seed, woods) {
  for (let attempt = 0; attempt < 64; attempt++) {
    // Retries jump far ahead in seed space so a re-rolled map never duplicates a neighbouring seed's world.
    const rolled = build(((seed >>> 0) + attempt * 7919) >>> 0, woods)
    if (rolled) return rolled
  }
  /* c8 ignore next */
  throw new Error('Could not roll an island map for seed ' + seed)
}

// Roll one archipelago. If an attempt fails a gameplay invariant (too few islands, a home island without
// enough level ground, an islet whose Keep clearing is sealed) the next seed is tried, so the map itself is
// rejected rather than patching its shape. Returns the save-ready game state.
export function world(seed = 71, woods = 1) {
  return rollWorld(seed, woods).world
}

// The same world plus the river paths and lake bodies that seed it. Tests use these to check that rivers run
// to the sea and that lakes and rivers hold fish; they are not part of the game state.
export function worldDetails(seed = 71, woods = 1) {
  return rollWorld(seed, woods)
}

export function cells(i, w = 1, d = 1) {
  return Array.from({ length: w * d }, (_, n) => index(X(i) + (n % w), Z(i) + Math.floor(n / w)))
}
export function ground(s, area, water = false) {
  return area.every(
    (i) =>
      i >= 0 &&
      !s.tiles[i].b &&
      (water
        ? isWater(s.tiles[i]) && s.tiles[i].water !== WATER_DEEP
        : s.tiles[i].kind === 'grass') &&
      s.tiles[i].h === s.tiles[area[0]].h,
  )
}
