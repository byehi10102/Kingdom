import test from 'node:test'
import assert from 'node:assert/strict'
import { world, worldDetails, N, X, Z, BIG_ISLAND, neighbors, WATER_FRESH, WATER_SALT, WATER_DEEP } from '../src/world.js'
import { settlement } from '../src/town.js'

const seeds = [1, 5, 7, 42, 71, 128, 2024, 31337]

// ---------------------------------------------------------------------------------------------
// Geometry helpers (mirror the generator's validation: PCA elongation, convex-hull bays, channel BFS)
// ---------------------------------------------------------------------------------------------
// All landmasses of a world, each with its tile list, size and centre, biggest first.
function landComponents(w) {
  const seen = new Uint8Array(N * N),
    comps = []
  for (let i = 0; i < N * N; i++) {
    if (seen[i] || !w.tiles[i].h) continue
    const q = [i]
    seen[i] = 1
    let sx = 0,
      sz = 0
    for (let n = 0; n < q.length; n++) {
      const j = q[n]
      sx += X(j)
      sz += Z(j)
      for (const k of neighbors(j))
        if (!seen[k] && w.tiles[k].h) (seen[k] = 1), q.push(k)
    }
    comps.push({ list: q, size: q.length, cx: sx / q.length, cz: sz / q.length })
  }
  return comps.sort((a, b) => b.size - a.size)
}

// Long axis / short axis of a landmass from its second moments.
function elongation(comp) {
  let sxx = 0,
    szz = 0,
    sxz = 0
  for (const i of comp.list) {
    const dx = X(i) - comp.cx,
      dz = Z(i) - comp.cz
    sxx += dx * dx
    szz += dz * dz
    sxz += dx * dz
  }
  sxx /= comp.size
  szz /= comp.size
  sxz /= comp.size
  const tr = sxx + szz,
    det = sxx * szz - sxz * sxz,
    disc = Math.sqrt(Math.max(0, (tr * tr) / 4 - det)),
    l1 = tr / 2 + disc,
    l2 = Math.max(1e-9, tr / 2 - disc),
    // minor-axis direction for the width measurement
    ang = 0.5 * Math.atan2(2 * sxz, sxx - szz),
    vx = -Math.sin(ang),
    vz = Math.cos(ang)
  let minV = 1e9,
    maxV = -1e9
  for (const i of comp.list) {
    const v = (X(i) - comp.cx) * vx + (Z(i) - comp.cz) * vz
    minV = Math.min(minV, v)
    maxV = Math.max(maxV, v)
  }
  return { ratio: Math.sqrt(l1 / l2), width: maxV - minV }
}

function convexHull(points) {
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
function seaMask(w) {
  const sea = new Uint8Array(N * N),
    q = []
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      if (x !== 0 && z !== 0 && x !== N - 1 && z !== N - 1) continue
      const i = x + N * z
      if (!w.tiles[i].h && !sea[i]) (sea[i] = 1), q.push(i)
    }
  for (let k = 0; k < q.length; k++) {
    const j = q[k],
      x = X(j),
      z = Z(j)
    for (const r of [x < N - 1 ? j + 1 : -1, x > 0 ? j - 1 : -1, z < N - 1 ? j + N : -1, z > 0 ? j - N : -1])
      if (r >= 0 && !sea[r] && !w.tiles[r].h) (sea[r] = 1), q.push(r)
  }
  return sea
}

// Deep bays: sea water inside the island's convex hull (water bridged over by the hull). The penetration of a
// hull water tile is its distance to the hull edge; the depth ratio is max penetration / island width. A deep
// bay reaches >= 0.35 of the width toward the middle. `deep` counts the connected hull-water regions >= 0.35.
function bayInfo(w, comp, sea) {
  const { width: W } = elongation(comp),
    hull = convexHull(comp.list.map((i) => [X(i), Z(i)])),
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
      if (w.tiles[i].h || !sea[i]) continue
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
    if (best / W >= 0.32) deep++
  }
  return { depth: maxRatio, deep }
}

