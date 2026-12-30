// Large island: radius 18 tiles (area >= 1018). The picker, rival placement and tests all use r >= 18.
const BIG_RADIUS = 18
export const BIG_ISLAND = Math.ceil(Math.PI * BIG_RADIUS * BIG_RADIUS)
export const N = 192,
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
  FLAT_H = 0.32, // ground height of level grass (plateau, pads, opened cliffs)
  SAND_H = 0.18,
  HIGHLAND_H = 0.44,
  CLIFF_H = 0.56,
  HOME_MIN_SIZE = 2828, // the home landmass must reach r >= 30 (area pi * 30^2) so it stays the main island
  HOME_MIN_FLAT = 190, // level buildable tiles on the home plateau
  KEEP_OPEN_TARGET = 86, // keep opening cliff bands until this many tiles are reachable ...
  KEEP_WALK_BIG = 85, // ... and a large island must end up with at least this many
  KEEP_WALK_SMALL = 55, // small islets only need a walkable clearing and shore
  BIG_MIN = 2, // the home island plus at least one large island for Greyhaven and the island picker
  BIG_MAX = 4,
  ISLAND_MIN = 3, // landmasses bigger than 25 tiles on the map
  ISLAND_MAX = 5,
  HOME_SHARE_MIN = 0.552, // home island share of all land (tests assert 0.55-0.70)
  HOME_SHARE_MAX = 0.698,
  SECONDARY_MAX = 0.4, // a secondary island is at most 40% of the home island
  HOME_ELONG_MIN = 1.45, // long axis / short axis of the home island
  BAY_DEPTH_MIN = 0.35, // a deep bay reaches this share of the island's width toward its centre
  CHANNEL_MAX = 14, // clustered islands: nearest coast-to-coast water gap, in tiles
  LAND_MIN = 0.32, // share of the map covered by land
  LAND_MAX = 0.45,
  TREE_MIN = 0.25, // share of land covered by trees at the default land character
  TREE_MAX = 0.45,
  ROCK_MIN = 300, // stone outcrop tiles on the map
  ROCK_MAX = 600,
  ORE_MIN = 150, // iron outcrop tiles on the map
  ORE_MAX = 350,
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
  // The home island carries 55-70% of the land, so its scale follows the rolled land share; the hamlet sits
  // anywhere well inside the map, and every seed rolls a different spot.
  const hx = pickInt(58, 134),
    hz = pickInt(58, 134),
    landTarget = rnd(0.36, 0.4),
    shareTarget = rnd(0.595, 0.625),
    homeR = clamp(Math.sqrt((landTarget * shareTarget * N * N) / 6.0), 28, 42),
    secStyle = roll(),
    nSec = secStyle < 0.2 ? 2 : secStyle < 0.82 ? 3 : 4,
    seaLevel = rnd(0.16, 0.2),
    noiseAmp = rnd(0.55, 0.78),
    warpAmp = rnd(3.5, 6),
    bumpAmp = rnd(0.98, 1.08),
    mainFreq = rnd(0.028, 0.034),
    forestFreq = rnd(0.014, 0.022),
    moistFreq = rnd(0.028, 0.04),
    clumpFreq = rnd(0.07, 0.1),
    fbmMain = makeFbm(roll, mainFreq, 6, rnd(0.55, 0.6)),
    fbmForest = makeFbm(roll, forestFreq, 3),
    fbmMoist = makeFbm(roll, moistFreq, 3),
    fbmClump = makeFbm(roll, clumpFreq, 2),
    nWarpA = valueNoise(Math.floor(roll() * 2147483647)),
    nWarpB = valueNoise(Math.floor(roll() * 2147483647)),
    nMeander = valueNoise(Math.floor(roll() * 2147483647)),
    highT = rnd(0.3, 0.36),
    cliffT = highT + rnd(0.13, 0.18),
    slopeT = rnd(0.022, 0.032),
    sandT = rnd(0.08, 0.11)
  setHome(hx, hz)
  return {
    roll,
    rnd,
    pickInt,
    home: { x: hx, z: hz },
    homeR,
    nSec,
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
    sandT,
  }
}

