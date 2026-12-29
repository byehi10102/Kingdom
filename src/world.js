// Large island: radius 18 tiles (area >= 1018). The picker, rival placement and tests all use r >= 18.
export const BIG_ISLAND = Math.ceil(Math.PI * 18 * 18)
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
// Seeded 2D value noise and fBm. Nothing here keeps state after construction, so the same seed always builds
// the same world. fBm uses lacunarity 2, gain 0.5 and rolled per-octave weights, and returns roughly [-1, 1].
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
function makeFbm(roll, baseFreq, octaves) {
  const ns = [],
    wts = []
  let norm = 0
  for (let o = 0; o < octaves; o++) {
    ns.push(valueNoise(Math.floor(roll() * 2147483647)))
    const w = Math.pow(0.5, o) * (0.85 + roll() * 0.3)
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
const inHome = (x, z) => ((x - HOME.cx) / HOME.rx) ** 2 + ((z - HOME.cz) / HOME.rz) ** 2 <= 1
// Skinny rim just outside the plateau keeps coasts gentle and avoids cliffs right behind the first farms.
const nearHome = (x, z) => ((x - HOME.cx) / (HOME.rx + 2.4)) ** 2 + ((z - HOME.cz) / (HOME.rz + 2.4)) ** 2 <= 1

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

// One build attempt: roll parameters, build the heightfield, carve rivers, place forests, soil and shoals, seed
// every island that can hold a Keep, then validate. Returns null when the map fails a gameplay invariant so
// world() can simply roll the next seed.
function build(seedIn, woods) {
  const s = { seed: seedIn >>> 0, tiles: [], revision: 0 }
  const roll = () => random(s),
    rnd = (a, b) => a + roll() * (b - a),
    pickInt = (lo, hi) => lo + Math.floor(roll() * (hi - lo + 1))

  // ---- Rolled world character: octave weights come from makeFbm; here the warp, sea level, noise strength
  // and island count distribution roll too, so a "continent + skerries" seed never looks like an archipelago.
  // Warm up the LCG so neighbouring seeds do not start with near-identical rolls.
  for (let i = 0; i < 6; i++) roll()
  const style = roll()
  const extraBig = style < 0.3 ? 2 : style < 0.68 ? 3 : 4
  const seaLevel = 0.4 * rnd(0.9, 1.1)
  const noiseAmp = rnd(0.42, 0.6)
  const warpAmp = rnd(2.4, 4.4)
  const A = rnd(1.45, 1.68)
  const mainFreq = rnd(0.036, 0.048),
    moistFreq = rnd(0.028, 0.04),
    clumpFreq = rnd(0.07, 0.1),
    oreFreq = rnd(0.08, 0.12)
  const fbmMain = makeFbm(roll, mainFreq, 5)
  const fbmMoist = makeFbm(roll, moistFreq, 3)
  const fbmClump = makeFbm(roll, clumpFreq, 2)
  const fbmOre = makeFbm(roll, oreFreq, 2)
  const nWarpA = valueNoise(Math.floor(roll() * 2147483647)),
    nWarpB = valueNoise(Math.floor(roll() * 2147483647)),
    nMeander = valueNoise(Math.floor(roll() * 2147483647))
  const highT = rnd(0.48, 0.54),
    cliffT = highT + rnd(0.1, 0.15),
    slopeT = rnd(0.055, 0.08),
    sandT = 0.05

  // ---- Island groups: soft bumps max(0, 1 - (d/r)^2)^1.5. Big islands get 2-5 overlapping sub-centres
  // (a random walk from the main centre) for lobes, necks and peninsulas, plus cut-in sea inlets for bays and
  // hollow basins that become inland lakes.
  const groups = []
  const clearOfOthers = (self, x, z, r, k = 1.02, extra = 0.8) =>
    groups.every(
      (o) => o === self || o.bumps.every((b) => Math.hypot(x - b.x, z - b.z) >= k * (r + b.r) + extra),
    )
  const makeGroup = (x, z, r, lobesMin, lobesMax, inlets) => {
    const g = { bumps: [] }
    const add = (bx, bz, br, a) => {
      const b = { x: bx, z: bz, r: br, a }
      g.bumps.push(b)
      return b
    }
    add(x, z, r, A)
    const ang0 = roll() * 6.283
    let px = x,
      pz = z
    const n = pickInt(lobesMin, lobesMax)
    for (let i = 0; i < n; i++) {
      const sr = rnd(0.3, 0.46) * r * (i === 0 ? 1 : rnd(0.74, 1)),
        step = (i === 0 ? rnd(0.5, 0.84) : rnd(0.34, 0.58)) * r
      let placed = false
      for (let t = 0; t < 3 && !placed; t++) {
        const ang = ang0 + (t * Math.PI * 2) / 3 + rnd(-0.9, 0.9) + i * rnd(0.25, 0.5),
          nx = px + Math.cos(ang) * step,
          nz = pz + Math.sin(ang) * step
        if (nx < sr * 0.5 || nz < sr * 0.5 || nx > N - 1 - sr * 0.5 || nz > N - 1 - sr * 0.5) continue
        if (!clearOfOthers(g, nx, nz, sr, 1.02, 1.2)) continue
        add(nx, nz, sr, A * rnd(0.82, 1))
        px = nx
        pz = nz
        placed = true
      }
    }
    for (let i = 0; i < inlets; i++) {
      const ang = roll() * 6.283,
        dist = rnd(0.74, 0.98) * r,
        ir = rnd(0.2, 0.3) * r,
        nx = clamp(x + Math.cos(ang) * dist, ir + 1, N - 2 - ir),
        nz = clamp(z + Math.sin(ang) * dist, ir + 1, N - 2 - ir)
      // Never let an inlet eat the island's heart.
      if (Math.hypot(nx - x, nz - z) - ir * 1.15 > r * 0.36) add(nx, nz, ir, -A * rnd(0.42, 0.6))
    }
    // Inland lake basins: hollows in the same heightfield, so lakes are real dips below sea level.
    const lakes = r > 15 ? pickInt(1, 3) : 0
    for (let i = 0; i < lakes; i++) {
      for (let t = 0; t < 8; t++) {
        const ang = roll() * 6.283,
          dist = rnd(0.24, 0.56) * r,
          ir = rnd(0.15, 0.24) * r,
          nx = x + Math.cos(ang) * dist,
          nz = z + Math.sin(ang) * dist
        if (nx < ir + 1 || nz < ir + 1 || nx > N - 2 - ir || nz > N - 2 - ir) continue
        add(nx, nz, ir, -A * rnd(0.62, 0.86))
        break
      }
    }
    return g
  }

  // Home island: main bump + plateau bed + 1-2 lobes + 1-2 bays. It is never a plain circle.
  {
    const hx = 31,
      hz = 32,
      hr = rnd(26.5, 29.5)
    const g = { bumps: [], home: true }
    const add = (bx, bz, br, a) => g.bumps.push({ x: bx, z: bz, r: br, a })
    add(hx, hz, hr, A)
    add(HOME.cx, HOME.cz, rnd(16.5, 18.5), A * 0.62)
    groups.push(g)
    const ang0 = roll() * 6.283
    let px = hx,
      pz = hz
    const lobes = 1 + (roll() < 0.7 ? 1 : 0)
    for (let i = 0; i < lobes; i++) {
      const sr = rnd(0.3, 0.46) * hr,
        step = (i === 0 ? rnd(0.5, 0.78) : rnd(0.36, 0.56)) * hr
      for (let t = 0; t < 3; t++) {
        const ang = ang0 + (t * Math.PI * 2) / 3 + (i ? rnd(0.7, 1.3) : 0),
          nx = clamp(px + Math.cos(ang) * step, sr * 0.5, N - 1 - sr * 0.5),
          nz = clamp(pz + Math.sin(ang) * step, sr * 0.5, N - 1 - sr * 0.5)
        add(nx, nz, sr, A * rnd(0.82, 1))
        px = nx
        pz = nz
        break
      }
    }
    const inlets = 1 + (roll() < 0.55 ? 1 : 0)
    for (let i = 0; i < inlets; i++) {
      for (let t = 0; t < 6; t++) {
        const ang = roll() * 6.283,
          dist = rnd(0.82, 1.0) * hr,
          ir = rnd(0.2, 0.3) * hr,
          nx = hx + Math.cos(ang) * dist,
          nz = hz + Math.sin(ang) * dist
        if (dist - ir * 1.15 <= Math.max(HOME.rx, HOME.rz) + 4) continue
        if (nx < 1 || nz < 1 || nx > N - 2 || nz > N - 2) continue
        add(nx, nz, ir, -A * rnd(0.42, 0.6))
        break
      }
    }
    // A lake or two well away from the hamlet plateau.
    for (let i = 0, n = roll() < 0.55 ? pickInt(1, 2) : 0; i < n; i++) {
      for (let t = 0; t < 8; t++) {
        const ang = roll() * 6.283,
          dist = rnd(0.42, 0.62) * hr,
          ir = rnd(0.12, 0.2) * hr,
          nx = hx + Math.cos(ang) * dist,
          nz = hz + Math.sin(ang) * dist
        if (dist - ir * 1.3 < Math.max(HOME.rx, HOME.rz) + 4.5) continue
        if (nx < ir + 1 || nz < ir + 1 || nx > N - 2 - ir || nz > N - 2 - ir) continue
        add(nx, nz, ir, -A * rnd(0.62, 0.84))
        break
      }
    }
  }
  // 2-4 more large islands, each a different size and shape, placed with narrow straits allowed.
  for (let k = 0; k < extraBig; k++) {
    let g = null
    for (let shrink = 0; shrink < 5 && !g; shrink++) {
      const r = clamp((k === 0 ? rnd(23, 29.5) : rnd(21, 28) * (style > 0.68 ? 0.9 : 1)) - shrink * 1.8, 17, 30)
      for (let t = 0; t < 500 && !g; t++) {
        const x = rnd(r * 0.58, N - 1 - r * 0.58),
          z = rnd(r * 0.58, N - 1 - r * 0.58),
          gap = rnd(0.4, 2.4)
        if (clearOfOthers(null, x, z, r, 0.96, gap)) g = makeGroup(x, z, r, 3, 5, pickInt(0, 2))
      }
    }
    if (!g) return null
    groups.push(g)
  }
  // 6-11 medium islets that can each hold a Keep, placed close to the big islands and each other.
  const smallTarget = pickInt(6, 9) + (style > 0.6 ? 2 : 0)
  let smallPlaced = 0
  for (let k = 0; k < smallTarget; k++) {
    const r = rnd(10.4, 13.4),
      gap = rnd(0.8, 3.6)
    let g = null
    for (let t = 0; t < 500 && !g; t++) {
      const x = rnd(r * 0.72, N - 1 - r * 0.72),
        z = rnd(r * 0.72, N - 1 - r * 0.72)
      if (clearOfOthers(null, x, z, r, 0.98, gap)) g = makeGroup(x, z, r, 1, 3, 0)
    }
    if (g) {
      groups.push(g)
      smallPlaced++
    }
  }
  if (smallPlaced < Math.max(6, smallTarget - 1)) return null
  // A few tiny scenery skerries.
  const tinyCount = pickInt(3, 9)
  for (let k = 0; k < tinyCount; k++) {
    const r = rnd(1.3, 2.5)
    for (let t = 0; t < 120; t++) {
      const x = rnd(r + 2, N - 3 - r),
        z = rnd(r + 2, N - 3 - r)
      if (clearOfOthers(null, x, z, r, 1.0, rnd(2, 6))) {
        groups.push({ bumps: [{ x, z, r, a: 1 }], tiny: true })
        break
      }
    }
  }

  // ---- Heightfield: warped domain -> island mask + fBm - sea level. Land where H > 0.
  // Bumps are bucketed into an 8-tile grid so each tile only tests the bumps that can reach it.
  const bumps = []
  for (const g of groups) for (const b of g.bumps) bumps.push(b)
  const CS = 8,
    CG = Math.ceil(N / CS),
    cellBumps = Array.from({ length: CG * CG }, () => [])
  const reach = warpAmp * 1.15 + 1
  bumps.forEach((b, bi) => {
    const x0 = Math.max(0, Math.floor((b.x - b.r - reach) / CS)),
      x1 = Math.min(CG - 1, Math.floor((b.x + b.r + reach) / CS)),
      z0 = Math.max(0, Math.floor((b.z - b.r - reach) / CS)),
      z1 = Math.min(CG - 1, Math.floor((b.z + b.r + reach) / CS))
    for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) cellBumps[cx + CG * cz].push(bi)
  })
  const H = new Float32Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const wx = x + warpAmp * nWarpA(x * 0.02, z * 0.02),
        wz = z + warpAmp * nWarpB(x * 0.02 + 51.3, z * 0.02 - 27.1),
        cand = cellBumps[Math.floor(x / CS) + CG * Math.floor(z / CS)]
      let m = 0
      for (let k = 0; k < cand.length; k++) {
        const b = bumps[cand[k]],
          dx = (wx - b.x) / b.r,
          dz = (wz - b.z) / b.r,
          q = dx * dx + dz * dz
        if (q < 1) {
          const f = 1 - q
          m += b.a * f * Math.sqrt(f)
        }
      }
      H[x + N * z] = m + noiseAmp * fbmMain(x, z) - seaLevel
    }

  // ---- Terrain tiers from the same field: beach sand, grass, highland grass, steep/high cliff rock.
  // Elevation is compressed with e = 1 - 1/(1 + 0.75 H) so overlapping bumps read as hills without spiking.
  const elev = new Float32Array(N * N)
  for (let i = 0; i < N * N; i++) elev[i] = H[i] > 0 ? 1 - 1 / (1 + 0.75 * H[i]) : 0
  const tiles = s.tiles
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        e = elev[i]
      if (H[i] <= 0) {
        tiles.push({ kind: 'water', h: 0, soil: 0, left: 0, b: 0 })
        continue
      }
      let kind = 'grass',
        th = 0.32
      const gx = (elev[i + (x < N - 1 ? 1 : 0)] - elev[i - (x > 0 ? 1 : 0)]) * 0.5,
        gz = (elev[i + (z < N - 1 ? N : 0)] - elev[i - (z > 0 ? N : 0)]) * 0.5,
        slope = Math.sqrt(gx * gx + gz * gz)
      if (e < sandT) {
        kind = 'sand'
        th = 0.18
      } else if (e > cliffT || (e > highT - 0.03 && e < 0.7 && slope > slopeT && H[i] > 0.3)) {
        kind = 'cliff'
        th = 0.56
      } else if (e > highT) {
        th = 0.44
      }
      tiles.push({ kind, h: th, soil: 0, left: 0, b: 0 })
    }
  // The home hamlet plateau: forced dry, level grass with a soft grassy rim.
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      if (inHome(x, z)) {
        const t = tiles[i]
        t.kind = 'grass'
        t.h = 0.32
        t.left = 0
        H[i] = Math.max(H[i], 0.34)
      } else if (nearHome(x, z) && tiles[i].h > 0 && tiles[i].kind !== 'cliff') {
        const t = tiles[i]
        t.kind = 'grass'
        t.h = 0.32
        t.left = 0
      }
    }

  // ---- Rivers: 1-3 streams start on high ground and follow the downhill gradient to the sea (or a lake).
  const river = new Uint8Array(N * N)
  const riverPaths = []
  {
    const sources = []
    for (let i = 0; i < N * N; i++)
      if (elev[i] > highT - 0.03 && !inHome(X(i), Z(i))) sources.push([elev[i] + (hash2(X(i), Z(i), 991) - 0.5) * 0.08, i])
    sources.sort((a, b) => b[0] - a[0])
    // Every map gets 1-3 rivers; the first one always gets a wider search so no landmass is left dry.
    const want = 1 + (roll() < 0.6 ? 1 : 0) + (roll() < 0.3 ? 1 : 0)
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]
    for (let r = 0; r < want; r++) {
      // Try a handful of high sources; keep the first path that reaches water without touching the plateau.
      for (let attempt = 0; attempt < (r === 0 && riverPaths.length === 0 ? 70 : 30); attempt++) {
        const src = sources[Math.floor(roll() * Math.min(sources.length, 110 + attempt * 55))]
        if (!src) break
        const start = src[1]
        if (river[start] || !tiles[start].h || tiles[start].kind !== 'grass') continue
        const path = [start],
          seen = new Set([start])
        let cx = X(start),
          cz = Z(start),
          cur = H[start],
          ok = false
        for (let step = 0; step < 180; step++) {
          let best = -1,
            bestX = 0,
            bestZ = 0,
            bestScore = 1e9,
            exit = false
          for (let di = 0; di < 8; di++) {
            const dx = dirs[di][0],
              dz = dirs[di][1],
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
          if (best < 0) break
          if (exit) {
            ok = path.length >= (r === 0 ? 6 : 9)
            break
          }
          if (H[best] > cur + 0.05) break
          path.push(best)
          seen.add(best)
          cx = bestX
          cz = bestZ
          cur = H[best]
        }
        if (!ok) continue
        // Widen the lower third a little so rivers read from afar.
        const extra = []
        for (let k = Math.floor(path.length * 0.66); k < path.length; k++) {
          if (roll() > 0.34) continue
          const px = X(path[k]),
            pz = Z(path[k])
          for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
            const nx = px + dx,
              nz = pz + dz,
              j = index(nx, nz)
            if (j < 0 || H[j] <= 0.02 || river[j] || inHome(nx, nz) || seen.has(j)) continue
            extra.push(j)
            break
          }
        }
        for (const j of [...path, ...extra]) {
          if (river[j]) continue
          river[j] = 1
          const t = tiles[j]
          t.kind = 'water'
          t.h = 0
          t.left = 0
          H[j] = 0
        }
        riverPaths.push(path)
        break
      }
    }
  }

  // ---- Land components (4-connected) after rivers.
  const components = () => {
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
  let { compOf, comps } = components()
  const homeId = compOf[index(HOME.cx | 0, HOME.cz | 0)]
  if (homeId < 0) return null

  // ---- Pads: every landmass bigger than 30 tiles gets a level clearing near its centre, plus starter
  // deposits (2 stone, 1 iron, 6 trees). Big islands get a 13x13 level clearing so Greyhaven's outposts fit.
  const pads = []
  for (const c of comps) {
    if (c.id === homeId || c.size <= 30) continue
    const big = c.size >= BIG_ISLAND,
      R = big ? 6 : 2,
      side = 2 * R + 1,
      maxReclaim = big ? side * side : 8
    let best = null,
      bestScore = -1e9
    for (const i of c.list) {
      const x = X(i),
        z = Z(i)
      if (Math.abs(x - c.cx) > 9.5 || Math.abs(z - c.cz) > 9.5) continue
      let land = 0,
        hasRiver = false
      for (let dz = -R; dz <= R; dz++)
        for (let dx = -R; dx <= R; dx++) {
          const j = index(x + dx, z + dz)
          if (j < 0) continue
          // A clearing never swallows a river: the stream must stay whole and reach the sea.
          if (river[j]) hasRiver = true
          else if (tiles[j].h > 0) land++
        }
      if (hasRiver || side * side - land > maxReclaim) continue
      const score = (land / (side * side)) * 10 - Math.hypot(x - c.cx, z - c.cz) * 0.4
      if (score > bestScore) {
        bestScore = score
        best = [x, z]
      }
    }
    if (!best && !big) {
      for (const i of c.list) {
        const x = X(i),
          z = Z(i)
        let land = 0,
          hasRiver = false
        for (let dz = -2; dz <= 2; dz++)
          for (let dx = -2; dx <= 2; dx++) {
            const j = index(x + dx, z + dz)
            if (j < 0) continue
            if (river[j]) hasRiver = true
            else if (tiles[j].h > 0) land++
          }
        if (hasRiver || 25 - land > 10) continue
        const score = land * 10 - Math.hypot(x - c.cx, z - c.cz) * 0.05
        if (score > bestScore) {
          bestScore = score
          best = [x, z]
        }
      }
    }
    if (!best) return null
    const [px, pz] = best
    // Flatten the clearing (reclaiming a few water tiles if needed) into level grass.
    for (let dz = -R; dz <= R; dz++)
      for (let dx = -R; dx <= R; dx++) {
        const j = index(px + dx, pz + dz)
        if (j < 0) continue
        const t = tiles[j]
        if (!t.h) H[j] = 0.3
        t.kind = 'grass'
        t.h = 0.32
        t.left = 0
      }
    if (!big) {
      // Small islets: open up the grassy ring just outside the 5x5 pad so a Keep can always walk out.
      for (let dz = -6; dz <= 6; dz++)
        for (let dx = -6; dx <= 6; dx++) {
          if (dx * dx + dz * dz > 30) continue
          const j = index(px + dx, pz + dz)
          if (j < 0) continue
          const t = tiles[j]
          if (t.h > 0 && t.h < 0.4 && !river[j] && !inHome(px + dx, pz + dz)) {
            t.kind = 'grass'
            t.h = 0.32
            t.left = 0
          }
        }
    }
    pads.push({ x: px, z: pz, big, comp: c.id })
  }
  const padNear = new Uint8Array(N * N)
  for (const p of pads)
    for (let dz = -8; dz <= 8; dz++)
      for (let dx = -8; dx <= 8; dx++) {
        if (dx * dx + dz * dz > 64) continue
        const j = index(p.x + dx, p.z + dz)
        if (j >= 0) padNear[j] = 1
      }

  // ---- Water adjacency for moisture bonuses.
  const waterNear = new Uint8Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      if (tiles[i].h) continue
      for (let k = 0; k < 4; k++) {
        const q = k === 0 ? (x < N - 1 ? i + 1 : -1) : k === 1 ? (x > 0 ? i - 1 : -1) : k === 2 ? (z < N - 1 ? i + N : -1) : z > 0 ? i - N : -1
        if (q >= 0 && tiles[q].h) waterNear[q] |= 1
      }
    }
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      if (!tiles[i].h || waterNear[i] === 1) continue
      for (let k = 0; k < 4; k++) {
        const q = k === 0 ? (x < N - 1 ? i + 1 : -1) : k === 1 ? (x > 0 ? i - 1 : -1) : k === 2 ? (z < N - 1 ? i + N : -1) : z > 0 ? i - N : -1
        if (q >= 0 && !tiles[q].h && waterNear[q] === 0) {
          waterNear[i] |= 2
          break
        }
      }
    }

  // ---- Per-component tree cover rolled from the seed so each island has its own character.
  const coverOf = new Float32Array(comps.length)
  for (const c of comps) {
    if (c.id === homeId) coverOf[c.id] = rnd(0.26, 0.4)
    else if (c.size >= BIG_ISLAND) coverOf[c.id] = rnd(-0.22, 0.2)
    else if (c.size > 30) coverOf[c.id] = rnd(-0.2, 0.28)
    else coverOf[c.id] = rnd(0.05, 0.4)
  }
  const oreThresh = rnd(0.24, 0.4)
  // Moisture for every land tile; forest clumps, ore pockets and rock scatter on eligible grass tiles.
  const moist = new Float32Array(N * N)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z
      if (!tiles[i].h) continue
      const w = waterNear[i]
      moist[i] = fbmMoist(x, z) + (w & 1 ? 0.24 : w & 2 ? 0.1 : 0)
      const t = tiles[i]
      if (t.kind !== 'grass' || inHome(x, z) || padNear[i]) continue
      // Forest: clumpy moisture field against the island's own cover threshold.
      {
        const f = fbmClump(x, z) * 0.62 + moist[i] * 0.38,
          p = clamp((f - coverOf[compOf[i]]) * 2.4, 0, 0.9) * woods
        if (roll() < p) {
          t.kind = 'tree'
          t.left = 12
          continue
        }
      }
      // Rocks on high ground and ore in noise pockets; a light scatter everywhere on grass.
      const high = clamp((elev[i] - highT * 0.66) * 4, 0, 1)
      if (high > 0 || roll() < 0.05) {
        const oreF = fbmOre(x, z)
        if (elev[i] > highT * 0.74 && oreF > oreThresh && roll() < 0.32 * (0.5 + high)) {
          t.kind = 'ore'
          t.left = 240
        } else if (roll() < 0.006 + 0.05 * high * (0.5 + 0.5 * clamp(oreF + 0.4, 0, 1))) {
          t.kind = 'rock'
          t.left = 240
        }
      }
    }
  // Starter deposits around each pad: 2 stone, 1 iron, 6 trees, on the nearest open ground just outside the pad.
  for (const p of pads) {
    const open = []
    for (let dz = -11; dz <= 11; dz++)
      for (let dx = -11; dx <= 11; dx++) {
        const j = index(p.x + dx, p.z + dz)
        const d = Math.hypot(dx, dz)
        // Keep starter deposits off the flattened pad: outside the 5x5 small pad or the 13x13 big pad.
        if (j < 0 || Math.max(Math.abs(dx), Math.abs(dz)) <= (p.big ? 6 : 2) || d > 10.6) continue
        const t = tiles[j]
        if ((t.kind === 'grass' || t.kind === 'sand') && t.h < 0.45 && !t.left && !inHome(p.x + dx, p.z + dz))
          open.push([d, j])
      }
    open.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    let n = 0
    const place = (kind, count) => {
      for (let k = 0; k < count; k++) {
        const slot = open[n++]
        if (!slot) return
        const t = tiles[slot[1]]
        t.kind = kind
        t.left = kind === 'tree' ? 12 : 240
      }
    }
    place('rock', 2)
    place('ore', 1)
    place('tree', 6)
  }
  // Fixed wood, stone and ore beside the established hamlet.
  for (const [x, z, kind] of HOME_MARKS) {
    const t = tiles[index(x, z)]
    if (!t || !t.h) return null
    t.kind = kind
    t.left = kind === 'tree' ? 12 : 240
  }
  for (const t of tiles) if (!t.left) t.left = t.kind === 'tree' ? 12 : t.kind === 'rock' || t.kind === 'ore' ? 240 : 0

  // ---- Soil quality from the moisture field: dry ridges, ordinary grass and fertile pockets.
  const hiSoil = rnd(0.2, 0.32),
    loSoil = rnd(-0.46, -0.3)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (!t.h) continue
      const m = moist[i]
      t.soil = m > hiSoil ? 2 : m < loSoil && !inHome(x, z) && !nearHome(x, z) ? 0 : 1
    }

  // ---- Shoals: coastal shallows, lakes (water bodies not joined to the open sea) and rivers all hold fish.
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
      const bank = (x < N - 1 && tiles[i + 1].h && i + 1) || (x > 0 && tiles[i - 1].h && i - 1) || (z < N - 1 && tiles[i + N].h && i + N) || (z > 0 && tiles[i - N].h && i - N)
      if (!bank || roll() >= shoalChance[compOf[bank]]) continue
      t.kind = 'shoal'
      t.left = SHOAL_MAX - Math.floor(roll() * 25)
      isShoal[i] = 1
    }
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = tiles[i]
      if (t.h || t.kind !== 'water' || river[i]) continue
      const near =
        (x < N - 1 && isShoal[i + 1]) || (x > 0 && isShoal[i - 1]) || (z < N - 1 && isShoal[i + N]) || (z > 0 && isShoal[i - N])
      if (near && roll() < 0.14) {
        t.kind = 'shoal'
        t.left = SHOAL_MAX - Math.floor(roll() * 30)
      }
    }

  // ---- Final land components, tiny skerry trees, and validation of every gameplay invariant.
  const final = components()
  for (const c of final.comps) {
    if (c.size > 30) continue
    if (c.id === final.compOf[index(HOME.cx | 0, HOME.cz | 0)]) continue
    for (const i of c.list) {
      const t = tiles[i]
      if (t.kind === 'grass' && Math.hypot(X(i) - c.cx, Z(i) - c.cz) < Math.sqrt(c.size / Math.PI) * 0.55 && roll() < 0.55) {
        t.kind = 'tree'
        t.left = 12
      }
    }
  }
  const homeComp = final.comps[final.compOf[index(HOME.cx | 0, HOME.cz | 0)]]
  if (!homeComp || homeComp.size < 1000) return null
  let homeFlat = 0
  for (let dz = -10; dz <= 10; dz++)
    for (let dx = -10; dx <= 10; dx++) {
      if (dx * dx / 110 + dz * dz / 80 > 1) continue
      const i = index(32 + dx, 32 + dz)
      if (i < 0) continue
      const t = tiles[i]
      if (t.h === 0.32 && (t.kind === 'grass' || t.kind === 'sand') && !t.left) homeFlat++
    }
  if (homeFlat < 190) return null
  const padded = new Map()
  for (const p of pads) {
    const cid = final.compOf[index(p.x, p.z)]
    if (cid >= 0 && !padded.has(cid)) padded.set(cid, p)
  }
  let bigCount = 0,
    smallCount = 0
  for (const c of final.comps) {
    if (c.size >= BIG_ISLAND) bigCount++
    else if (c.size > 30) smallCount++
    if (c.id === homeComp.id || c.size <= 30) continue
    const p = padded.get(c.id)
    if (!p) return null
    if (c.size >= BIG_ISLAND && !p.big) return null
    // Keep clearing: 3x3 level grass, then open any cliff band that seals the island off from its pad.
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const j = index(p.x + dx, p.z + dz)
        if (j < 0) return null
        const t = tiles[j]
        if (t.h !== 0.32 || t.kind !== 'grass' || t.left) return null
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
          if (r < 0 || seen[r] || final.compOf[r] !== c.id) continue
          const t = tiles[r]
          if (t.kind !== 'grass' && t.kind !== 'sand') continue
          seen[r] = 1
          q.push(r)
        }
      }
      return q
    }
    let walk = reachTiles()
    for (let pass = 0; pass < 6 && walk.length < 86; pass++) {
      const open = new Uint8Array(N * N)
      for (const j of walk) open[j] = 1
      let changed = false
      for (const i of c.list) {
        const t = tiles[i]
        if (t.kind !== 'cliff' || inHome(X(i), Z(i))) continue
        const x = X(i),
          z = Z(i)
        if (
          !((x < N - 1 && open[i + 1]) || (x > 0 && open[i - 1]) || (z < N - 1 && open[i + N]) || (z > 0 && open[i - N]))
        )
          continue
        if (open[i]) continue
        t.kind = 'grass'
        t.h = 0.32
        t.left = 0
        changed = true
      }
      if (!changed) break
      walk = reachTiles()
    }
    // Large islands must open up almost completely; small islets only need a walkable clearing and shore.
    if (walk.length < (c.size >= BIG_ISLAND ? 85 : 55)) return null
  }
  if (bigCount < 3 || bigCount > 5) return null
  if (smallCount < 6) return null
  s.shoals = []
  for (let i = 0; i < N * N; i++) if (tiles[i].kind === 'shoal') s.shoals.push(i)
  if (s.shoals.length < 20) return null
  s.isles = final.comps.filter((c) => c.size > 25).map((c) => ({ cx: c.cx, cz: c.cz, r: Math.sqrt(c.size / Math.PI) }))
  s.rivers = riverPaths.map((p) => p.slice())
  s.lakes = lakes.map((b) => b.slice())
  return s
}

// Roll one archipelago. If an attempt fails a gameplay invariant (too few islands, a home island without
// enough level ground, an islet whose Keep clearing is sealed) the next seed is tried, so the map itself is
// rejected rather than patching its shape.
export function world(seed = 71, woods = 1) {
  for (let attempt = 0; attempt < 64; attempt++) {
    // Retries jump far ahead in seed space so a re-rolled map never duplicates a neighbouring seed's world.
    const s = build(((seed >>> 0) + attempt * 7919) >>> 0, woods)
    if (s) return s
  }
  /* c8 ignore next */
  throw new Error('Could not roll an island map for seed ' + seed)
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