// Narrowest water channel (tiles) between two landmasses: 8-way BFS over water from a's coast tiles.
function channelGap(w, a, b) {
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
        if (!w.tiles[xx + N * zz].h) coast = true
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
        if (w.tiles[r].h || dist[r] >= 0) continue
        dist[r] = d + 1
        q.push(r)
      }
  }
  return best
}

// Per-seed facts used by several tests; each seed is built once.
const cache = new Map()
function facts(seed) {
  if (cache.has(seed)) return cache.get(seed)
  const details = worldDetails(seed, 1),
    w = details.world,
    comps = landComponents(w),
    islands = comps.filter((c) => c.size > 25),
    land = comps.reduce((n, c) => n + c.size, 0),
    homeTile = w.home.x + N * w.home.z,
    home = comps.find((c) => c.list.includes(homeTile))
  const sea = seaMask(w)
  const owner = new Int32Array(N * N).fill(-1)
  comps.forEach((c, k) => {
    for (const i of c.list) owner[i] = k
  })
  const lakeOwner = (body) => {
    for (const i of body) for (const j of neighbors(i)) if (owner[j] >= 0) return comps[owner[j]]
    return null
  }
  const lakesOf = (c) => details.lakes.filter((b) => lakeOwner(b) === c)
  const bays = new Map(islands.map((c) => [c, bayInfo(w, c, sea)]))
  const gaps = new Map()
  for (const c of islands) {
    let nearest = 1e9
    for (const o of islands) {
      if (c === o) continue
      const g = channelGap(w, c, o)
      gaps.set(`${islands.indexOf(c)}-${islands.indexOf(o)}`, g)
      if (g < nearest) nearest = g
    }
    gaps.set(`nearest-${islands.indexOf(c)}`, nearest)
  }
  let tree = 0,
    interior = 0,
    isolated = 0,
    rock = 0,
    ore = 0,
    cliff = 0,
    cliffLinked = 0,
    shoal = 0,
    barren = 0,
    openFertile = 0,
    openVery = 0,
    edge = 1e9
  const kinds = {},
    water = [0, 0, 0]
  const isTree = (x, z) => x >= 0 && z >= 0 && x < N && z < N && w.tiles[x + N * z].kind === 'tree'
  const isCliff = (x, z) => x >= 0 && z >= 0 && x < N && z < N && w.tiles[x + N * z].kind === 'cliff'
  for (const c of comps)
    for (const i of c.list) edge = Math.min(edge, X(i), Z(i), N - 1 - X(i), N - 1 - Z(i))
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const i = x + N * z,
        t = w.tiles[i]
      kinds[t.kind] = (kinds[t.kind] || 0) + 1
      if (t.h) {
        if (t.soil === 0) barren++
        else if (t.kind === 'grass') {
          openFertile++
          if (t.soil === 2) openVery++
        }
      }
      if (t.kind === 'rock') rock++
      else if (t.kind === 'ore') ore++
      else if (t.kind === 'shoal') shoal++
      if (t.kind === 'water') water[t.water ?? WATER_DEEP]++
      if (t.kind === 'cliff') {
        cliff++
        let n = 0
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && isCliff(x + dx, z + dz)) n++
        if (n >= 2) cliffLinked++
      }
      if (!isTree(x, z)) continue
      tree++
      let n = 0
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && isTree(x + dx, z + dz)) n++
      if (n >= 5) interior++
      if (n <= 1) isolated++
    }
  const res = {
    details,
    w,
    comps,
    islands,
    land,
    home,
    sea,
    bays,
    lakesOf,
    gaps,
    kinds,
    water,
    edge,
    tree,
    forestInterior: tree ? interior / tree : 0,
    forestIsolated: tree ? isolated / tree : 0,
    rock,
    ore,
    cliff,
    cliffLinked: cliff ? cliffLinked / cliff : 0,
    shoal,
    barren,
    openFertile,
    openVery,
    elongation: elongation(home),
  }
  cache.set(seed, res)
  return res
}

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------
test('islands use only the tile types of the Tiles reference: grass, water, trees, stone, iron, fish shoals and unusable stone', () => {
  const ALLOWED = ['grass', 'water', 'cliff', 'tree', 'rock', 'ore', 'shoal']
  const shapes = new Set()
  for (const seed of seeds) {
    const f = facts(seed),
      w = f.w
    for (const k of Object.keys(f.kinds)) assert(ALLOWED.includes(k), `seed ${seed} has unexpected tile type "${k}"`)
    for (const k of ALLOWED) assert(f.kinds[k] > 0, `seed ${seed} has ${k} tiles`)
    // No beach sand and no raised highland tier any more: land is grass at one height, or tall dark rock.
    assert(!('sand' in f.kinds) && !('highland' in f.kinds), `seed ${seed} has no sand or highland tiles`)
    for (const t of w.tiles) {
      if (t.kind === 'cliff') assert.equal(t.h, 0.56, 'unusable stone stands tall')
      else if (t.kind === 'water' || t.kind === 'shoal') assert.equal(t.h, 0, 'water is flat')
      else assert.equal(t.h, 0.32, `${t.kind} sits on level ground`)
    }
    // Water has all three classes: fresh inland water, salt coastal sea and deep open sea.
    for (const cls of [WATER_FRESH, WATER_SALT, WATER_DEEP]) assert(f.water[cls] > 0, `seed ${seed} has water class ${cls}`)
    assert(f.water[WATER_DEEP] > f.water[WATER_SALT], `seed ${seed}: most of the sea is deep water`)
    shapes.add(w.tiles.map((t) => (t.h ? '#' : '.')).join(''))
  }
  assert.equal(shapes.size, seeds.length, 'every seed makes a different coastline')
})

