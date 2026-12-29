// Large island: radius 18 tiles (area >= 1018). The picker, rival placement and tests all use r >= 18.
const BIG_RADIUS = 18
export const BIG_ISLAND = Math.ceil(Math.PI * BIG_RADIUS * BIG_RADIUS)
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
  BIG_MIN = 2, // the home island plus at least one medium island
  BIG_MAX = 4, // home plus at most three medium islands
  SMALL_MIN = 2,
  SMALL_MAX = 4,
  LAND_MIN = 0.3, // share of the map covered by land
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

// The home hamlet plateau: a rounded oval that always stays dry, level and buildable (centre ~ (32, 31.5)).
const HOME = { cx: 32, cz: 31.5, rx: 10.6, rz: 8.8 }
const HOME_FALLOFF = 1.32 // the plateau eases out over this ellipse factor
const inHome = (x, z) => ((x - HOME.cx) / HOME.rx) ** 2 + ((z - HOME.cz) / HOME.rz) ** 2 <= 1
// Soft rim around the plateau: no cliffs right behind the first farms.
const nearHome = (x, z) => ((x - HOME.cx) / (HOME.rx * HOME_FALLOFF)) ** 2 + ((z - HOME.cz) / (HOME.rz * HOME_FALLOFF)) ** 2 <= 1

// Fixed starter resources beside the established hamlet, on the home plateau.
const HOME_MARKS = [
  [26, 28, 'tree'],
  [25, 29, 'tree'],
  [26, 27, 'tree'],
  [39, 33, 'tree'],
  [39, 34, 'tree'],
  [25, 34, 'tree'],
  [40, 30, 'tree'],
  // Two extra groves away from the hamlet and the Woodcutter: starter wood and a spot for a Forester.
  [32, 25, 'tree'],
  [33, 25, 'tree'],
  [34, 25, 'tree'],
  [33, 26, 'tree'],
  [36, 36, 'tree'],
  [37, 36, 'tree'],
  [36, 37, 'tree'],
  [37, 37, 'tree'],
  [24, 32, 'tree'],
  [24, 33, 'tree'],
  [25, 32, 'tree'],
  [35, 26, 'rock'],
  [36, 26, 'rock'],
  [38, 28, 'ore'],
]

