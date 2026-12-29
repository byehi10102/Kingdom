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
  remove,
  deposit,
  log,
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
  const [k, n] = Object.entries(p.cargo)[0]
  transfer(s, p, k, n, dt)
}
export function harvest(s, b) {
  const soils = b.area.map((i) => soil(s, i))
  if (soils.includes(0)) return 0
  const richness = soils.reduce((n, v) => n + v, 0) / b.area.length
  const mill =
    b.type === 'farm' &&
    all(s).some(
      (m) =>
        m.type === 'mill' && ready(m) && m.staff && !m.paused && b.area.some((i) => distance(i, m.i) < 1.5),
    )
  return (Math.round(Object.values(book[b.type].out)[0] * richness) + (mill ? book.mill.bonus : 0)) * b.level
}
// Construction has no crew cap: every builder can fetch and carry their own batch of materials, so the
// more builders a site has, the faster the loads arrive and the faster it rises.
function construct(s, p, b, dt) {
  if (p.haul?.site === b.id) {
    p.status = `Hauling ${p.haul.n} ${p.haul.k}`
    if (!walk(s, p, entrances(s, b), `unload${b.id}`, dt)) return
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
  if (b.type === 'remove') {
    p.status = 'Clearing rock'
    if (!walk(s, p, entrances(s, b), `clear${b.id}`, dt)) return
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
    let goals = entrances(s, b)
    // Choose a reachable chopping spot once per job/revision. A tree inside a thick clump may have no
    // reachable neighbour, so chop it from the nearest reachable open tile on a ring around the tree.
    if (p.cutFor !== b.id || p.cutRev !== s.revision) {
      p.cutFor = b.id
      p.cutRev = s.revision
      p.cutGoal = goals.find((j) => route(s, p.i, [j])) ?? null
      if (p.cutGoal == null)
        search: for (let r = 2; r <= 8; r++) {
          const ring = []
          for (let dz = -r; dz <= r; dz++)
            for (let dx = -r; dx <= r; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue
              const j = index(X(b.i) + dx, Z(b.i) + dz)
              if (j >= 0 && passable(s, j)) ring.push(j)
            }
          for (const j of ring)
            if (route(s, p.i, [j])) {
              p.cutGoal = j
              break search
            }
        }
    }
    if (p.cutGoal != null) goals = [p.cutGoal]
    if (!walk(s, p, goals, `build${b.id}:${goals[0] ?? 0}`, dt)) return
  } else {
    p.status = 'Building'
    if (!walk(s, p, entrances(s, b), `build${b.id}`, dt)) return
    build(s, b, dt)
    return
  }
  b.work -= dt
  if (b.work > 0) return
  const t = s.tiles[b.i]
  p.cargo.wood = t.left
  p.returning = true
  record(s, 'wood', t.left)
  Object.assign(t, { kind: 'grass', left: 0, stump: true })
  s.land++
  remove(s, b)
}
// At the end of each year (every four seasons) staffed farms and orchards bring in a big bonus harvest.
export function yearEnd(s) {
  const bonus = {}
  for (const b of all(s)) {
    const d = book[b.type]
    if (!d?.yearBonus || !d.out || !ready(b) || b.paused || !b.staff) continue
    const k = Object.keys(d.out)[0]
    const base = d.grass ? harvest(s, b) : d.out[k] * b.level
    const amount = base * d.yearBonus
    if (amount <= 0) continue
    const left = deposit(s, k, amount)
    bonus[k] = (bonus[k] || 0) + amount - left
    if (left) log(s, `No room to store ${left} ${k} from the year-end farm bonus.`)
  }
  s.yearBonus = bonus
  const got = Object.entries(bonus).filter(([, n]) => n > 0)
  if (got.length) log(s, `Year’s end harvest! Yearly farm bonus: ${got.map(([k, n]) => `${n} ${k}`).join(' and ')}.`)
  return bonus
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
export function labor(s, p, b, dt) {
  const d = book[b.type]
  if (p.returning) {
    if (count(p.cargo)) {
      // Storage full: go back to work and try delivering again later instead of standing there forever.
      if (canStore(s, p)) {
        deliver(s, p, dt)
        return
      }
      p.returning = false
    } else p.returning = false
  }
  if (b.work) return construct(s, p, b, dt)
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
      const valid = (t) => t?.kind === d.source && t.left && !t.b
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
  if (!d.cycle) return
  // Fishing boats shelter from storms, as in the original game.
  if (b.type === 'fishery' && s.weather === 'Storm') {
    p.status = 'Sheltering from the storm'
    return
  }
  if (d.grass && s.season % 4 === 3) {
    p.status = 'Winter fallow'
    return
  }
  if (d.grass && b.area.some((i) => !soil(s, i))) {
    p.status = 'Needs irrigation'
    return
  }
  if (b.type === 'farm' && s.weather === 'Drought' && !b.watered) {
    p.status = 'Drought'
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
  b.progress += dt * (b.boost ? rules.gearBonus : 1) * (b.type === 'farm' && s.weather === 'Rain' ? 1.4 : 1)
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
  if (b.type === 'tavern' || b.type === 'largetavern') b.ale = s.time + 42
  for (const [k, value] of Object.entries(d.out || {})) {
    let n = d.grass ? harvest(s, b) : value * b.level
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
    p.cargo[k] = n
    record(s, k, n)
    p.returning = true
  }
}