test('every world has four islands of similar size, all large', () => {
  for (const seed of seeds) {
    const f = facts(seed),
      big = f.islands
    assert.equal(big.length, 4, `seed ${seed}: ${big.length} islands over 25 tiles (want exactly 4)`)
    const home = f.home
    assert(home && big.includes(home), `seed ${seed}: the hamlet sits on one of the four main islands`)
    for (let k = 0; k < big.length; k++) {
      const share = big[k].size / f.land
      assert(share >= 0.19 && share <= 0.31, `seed ${seed}: island ${k + 1} is ${(share * 100).toFixed(1)}% of the land (want 19-31%)`)
      assert(big[k].size >= BIG_ISLAND, `seed ${seed}: every main island is large (r >= 18)`)
    }
    const even = big[0].size / big[3].size
    assert(even <= 1.45, `seed ${seed}: biggest island is ${even.toFixed(2)} times the smallest (want <= 1.45)`)
    assert(home.size / f.land >= 0.19, `seed ${seed}: the home island is a full-size island`)
    const landShare = f.land / (N * N)
    assert(landShare >= 0.22 && landShare <= 0.36, `seed ${seed}: land covers ${(landShare * 100).toFixed(1)}% of the map (want 22-36%)`)
    assert.equal(f.w.isles.length, 4, `seed ${seed}: isles lists the four main islands`)
    for (const c of f.w.isles) assert(c.r >= 18, `seed ${seed}: isle radius ${c.r.toFixed(1)} (want >= 18)`)
  }
})