// ---------------------------------------------------------------------------------------------------------
// Step 2: plan the landmasses. One dominant, elongated and bent home island (an anisotropic main bump with
// bent arms of elongated lobes, turning 40-100 degrees in total) and a deep bay cut between its arms;
// then 2-4 clearly smaller bent islands clustered close to other coast (narrow channels), each with its own
// bay or lake where it is big enough, plus 1-3 tiny skerries. Land may run off the map edges.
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

// A bent body: one large main bump and up to two arms of elongated lobes that step out from its ends and turn
// by `bend` radians per step, all toward the same side (+v = ang + 90 degrees). The arms therefore curl
// around a bay.
function bentBody(P, g, x, z, ang, r, o) {
  const { rnd, bumpAmp } = P
  const main = stretched(x, z, r, bumpAmp * (o.amp ?? 1), ang, o.sx, o.sz)
  g.bumps.push(main)
  const arm = (count, dir0, sign, scale) => {
    let prev = main,
      theta = dir0
    for (let i = 0; i < count; i++) {
      theta += sign * o.bend * rnd(0.72, 1.15)
      const lr = r * o.lobe * scale * Math.pow(o.shrink ?? 0.86, i) * rnd(0.9, 1.08),
        lsx = rnd(1.38, 1.64),
        lsz = rnd(0.82, 0.96),
        step = (prev.rx + lr * lsx) * o.step * rnd(0.9, 1.1),
        nx = prev.x + Math.cos(theta) * step,
        nz = prev.z + Math.sin(theta) * step
      if (nx < -lr * 0.2 || nz < -lr * 0.2 || nx > N - 1 + lr * 0.2 || nz > N - 1 + lr * 0.2) break
      const cand = stretched(nx, nz, lr, bumpAmp * rnd(0.9, 1.0), theta, lsx, lsz)
      g.bumps.push(cand)
      prev = cand
    }
  }
  if (o.forward) arm(o.forward, ang, 1, 1)
  if (o.back) arm(o.back, ang + Math.PI, -1, o.backScale ?? 0.88)
  return main
}

// Deep bay: an elongated negative bump on the +v side of the main bump, aimed from the coast inward toward
// the island's centre. `depth` is the distance from the main coast toward the interior, in tiles; the mouth
// is 2 * halfW tiles wide. Returns the negative bump.
function cutBay(P, g, main, depth, halfW, amp = 1) {
  const { rnd, bumpAmp } = P
  const ang = main.ang + Math.PI / 2, // long axis across the main bump, pointing at the bay side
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
  return bay
}

