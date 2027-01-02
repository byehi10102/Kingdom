import { book, rules } from './catalog.js'
import { neighbors, distance, index, X, Z } from './world.js'
import {
  nearby,
  passable,
  stores,
  accepts,
  capacity,
  count,
  record,
  build,
  spend,
  all,
  ready,
  soil,
  irrigation,
  wellCover,
  remove,
  deposit,
  log,
  openSpot,
} from './town.js'
import { walk, entrances, nearest, route } from './routes.js'

function transfer(s, p, k, n, dt) {
  const put = n > 0
  const options = nearest(
    stores(s).filter((b) => (put ? accepts(b, k) && count(b.stock) < capacity(b) : b.stock[k] > 0)),
    p.i,
  )
  if (put) options.sort((a, b) => Number(!!book[b.type].accepts) - Number(!!book[a.type].accepts))
  const b =
    options.find((b) => p.store === b.id && p.rev === s.revision) ||
    options.find((b) => route(s, p.i, entrances(s, b)))
  if (!b) {
    p.status = put ? 'Storage full or blocked' : `Needs ${k}`
    return
  }
  p.store = b.id
  p.status = `${put ? 'Delivering' : 'Collecting'} ${k}`
  if (!walk(s, p, entrances(s, b), `stock${b.id}`, dt)) return
  p.store = 0
  const amount = put ? Math.min(n, capacity(b) - count(b.stock)) : Math.max(n, -b.stock[k])
  b.stock[k] = (b.stock[k] || 0) + amount
  if (put) {
    p.cargo[k] -= amount
    if (!p.cargo[k]) delete p.cargo[k]
  } else p.cargo[k] = (p.cargo[k] || 0) - amount
}
export function deliver(s, p, dt) {
  // Deliver whatever good still has room in a store; keep the rest until space frees up.
  const entry = Object.entries(p.cargo).find(
    ([k, n]) => n > 0 && stores(s).some((b) => accepts(b, k) && count(b.stock) < capacity(b)),
  )
  if (!entry) {
    p.status = 'Storage full'
    return
  }
  transfer(s, p, entry[0], entry[1], dt)
}
// Usable stone or iron tiles that touch the footprint (including diagonals).
export function adjacentDeposits(s, b, kind) {
  const mine = new Set(b.area),
    found = new Set()
  for (const a of b.area)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const j = index(X(a) + dx, Z(a) + dz)
        if (j < 0 || mine.has(j) || found.has(j)) continue
        const t = s.tiles[j]
        if (t?.kind === kind && t.left > 0 && !t.b) found.add(j)
      }
  return found.size
}
// A Quarry next to several stone tiles works faster: each extra deposit beside it adds stone to every
// batch (Quarry +1 up to +3, Large Quarry +2 up to +6). One adjacent deposit is the normal output.
export function depositBonus(s, b) {
  const d = book[b.type]
  if (!d.adjBonus) return 0
  return Math.min(d.adjBonus.max, Math.max(0, adjacentDeposits(s, b, d.source) - 1) * d.adjBonus.per)
}
// A master worker has three years at the same crop job (farm or orchard).
export function masterAt(s, b) {
  return s.people.some((p) => p.job === b.id && p.craft === b.type && (p.craftTime || 0) >= rules.masterAt)
}
// Annual yield of a farm or orchard at full crew. Every annual number uses the one game-speed factor
// (rules.annual = 3), so a resident eats 3 food a year and the fields feed the same number of people as in
// Kingdoms and Castles. Farm: 12 base, +3 fertile soil, +6 very fertile soil (the tile's own richness — barren
// soil gives no richness bonus even when irrigated), +9 beside a staffed Windmill, +3 irrigated or beside a
// Well, +3 for a master farmer — 12 to 33 grain a year.
// Orchard (2×2): 54 base, +3 per fertile tile (+6 very fertile), +12 irrigated or beside a Well, +12 for a
// master orchardist — 54 to 102 fruit a year. Orchards never flood.
export function harvest(s, b) {
  const level = b.level || 1,
    wet = irrigation(s, b.i) || wellCover(s, b.i)
  if (b.type === 'orchard')
    return (54 + b.area.reduce((n, i) => n + soil(s, i) * 3, 0) + (wet ? 12 : 0) + (masterAt(s, b) ? 12 : 0)) * level
  const soils = b.area.map((i) => soil(s, i))
  if (soils.includes(0)) return 0
  // Irrigation only lets barren soil grow: the richness bonus comes from the raw soil (barren +0, fertile +3,
  // very fertile +6), so an irrigated barren farm yields 12 base + 3 for irrigation.
  const richness = b.area.reduce((n, i) => n + (s.tiles[i]?.soil ?? 1), 0) / b.area.length
  const mill =
    b.type === 'farm' &&
    all(s).some(
      (m) =>
        m.type === 'mill' && ready(m) && m.staff && !m.paused && b.area.some((i) => distance(i, m.i) < 1.5),
    )
  return Math.round((12 + richness * 3 + (mill ? book.mill.bonus : 0) + (wet ? 3 : 0) + (masterAt(s, b) ? 3 : 0)) * level)
}
// Construction has no crew cap: every builder can fetch and carry their own batch of materials, so the
// more builders a site has, the faster the loads arrive and the faster it rises.
function construct(s, p, b, dt) {
  // A Rock Removal order is hauled to the nearest open ground beside the rock (the same spot the worker
  // clears it from, openSpot), so a rock boxed in by other rocks or cliffs can still be hauled to.
  const site = b.type === 'remove' ? openSpot(s, b.i) : null
  if (p.haul?.site === b.id) {
    p.status = `Hauling ${p.haul.n} ${p.haul.k}`
    if (!walk(s, p, site == null ? entrances(s, b) : [site], `unload${b.id}`, dt)) return
    p.haul = null
    return
  }
  const load = b.loads?.[0]
  if (load && load.n > 0) {
    const store = s.buildings[load.from] || s.buildings[s.tiles[s.capital].b]
    p.status = `Fetching ${load.k}`
    if (!store || !walk(s, p, entrances(s, store), 'supply' + store.id + load.k, dt)) return
    // Reserve a batch from the load when the builder reaches the store. Other builders can carry other batches.
    if (load.n > 0) {
      const take = Math.min(rules.load, load.n)
      load.n -= take
      if (!load.n) b.loads.splice(b.loads.indexOf(load), 1)
      p.haul = { site: b.id, k: load.k, from: load.from, n: take }
    }
    p.dest = null
    return
  }
  if (load) return // a load is still listed but empty; wait for the next tick to re-check
  // Trees, rocks, ore and unusable stone need only their own tile: the worker stands on the nearest open
  // ground they can walk to (openSpot), even when the target is boxed in by trees or sits on a cliff.
  if (b.type === 'cut' || b.type === 'remove') {
    if (p.cutFor !== b.id || p.cutRev !== s.revision) {
      p.cutFor = b.id
      p.cutRev = s.revision
      p.cutGoal = openSpot(s, b.i)
    }
    if (p.cutGoal == null) {
      p.status = 'No path'
      return
    }
  }
  if (b.type === 'remove') {
    p.status = 'Clearing rock'
    if (!walk(s, p, [p.cutGoal], `clear${b.id}:${p.cutGoal}`, dt)) return
    b.active = true
    b.work = Math.max(0, b.work - dt)
    if (b.work <= 0) {
      const t = s.tiles[b.i]
      Object.assign(t, { kind: 'grass', left: 0, soil: Math.max(1, t.soil || 1), stump: false })
      s.land++
      s.revision++
      remove(s, b)
      log(s, 'The rock has been cleared.')
    }
    return
  }
  if (b.type === 'cut') {
    p.status = 'Felling tree'
    if (!walk(s, p, [p.cutGoal], `build${b.id}:${p.cutGoal}`, dt)) return
  } else {
    p.status = 'Building'
    if (!walk(s, p, entrances(s, b), `build${b.id}`, dt)) return
    build(s, b, dt)
    return
  }
  b.work -= dt
  if (b.work > 0) return
  const t = s.tiles[b.i]
  // The witch's Tree Double Yield spell doubles the wood from every tree felled during its year.
  const wood = t.left * (s.witch?.treeUntil > s.time ? 2 : 1)
  p.cargo.wood = (p.cargo.wood || 0) + wood
  p.returning = true
  record(s, 'wood', wood)
  Object.assign(t, { kind: 'grass', left: 0, stump: true })
  s.land++
  remove(s, b)
}
// Preserve paths through the grove when a sapling fills an empty tile.
function safePlanting(s, i) {
  const exits = neighbors(i).filter((j) => passable(s, j))
  if (!exits.length) return false
  s.tiles[i].kind = 'tree'
  const connected = exits.slice(1).every((j) => route(s, exits[0], [j]))
  s.tiles[i].kind = 'grass'
  return connected
}
// True when at least one of the cargo goods has a store that accepts it and still has room.
function canStore(s, p) {
  return Object.keys(p.cargo).some((k) => stores(s).some((b) => accepts(b, k) && count(b.stock) < capacity(b)))
}
// Farm and orchard crops grow on an annual yield: each worker gathers one unit per trip, at a rate of
// (annual yield ÷ crew) units per year, accrued evenly over the 9 growing days (rules.growing) so the
// field delivers its full yearly yield before winter, then lies fallow. A master worker (3 years at the
// same crop) raises the yield.
function crop(s, p, b, dt) {
  const d = book[b.type]
  if (s.season % 4 === 3) {
    p.status = 'Winter fallow'
    return
  }
  if (b.area.some((i) => !soil(s, i))) {
    p.status = 'Needs irrigation'
    return
  }
  if (b.type === 'farm' && s.weather === 'Drought' && !b.watered) {
    p.status = 'Drought'
    return
  }
  const perYear = harvest(s, b) / Math.max(1, d.jobs || 1)
  b.progress += (dt * perYear * (b.type === 'farm' && s.weather === 'Rain' ? 1.4 : 1)) / rules.growing
  if (b.progress < 1) return
  b.progress -= 1
  const k = Object.keys(d.out)[0]
  p.cargo[k] = (p.cargo[k] || 0) + 1
  record(s, k, 1)
  p.returning = true
}
export function labor(s, p, b, dt) {
  const d = book[b.type]
  if (p.returning) {
    if (count(p.cargo)) {
      // Carried goods are delivered first. If every store is full, keep the cargo and wait: it is never lost.
      if (!canStore(s, p)) {
        p.status = 'Storage full'
        return
      }
      deliver(s, p, dt)
      return
    }
    p.returning = false
  }
  if (b.work) return construct(s, p, b, dt)
  // A crew whose yearly wage was not paid stops work until the wage is paid.
  if (b.unpaid) {
    p.status = 'Wages unpaid'
    return
  }
  for (const [k, n] of Object.entries(d.input || {})) {
    const missing = n - (p.cargo[k] || 0)
    if (missing > 0) {
      transfer(s, p, k, -missing, dt)
      return
    }
  }
  let goals = entrances(s, b),
    key = `site${b.id}`
  if (d.source) {
    if (d.source === 'shoal') {
      // The hut's fishing boat goes out to the nearest shoal; the worker stays at the hut.
      const valid = (t) => t?.kind === 'shoal' && t.left > 0
      if (b.sourceRev !== s.revision || !valid(s.tiles[b.source]))
        b.source = nearby(s, b.i, d.radius, valid)[0] ?? null
      b.sourceRev = s.revision
      if (b.source == null) {
        p.status = 'No fish shoal nearby'
        return
      }
    } else {
      const valid = (t) => t?.kind === d.source && t.left
      if (b.sourceRev !== s.revision || !valid(s.tiles[b.source])) {
        b.source = nearby(s, b.i, d.radius, valid).find((i) =>
          route(
            s,
            p.i,
            neighbors(i).filter((j) => passable(s, j)),
          ),
        )
        b.sourceRev = s.revision
      }
      if (b.source == null) {
        p.status = `No reachable ${d.source}`
        return
      }
      goals = neighbors(b.source).filter((j) => passable(s, j))
      key = `dig${b.source}`
    }
  }
  p.status = 'To work'
  if (!walk(s, p, goals, key, dt)) return
  p.status = 'Working'
  b.active = true
  if (d.grass) return crop(s, p, b, dt)
  if (!d.cycle) return
  // Fishing boats shelter from storms, as in the original game.
  if (b.type === 'fishery' && s.weather === 'Storm') {
    p.status = 'Sheltering from the storm'
    return
  }
  if (
    d.source &&
    d.source !== 'shoal' &&
    !(b.boost > 0) &&
    stores(s).reduce((n, b) => n + (b.stock.tools || 0), 0) > 2 &&
    spend(s, { tools: 1 }, b.i)
  )
    b.boost = 6
  // Nothing is made while every store that accepts the output is full: the worker waits, so goods never
  // vanish into an overflowing store. The Keep is a general store and accepts every output.
  const outKeys = [...Object.keys(d.out || {}), ...Object.keys(d.altOut || {})]
  if (outKeys.length && !outKeys.some((k) => stores(s).some((v) => accepts(v, k) && count(v.stock) < capacity(v)))) {
    p.status = 'Storage full'
    return
  }
  // Improved Bread Ovens (Great Library research) makes bakers 25% faster.
  const speed = b.type === 'bakery' && s.research?.bakery ? 1.25 : 1
  b.progress += dt * speed * (b.boost ? rules.gearBonus : 1)
  if (b.progress < d.cycle) return
  b.progress = 0
  if (b.type === 'nursery') {
    const spots = nearby(
      s,
      b.i,
      d.radius,
      (t, j) =>
        !t.b &&
        t.kind === 'grass' &&
        !s.people.some((v) => v.i === j) &&
        neighbors(j).every((i) => !s.tiles[i].b),
    )
    const j =
      spots.find((i) => s.tiles[i].stump && safePlanting(s, i)) ??
      spots.reverse().find((i) => safePlanting(s, i))
    if (j != null) {
      Object.assign(s.tiles[j], { kind: 'tree', left: 12, stump: false })
      s.revision++
      s.land++
    } else p.status = 'Grove full'
    return
  }
  for (const k in d.input) {
    record(s, k, -p.cargo[k])
    delete p.cargo[k]
  }
  // A Blacksmith forges tools and armaments in turn (one batch of each).
  let produced = d.out || {}
  if (d.altOut) {
    b.makeArm = !b.makeArm
    if (b.makeArm) produced = d.altOut
  }
  for (const [k, value] of Object.entries(produced)) {
    let n = value * b.level + (d.adjBonus ? depositBonus(s, b) : 0)
    if (d.source) {
      const t = s.tiles[b.source]
      n = Math.min(n, Math.floor(t.left))
      if (n <= 0) continue
      t.left -= n
      if (b.boost) b.boost--
      if (t.left <= 0) {
        if (t.kind === 'shoal') {
          t.left = 0
        } else {
          t.stump = t.kind === 'tree'
          t.kind = 'grass'
        }
        s.revision++
        s.land++
      }
    }
    p.cargo[k] = (p.cargo[k] || 0) + n
    record(s, k, n)
    p.returning = true
  }
}