test('no island touches or is cut off by the map edge: open sea all around, at least 6 tiles to the border', () => {
  for (const seed of seeds) {
    const f = facts(seed)
    assert(f.edge >= 6, `seed ${seed}: land comes within ${f.edge} tiles of the map border (want >= 6)`)
    // The outer 6-tile ring of the map is all open water.
    for (let z = 0; z < N; z++)
      for (let x = 0; x < N; x++) {
        if (x >= 6 && z >= 6 && x <= N - 7 && z <= N - 7) continue
        const t = f.w.tiles[x + N * z]
        assert(!t.h, `seed ${seed}: border ring tile (${x}, ${z}) is ${t.kind}, want water`)
      }
    // Every main island's bounding box sits well inside the map.
    for (const c of f.islands) {
      let x0 = N,
        z0 = N,
        x1 = -1,
        z1 = -1
      for (const i of c.list) {
        x0 = Math.min(x0, X(i))
        x1 = Math.max(x1, X(i))
        z0 = Math.min(z0, Z(i))
        z1 = Math.max(z1, Z(i))
      }
      assert(x0 >= 6 && z0 >= 6 && x1 <= N - 7 && z1 <= N - 7, `seed ${seed}: island bbox ${x0}..${x1} x ${z0}..${z1} stays off the border`)
    }
  }
})

test('every main island is elongated, though thick-armed rather than a snake', () => {
  for (const seed of seeds) {
    const f = facts(seed)
    for (const c of f.islands) {
      const e = elongation(c).ratio
      assert(e >= 1.18 && e <= 2.35, `seed ${seed}: island at (${c.cx.toFixed(0)}, ${c.cz.toFixed(0)}) elongation ${e.toFixed(2)} (want 1.18-2.35)`)
    }
  }
})

test('big negative shapes: every main island has 1-2 deep bays reaching 32% of its width and at most 4 inland lakes', () => {
  let lakeTotal = 0
  for (const seed of seeds) {
    const f = facts(seed)
    for (const c of f.islands) {
      const bay = f.bays.get(c)
      assert(bay.depth >= 0.32, `seed ${seed}: island ${f.islands.indexOf(c) + 1} bay depth ${(bay.depth * 100).toFixed(0)}% of its width (want >= 32%)`)
      assert(bay.deep >= 1 && bay.deep <= 2, `seed ${seed}: island ${f.islands.indexOf(c) + 1} has ${bay.deep} deep bays (want 1-2)`)
      const lakes = f.lakesOf(c).length
      assert(lakes >= 0 && lakes <= 4, `seed ${seed}: island ${f.islands.indexOf(c) + 1} has ${lakes} inland lakes (want 0-4)`)
    }
    const homeBay = f.bays.get(f.home)
    assert(homeBay && homeBay.depth >= 0.32, `seed ${seed}: the home island has a deep bay`)
    lakeTotal += f.details.lakes.length
  }
  assert(lakeTotal > 0, 'seeds have inland lakes')
})

test('islands sit far apart: every channel is at least 10 tiles wide and every island has a neighbour within 34', () => {
  let wide = 0
  for (const seed of seeds) {
    const f = facts(seed)
    let minChannel = 1e9
    for (let a = 0; a < f.islands.length; a++)
      for (let b = a + 1; b < f.islands.length; b++) {
        const g = f.gaps.get(`${a}-${b}`)
        assert(g >= 10, `seed ${seed}: islands ${a + 1} and ${b + 1} are only ${g} tiles apart (want 10 or more)`)
        if (g < minChannel) minChannel = g
      }
    for (let a = 0; a < f.islands.length; a++)
      assert(f.gaps.get(`nearest-${a}`) <= 34, `seed ${seed}: island ${a + 1} has no neighbour within 34 tiles (nearest gap ${f.gaps.get(`nearest-${a}`)} tiles)`)
    if (minChannel <= 25) wide++
  }
  assert(wide >= 6, `the narrowest channel is 10-25 tiles in ${wide} of ${seeds.length} seeds; want at least 6`)
})

