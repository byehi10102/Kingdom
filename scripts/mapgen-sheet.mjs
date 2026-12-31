// Mapgen inspection tool: renders top-down PNGs and prints composition stats for the island generator.
// Usage: node scripts/mapgen-sheet.mjs [--no-png] [--seeds=1,5,7,42,71,128,2024,31337] [--tag=after]
// Pure Node (zlib PNG writer), no external dependencies.
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { worldDetails, N, X, Z, BIG_ISLAND, WATER_FRESH, WATER_DEEP } from '../src/world.js'

const args = process.argv.slice(2)
const opt = (name, def) => {
  const a = args.find((s) => s.startsWith('--' + name + '='))
  return a ? a.slice(name.length + 3) : def
}
const seeds = opt('seeds', '1,5,7,42,71,128,2024,31337').split(',').map(Number)
const tag = opt('tag', 'after')
const noPng = args.includes('--no-png')
const SMALL = 30

// ---------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------
function components(w) {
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
      const x = X(j),
        z = Z(j)
      if (x < N - 1 && !seen[j + 1] && w.tiles[j + 1].h) (seen[j + 1] = 1), q.push(j + 1)
      if (x > 0 && !seen[j - 1] && w.tiles[j - 1].h) (seen[j - 1] = 1), q.push(j - 1)
      if (z < N - 1 && !seen[j + N] && w.tiles[j + N].h) (seen[j + N] = 1), q.push(j + N)
      if (z > 0 && !seen[j - N] && w.tiles[j - N].h) (seen[j - N] = 1), q.push(j - N)
    }
    comps.push({ list: q, size: q.length, cx: sx / q.length, cz: sz / q.length })
  }
  return comps.sort((a, b) => b.size - a.size)
}

// Second-moment (PCA) axes of a tile list.
function pca(comp) {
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
    l2 = Math.max(1e-9, tr / 2 - disc)
  const ang = 0.5 * Math.atan2(2 * sxz, sxx - szz)
  return { l1, l2, elongation: Math.sqrt(l1 / l2), ang, ux: Math.cos(ang), uz: Math.sin(ang) }
}