// Inland lake basin: a deep negative hollow on the solid part of the main bump, away from the hamlet, the bay
// and the outer sea. Returns true when a basin was placed.
function addLake(P, g, main, W, opts = {}) {
  const { rnd, bumpAmp, roll } = P
  for (let t = 0; t < 16; t++) {
    const ang = roll() * TAU,
      cos = Math.cos(ang),
      sin = Math.sin(ang),
      r = clamp(W * rnd(0.065, 0.1), 2.2, 5.2),
      dist = rnd(0.28, 0.56) * coastReach(main, cos, sin),
      nx = main.x + cos * dist,
      nz = main.z + sin * dist
    if (nx < r + 2 || nz < r + 2 || nx > N - 3 - r || nz > N - 3 - r) continue
    if (Math.hypot(nx - HOME.cx, nz - HOME.cz) < Math.max(HOME.rx, HOME.rz) + 5 + r * 1.3) continue
    if (opts.bay && Math.hypot(nx - opts.bay.x, nz - opts.bay.z) < r * 1.2 + Math.hypot(opts.bay.rx, opts.bay.rz) * 0.55) continue
    if (opts.avoid && opts.avoid.some((l) => Math.hypot(nx - l.x, nz - l.z) < r + l.r * 1.6 + 3)) continue
    const lake = stretched(nx, nz, r, -bumpAmp * rnd(0.95, 1.15), ang + Math.PI / 2, rnd(0.95, 1.25), rnd(0.78, 1.0))
    g.bumps.push(lake)
    ;(g.lakes ??= []).push(lake)
    return true
  }
  return false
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

// Home island: a bent, elongated body whose main bump carries the hamlet plateau on its solid side. A deep
// bay cuts in between the arms on the +v side; 1-2 lakes sit in the body. P.homeR sets the scale.
function planHomeIsland(P, groups) {
  const { roll, rnd, pickInt, homeR, bumpAmp } = P
  const g = { bumps: [], home: true }
  groups.push(g)
  const ang = roll() * TAU,
    vx = -Math.sin(ang),
    vz = Math.cos(ang),
    off = rnd(3, 5),
    cx = P.home.x - vx * off,
    cz = P.home.z - vz * off
  const main = bentBody(P, g, cx, cz, ang, homeR, {
    sx: rnd(1.62, 1.88),
    sz: rnd(0.84, 0.96),
    lobe: rnd(0.66, 0.8),
    step: rnd(0.42, 0.5),
    bend: rnd(0.42, 0.62),
    shrink: 0.87,
    forward: pickInt(2, 3),
    back: pickInt(1, 2),
    backScale: 0.9,
  })
  const W = coastFrame(g).width,
    // Keep a land bridge of at least 15 tiles behind the bay tip so the island never splits in two.
    bridge = 15,
    reachV = coastReach(main, Math.cos(ang + Math.PI / 2), Math.sin(ang + Math.PI / 2)),
    bayDepth = Math.min(W * rnd(0.44, 0.52), 2 * reachV - bridge),
    bay = cutBay(P, g, main, Math.max(bayDepth, W * 0.36), clamp(W * rnd(0.075, 0.12), 4.5, 11), rnd(0.98, 1.1))
  keepWhole(P, g, bay)
  // A smaller cove on the solid side of the island, so both sides of the coast have water features.
  const side = roll() < 0.5 ? 1 : -1,
    cang = ang - Math.PI / 2 + side * rnd(0.45, 0.85),
    cdx = Math.cos(cang),
    cdz = Math.sin(cang),
    creach = coastReach(main, cdx, cdz)
  g.bumps.push(
    stretched(main.x + cdx * (creach + 0.03 * W), main.z + cdz * (creach + 0.03 * W), 1, -bumpAmp * rnd(0.82, 1.0), cang, W * rnd(0.07, 0.11), W * rnd(0.05, 0.075)),
  )
  for (let k = 0, n = roll() < 0.8 ? 1 : 2; k < n; k++) addLake(P, g, main, W, { bay, avoid: g.lakes })
}

// Place one secondary island: a smaller bent body with its bay side (+v) facing away from its anchor, anchored
// gapMin-gapMax coast tiles from the home island or another secondary so channels stay narrow. Returns null
// when no position fits.
function planIsland(P, groups, r, opts) {
  const { roll, rnd, pickInt } = P
  for (let attempt = 0; attempt < 800; attempt++) {
    const anchor = groups[opts.anchor === 'any' ? pickInt(0, groups.length - 1) : 0],
      aMain = anchor.bumps[0],
      ang = roll() * TAU,
      cos = Math.cos(ang),
      sin = Math.sin(ang),
      gap = rnd(opts.gapMin, opts.gapMax),
      dist = coastReach(aMain, cos, sin) + r * 1.15 + gap,
      x = aMain.x + cos * dist,
      z = aMain.z + sin * dist
    if (x < r * 0.5 || z < r * 0.5 || x > N - 1 - r * 0.5 || z > N - 1 - r * 0.5) continue
    // The bay side of the new island faces away from the anchor, turned by a random angle.
    const away = Math.atan2(z - aMain.z, x - aMain.x),
      bayDir = away + (roll() < 0.5 ? 1 : -1) * rnd(0.2, 0.9),
      mainAng = bayDir - Math.PI / 2
    const g = { bumps: [], island: true }
    const main = bentBody(P, g, x, z, mainAng, r, {
      sx: rnd(1.42, 1.72),
      sz: rnd(0.78, 0.94),
      lobe: rnd(0.56, 0.72),
      step: rnd(0.42, 0.52),
      bend: rnd(0.38, 0.58),
      shrink: 0.85,
      forward: pickInt(2, 3),
      back: pickInt(0, 2),
      others: groups,
      keepGap: 3,
    })
    // Check the channel is narrow to the anchor and every island stays separate.
    let ok = true,
      gapAnchor = 1e9
    for (const o of groups) {
      const cg = coastGap(g, o)
      if (o === anchor) gapAnchor = cg
      if (cg < (o === anchor ? opts.gapMin - 1.5 : 3)) {
        ok = false
        break
      }
    }
    if (!ok || gapAnchor > opts.gapMax + 3) continue
    const W = coastFrame(g).width
    let bay = null
    if (opts.bay) {
      const reachV = coastReach(main, Math.cos(mainAng + Math.PI / 2), Math.sin(mainAng + Math.PI / 2)),
        depth = Math.min(W * rnd(0.48, 0.56), 2 * reachV - 8)
      bay = cutBay(P, g, main, Math.max(depth, W * 0.38), clamp(W * rnd(0.085, 0.13), 3.5, 9), rnd(1.04, 1.16))
      bay = keepWhole(P, g, bay)
    }
    else if (roll() < 0.6) {
      // Small islands get a modest cove instead of a full bay.
      const side = roll() < 0.5 ? 1 : -1,
        cang = mainAng + Math.PI / 2 + side * rnd(0.5, 1.0),
        cdx = Math.cos(cang),
        cdz = Math.sin(cang),
        creach = coastReach(main, cdx, cdz)
      g.bumps.push(
        stretched(main.x + cdx * (creach + 0.02 * W), main.z + cdz * (creach + 0.02 * W), 1, -P.bumpAmp * rnd(0.82, 1.0), cang, W * rnd(0.07, 0.1), W * rnd(0.05, 0.08)),
      )
    }
    if (opts.lakes && roll() < opts.lakes) addLake(P, g, main, W, { bay, avoid: g.lakes })
    return g
  }
  return null
}

function planArchipelago(P) {
  const { roll, rnd, pickInt, homeR, nSec } = P
  const groups = []
  planHomeIsland(P, groups)
  // Radius of each secondary bump as a share of the home bump: area scales with the square, so these give
  // 20-35%, 12-25%, 8-17% and 4-10% of the home island. Every secondary stays under 40% of the home island.
  // Observed area grows with roughly 0.77 * ratio^2 of the home island, so these give about 28-35%,
  // 17-22%, 10-14% and 5-8% of the home island: the home keeps 58-68% of the land, every secondary stays
  // well under 40% of the home island.
  const ratios = {
    2: [rnd(0.64, 0.69), rnd(0.5, 0.56)],
    3: [rnd(0.63, 0.68), rnd(0.5, 0.55), rnd(0.38, 0.43)],
    4: [rnd(0.6, 0.65), rnd(0.48, 0.53), rnd(0.38, 0.43), rnd(0.28, 0.33)],
  }[nSec]
  for (let k = 0; k < nSec; k++) {
    const big = k === 0,
      r = homeR * ratios[k]
    const g = planIsland(P, groups, r, {
      anchor: k === 0 ? 'home' : 'any',
      gapMin: 6,
      gapMax: 12,
      bay: r >= 11,
      lakes: big ? 0.85 : 0.35,
    })
    if (!g) return null
    groups.push(g)
  }
  // A few tiny skerries (each well under 25 tiles, so they never count as islands).
  for (let k = 0, skerries = pickInt(1, 3); k < skerries; k++) {
    const r = rnd(1.3, 1.95)
    for (let t = 0; t < 200; t++) {
      const anchor = groups[pickInt(0, groups.length - 1)].bumps[0],
        ang = roll() * TAU,
        cos = Math.cos(ang),
        sin = Math.sin(ang),
        dist = coastReach(anchor, cos, sin) + r * 1.2 + rnd(2, 6),
        x = anchor.x + cos * dist,
        z = anchor.z + sin * dist
      if (x < 1.5 || z < 1.5 || x > N - 2.5 || z > N - 2.5) continue
      const b = makeBump(P, x, z, r, P.bumpAmp * rnd(1.5, 1.8), false)
      if (groups.every((o) => coastSeparated({ bumps: [b] }, o, 2))) {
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
// Step 4: terrain tiers from the same field (beach sand, grass, highland grass, steep/high cliff rock), then
// the home hamlet plateau: forced dry, level grass with a soft grassy rim.
// ---------------------------------------------------------------------------------------------------------
function paintTerrain(w) {
  const { P, H, elev, tiles } = w
  const { sandT, cliffT, highT, slopeT } = P
  const raw = new Uint8Array(N * N) // 0 grass, 1 sand, 2 high cliff, 3 slope cliff, 4 highland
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
      if (e < sandT) {
        kind = 'sand'
        th = SAND_H
        flag = 1
      } else if (e > cliffT) {
        kind = 'cliff'
        th = CLIFF_H
        flag = 2
      } else if (e > highT && slope > slopeT && H[i] > 0.3) {
        kind = 'cliff'
        th = CLIFF_H
        flag = 3
      } else if (e > highT) {
        th = HIGHLAND_H
        flag = 4
      }
      tiles.push({ kind, h: th, soil: 0, left: 0, b: 0 })
      raw[i] = flag
    }
  // Cliff cleanup: slope cliffs need a cliff neighbour and lone high specks drop to highland, so cliffs read
  // as connected plateau rims instead of noise.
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
        t.h = elev[i] > highT ? HIGHLAND_H : FLAT_H
        raw[i] = elev[i] > highT ? 4 : 0
      }
    }
  // Wide pale beach on gentle coasts: grass within three tiles of the shore on low ground becomes sand.
  for (let z = 1; z < N - 1; z++)
    for (let x = 1; x < N - 1; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (t.kind !== 'grass' || t.h !== FLAT_H || raw[i] !== 0 || inHome(x, z)) continue
      if (elev[i] > sandT * 2.1) continue
      let nearWater = false
      for (let dz = -3; dz <= 3 && !nearWater; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx,
            zz = z + dz
          if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue
          if (Math.abs(dx) + Math.abs(dz) <= 3 && tiles[xx + N * zz].kind === 'water') {
            nearWater = true
            break
          }
        }
      if (nearWater) {
        t.kind = 'sand'
        t.h = SAND_H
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
// Water adjacency for moisture bonuses: 1 marks every land tile beside a water tile.
function markWaterNear(tiles) {
  const waterNear = new Uint8Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      if (tiles[i].h) continue
      for (let k = 0; k < 4; k++) {
        const q = k === 0 ? (x < N - 1 ? i + 1 : -1) : k === 1 ? (x > 0 ? i - 1 : -1) : k === 2 ? (z < N - 1 ? i + N : -1) : z > 0 ? i - N : -1
        if (q >= 0 && tiles[q].h) waterNear[q] = 1
      }
    }
  return waterNear
}

// Per-island tree cover rolled from the seed so each island has its own character.
function rollCover(w) {
  const { P, comps, homeId } = w
  const { rnd } = P
  const coverOf = new Float32Array(comps.length)
  for (const c of comps) {
    if (c.id === homeId) coverOf[c.id] = rnd(0.32, 0.375)
    else if (c.size >= BIG_ISLAND) coverOf[c.id] = rnd(0.28, 0.36)
    else if (c.size > SMALL_ISLAND) coverOf[c.id] = rnd(0.22, 0.31)
    else coverOf[c.id] = rnd(0.15, 0.28)
  }
  return { coverOf }
}

// Stone and iron outcrops: 2-6 stone clusters (radius 2-5, density 0.5-0.9) and 1-3 iron clusters per
// settleable island, biased to high ground and coastal edges. Clusters are irregular noise blobs, not discs.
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
    const j = queue[n]
    for (const q of neighbors(j))
      if (dist[q] < 0) {
        dist[q] = dist[j] + 1
        queue.push(q)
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
      // The home island is much larger than before and there are fewer small islands, so the big landmasses
      // carry more clusters: stone 300-600 and iron 150-350 tiles per map.
      stoneN = c.id === homeId ? pickInt(10, 12) : big ? pickInt(6, 8) : pickInt(4, 5),
      oreN = c.id === homeId ? pickInt(7, 9) : big ? pickInt(3, 5) : pickInt(2, 4),
      gap = crad * 0.7
    placed.length = 0
    const same = (kind) => placed.filter((q) => q.kind === kind),
      isOpen = (i) => {
        const x = X(i),
          z = Z(i)
        return tiles[i].kind === 'grass' && !inHome(x, z) && !nearHome(x, z) && !padNear[i]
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
      }
    for (const [kind, count, rmin, rmax] of [
      ['rock', stoneN, 2.4, Math.min(4.4, maxR)],
      ['ore', oreN, 2.4, Math.min(4, maxR)],
    ]) {
      for (let k = 0; k < count; k++) {
        const rad = rnd(rmin, Math.max(rmin, rmax)),
          density = rnd(0.6, 0.88)
        // Weighted pick of a cluster centre: high ground and coastal edges win, with some luck.
        // Earlier clusters add a crowd penalty around their spot.
        let cx = -1,
          cz = -1
        for (let pass = 0; pass < 4 && cx < 0; pass++) {
          const f = [1, 0.75, 0.5, 0][pass]
          let best = -1e9
          for (const i of lists[c.id]) {
            const x = X(i),
              z = Z(i)
            if (!isOpen(i)) continue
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
            if (t.kind !== 'grass' || inHome(x, z) || nearHome(x, z) || padNear[j]) continue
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

// Moisture and forest cover. Each island's best forest score tiles (low-frequency forest districts + clumps
// + moisture) become trees, up to its rolled cover share, so forests read as dense wooded regions with
// clearings instead of one small grove.
function scatterFlora(w, { coverOf }, waterNear) {
  const { P, tiles, compOf, comps, woods, padNear } = w
  const { fbmMoist, fbmForest, fbmClump } = P
  const moist = new Float32Array(N * N),
    score = new Float32Array(N * N),
    byComp = comps.map(() => []),
    eligible = new Uint8Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (!t.h) continue
      const m = fbmMoist(x, z) + (waterNear[i] ? 0.38 : 0)
      moist[i] = m
      if (t.kind !== 'grass' || inHome(x, z) || padNear[i]) continue
      if (compOf[i] < 0) continue
      // Forest districts and clumps dominate; only a small per-tile jitter keeps edges from being straight.
      score[i] = fbmForest(x, z) * 0.58 + fbmClump(x, z) * 0.3 + m * 0.35 + (hash2(x, z, 777) - 0.5) * 0.05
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
  const openTile = (t) => t.kind === 'grass' || t.kind === 'sand',
    blockedTile = (t) => t.h > 0 && !openTile(t),
    start = index(HOME.cx | 0, HOME.cz | 0)
  for (let round = 0; round < 80; round++) {
    const seen = new Uint8Array(N * N),
      q = [start]
    seen[start] = 1
    for (let n = 0; n < q.length; n++)
      for (const j of neighbors(q[n])) if (!seen[j] && compOf[j] === homeId && openTile(tiles[j])) (seen[j] = 1), q.push(j)
    const prev = new Map(),
      bq = []
    for (const i of q)
      for (const j of neighbors(i))
        if (!seen[j] && compOf[j] === homeId && blockedTile(tiles[j]) && !prev.has(j)) {
          prev.set(j, -1)
          bq.push(j)
        }
    let hitFrom = -1
    for (let n = 0; n < bq.length && hitFrom < 0; n++) {
      const j = bq[n]
      for (const k of neighbors(j)) {
        if (compOf[k] !== homeId) continue
        if (openTile(tiles[k]) && !seen[k]) {
          hitFrom = j
          break
        }
        if (blockedTile(tiles[k]) && !prev.has(k)) {
          prev.set(k, j)
          bq.push(k)
        }
      }
    }
    if (hitFrom < 0) return
    for (let j = hitFrom; j >= 0; j = prev.get(j)) {
      const t = tiles[j]
      if (t.h > 0 && !openTile(t)) {
        t.kind = 'grass'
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
        if ((t.kind === 'grass' || t.kind === 'sand') && t.h < 0.45 && !t.left && !inHome(p.x + dx, p.z + dz))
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

// Soil quality from the moisture field: dry ridges, ordinary grass and fertile pockets.
function paintSoil(w, moist) {
  const { P, tiles } = w
  const hiSoil = P.rnd(0.2, 0.32),
    loSoil = P.rnd(-0.46, -0.3)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (!t.h) continue
      const m = moist[i]
      t.soil = m > hiSoil ? 2 : m < loSoil && !inHome(x, z) && !nearHome(x, z) ? 0 : 1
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
        if (t.kind !== 'grass' && t.kind !== 'sand') continue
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
      if (t.h === FLAT_H && (t.kind === 'grass' || t.kind === 'sand') && !t.left) flat++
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
function bayMetrics(tiles, c, sea) {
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
    if (best / W >= 0.35) deep++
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

// Validate every gameplay invariant and the mapgen v3 composition targets, then build the save-ready state.
// Returns null when the map must be re-rolled. The river paths and lake bodies are returned beside the state
// for tests only; they are not part of the game state.
function finishWorld(w, lakes) {
  const { tiles, pads, s, P } = w
  plantSkerryTrees(w)
  const final = labelLand(tiles)
  const homeComp = final.comps[final.compOf[index(P.home.x, P.home.z)]]
  if (!homeComp || homeComp.size < HOME_MIN_SIZE) return null
  if (countHomeFlat(tiles) < HOME_MIN_FLAT) return null
  const padded = new Map()
  for (const p of pads) {
    const cid = final.compOf[index(p.x, p.z)]
    if (cid >= 0 && !padded.has(cid)) padded.set(cid, p)
  }
  const islands = final.comps.filter((c) => c.size > 25).sort((a, b) => b.size - a.size)
  if (islands.length < ISLAND_MIN || islands.length > ISLAND_MAX) return null
  if (islands[0].id !== homeComp.id) return null
  for (const c of final.comps) {
    if (c.id === homeComp.id || c.size <= SMALL_ISLAND) continue
    if (!checkKeepClearing(c, padded.get(c.id), tiles, final.compOf)) return null
  }
  let bigCount = 0
  for (const c of final.comps) if (c.size >= BIG_ISLAND) bigCount++
  if (bigCount < BIG_MIN || bigCount > BIG_MAX) return null
  let land = 0,
    trees = 0,
    rock = 0,
    ore = 0
  for (let i = 0; i < N * N; i++) {
    const t = tiles[i]
    if (t.h) land++
    if (t.kind === 'tree') trees++
    else if (t.kind === 'rock') rock++
    else if (t.kind === 'ore') ore++
  }
  const share = land / (N * N)
  if (share < LAND_MIN || share > LAND_MAX) return null
  const homeShare = homeComp.size / land
  if (homeShare < HOME_SHARE_MIN || homeShare > HOME_SHARE_MAX) return null
  for (const c of islands) if (c.id !== homeComp.id && c.size >= homeComp.size * SECONDARY_MAX) return null
  if (compPca(homeComp).elong < HOME_ELONG_MIN) return null
  // Big negative shapes: 1-2 deep bays reaching >= 35% of the width on every large island, and at most 2 lakes.
  const sea = seaMaskOf(tiles)
  for (const c of islands) {
    if (c.size < BIG_ISLAND) continue
    const bay = bayMetrics(tiles, c, sea)
    if (bay.depth < BAY_DEPTH_MIN || bay.deep < 1 || bay.deep > 2) return null
    const n = lakes.filter((body) => lakeOwner(final, body, tiles) === c.id).length
    if (n > 2) return null
  }
  // Clustered land: every island is 2-14 coast tiles from its nearest neighbour (narrow channels, never joined).
  for (let a = 0; a < islands.length; a++) {
    let nearest = 1e9
    for (let b = 0; b < islands.length; b++) {
      if (a === b) continue
      const g = compGap(tiles, islands[a], islands[b])
      if (g < 2) return null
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
  const waterNear = markWaterNear(w.tiles)
  const cover = rollCover(w)
  scatterOutcrops(w)
  const moist = scatterFlora(w, cover, waterNear)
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
        : ['grass', 'sand'].includes(s.tiles[i].kind)) &&
      s.tiles[i].h === s.tiles[area[0]].h,
  )
}