test('the home hamlet moves across the map while keeping its level plateau and starter resources', () => {
  const centres = new Set(),
    xs = [],
    zs = []
  for (const seed of seeds) {
    const f = facts(seed),
      w = f.w,
      { x, z } = w.home
    assert(Number.isInteger(x) && Number.isInteger(z), `seed ${seed}: home is a tile coordinate`)
    assert(x >= 24 && x <= N - 25 && z >= 24 && z <= N - 25, `seed ${seed}: the hamlet stays inside the map (${x}, ${z})`)
    centres.add(`${x},${z}`)
    xs.push(x)
    zs.push(z)
    // The plateau: plenty of level buildable ground around the hamlet centre.
    let flat = 0
    for (let dz = -10; dz <= 10; dz++)
      for (let dx = -10; dx <= 10; dx++) {
        if ((dx * dx) / 110 + (dz * dz) / 80 > 1) continue
        const t = w.tiles[x + 1 + dx + N * (z + 1 + dz)]
        if (t && t.h === 0.32 && !t.left) flat++
      }
    assert(flat >= 190, `seed ${seed}: home plateau has ${flat} level buildable tiles (want >= 190)`)
    // The keep-centre tile and the starter groves, stone and ore sit beside the hamlet at fixed offsets.
    assert.equal(w.tiles[x + N * z].h, 0.32, `seed ${seed}: the keep-centre tile is level ground`)
    const at = (dx, dz) => w.tiles[x + dx + N * (z + dz)]
    for (const [dx, dz] of [[-5, -3], [8, 2], [1, -6], [6, 6], [-7, 1]]) assert.equal(at(dx, dz).kind, 'tree', `seed ${seed}: starter tree at (${dx}, ${dz})`)
    for (const [dx, dz] of [[4, -5], [5, -5]]) assert.equal(at(dx, dz).kind, 'rock', `seed ${seed}: starter stone at (${dx}, ${dz})`)
    assert.equal(at(7, -3).kind, 'ore', `seed ${seed}: starter iron at (7, -3)`)
  }
  assert(centres.size >= 6, `the hamlet centre varies across seeds: ${centres.size} distinct spots out of ${seeds.length}`)
  assert(Math.max(...xs) - Math.min(...xs) >= 20, `home x spreads across the map (${Math.min(...xs)}..${Math.max(...xs)})`)
  assert(Math.max(...zs) - Math.min(...zs) >= 20, `home z spreads across the map (${Math.min(...zs)}..${Math.max(...zs)})`)
  assert(!xs.every((x) => x < 128) && !zs.every((z) => z < 128), 'home lands in different corners of the map')
})

test('interior variation: clean forest regions, scattered dark rock patches instead of noise', () => {
  for (const seed of seeds) {
    const f = facts(seed)
    assert(f.tree > 2400 && f.tree < 6000, `seed ${seed}: ${f.tree} tree tiles`)
    assert(f.forestInterior >= 0.8, `seed ${seed}: ${(f.forestInterior * 100).toFixed(0)}% of trees sit inside forest regions (want >= 80%)`)
    assert(f.forestIsolated <= 0.02, `seed ${seed}: ${(f.forestIsolated * 100).toFixed(1)}% of trees are lone trees (want <= 2%)`)
    assert(f.cliff > 0, `seed ${seed}: unusable stone patches exist`)
    assert(f.cliff < f.land * 0.1, `seed ${seed}: ${f.cliff} cliff tiles is too much rock for ${f.land} land tiles`)
    assert(f.cliffLinked >= 0.85, `seed ${seed}: ${(f.cliffLinked * 100).toFixed(0)}% of cliff tiles join a rock patch (want >= 85%)`)
    assert(f.shoal > 0, `seed ${seed}: coastal shallows hold shoals`)
  }
})

