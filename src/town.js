import { world, index, cells, distance, ground, neighbors, isWater, WATER_FRESH, WATER_DEEP, X, Z, N } from './world.js'
import { book, goods, modeName, rules, DEFAULT_KINGDOM, kingdomName } from './catalog.js'
// A fresh kingdom gets a random default name derived from its map seed, so every seed rolls its own name and
// the same seed always gives the same one. The New Game form offers a random name the player can edit.
function defaultName(seed) {
  let n = (Math.imul(seed | 0, 2654435761) + 0x9e3779b9) >>> 0
  return kingdomName(() => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296)
}
export const all = (s) => Object.values(s.buildings)
export const ready = (b) => b && b.work <= 0
export const capacity = (b) => (book[b.type].store || 0) * b.level
export const count = (stock) => Object.values(stock).reduce((a, b) => a + b, 0)
// The Keep's landing supplies are usable from the moment the site is placed, even while it is being built.
export const stores = (s) => all(s).filter((b) => (ready(b) || b.type === 'keep') && capacity(b))
export const accepts = (b, k) => !book[b.type].accepts || book[b.type].accepts.includes(k)
export const hasBuilding = (s, type) => all(s).some((b) => b.type === type && ready(b))
export const hasTreasury = (s) => all(s).some((b) => ['throne', 'bigtreasure'].includes(b.type) && ready(b))
export const irrigators = ['reservoir', 'bigreservoir', 'noria']
export const canIrrigate = (s, i) =>
  all(s).some(
    (b) =>
      book[b.type]?.irrigation &&
      ready(b) &&
      !b.paused &&
      distance(b.i, i) <= book[b.type].radius,
  )
export const irrigation = canIrrigate
// A staffed Well covers a limited radius around it (water, firefighting and fertile soil).
export const wellCover = (s, i) =>
  all(s).some((b) => b.type === 'well' && ready(b) && !b.paused && distance(b.i, i) <= book.well.radius)