// ---------------------------------------------------------------------------------------------------------
// Step 1: roll the world's character and the noise fields that shape it.
// ---------------------------------------------------------------------------------------------------------
function rollCharacter(s) {
  const roll = () => random(s),
    rnd = (a, b) => a + roll() * (b - a),
    pickInt = (lo, hi) => lo + Math.floor(roll() * (hi - lo + 1))
  // Octave weights come from makeFbm; here the warp, sea level, noise strength and island count distribution
  // roll too, so a "large home + few neighbours" seed never looks like an even scatter of dots.
  // Warm up the LCG so neighbouring seeds do not start with near-identical rolls.
  for (let i = 0; i < 6; i++) roll()
  const style = roll(),
    mediumCount = style < 0.14 ? 1 : style < 0.58 ? 2 : 3,
    smallCount = mediumCount === 1 ? 4 : pickInt(SMALL_MIN, SMALL_MAX),
    seaLevel = mediumCount === 1 ? rnd(0.13, 0.18) : rnd(0.15, 0.21),
    noiseAmp = rnd(0.95, 1.3),
    warpAmp = rnd(6, 10),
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
    highT = rnd(0.42, 0.48),
    cliffT = highT + rnd(0.18, 0.24),
    slopeT = rnd(0.055, 0.08),
    sandT = 0.05
  return {
    roll,
    rnd,
    pickInt,
    style,
    mediumCount,
    smallCount,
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
// Step 2: plan the few landmasses as soft, elongated bumps max(0, 1 - (d/r)^2)^1.5 with a random rotation.
// A home island (r 36-42, elongated) gets 2-3 large lobes, coastal sea bays and inland lake basins. Then 1-3
// medium islands (r 24-30) and 2-4 small islands (r 10.5-14) sit in clusters with narrow straits, followed
// by a few tiny skerries. Land may run off the map edges, as on hand-drawn maps.
// ---------------------------------------------------------------------------------------------------------
// One anisotropic bump: rx/rz are the scaled radii and (c, s) rotates the local axes by a random angle.
const makeBump = (P, x, z, r, a, elongated = true, rot = null) => {
  const ang = rot == null ? P.roll() * Math.PI * 2 : rot + P.rnd(-0.25, 0.25)
  const sx = elongated ? P.rnd(1.25, 1.58) : P.rnd(0.86, 1.14),
    sz = elongated ? P.rnd(0.76, 0.95) : P.rnd(0.86, 1.14)
  return { x, z, r, a, rx: r * sx, rz: r * sz, c: Math.cos(ang), s: Math.sin(ang) }
}

// Distance from a bump centre to its ellipse edge along (dx, dz).
const bumpReach = (b, dx, dz) => {
  const len = Math.hypot(dx, dz) || 1
  const lx = (dx * b.c + dz * b.s) / b.rx,
    lz = (-dx * b.s + dz * b.c) / b.rz
  const m = Math.hypot(lx, lz)
  return m > 1e-9 ? len / m : Math.max(b.rx, b.rz)
}
const positiveBumps = (g) => g.bumps.filter((b) => b.a > 0)
// True when no land bump of g comes closer than gap to any land bump of o.
const separated = (g, o, gap) => {
  for (const b of positiveBumps(g))
    for (const q of positiveBumps(o)) {
      const dx = q.x - b.x,
        dz = q.z - b.z
      if (Math.hypot(dx, dz) < bumpReach(b, dx, dz) + bumpReach(q, dx, dz) + gap) return false
    }
  return true
}

// Overlapping lobes for peninsulas and necks: 0.5-0.8 r in size, 0.55-0.96 r steps, each one elongated too.
function addLobes(P, g, x, z, r, count, others, gapMin, gapMax) {
  const { roll, rnd, bumpAmp } = P
  const ang0 = roll() * Math.PI * 2
  let px = x,
    pz = z
  for (let i = 0; i < count; i++) {
    const sr = rnd(0.5, 0.8) * r * (i === 0 ? 1 : rnd(0.78, 1)),
      step = (i === 0 ? rnd(0.58, 0.96) : rnd(0.42, 0.78)) * r
    for (let t = 0; t < 6; t++) {
      const ang = ang0 + i * 2.15 + (t ? (t % 2 ? 1 : -1) * Math.ceil(t / 2) * 1.15 : 0) + rnd(-0.45, 0.45),
        nx = px + Math.cos(ang) * step,
        nz = pz + Math.sin(ang) * step
      if (nx < -sr * 0.2 || nz < -sr * 0.2 || nx > N - 1 + sr * 0.2 || nz > N - 1 + sr * 0.2) continue
      const cand = makeBump(P, nx, nz, sr, bumpAmp * rnd(0.82, 1.0), true)
      const gap = rnd(gapMin, gapMax)
      if (others.every((o) => separated({ bumps: [cand] }, o, gap))) {
        g.bumps.push(cand)
        px = nx
        pz = nz
        break
      }
    }
  }
}

// Coastal bays: deep negative bumps (0.72-1.0 bumpAmp) placed on the main bump's edge. They cut real bays
// into the coast instead of only nibbling the outline.
function addInlets(P, g, x, z, r, main, count, isHome, others) {
  for (let i = 0; i < count; i++) {
    for (let t = 0; t < 14; t++) {
      const ang = P.roll() * Math.PI * 2,
        cos = Math.cos(ang),
        sin = Math.sin(ang),
        edge = bumpReach(main, cos, sin),
        dist = P.rnd(0.78, 1.02) * edge,
        ir = P.rnd(0.22, 0.38) * r,
        nx = x + cos * dist,
        nz = z + sin * dist
      if (nx < 1 || nz < 1 || nx > N - 2 || nz > N - 2) continue
      if (isHome && Math.hypot(nx - HOME.cx, nz - HOME.cz) < Math.max(HOME.rx, HOME.rz) + 4 + ir * 1.1) continue
      if (others && others.some((o) => o.bumps.some((b) => b.a > 0 && Math.hypot(nx - b.x, nz - b.z) < bumpReach(b, nx - b.x, nz - b.z) + ir * 1.05))) continue
      g.bumps.push(makeBump(P, nx, nz, ir, -P.bumpAmp * P.rnd(0.72, 1.0), false))
      break
    }
  }
}

// Inland lake basins: deep hollows (0.85-1.1 bumpAmp) that hold water away from the sea.
function addLakes(P, g, x, z, r, main, count, isHome) {
  for (let i = 0; i < count; i++) {
    for (let t = 0; t < 10; t++) {
      const ang = P.roll() * Math.PI * 2,
        cos = Math.cos(ang),
        sin = Math.sin(ang),
        edge = bumpReach(main, cos, sin),
        dist = P.rnd(0.28, 0.62) * edge,
        ir = P.rnd(0.14, 0.26) * r,
        nx = x + cos * dist,
        nz = z + sin * dist
      if (nx < ir + 2 || nz < ir + 2 || nx > N - 3 - ir || nz > N - 3 - ir) continue
      if (isHome && Math.hypot(nx - HOME.cx, nz - HOME.cz) < Math.max(HOME.rx, HOME.rz) + 4.5 + ir * 1.2) continue
      g.bumps.push(makeBump(P, nx, nz, ir, -P.bumpAmp * P.rnd(0.85, 1.1), false))
      break
    }
  }
}

// Home island: elongated main bump pointing through the hamlet plateau, 2-3 big lobes, 2-3 bays and 1-3 lakes.
// The main centre rolls inside a 10-tile square, so the home coast is never a fixed disc.
function planHomeIsland(P, groups) {
  const { rnd, pickInt, bumpAmp } = P
  const one = P.mediumCount === 1,
    hr = one ? 42 : P.mediumCount === 3 ? rnd(38, 42) : rnd(40, 42),
    hx = (one ? 38 : 34) + rnd(0, one ? 10 : 14),
    hz = (one ? 38 : 34) + rnd(0, one ? 10 : 14)
  const g = { bumps: [], home: true }
  groups.push(g)
  const main = makeBump(P, hx, hz, hr, bumpAmp, true, Math.atan2(HOME.cz - hz, HOME.cx - hx))
  g.bumps.push(main)
  addLobes(P, g, hx, hz, hr, one ? pickInt(7, 8) : pickInt(3, 4), [], 0, 0)
  addInlets(P, g, hx, hz, hr, main, pickInt(2, 3), true, null)
  addLakes(P, g, hx, hz, hr, main, pickInt(1, 3), true)
}

// Place one island group: a cluster near other land with a narrow strait, or an open spot near the map edge.
// Returns null when no position fits after many tries.
function planIsland(P, groups, r, opts) {
  const { roll, rnd, pickInt } = P
  for (let attempt = 0; attempt < 500; attempt++) {
    const gap = rnd(opts.gapMin, opts.gapMax)
    let x, z
    if (groups.length && roll() < opts.cluster) {
      const anchor = groups[pickInt(0, groups.length - 1)].bumps[0]
      const ang = roll() * Math.PI * 2,
        cos = Math.cos(ang),
        sin = Math.sin(ang),
        dist = bumpReach(anchor, cos, sin) + r * 1.12 + gap
      x = anchor.x + cos * dist
      z = anchor.z + sin * dist
    } else {
      const b = r * 0.45
      x = rnd(b, N - 1 - b)
      z = rnd(b, N - 1 - b)
    }
    const margin = r * 0.45
    if (x < margin || x > N - 1 - margin || z < margin || z > N - 1 - margin) continue
    const main = makeBump(P, x, z, r, P.bumpAmp, true)
    if (!groups.every((o) => separated({ bumps: [main] }, o, gap))) continue
    const g = { bumps: [main] }
    addLobes(P, g, x, z, r, pickInt(opts.lobes[0], opts.lobes[1]), groups, opts.gapMin + 0.5, opts.gapMax)
    addInlets(P, g, x, z, r, main, pickInt(opts.inlets[0], opts.inlets[1]), false, groups)
    addLakes(P, g, x, z, r, main, pickInt(opts.lakes[0], opts.lakes[1]), false)
    return g
  }
  return null
}

function planArchipelago(P) {
  const { roll, rnd, pickInt, mediumCount, smallCount } = P
  const groups = []
  planHomeIsland(P, groups)
  for (let k = 0; k < mediumCount; k++) {
    // Fewer medium islands roll larger, so every layout reaches the same land-share target.
    const r = mediumCount === 1 ? rnd(29.5, 30) : mediumCount === 2 ? rnd(28.5, 30) : rnd(26, 29)
    const g = planIsland(P, groups, r, { cluster: 0.45, gapMin: 2, gapMax: 9, lobes: mediumCount === 1 ? [3, 5] : [2, 4], inlets: [1, 3], lakes: [1, 2] })
    if (!g) return null
    groups.push(g)
  }
  for (let k = 0; k < smallCount; k++) {
    const r = mediumCount === 1 ? rnd(13.5, 14) : mediumCount === 2 ? rnd(11.5, 13.5) : rnd(10.5, 13)
    const g = planIsland(P, groups, r, { cluster: 0.72, gapMin: 1.5, gapMax: 7, lobes: [1, 3], inlets: [0, 1], lakes: [0, 1] })
    if (!g) return null
    groups.push(g)
  }
  for (let k = 0, skerries = pickInt(2, 5); k < skerries; k++) {
    const r = rnd(1.8, 3)
    for (let t = 0; t < 150; t++) {
      let x, z
      if (roll() < 0.7) {
        const anchor = groups[pickInt(0, groups.length - 1)].bumps[0]
        const ang = roll() * Math.PI * 2,
          cos = Math.cos(ang),
          sin = Math.sin(ang),
          dist = bumpReach(anchor, cos, sin) + r + rnd(1, 5)
        x = anchor.x + cos * dist
        z = anchor.z + sin * dist
      } else {
        x = rnd(2, N - 3)
        z = rnd(2, N - 3)
      }
      if (x < 1 || z < 1 || x > N - 2 || z > N - 2) continue
      const b = makeBump(P, x, z, r, P.bumpAmp * rnd(1.45, 1.75), false)
      if (groups.every((o) => separated({ bumps: [b] }, o, 0.5))) {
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
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        e = elev[i]
      if (H[i] <= 0) {
        tiles.push({ kind: 'water', h: 0, soil: 0, left: 0, b: 0 })
        continue
      }
      let kind = 'grass',
        th = FLAT_H
      const gx = (elev[i + (x < N - 1 ? 1 : 0)] - elev[i - (x > 0 ? 1 : 0)]) * 0.5,
        gz = (elev[i + (z < N - 1 ? N : 0)] - elev[i - (z > 0 ? N : 0)]) * 0.5,
        slope = Math.sqrt(gx * gx + gz * gz)
      if (e < sandT) {
        kind = 'sand'
        th = SAND_H
      } else if (e > cliffT || (e > highT - 0.03 && e < 0.7 && slope > slopeT && H[i] > 0.3)) {
        kind = 'cliff'
        th = CLIFF_H
      } else if (e > highT) {
        th = HIGHLAND_H
      }
      tiles.push({ kind, h: th, soil: 0, left: 0, b: 0 })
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
    if (c.id === homeId) coverOf[c.id] = rnd(0.34, 0.4)
    else if (c.size >= BIG_ISLAND) coverOf[c.id] = rnd(0.3, 0.39)
    else if (c.size > SMALL_ISLAND) coverOf[c.id] = rnd(0.24, 0.33)
    else coverOf[c.id] = rnd(0.15, 0.28)
  }
  return { coverOf }
}

// Stone and iron outcrops: 2-6 stone clusters (radius 2-5, density 0.5-0.9) and 1-3 iron clusters per
// settleable island, biased to high ground and coastal edges. Clusters are irregular noise blobs, not discs.
function scatterOutcrops(w) {
  const { P, tiles, elev, compOf, comps, padNear } = w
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
  const lists = comps.map(() => [])
  for (let i = 0; i < N * N; i++) if (tiles[i].h && compOf[i] >= 0) lists[compOf[i]].push(i)
  for (const c of comps) {
    if (c.size <= SMALL_ISLAND) continue
    const big = c.size >= BIG_ISLAND,
      crad = Math.sqrt(c.size / Math.PI),
      maxR = Math.min(5, Math.max(2.8, crad * 0.3)),
      stoneN = big ? pickInt(4, 6) : pickInt(3, 6),
      oreN = pickInt(2, 3)
    for (const [kind, count, rmin, rmax] of [
      ['rock', stoneN, 2.8, maxR],
      ['ore', oreN, 2.8, Math.min(5, maxR)],
    ]) {
      for (let k = 0; k < count; k++) {
        const rad = rnd(rmin, Math.max(rmin, rmax)),
          density = rnd(0.62, 0.9)
        // Weighted pick of a cluster centre: high ground and coastal edges win, with some luck.
        let cx = -1,
          cz = -1,
          best = -1e9
        for (const i of lists[c.id]) {
          const x = X(i),
            z = Z(i),
            t = tiles[i]
          if (t.kind !== 'grass' || !t.h || inHome(x, z) || nearHome(x, z) || padNear[i]) continue
          const high = clamp((elev[i] - highT * 0.55) * 3, 0, 1),
            edge = clamp(1 - dist[i] / 5, 0, 1),
            score = high * 0.5 + edge * 0.25 + roll() * 0.9
          if (score > best) {
            best = score
            cx = x
            cz = z
          }
        }
        if (cx < 0) continue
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
            if (hash2(x, z, 733 + (kind === 'ore' ? 29 : 0)) < density * (1 - 0.2 * (d / rad))) {
              t.kind = kind
              t.left = 240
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
    byComp = comps.map(() => [])
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (!t.h) continue
      const m = fbmMoist(x, z) + (waterNear[i] ? 0.38 : 0)
      moist[i] = m
      if (t.kind !== 'grass' || inHome(x, z) || padNear[i]) continue
      if (compOf[i] < 0) continue
      score[i] = fbmForest(x, z) * 0.55 + fbmClump(x, z) * 0.32 + m * 0.35 + (hash2(x, z, 777) - 0.5) * 0.16
      byComp[compOf[i]].push(i)
    }
  for (const c of comps) {
    const list = byComp[c.id]
    if (!list.length) continue
    list.sort((a, b) => score[b] - score[a] || a - b)
    const share = clamp(coverOf[c.id] * (woods ?? 1), 0, 0.95),
      k = Math.min(list.length, Math.round(share * c.size))
    for (let n = 0; n < k; n++) {
      const t = tiles[list[n]]
      t.kind = 'tree'
      t.left = 12
    }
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
  for (const [x, z, kind] of HOME_MARKS) {
    const t = tiles[index(x, z)]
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
      const i = index(32 + dx, 32 + dz)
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

// Validate every gameplay invariant and build the save-ready state. Returns null when the map must be
// re-rolled. The river paths and lake bodies are returned beside the state for tests only; they are not part
// of the game state.
function finishWorld(w, lakes) {
  const { tiles, pads, s } = w
  plantSkerryTrees(w)
  const final = labelLand(tiles)
  const homeComp = final.comps[final.compOf[index(HOME.cx | 0, HOME.cz | 0)]]
  if (!homeComp || homeComp.size < HOME_MIN_SIZE) return null
  if (countHomeFlat(tiles) < HOME_MIN_FLAT) return null
  const padded = new Map()
  for (const p of pads) {
    const cid = final.compOf[index(p.x, p.z)]
    if (cid >= 0 && !padded.has(cid)) padded.set(cid, p)
  }
  let bigCount = 0,
    smallCount = 0
  for (const c of final.comps) {
    if (c.size >= BIG_ISLAND) bigCount++
    else if (c.size > SMALL_ISLAND) smallCount++
    if (c.id === homeComp.id || c.size <= SMALL_ISLAND) continue
    if (!checkKeepClearing(c, padded.get(c.id), tiles, final.compOf)) return null
  }
  if (bigCount < BIG_MIN || bigCount > BIG_MAX) return null
  if (smallCount < SMALL_MIN || smallCount > SMALL_MAX) return null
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
  if ((w.woods ?? 1) === 1 && (trees / land < TREE_MIN || trees / land > TREE_MAX)) return null
  if (rock < ROCK_MIN || rock > ROCK_MAX) return null
  if (ore < ORE_MIN || ore > ORE_MAX) return null
  const shoals = []
  for (let i = 0; i < N * N; i++) if (tiles[i].kind === 'shoal') shoals.push(i)
  if (shoals.length < SHOAL_MIN) return null
  s.shoals = shoals
  s.isles = final.comps.filter((c) => c.size > 25).map((c) => ({ cx: c.cx, cz: c.cz, r: Math.sqrt(c.size / Math.PI) }))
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
      (water ? s.tiles[i].kind === 'water' || s.tiles[i].kind === 'shoal' : ['grass', 'sand'].includes(s.tiles[i].kind)) &&
      s.tiles[i].h === s.tiles[area[0]].h,
  )
}