test('unusable stone comes as 1-3 little scattered groups per island, never one big field', () => {
  for (const seed of seeds) {
    const f = facts(seed),
      w = f.w,
      t = w.tiles,
      // Every 8-connected group of dark rock tiles, with its size and span.
      seen = new Uint8Array(N * N),
      groups = []
    for (let i = 0; i < N * N; i++) {
      if (t[i].kind !== 'cliff' || seen[i]) continue
      const q = [i]
      seen[i] = 1
      let minx = N,
        maxx = 0,
        minz = N,
        maxz = 0
      for (let h = 0; h < q.length; h++) {
        const j = q[h],
          x = X(j),
          z = Z(j)
        minx = Math.min(minx, x)
        maxx = Math.max(maxx, x)
        minz = Math.min(minz, z)
        maxz = Math.max(maxz, z)
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx,
              nz = z + dz
            if (nx < 0 || nz < 0 || nx >= N || nz >= N) continue
            const k = nx + N * nz
            if (t[k].kind === 'cliff' && !seen[k]) (seen[k] = 1), q.push(k)
          }
      }
      groups.push({ n: q.length, tile: i, w: maxx - minx + 1, h: maxz - minz + 1 })
    }
    assert(groups.length > 0, `seed ${seed}: some unusable stone exists`)
    for (const g of groups) {
      assert(g.n <= 30, `seed ${seed}: a rock group of ${g.n} tiles is too big (want <= 30)`)
      assert(g.w <= 7 && g.h <= 7, `seed ${seed}: a rock group spans ${g.w}x${g.h} tiles (want <= 7x7)`)
    }
    // Each of the four main islands holds 1-3 little groups, and every group stands on a main island.
    const onIsland = new Map(f.islands.map((c) => [c, 0]))
    for (const g of groups) {
      const c = f.islands.find((o) => o.list.includes(g.tile))
      assert(c, `seed ${seed}: a rock group stands outside the main islands`)
      onIsland.set(c, onIsland.get(c) + 1)
    }
    for (const c of f.islands) {
      const n = onIsland.get(c)
      assert(n >= 1 && n <= 3, `seed ${seed}: an island around (${c.cx.toFixed(0)}, ${c.cz.toFixed(0)}) has ${n} rock groups (want 1-3)`)
    }
  }
})

test('every land tile is fertile or very fertile: new maps have no muddy brown barren soil', () => {
  for (const seed of seeds) {
    const f = facts(seed)
    assert.equal(f.barren, 0, `seed ${seed}: ${f.barren} barren soil tiles (want 0)`)
    assert(f.openFertile / f.land >= 0.57, `seed ${seed}: open fertile and very fertile grass is ${((f.openFertile / f.land) * 100).toFixed(1)}% of the land (want >= 57%)`)
    assert(f.openVery / f.land >= 0.17, `seed ${seed}: open very fertile grass is ${((f.openVery / f.land) * 100).toFixed(1)}% of the land (want >= 17%)`)
  }
})

test('every seed hits the land, forest and outcrop targets and keeps ragged coasts', () => {
  for (const seed of seeds) {
    const f = facts(seed)
    const treeShare = f.tree / f.land
    assert(treeShare >= 0.15 && treeShare <= 0.26, `seed ${seed}: trees cover ${(treeShare * 100).toFixed(1)}% of the land (want 15-26%)`)
    assert(f.rock >= 300 && f.rock <= 600, `seed ${seed}: ${f.rock} stone outcrop tiles (want 300-600)`)
    assert(f.ore >= 150 && f.ore <= 350, `seed ${seed}: ${f.ore} iron outcrop tiles (want 150-350)`)
    for (const c of f.islands) {
      // Ragged coasts: a circle scores 1.0; every main island stays well below 0.7.
      let per = 0
      for (const i of c.list) {
        const x = X(i),
          z = Z(i)
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx,
            nz = z + dz
          if (nx < 0 || nz < 0 || nx >= N || nz >= N || !f.w.tiles[nx + N * nz].h) per++
        }
      }
      const compact = (4 * Math.PI * c.size) / (per * per)
      assert(compact < 0.7, `seed ${seed}: island at (${c.cx.toFixed(0)}, ${c.cz.toFixed(0)}) is too round (compactness ${compact.toFixed(2)})`)
    }
  }
})