export const soil = (s, i) => (s.tiles[i]?.soil ?? 1) || Number(irrigation(s, i) || wellCover(s, i))
export const soilName = (s, i) => ['Barren', 'Fertile', 'Very fertile'][soil(s, i)]
export const reach = (b) => (book[b.type].range ? book[b.type].range + (b.level - 1) * 2 : 0)
export const roadType = (type) => ['road', 'stoneroad'].includes(type)
// Roads, stone roads, bridges and drawbridges count as road access for houses. A house must stand within 3 tiles
// of one of them (Chebyshev distance, like the 3-tile buildable strip beside a road in Kingdoms and Castles).
export const roadLinks = ['road', 'stoneroad', 'bridge', 'stonebridge', 'drawbridge']
export function roadNear(s, area, r = 3) {
  for (const a of area) {
    const ax = X(a),
      az = Z(a)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const j = index(ax + dx, az + dz)
        if (j < 0) continue
        const b = s.buildings[s.tiles[j].b]
        if (b && roadLinks.includes(b.type)) return true
      }
  }
  return false
}
// Roads turn themselves to face whatever they connect to (north/south runs are rotated 90°).
export function roadRot(s, i) {
  const link = (j) => {
    if (j < 0) return false
    const b = s.buildings[s.tiles[j]?.b]
    return !!b && !['wall', 'woodwall', 'stairs', 'moat', 'seagate', 'tower', 'ballista', 'greekfire'].includes(b.type)
  }
  const [e, w, so, n] = neighbors(i)
  const E = link(e), W = link(w), S = link(so), N = link(n)
  return (N || S) && !(E || W) ? 1 : N && S ? 1 : 0
}
// Fog of war: tiles within sight of the Keep, buildings, Outposts and roads are visible; the rest is hidden.
export function revealMap(s) {
  const vis = new Uint8Array(N * N)
  const mark = (cx, cz, r) => {
    const r2 = r * r
    for (let dz = -r; dz <= r; dz++) {
      const z = cz + dz
      if (z < 0 || z >= N) continue
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx
        if (x < 0 || x >= N || dx * dx + dz * dz > r2) continue
        vis[x + N * z] = 1
      }
    }
  }
  for (const b of Object.values(s.buildings)) {
    if (b.type === 'cut' || b.type === 'remove') continue
    const r =
      b.type === 'keep'
        ? 22
        : b.type === 'outpost'
          ? 16
          : b.type === 'explorership'
            ? book.explorership.radius
            : roadType(b.type)
              ? 6
              : 12
    mark(X(b.i), Z(b.i), r)
  }
  // A fleet at sea and soldiers ashore see the water and coast around them, so a locked rival war ship, the
  // coast guard and the rival watchtowers stay visible during a raid or capture.
  for (const b of Object.values(s.buildings)) {
    if (b.type !== 'warship' || !b.voyage) continue
    const path = b.voyage.path || [],
      i = path[Math.max(0, Math.min(path.length - 1, Math.round(b.voyage.t || 0)))]
    if (i != null) mark(X(i), Z(i), 10)
  }
  for (const p of s.people || []) if (p.landed && p.hp > 0) mark(X(p.i), Z(p.i), 14)
  return vis
}
export function stock(s) {
  const total = Object.fromEntries(goods.map((k) => [k, 0]))
  for (const b of stores(s)) for (const k in b.stock) total[k] += b.stock[k]
  return total
}
export const enough = (total, cost) => Object.entries(cost).every(([k, v]) => total[k] >= v)
// Improved Construction Technique (Great Library research): new buildings cost 10% less wood and 5% less stone.
export function costOf(s, d) {
  if (!s.research?.construction || !d?.cost) return d.cost || {}
  const cost = { ...d.cost }
  if (cost.wood) cost.wood = Math.max(1, Math.ceil(cost.wood * 0.9))
  if (cost.stone) cost.stone = Math.max(1, Math.ceil(cost.stone * 0.95))
  return cost
}
export function log(s, text) {
  s.log.unshift({ time: s.time, text })
  s.log.length = Math.min(20, s.log.length)
}
export function record(s, k, n) {
  // Daily books (s.flow, shown as "last day" in the ledger) and yearly books (s.yearBook, shown in the Food
  // supply report as produced / eaten / lost to exposure for the whole year).
  const side = n < 0 ? 'used' : 'made'
  s.flow[side][k] = (s.flow[side][k] || 0) + Math.abs(n)
  if (s.yearBook) s.yearBook[side][k] = (s.yearBook[side][k] || 0) + Math.abs(n)
}
export function spend(s, cost, origin = s.capital, loads) {
  if (!enough(stock(s), cost)) return false
  const order = stores(s).sort((a, b) => distance(a.i, origin) - distance(b.i, origin))
  for (let [k, n] of Object.entries(cost)) {
    record(s, k, -n)
    for (const b of order) {
      const take = Math.min(n, b.stock[k] || 0)
      if (take) {
        if (loads && k !== 'gold') loads.push({ from: b.id, k, n: take })
        b.stock[k] -= take
        n -= take
      }
      if (!n) break
    }
  }
  return true
}
export function deposit(s, k, n) {
  // Prefer a specialist store (granary, treasure room, stockpile) over a general keep.
  const order = stores(s).sort((a, b) => Number(!!book[b.type].accepts) - Number(!!book[a.type].accepts))
  for (const b of order)
    if (accepts(b, k)) {
      const m = Math.min(n, Math.max(0, capacity(b) - count(b.stock)))
      b.stock[k] = (b.stock[k] || 0) + m
      n -= m
      record(s, k, m)
      if (!n) break
    }
  return n
}
export function discard(s, k) {
  const n = Math.min(10, stock(s)[k] || 0)
  if (n) spend(s, { [k]: n })
}
export const size = (d, rot) => (rot % 2 ? [d.d, d.w] : [d.w, d.d])
export function nearby(s, i, r, fn) {
  const a = [], span = Math.ceil(r)
  for (let x = X(i) - span; x <= X(i) + span; x++)
    for (let z = Z(i) - span; z <= Z(i) + span; z++) {
      const j = index(x, z)
      if (j >= 0 && distance(i, j) <= r && fn(s.tiles[j], j)) a.push(j)
    }
  return a.sort((a, b) => distance(a, i) - distance(b, i))
}
// True when a usable resource tile touches the footprint (including diagonals).
export function touchesSource(s, area, source) {
  for (const a of area)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const j = index(X(a) + dx, Z(a) + dz)
        if (j < 0 || area.includes(j)) continue
        const t = s.tiles[j]
        if (t.kind === source && t.left > 0 && !t.b) return true
      }
  return false
}
// Land tiles that share an island with the Keep or an Outpost (settlement rights follow the island).
// Cached per revision: placement previews check every tile each frame, so a flood fill per tile is too slow.
const colonyCache = new WeakMap()
function colonySet(s) {
  const c = colonyCache.get(s)
  if (c && c.rev === s.revision) return c.set
  const set = new Set(),
    q = []
  for (const b of all(s))
    if (['keep', 'outpost'].includes(b.type))
      for (const a of b.area)
        if (!set.has(a)) {
          set.add(a)
          q.push(a)
        }
  for (let n = 0; n < q.length; n++)
    for (const k of neighbors(q[n])) {
      if (set.has(k) || !s.tiles[k]?.h) continue
      set.add(k)
      q.push(k)
    }
  colonyCache.set(s, { rev: s.revision, set })
  return set
}
export function colony(s, i) {
  return colonySet(s).has(i)
}
// Open tiles villagers can walk to from the Keep (across bridges and piers too). Cached per revision:
// placement previews check every tile each frame, so a flood fill per check would be too slow.
const reachCache = new WeakMap()
export function walkReach(s) {
  const c = reachCache.get(s)
  if (c && c.rev === s.revision) return c.set
  const set = new Set(),
    q = [],
    add = (i) => {
      if (i >= 0 && !set.has(i) && passable(s, i)) {
        set.add(i)
        q.push(i)
      }
    }
  // The Keep's (and an Outpost's) courtyard is open ground: villagers walk through it, so every open tile
  // that touches the building joins one walking region, even when the Keep sits on a ridge or narrow shore.
  for (const b of all(s)) {
    if (!['keep', 'outpost'].includes(b.type)) continue
    for (const a of b.area) add(a)
  }
  for (let n = 0; n < q.length; n++) for (const j of neighbors(q[n])) add(j)
  reachCache.set(s, { rev: s.revision, set })
  return set
}
// Nearest open tile a worker can walk to from tile i (BFS over every tile, so cliffs, water and tree clumps
// are only distance, never an obstacle): a marked tree, rock or unusable stone tile needs just its own tile.
// Cached per revision beside walkReach, because placement previews call it every frame.
const spotCache = new WeakMap()
export function openSpot(s, i) {
  let c = spotCache.get(s)
  if (!c || c.rev !== s.revision) spotCache.set(s, (c = { rev: s.revision, map: new Map() }))
  if (c.map.has(i)) return c.map.get(i)
  const reach = walkReach(s)
  const seen = new Set([i]),
    q = [i]
  let spot = null
  for (let n = 0; n < q.length && spot == null; n++)
    for (const j of neighbors(q[n])) {
      if (seen.has(j)) continue
      seen.add(j)
      if (reach.has(j)) {
        spot = j
        break
      }
      q.push(j)
    }
  c.map.set(i, spot)
  return spot
}
export function forestCount(s, area, r) {
  const found = new Set()
  for (const a of area)
    for (let x = X(a) - r; x <= X(a) + r; x++)
      for (let z = Z(a) - r; z <= Z(a) + r; z++) {
        const j = index(x, z)
        if (j < 0 || found.has(j)) continue
        const t = s.tiles[j]
        if (t.kind === 'tree' && t.left > 0 && !t.b && area.some((b) => distance(b, j) <= r)) found.add(j)
      }
  return found.size
}
export function invalid(s, type, i, rot = 0) {
  const d = book[type]
  if (!d) return 'Unknown building'
  const area = cells(i, ...size(d, rot))
  if (s.founding && type !== 'keep') return 'Choose a site for your keep first'
  if (type === 'keep' && !s.founding) return 'Your capital is already built'
  if (s.peak < d.unlock) return `Reach ${d.unlock} residents first`
  if (type === 'cut') {
    if (s.tiles[i]?.kind !== 'tree' || s.tiles[i].b) return 'Choose an unmarked tree'
    // A marked tree needs only its own tile: a cutter stands on the nearest open ground, even when the tree
    // is boxed in by other trees. The tree must be on the same landmass as the Keep or an Outpost.
    if (!colony(s, i)) return 'Mark trees on the same island as your Keep or an Outpost'
    if (openSpot(s, i) == null) return 'No walking path to this tree — cliffs or water cut it off from open ground'
    return ''
  }
  if (type === 'remove') {
    if (!['rock', 'ore', 'cliff'].includes(s.tiles[i]?.kind) || s.tiles[i].b) return 'Choose a rock, ore or unusable stone tile'
    if (!colony(s, i)) return 'Clear rock only on the same island as your Keep or an Outpost'
    if (openSpot(s, i) == null) return 'No walking path to this rock — cliffs or water cut it off from open ground'
    if (!enough(stock(s), d.cost)) return 'Need 30 wood, 45 gold and 10 tools'
    return ''
  }
  if (type === 'bridge' && s.tiles[i]?.b) {
    if (!['road', 'stoneroad', 'bridge', 'stonebridge', 'drawbridge', 'pier'].includes(s.buildings[s.tiles[i].b]?.type))
      return 'Choose clear land or shallow water'
  }
  const waterBuild = !!d.waterBuild || type === 'bridge'
  if (i < 0 || !ground(s, area, waterBuild))
    return waterBuild ? 'Needs empty shallow water' : 'Choose clear, level land'
  // Never wall in a neighbour's door: buildings touching this plot must keep an open entrance afterwards.
  // Farms and orchards need no entrance, and no entrance has to be kept for them.
  if (!d.pass) {
    const areaSet = new Set(area)
    for (const j of area.flatMap(neighbors)) {
      if (j < 0 || areaSet.has(j)) continue
      const h = s.buildings[s.tiles[j].b]
      if (!h || book[h.type].pass) continue
      if (!h.area.flatMap(neighbors).some((k) => k >= 0 && !areaSet.has(k) && passable(s, k)))
        return `Leave an entrance for the ${book[h.type].name}`
    }
    if (
      !d.grass &&
      !waterBuild &&
      !['moat', 'wall', 'woodwall', 'remove'].includes(type) &&
      !area.flatMap(neighbors).some((j) => j >= 0 && !areaSet.has(j) && passable(s, j))
    )
      return 'Leave an open entrance'
  }
  // Villagers standing on the plot do not block placement — they simply step aside.
  const edge = area.flatMap(neighbors).filter((j) => j >= 0 && !area.includes(j))
  const edgeType = (j) => s.buildings[s.tiles[j].b]?.type
  const pierTypes = ['pier', 'dock', 'bridge', 'drawbridge', 'stonebridge', 'seagate']
  if (waterBuild && !edge.some((j) => passable(s, j) || pierTypes.includes(edgeType(j))))
    return 'Start from the bank or a finished quay'
  if (d.needsDock && !all(s).some((b) => b.type === 'dock' && ready(b) && distance(b.i, i) <= 5))
    return 'Needs a Dock within 5 tiles'
  if (type === 'keep' && !edge.some((j) => passable(s, j))) return 'Leave an open entrance'
  // Workers and builders must be able to walk to the site from the Keep (across finished bridges and piers).
  // Roads, farms, orchards, walls, moats and gates need no reachable edge: nobody has to stand on them.
  const walkable = !waterBuild && !d.pass && !d.grass && !['keep', 'cut', 'remove', 'moat', 'wall', 'woodwall'].includes(type)
  if (!s.founding && walkable && !edge.some((j) => walkReach(s).has(j)))
    return colony(s, i)
      ? 'No walking path from your Keep — clear the trees or choose open ground closer to your Keep'
      : 'No walking path from your Keep — build a bridge to this island first'
  // Buildings go only on an island that holds your Keep or an Outpost (the Keep is the starting hub).
  if (!waterBuild && !['keep', 'outpost'].includes(type) && !area.some((j) => colony(s, j)))
    return 'No walking path from your Keep — build a bridge to this island first'
  // Houses (Hovel, Cottage, Manor) need road access: a road, stone road or bridge within 3 tiles of the house.
  if (d.beds && !roadNear(s, area, 3)) return 'Houses need a road within 3 tiles'
  // Charcoal makers smoke: they must stand at least 3 tiles from every house (two tiles is refused, three is
  // allowed, diagonal steps count), so a kiln never sits right beside a home.
  if (['kiln', 'bigkiln'].includes(type)) {
    const near = all(s).some(
      (h) => book[h.type].beds && h.area.some((a) => area.some((c) => Math.max(Math.abs(X(a) - X(c)), Math.abs(Z(a) - Z(c))) < 3)),
    )
    if (near) return 'Charcoal smoke: build at least 3 tiles away from houses'
  }
  if (d.requires) {
    const req = all(s).find((b) => b.type === d.requires)
    if (!req) return `Requires ${book[d.requires].name}`
    if (!ready(req)) return `Finish ${book[d.requires].name} first`
  }
  if (d.needsIrrigation && !canIrrigate(s, i)) return 'Needs a Reservoir, Large Reservoir or Noria in range'
  if (d.grass && area.some((j) => s.tiles[j].kind !== 'grass' || !soil(s, j)))
    return 'Needs fertile soil or irrigation'
  if (d.shore && !edge.some((j) => !s.tiles[j].h || edgeType(j) === 'moat')) return 'Needs a shoreline'
  if (d.fresh && !edge.some((j) => isWater(s.tiles[j]) && s.tiles[j].water === WATER_FRESH))
    return 'Needs fresh water touching it — a river or lake, not the sea'
  if (d.touchSource) {
    if (!touchesSource(s, area, d.source)) return `Needs an adjacent ${d.source === 'rock' ? 'stone' : d.source === 'ore' ? 'iron' : d.source} deposit`
  } else if (d.forest) {
    const trees = forestCount(s, area, d.forestRadius)
    if (trees < d.forest) return `Needs a grove: ${d.forest} trees within ${d.forestRadius} tiles (found ${trees})`
  } else if (d.source && !nearby(s, i, d.radius, (t) => t.kind === d.source && t.left).length)
    return `Needs ${d.source} within ${d.radius} tiles`
  if (!enough(stock(s), costOf(s, d))) return 'Insufficient materials'
  return ''
}
export function place(s, type, i, rot = 0, initial = false) {
  const d = book[type]
  const loads = []
  if (!initial && (invalid(s, type, i, rot) || !spend(s, costOf(s, d), i, loads))) return null
  if (roadType(type) || ['bridge', 'stonebridge'].includes(type)) rot = roadRot(s, i)
  const [w, h] = size(d, rot),
    area = cells(i, w, h),
    id = s.next++
  const b = {
    id,
    type,
    i,
    area,
    w,
    h,
    rot,
    stock: {},
    ...(d.pantry ? { pantry: {} } : {}),
    loads,
    staff: 0,
    residents: 0,
    work: initial ? 0 : d.work,
    fullWork: d.work,
    hp: d.hp,
    level: 1,
    progress: 0,
    fire: 0,
    active: false,
    paused: false,
    cool: 0,
    builtAt: initial ? s.time : 0,
    placedAt: s.time,
    knowledge: 0,
    burials: 0,
  }
  for (const j of area) s.tiles[j].b = id
  if (s.scorches?.length) {
    const plot = new Set(area)
    s.scorches = s.scorches.filter((sc) => !plot.has(sc.i))
  }
  // Anyone standing on the new plot simply steps out to the nearest open tile beside it.
  const out = [...new Set(area.flatMap(neighbors))].filter((j) => j >= 0 && !area.includes(j) && passable(s, j))
  if (out.length)
    for (const p of [...(s.people || []), ...(s.enemies || [])])
      if (area.includes(p.i)) {
        p.i = out[(p.id || 0) % out.length]
        p.path = null
        p.dest = null
        p.step = 0
        p.retry = 0
      }
  if (type === 'warship') b.voyage = null
  s.buildings[id] = b
  if (type === 'keep') s.capital = area[4]
  s.revision++
  return b
}
export function remove(s, b, attack = false) {
  if (!attack && b.type === 'keep') return
  if (!attack && b.type === 'bridge' && s.people.some((p) => p.i === b.i)) {
    log(s, 'Wait for residents to cross before removing the bridge.')
    return
  }
  if (b.type === 'keep') s.lost = 'The Keep has fallen.'
  // A building that burns down leaves a scorch patch; rebuilding over it clears the patch.
  if (attack && b.fire > 0 && !['wall', 'woodwall', 'gate', 'woodgate', 'moat', 'seagate', 'stairs'].includes(b.type)) {
    s.scorches ??= []
    for (const j of b.area) if (s.tiles[j]?.h) s.scorches.push({ i: j, t: s.time })
    if (s.scorches.length > 90) s.scorches.splice(0, s.scorches.length - 90)
  }
  // A fleet ship at its dock releases its soldiers back to their posts; a sunk ship's crew is already gone.
  if (b.type === 'warship' && !attack)
    for (const p of s.people || [])
      if (p.ship === b.id) {
        p.ship = 0
        p.landed = false
        p.path = null
        p.dest = null
        p.step = 0
        p.status = p.archer ? 'Archer' : 'Guard'
      }
  for (const j of b.area) s.tiles[j].b = 0
  if (b.type === 'moat') for (const j of b.area) s.tiles[j].kind = 'grass'
  delete s.buildings[b.id]
  if (['throne', 'bigtreasure'].includes(b.type) && !hasTreasury(s)) s.tax = 0
  s.revision++
  if (!attack && !ready(b)) {
    // An unfinished site returns its full cost. An upgrade or repair in progress returns only the upgrade
    // or repair cost; the building itself stays paid for.
    const refund = b.upgrading ? rules.upgrade : b.repairing ? { wood: rules.repair } : book[b.type].cost
    b.upgrading = false
    b.repairing = false
    for (const [k, v] of Object.entries(refund)) {
      const left = deposit(s, k, v)
      if (left) log(s, `No room to refund ${left} ${k}.`)
    }
  }
  if (attack) log(s, `${book[b.type].name} destroyed!`)
}
// Upgrades and repairs are real builder work: half the building's original build time. The change applies
// when builders finish the job (build() completes the work). Repairs clear the fire at once.
export function improve(s, b, repair = false) {
  const d = book[b.type]
  if (!ready(b) || b.upgrading || b.repairing) return false
  if (repair) {
    if ((b.hp >= d.hp * b.level && !b.fire) || !spend(s, { wood: rules.repair }, b.i)) return false
    b.fire = 0
    b.repairing = true
  } else {
    if (
      b.level > 1 ||
      !(d.store || d.beds || d.range || d.out || b.type === 'wall') ||
      !spend(s, rules.upgrade, b.i)
    )
      return false
    b.upgrading = true
  }
  b.loads = []
  b.work = b.fullWork = Math.max(1, d.work / 2)
  s.revision++
  return true
}
export function build(s, b, dt) {
  if (ready(b)) return
  b.work = Math.max(0, b.work - dt)
  if (!b.work) {
    b.builtAt = s.time
    b.limit = undefined // construction crew target gives way to the finished building's job count
    b.boost = 0
    const d = book[b.type]
    if (b.upgrading) {
      b.upgrading = false
      b.level++
      b.hp = d.hp * b.level
      log(s, `${d.name} upgraded`)
    } else if (b.repairing) {
      b.repairing = false
      b.hp = d.hp * b.level
      b.fire = 0
      log(s, `${d.name} repaired`)
    } else {
      log(s, `${d.name} completed`)
      if (b.type === 'keep') log(s, `${s.kingdom || DEFAULT_KINGDOM} has grown into a Quiet Hamlet!`)
    }
    s.revision++
  }
}
export function passable(s, i, enemy = false) {
  const t = s.tiles[i],
    b = s.buildings[t?.b]
  if (!t) return false
  if (b) {
    const blocked = ['gate', 'woodgate', 'seagate']
    const boarding = ['bridge', 'pier', 'drawbridge', 'stonebridge']
    // A farm site is open field from the start so it never splits an island while it is being built.
    const open = book[b.type].pass || (b.type === 'farm' && !ready(b))
    // Enemies never walk through courtyards: villagers use the Keep and Outpost gates, raiders must breach them.
    return (
      !!open &&
      (!enemy || (!blocked.includes(b.type) && !['keep', 'outpost'].includes(b.type))) &&
      (!boarding.includes(b.type) || ready(b))
    )
  }
  // Vikings can wade through shallow fresh and salt water, but never deep water.
  if (enemy && isWater(t)) return t.kind === 'water' && t.water !== WATER_DEEP
  return t.kind === 'grass'
}
export function settlement(seed = 71, mode = 'Summon', woods = 1, pioneer = false) {
  const s = {
    ...world(seed, woods),
    version: 1,
    initialSeed: seed,
    kingdom: defaultName(seed),
    mode: modeName(mode),
    pioneer,
    founding: pioneer,
    time: 0,
    next: 1,
    people: [],
    guests: [],
    buildings: {},
    capital: index(31, 31),
    enemies: [],
    shots: [],
    peak: 0,
    tax: 0,
    festival: 0,
    festivals: [],
    research: {},
    achievements: {},
    mood: {},
    dragonSeen: null,
    nextDragon: null,
    season: -1,
    corpses: [],
    scorches: [],
    joy: 70,
    flow: { made: {}, used: {} },
    yearBook: { made: {}, used: {}, eaten: 0, exposure: 0 },
    lastYear: null,
    last: null,
    log: [],
    lost: '',
  }
  // Every starter building is placed by offsets from the hamlet centre tile (the Keep's centre tile), so
  // the whole hamlet travels with the rolled home plateau.
  const hx = s.home?.x ?? 31,
    hz = s.home?.z ?? 31,
    put = (t, dx, dz, r = 0) => place(s, t, index(hx + dx, hz + dz), r, true)
  s.land = 0
  if (pioneer) return s
  const keep = put('keep', -1, -1)
  keep.stock = { wood: 53, stone: 27, grain: 32, bread: 30, gold: 18, tools: 4 }
  for (let dx = -5; dx <= 6; dx++) put('road', dx, 2)
  for (let dz = -4; dz <= 5; dz++) if (dz !== 2) put('road', -2, dz)
  for (let dx = -1; dx <= 5; dx++) put('road', dx, -2)
  put('hovel', -3, 1)
  put('hovel', -4, 1)
  put('hovel', -1, 3)
  put('well', 1, 3)
  put('logger', -4, -4)
  put('quarry', 3, -4)
  put('farm', -4, -1)
  put('farm', 3, -1)
  put('mill', 2, 1)
  put('granary', 5, 0)
  put('orchard', 0, -4)
  put('tower', 4, 3)
  put('warehouse', -4, 3)
  log(s, 'Your banner rises over the bay.')
  return s
}