// Convex hull (monotone chain) of [x, z] points, counter-clockwise.
function convexHull(points) {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower = []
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

// Deep bay metric: sea water inside the island's convex hull. A bay is water that the hull bridges over.
// Penetration = distance from a water tile to the hull edge (tiles). Depth ratio = max penetration / island
// width W (extent across the PCA minor axis): 0.35 means an inlet reaching 35% of the width into the island.
// Bays are the connected sea-water regions inside the hull that reach >= 0.2 * W.
function bays(w, comp, { sea }) {
  const pa = pca(comp)
  let minV = 1e9,
    maxV = -1e9
  for (const i of comp.list) {
    const v = (X(i) - comp.cx) * -pa.uz + (Z(i) - comp.cz) * pa.ux
    if (v < minV) minV = v
    if (v > maxV) maxV = v
  }
  const W = maxV - minV
  const hull = convexHull(comp.list.map((i) => [X(i), Z(i)]))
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
  const H = hull.length
  const insideDist = (x, z) => {
    // convex CCW polygon: inside when every edge cross >= 0
    let best = 1e9
    for (let k = 0; k < H; k++) {
      const [ax, az] = hull[k],
        [bx, bz] = hull[(k + 1) % H],
        ex = bx - ax,
        ez = bz - az,
        px = x - ax,
        pz = z - az,
        cr = ex * pz - ez * px
      if (cr < -0.01) return 0
      const len2 = ex * ex + ez * ez || 1
      const t = Math.max(0, Math.min(1, (px * ex + pz * ez) / len2))
      const dx = x - (ax + ex * t),
        dz = z - (az + ez * t)
      const d = Math.sqrt(dx * dx + dz * dz)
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
  const seen = new Uint8Array(N * N),
    bayList = []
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
    const r = best / W
    if (r >= 0.2) bayList.push(r)
    if (r > maxRatio) maxRatio = r
  }
  return { depthRatio: maxRatio, count: bayList.length, width: W, elongation: pa.elongation }
}

// Sea-connected water (4-way flood from the map border water); lakes are excluded.
function seaMask(w) {
  const n = N * N,
    sea = new Uint8Array(n),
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

// Minimum channel width between two land components: BFS over water from all coast tiles of a until b is hit.
function minChannel(w, a, b) {
  const owner = new Int32Array(N * N).fill(-1)
  for (const i of a.list) owner[i] = 0
  for (const i of b.list) owner[i] = 1
  const dist = new Int16Array(N * N).fill(-1),
    q = []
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
          const gap = d
          if (gap < best) best = gap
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

// Forest boundary cleanliness: 8-neighbour tree counts.
function forestStats(w) {
  let tree = 0,
    interior = 0,
    isolated = 0
  const isTree = (x, z) => x >= 0 && z >= 0 && x < N && z < N && w.tiles[x + N * z].kind === 'tree'
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      if (!isTree(x, z)) continue
      tree++
      let n = 0
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && isTree(x + dx, z + dz)) n++
      if (n >= 5) interior++
      if (n <= 1) isolated++
    }
  return { tree, interiorShare: tree ? interior / tree : 0, isolatedShare: tree ? isolated / tree : 0 }
}

function plateauFlat(w) {
  const h = w.home || { x: 31, z: 31 }
  let flat = 0
  for (let dz = -10; dz <= 10; dz++)
    for (let dx = -10; dx <= 10; dx++) {
      if ((dx * dx) / 110 + (dz * dz) / 80 > 1) continue
      const x = h.x + dx,
        z = h.z + dz
      if (x < 0 || z < 0 || x >= N || z >= N) continue
      const t = w.tiles[x + N * z]
      if (t.h === 0.32 && t.kind === 'grass' && !t.left) flat++
    }
  return flat
}

// ---------------------------------------------------------------------------------------------
// Stats
// ---------------------------------------------------------------------------------------------
export function stats(seed) {
  const { world: w, lakes } = worldDetails(seed, 1)
  const comps = components(w),
    main = comps.filter((c) => c.size > SMALL),
    land = comps.reduce((n, c) => n + c.size, 0)
  const home = comps.find((c) => c.list.includes((w.home?.x ?? 31) + N * (w.home?.z ?? 31))) || comps[0]
  const owner = new Int32Array(N * N).fill(-1)
  comps.forEach((c, k) => { for (const i of c.list) owner[i] = k })
  const compAt = (body) => {
    for (const i of body) {
      const x = X(i), z = Z(i)
      for (const j of [x < N - 1 ? i + 1 : -1, x > 0 ? i - 1 : -1, z < N - 1 ? i + N : -1, z > 0 ? i - N : -1])
        if (j >= 0 && owner[j] >= 0) return owner[j]
    }
    return -1
  }
  const pcaOf = new Map(main.map((c) => [c, pca(c)]))
  const sea = seaMask(w)
  const baysOf = new Map(main.map((c) => [c, bays(w, c, { sea })]))
  const lakesOf = (c) => lakes.filter((b) => compAt(b) === comps.indexOf(c)).length
  const channels = []
  for (let a = 0; a < main.length; a++) {
    let nearest = 1e9
    for (let b = 0; b < main.length; b++) {
      if (a === b) continue
      const g = minChannel(w, main[a], main[b])
      if (g < nearest) nearest = g
      if (a < b) channels.push({ a: a + 1, b: b + 1, gap: g })
    }
    channels.push({ a: a + 1, nearest })
  }
  const forest = forestStats(w)
  let rock = 0,
    ore = 0,
    cliff = 0,
    cliffLinked = 0,
    fresh = 0,
    openFertile = 0,
    openVery = 0,
    barren = 0,
    land2 = 0,
    edge = 1e9
  const isCliff = (x, z) => x >= 0 && z >= 0 && x < N && z < N && w.tiles[x + N * z].kind === 'cliff'
  for (const c of comps)
    for (const i of c.list) edge = Math.min(edge, X(i), Z(i), N - 1 - X(i), N - 1 - Z(i))
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const t = w.tiles[x + N * z]
      if (t.h) {
        land2++
        if (t.soil === 0) barren++
        else if (t.kind === 'grass') {
          openFertile++
          if (t.soil === 2) openVery++
        }
      }
      if (t.kind === 'rock') rock++
      else if (t.kind === 'ore') ore++
      else if (t.kind === 'cliff') {
        cliff++
        let n = 0
        for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if ((dx || dz) && isCliff(x + dx, z + dz)) n++
        if (n >= 2) cliffLinked++
      } else if (t.kind === 'water' && t.water === WATER_FRESH) fresh++
    }
  const cliffLinkedShare = cliff ? +(cliffLinked / cliff).toFixed(2) : 0
  const sizes = main.map((c) => c.size)
  return {
    seed,
    landPct: +(100 * land / (N * N)).toFixed(1),
    islands: main.length,
    skerries: comps.length - main.length,
    home: main.indexOf(home) + 1,
    shares: main.map((c) => +(100 * c.size / land).toFixed(1)),
    sizeRatio: +(Math.max(...sizes) / Math.min(...sizes)).toFixed(2),
    elongs: main.map((c) => +pcaOf.get(c).elongation.toFixed(2)),
    minElong: +Math.min(...main.map((c) => pcaOf.get(c).elongation)).toFixed(2),
    bays: main.map((c) => `${baysOf.get(c).depthRatio.toFixed(2)}/${baysOf.get(c).count}`),
    lakes: main.map(lakesOf).join('/'),
    fresh,
    trees: forest.tree,
    treePct: +(100 * forest.tree / land).toFixed(1),
    fertilePct: +(100 * openFertile / land2).toFixed(1),
    veryPct: +(100 * openVery / land2).toFixed(1),
    barrenPct: +(100 * barren / land2).toFixed(1),
    rock,
    ore,
    cliff,
    cliffLinked: cliffLinkedShare,
    forestInterior: +forest.interiorShare.toFixed(2),
    forestIsolated: +forest.isolatedShare.toFixed(3),
    channels: channels.map((c) => c.nearest ?? c.gap).filter((g) => g < 1000),
    nearest: channels.filter((c) => c.nearest != null).map((c) => c.nearest),
    pairGaps: channels.filter((c) => c.gap != null).map((c) => c.gap),
    minEdge: edge,
    plateau: plateauFlat(w),
  }
}

// ---------------------------------------------------------------------------------------------
// PNG output
// ---------------------------------------------------------------------------------------------
const crcTable = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
const crc32 = (buf) => {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function encodePNG(width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 2
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

// Distance-to-land for shallow water shading.
function shoreDist(w) {
  const dist = new Float32Array(N * N).fill(99),
    q = []
  for (let i = 0; i < N * N; i++)
    if (w.tiles[i].h) {
      dist[i] = 0
      q.push(i)
    }
  for (let k = 0; k < q.length; k++) {
    const j = q[k],
      x = X(j),
      z = Z(j)
    for (const r of [x < N - 1 ? j + 1 : -1, x > 0 ? j - 1 : -1, z < N - 1 ? j + N : -1, z > 0 ? j - N : -1])
      if (r >= 0 && dist[r] > dist[j] + 1) (dist[r] = dist[j] + 1), q.push(r)
  }
  return dist
}
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]
// Colours follow the Kingdoms and Castles tile list: yellow barren ground, green fertile ground, dark green
// very fertile ground, dark rock for unusable stone, dark blue deep water, mid blue fresh water, pale blue
// salt water.
const COL = {
  deep: hex(0x1d5873),
  salt: hex(0x2f7f97),
  shallow: hex(0x4398ad),
  shoal: hex(0x8fd0d0),
  fresh: hex(0x3a86c0),
  freshLight: hex(0x5aa6d4),
  dry: hex(0xd0bb63),
  grass: hex(0x7fa650),
  veryFertile: hex(0x5c8c3c),
  cliff: hex(0x5e5c57),
  tree: hex(0x2f5a30),
  treeDark: hex(0x23462a),
  rock: hex(0xbdb9aa),
  ore: hex(0xa55a3a),
}
function tileColor(w, i, sd) {
  const t = w.tiles[i]
  if (!t.h) {
    const d = sd[i]
    if (t.water === WATER_FRESH) return d <= 1.5 ? COL.freshLight : COL.fresh
    if (t.water === WATER_DEEP) return COL.deep
    if (d <= 1.5) return COL.shoal
    if (d <= 3) return COL.shallow
    return COL.salt
  }
  switch (t.kind) {
    case 'tree':
      return COL[((X(i) * 7 + Z(i) * 13) % 5) === 0 ? 'treeDark' : 'tree']
    case 'rock':
      return COL.rock
    case 'ore':
      return COL.ore
    case 'cliff':
      return COL.cliff
    case 'shoal':
      return COL.shoal
    default:
      return t.soil === 0 ? COL.dry : t.soil === 2 ? COL.veryFertile : COL.grass
  }
}
function renderWorld(w, px = 3) {
  const sd = shoreDist(w),
    size = N * px,
    rgb = Buffer.alloc(size * size * 3)
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++) {
      const c = tileColor(w, x + N * z, sd)
      for (let dz = 0; dz < px; dz++) {
        let off = ((z * px + dz) * size + x * px) * 3
        for (let dx = 0; dx < px; dx++) {
          rgb[off++] = c[0]
          rgb[off++] = c[1]
          rgb[off++] = c[2]
        }
      }
    }
  // Mark the hamlet centre with a small white cross.
  const h = w.home || { x: 31, z: 31 }
  for (let d = -4; d <= 4; d++)
    for (const [mx, mz] of [[h.x * px + 1 + d, h.z * px + 1], [h.x * px + 1, h.z * px + 1 + d]]) {
      if (mx < 0 || mz < 0 || mx >= size || mz >= size) continue
      const off = (mz * size + mx) * 3
      rgb[off] = 255
      rgb[off + 1] = 255
      rgb[off + 2] = 255
    }
  return { size, rgb }
}

if (!noPng || process.argv[1].endsWith('mapgen-sheet.mjs')) {
  const rows = []
  for (const seed of seeds) rows.push(stats(seed))
  const keys = [
    'seed', 'landPct', 'islands', 'skerries', 'home', 'shares', 'sizeRatio', 'elongs', 'minElong', 'bays', 'lakes', 'fresh',
    'trees', 'treePct', 'fertilePct', 'veryPct', 'barrenPct', 'rock', 'ore', 'cliff', 'cliffLinked', 'forestInterior', 'forestIsolated', 'nearest', 'pairGaps', 'minEdge', 'plateau',
  ]
  console.log(keys.join('\t'))
  for (const r of rows) console.log(keys.map((k) => (Array.isArray(r[k]) ? r[k].join('/') : r[k])).join('\t'))
  const avg = (k) => (rows.reduce((n, r) => n + r[k], 0) / rows.length).toFixed(2)
  console.log(
    `AVG land ${avg('landPct')}% treePct ${avg('treePct')} fertilePct ${avg('fertilePct')} veryPct ${avg('veryPct')} barrenPct ${avg('barrenPct')} ` +
      `rock ${avg('rock')} ore ${avg('ore')} cliff ${avg('cliff')} minElong ${avg('minElong')} nearest ${(rows.reduce((n, r) => n + Math.max(...r.nearest), 0) / rows.length).toFixed(1)} forestInterior ${avg('forestInterior')}`,
  )
  const fails = []
  for (const r of rows) {
    const bad = (msg) => fails.push(`seed ${r.seed}: ${msg}`)
    if (r.islands !== 4) bad(`islands ${r.islands}`)
    if (r.landPct < 22 || r.landPct > 36) bad(`land ${r.landPct}%`)
    if (Math.max(...r.shares) < 42 || Math.max(...r.shares) > 66) bad(`dominant share ${Math.max(...r.shares)}%`)
    if (Math.min(...r.shares.slice(1)) < 9 || Math.max(...r.shares.slice(1)) > 23) bad(`shares ${r.shares.join('/')}`)
    if (r.minElong < 1.18 || Math.max(...r.elongs) > 2.35) bad(`elong ${r.elongs.join('/')}`)
    if (r.rock < 300 || r.rock > 600) bad(`rock ${r.rock}`)
    if (r.ore < 150 || r.ore > 350) bad(`ore ${r.ore}`)
    if (r.treePct < 15 || r.treePct > 26) bad(`trees ${r.treePct}%`)
    if (r.fertilePct < 57) bad(`fertile ${r.fertilePct}%`)
    if (r.veryPct < 17) bad(`very fertile ${r.veryPct}%`)
    if (r.barrenPct > 20) bad(`barren ${r.barrenPct}%`)
    if (r.minEdge < 6) bad(`edge ${r.minEdge}`)
    if (Math.max(...r.nearest) > 34) bad(`nearest ${r.nearest.join('/')}`)
    if (Math.min(...r.pairGaps) < 10) bad(`gap ${r.pairGaps.join('/')}`)
  }
  console.log('FAILS:', fails.length ? fails.join(' | ') : 'none')
  if (!noPng) {
    mkdirSync('docs/mapgen', { recursive: true })
    const px = 3,
      size = N * px,
      cols = Math.min(4, seeds.length),
      rowsN = Math.ceil(seeds.length / cols),
      sheet = Buffer.alloc(size * cols * size * rowsN * 3, 12)
    seeds.forEach((seed, k) => {
      const { world: w } = worldDetails(seed, 1),
        { rgb } = renderWorld(w, px)
      writeFileSync(`docs/mapgen/${tag}-seed-${seed}.png`, encodePNG(size, size, rgb))
      const ox = (k % cols) * size,
        oy = Math.floor(k / cols) * size
      for (let y = 0; y < size; y++)
        rgb.copy(sheet, ((oy + y) * size * cols + ox) * 3, y * size * 3, (y + 1) * size * 3)
    })
    writeFileSync(`docs/mapgen/${tag}-sheet.png`, encodePNG(size * cols, size * rowsN, sheet))
    console.log(`wrote docs/mapgen/${tag}-seed-*.png and docs/mapgen/${tag}-sheet.png`)
  }
}