test('rivers run to the sea and lakes sit inland; both hold fish', () => {
  for (const seed of seeds) {
    const { world: w, rivers, lakes } = worldDetails(seed, 1)
    assert.deepEqual(w, world(seed, 1), 'worldDetails builds the same world as world')
    assert(rivers.length >= 1, `seed ${seed} has at least one river`)
    assert(Array.isArray(lakes), `seed ${seed} reports its lakes`)
    for (const path of rivers) {
      assert(path.length >= 6, 'a river is a real stream, not a puddle')
      assert(
        path.every((i) => w.tiles[i].h === 0),
        'river tiles are water tiles',
      )
      assert(
        path.some((i) => w.tiles[i].kind === 'shoal' && w.tiles[i].left > 0),
        'every river has a fish shoal',
      )
    }
    for (const body of lakes) {
      assert(
        body.every((i) => w.tiles[i].h === 0),
        'lake tiles are water tiles',
      )
      assert(
        body.every((i) => X(i) > 0 && Z(i) > 0 && X(i) < N - 1 && Z(i) < N - 1),
        'an inland lake never touches the open sea at the map border',
      )
      assert(
        body.some((i) => w.tiles[i].kind === 'shoal' && w.tiles[i].left > 0),
        'every lake has a fish shoal',
      )
    }
  }
})

test('river and lake lists are test-only and stay out of the game state', () => {
  assert(!('rivers' in world(71, 1)) && !('lakes' in world(71, 1)), 'world() returns no river or lake lists')
  assert('home' in world(71, 1), 'world() reports the home hamlet tile')
  const s = settlement(71)
  const saved = JSON.parse(JSON.stringify(s))
  assert(!('rivers' in saved) && !('lakes' in saved), 'a new settlement holds no river or lake lists')
})

test('every main island is irregular: the home island is big and the other three keep a level Keep clearing', () => {
  for (const seed of seeds) {
    const f = facts(seed),
      w = f.w,
      home = f.home
    assert(home.size >= 1000, `seed ${seed}: home landmass is big enough for a kingdom`)
    // Perimeter walk: a circle scores 1.0. Bent, lobed islands score far less.
    let per = 0
    for (const i of home.list) {
      const x = X(i),
        z = Z(i)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx,
          nz = z + dz
        if (nx < 0 || nz < 0 || nx >= N || nz >= N || !w.tiles[nx + N * nz].h) per++
      }
    }
    const compact = (4 * Math.PI * home.size) / (per * per)
    assert(compact < 0.75, `seed ${seed}: home island is not a near-circle (compactness ${compact.toFixed(2)})`)
    // The other three main islands each carry a 3x3 level clearing for a Keep / outpost.
    const big = w.isles.filter((c) => c.r >= 18)
    assert.equal(big.length, 4, `seed ${seed}: 4 large islands`)
    for (const c of big) {
      const near = home.list.some((i) => Math.hypot(X(i) - c.cx, Z(i) - c.cz) < 4)
      if (near) continue
      let pad = false
      for (let z = Math.max(1, Math.floor(c.cz - 9)); z <= Math.min(N - 2, c.cz + 9) && !pad; z++)
        for (let x = Math.max(1, Math.floor(c.cx - 9)); x <= Math.min(N - 2, c.cx + 9) && !pad; x++) {
          let ok = true
          for (let dz = -1; dz <= 1 && ok; dz++)
            for (let dx = -1; dx <= 1 && ok; dx++) {
              const t = w.tiles[x + dx + N * (z + dz)]
              if (t.h !== 0.32 || t.kind !== 'grass') ok = false
            }
          pad = ok
        }
      assert(pad, `seed ${seed}: large island at (${c.cx.toFixed(0)}, ${c.cz.toFixed(0)}) keeps a level 3x3 Keep clearing`)
    }
  }
})

test('every seed keeps exactly four large islands by the r >= 18 rule the picker and Greyhaven use', () => {
  // Seeds 80, 275 and 351 once slipped under the old area threshold (> 1000 vs r >= 18 = area 1018).
  const check = (seed) => {
    const w = world(seed, 1)
    const big = w.isles.filter((c) => c.r >= 18).length
    assert.equal(big, 4, `seed ${seed}: ${big} large islands`)
  }
  for (let seed = 1; seed <= 12; seed++) check(seed)
  for (const seed of [80, 275, 351, 2024, 31337]) check(seed)
})
