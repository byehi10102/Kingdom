import { start, population, resident, assign } from './people.js'
import {
  deposit,
  log,
  record,
  all,
  remove,
  spend,
  ready,
  passable,
  nearby,
  stores,
  count,
  capacity,
  place,
  accepts,
  hasTreasury,
  colony,
  walkReach,
  stock,
  revealMap,
} from './town.js'
import { index, random, distance, cells, neighbors, N, X, Z, SHOAL_MAX } from './world.js'
import { rules, book, modeName, food, foes } from './catalog.js'
import { combat, raid } from './combat.js'
import { council } from './council.js'
import { route } from './routes.js'

const RIVAL_NAMES = ['Greyhaven', 'Valeholm', 'Dunmarch']
const RIVAL_CAP = 30
const RIVAL_WAR_PERIOD = 150
// Player fleet: each Warship carries up to 6 soldiers, sails at 1.6 tiles/s and fights rival war ships at sea.
const FLEET_CAP = 6
const FLEET_SPEED = 1.6
const FLEET_ATTACK = 6
const RIVAL_SHIP_HP = 70
const RIVAL_SHIP_ATTACK = 8
// A rival's war ship grows with its town: hull and damage rise with population.
const rivalShipHp = (r) => 50 + (r?.pop || 5) * 2
const rivalShipAttack = (r) => RIVAL_SHIP_ATTACK + Math.floor((r?.pop || 5) / 10)
const CAPTURE_TIME = 10
const RAID_LOOT_FALLBACK = 24
// Raid loot cap: up to half the rival's treasury, never more than 10 gold plus 1.5 per resident (18 at 5, 25 at 10, 40 at 20, 55 at 30).
export const raidLootCap = (r) => Math.min(Math.floor(((r && r.gold) || 0) * 0.5), 10 + Math.ceil(((r && r.pop) || 0) * 1.5))
// Peace costs 15 gold plus half the rival's population (17 at 5 residents, 30 at 30).
export const peaceCost = (r) => 15 + Math.floor(((r && r.pop) || 0) / 2)
// Values the building panel reads to explain the fleet.
export const FLEET = { cap: FLEET_CAP, speed: FLEET_SPEED, captureTime: CAPTURE_TIME, loot: RAID_LOOT_FALLBACK, lootCap: raidLootCap, peace: peaceCost, warPeriod: RIVAL_WAR_PERIOD }
const makeRival = (name) => ({ name, i: index(146, 50), pop: 5, wood: 8, grain: 15, stone: 6, gold: 12, trust: 25, war: false, captured: false, sites: [], port: null, harbor: null, seen: false, nextRaid: 0, nextTrade: 0 })
// `rival` is a read-only alias for the first rival kingdom; saves store the list once, in `rivals`.
const linkRival = (s) =>
  Object.defineProperty(s, 'rival', { get: () => s.rivals[0], enumerable: false, configurable: true })
export function game(seed, mode = 'Summon', woods, pioneer = false) {
  const s = start(seed, mode, woods, pioneer)
  s.weather = 'Clear'
  s.rugsUntil = 0
  // Three rival kingdoms — one for each of the other three large islands, never the player's island.
  s.rivals = RIVAL_NAMES.map(makeRival)
  s.rivalShips = []
  s.defenders = []
  linkRival(s)
  if (!pioneer) placeRival(s)
  // Every game has one witch's hut in the home island's woods: the established hamlet gets it now, a fresh
  // landfall gets it in found(). Then loading a save never has to add a building the running game lacks.
  if (!pioneer) placeWitch(s)
  return s
}
// Moves each rival kingdom (and its outposts) onto its own large island that is not the player's, and finds its war port.
function placeRival(s, avoid = s.capital) {
  s.rivalShips = []
  s.defenders = []
  for (const r of s.rivals) {
    for (const site of r.sites) for (const j of plot(site.i, site.type)) if (s.tiles[j]?.kind === 'rival') s.tiles[j].kind = s.tiles[j].h ? 'grass' : 'water'
    r.sites = []
    r.port = null
    r.harbor = null
    r.seen = false
    r.captured = false
    r.centre = null
    r.nextRaid = 0
    r.nextTrade = 0
  }
  const big = (s.isles || []).filter((c) => c.r >= 18).sort((a, b) => b.r - a.r)
  const far = big.filter((c) => distance(index(Math.round(c.cx), Math.round(c.cz)), avoid) > c.r * 0.85 + 10)
  if (!far.length) return false
  // Each rival opens with a keep, a cottage, a hovel, a farm and a woodcutter: the centre must leave room for all plots.
  const starter = [
    [0, -2, 'cottage'],
    [-3, -1, 'hovel'],
    [3, 0, 'farm'],
    [-3, 2, 'logger'],
  ]
  const free = (k) => k >= 0 && s.tiles[k].h === 0.32 && !s.tiles[k].b && s.tiles[k].kind !== 'rival' && s.tiles[k].kind !== 'water' && s.tiles[k].kind !== 'shoal' && s.tiles[k].kind !== 'cliff'
  const first = (s.initialSeed || 0) % far.length
  let ok = false
  for (let n = 0; n < s.rivals.length && n < far.length; n++) {
    const r = s.rivals[n],
      pick = far[(first + n) % far.length],
      cx = Math.round(pick.cx),
      cz = Math.round(pick.cz)
    let centre = -1,
      bd = 1e9
    for (let z = cz - 10; z <= cz + 10; z++)
      for (let x = cx - 10; x <= cx + 10; x++) {
        const i = index(x, z)
        if (i < 0 || s.tiles[i].kind !== 'grass' || s.tiles[i].h !== 0.32) continue
        const area = cells(i, 3, 3)
        if (area.some((j) => !free(j))) continue
        const fits = starter.every(([dx, dz, type]) => {
          const j = index(x + dx, z + dz)
          return j >= 0 && plot(j, type).every(free)
        })
        if (!fits) continue
        const d = Math.hypot(x - cx, z - cz)
        if (d < bd) {
          bd = d
          centre = i
        }
      }
    if (centre < 0) continue
    r.i = centre
    for (const [dx, dz, type] of starter) outpost(s, r, index(X(centre) + dx, Z(centre) + dz), type)
    choosePort(s, r)
    chooseHarbor(s, r)
    ok = true
  }
  return ok
}
// Any war fleet lands on a coast tile of the player's island that can reach the capital on foot.
function choosePort(s, r) {
  const coast = nearby(
    s,
    s.capital,
    28,
    (_, i) => passable(s, i) && distance(s.capital, i) > 7 && neighbors(i).some((j) => !s.tiles[j].h),
  )
  r.port = coast.find((i) => route(s, i, [s.capital], true)) ?? null
}
// A rival's home harbour: the water tile next to its settlement nearest to its Keep. Its ships set sail here.
function chooseHarbor(s, r) {
  let best = -1,
    bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    const t = s.tiles[i]
    if (t.h || t.b || t.kind === 'rival') continue
    if (!neighbors(i).some((j) => s.tiles[j].kind === 'rival' || s.tiles[j].b)) continue
    const d = distance(i, r.i)
    if (d < bd) {
      bd = d
      best = i
    }
  }
  if (best < 0)
    for (let i = 0; i < s.tiles.length; i++) {
      const t = s.tiles[i]
      if (t.h || t.b) continue
      const d = distance(i, r.i)
      if (d < bd) {
        bd = d
        best = i
      }
    }
  r.harbor = best >= 0 ? best : null
}
// Shortest water route between two sea tiles, as a list of tile indices (null when no route exists).
function seaPath(s, from, to) {
  if (from == null || to == null || from < 0 || to < 0 || s.tiles[from].h || s.tiles[to].h) return null
  const prev = new Int32Array(N * N).fill(-2),
    q = [from]
  prev[from] = -1
  for (let n = 0; n < q.length; n++) {
    const i = q[n]
    if (i === to) {
      const path = []
      for (let k = to; k >= 0; k = prev[k]) path.push(k)
      return path.reverse()
    }
    for (const j of neighbors(i)) if (prev[j] === -2 && !s.tiles[j].h && !s.tiles[j].b) {
      prev[j] = i
      q.push(j)
    }
  }
  return null
}
// Water tile a rival ship sails to: the shore beside its war landing beach, or the water beside a working dock.
function shipTarget(s, r, kind) {
  if (kind === 'war') {
    if (r.port == null) return null
    const near = nearby(s, r.port, 3, (t) => !t.h && !t.b)[0]
    return near == null ? null : { to: near, land: r.port }
  }
  const dock = all(s).find((b) => b.type === 'dock' && ready(b) && b.staff > 0 && !b.paused)
  if (!dock) return null
  const near = nearby(s, dock.i, 6, (t) => !t.h && !t.b)[0]
  return near == null ? null : { to: near, land: null }
}
const SHIP_SPEED = { war: 1.8, trade: 1.1 }
// Launch one of a rival's ships from its harbour. War ships carry a landing party; trade ships sail to your dock.
// `targets.to` lets an intercepting war ship sail to a chosen water tile instead of your landing beach.
function sendShip(s, k, kind, targets = null) {
  const r = s.rivals?.[k]
  if (!r || r.captured) return null
  if (r.harbor == null) chooseHarbor(s, r)
  if (r.harbor == null) return null
  const normal = targets?.to != null ? null : shipTarget(s, r, kind)
  const target = targets?.to != null ? { to: targets.to, land: targets.land ?? r.port ?? null } : normal
  if (!target || target.to == null) return null
  // An intercepting war ship may follow a set route (the player's own sea lane) instead of a fresh search.
  const path = targets?.path ?? seaPath(s, r.harbor, target.to)
  if (!path || path.length < 2) return null
  const ship = { id: s.next++, rival: k, kind, path, t: 0, land: target.land, hp: kind === 'war' ? rivalShipHp(r) : 40 }
  ;(s.rivalShips ||= []).push(ship)
  log(s, kind === 'war' ? `${r.name}'s war ship is approaching your coast!` : `A merchant ship from ${r.name} is sailing to your dock.`)
  return ship
}
// Advance every rival ship. A war ship lands its party at the shore; a trade ship pays gold and trust at your dock.
function updateShips(s) {
  const list = (s.rivalShips ||= [])
  for (let n = list.length - 1; n >= 0; n--) {
    const sh = list[n],
      r = s.rivals?.[sh.rival]
    if (!r || r.captured || (sh.kind === 'war' && !r.war)) {
      list.splice(n, 1)
      continue
    }
    // A war ship locked with a player fleet holds its course and fights until one ship sinks.
    if (sh.kind === 'war') {
      const sat = shipTile(sh)
      if (sat >= 0 && all(s).some((b) => b.type === 'warship' && b.voyage && b.voyage.phase !== 'landed' && b.voyage.rival === sh.rival && distance(shipTile(b.voyage), sat) <= 3)) continue
    }
    sh.t += (SHIP_SPEED[sh.kind] || 1.2) * rules.tick
    if (sh.t < sh.path.length - 1 + 1.2) continue
    list.splice(n, 1)
    if (sh.kind === 'war') {
      const before = s.enemies.length
      raid(s, 1, true, sh.rival, sh.land)
      if (s.enemies.length > before) log(s, `${r.name}'s war ship has landed on your coast!`)
    } else if (sh.kind === 'trade') {
      r.trust = Math.min(100, r.trust + 3)
      const gold = 6 + Math.min(10, Math.floor((r.pop || 0) / 4))
      deposit(s, 'gold', gold)
      log(s, `A merchant ship from ${r.name} has traded at your dock (+${gold} gold, +3 trust).`)
    }
  }
}
// ── Player fleet: warships, sea fights, landings, raids and captures ────────────────────────────────
const crewOf = (s, b) => s.people.filter((p) => p.ship === b.id && p.hp > 0)
// The rival's home centre: a passable tile beside its settlement that a landing party can reach.
function rivalCentre(s, r) {
  if (r.centre != null && passable(s, r.centre)) return r.centre
  const near = nearby(s, r.i, 6, (_, i) => passable(s, i))
  r.centre = near[0] ?? r.i
  return r.centre
}
// A shore tile on the rival island near its harbour: where your landing party goes ashore.
function landingSpot(s, r) {
  const centre = rivalCentre(s, r),
    cands = nearby(s, r.harbor, 16, (_, j) => passable(s, j))
  return cands.find((i) => route(s, i, [centre], true)) ?? cands[0] ?? null
}
const shipTile = (sh) => {
  const p = sh.path || []
  return p.length ? p[Math.max(0, Math.min(p.length - 1, Math.round(sh.t || 0)))] : -1
}
// March one soldier or defender toward a tile over open ground (units may wade the shallows).
function marchUnit(s, u, goal, speed, dt) {
  const g = passable(s, goal) ? goal : nearby(s, goal, 4, (_, j) => passable(s, j))[0]
  if (g == null) return false
  if (u.i === g) return true
  if (u.dest !== g || u.rev !== s.revision || !u.path?.length) {
    if (s.time < (u.retry || 0)) return false
    u.dest = g
    u.rev = s.revision
    u.path = route(s, u.i, [g], true)
    u.step = 0
    if (!u.path) u.retry = s.time + 1
  }
  if (!u.path?.length) return false
  u.step = (u.step || 0) + dt * speed
  while (u.step >= 1 && u.path.length) {
    u.i = u.path.shift()
    u.step -= 1
  }
  return u.i === g
}
// Rival soldiers leave their defenders' post once no landing party of yours is ashore on that island.
function clearDefenders(s, k) {
  const busy = all(s).some(
    (b) => b.type === 'warship' && b.voyage && b.voyage.rival === k && b.voyage.phase === 'landed' && s.people.some((p) => p.ship === b.id && p.landed && p.hp > 0),
  )
  if (!busy) s.defenders = (s.defenders || []).filter((d) => d.rival !== k)
}
// The rival coast guard rallies to meet a landing party: 3 defenders, more for larger towns and watchtowers.
function spawnDefenders(s, k, v) {
  const r = s.rivals[k],
    centre = rivalCentre(s, r),
    towers = rivalSites(r, 'tower')
  const want = Math.max(3, Math.min(10, 2 + Math.floor((r.pop || 0) / 5) + towers * 2))
  const spots = nearby(s, centre, 5, (_, j) => passable(s, j))
  s.defenders = (s.defenders || []).filter((d) => d.rival !== k)
  for (let n = 0; n < want; n++) {
    const at = spots[n % Math.max(1, spots.length)] ?? centre
    s.defenders.push({ id: s.next++, kind: 'rivalguard', rival: k, i: at, hp: 42, maxHp: 42, step: 0, cool: 0, delay: 0.4 + n * 0.25, path: null, dest: null })
  }
  log(s, `${r.name}'s coast guard rallies to defend the island (${want} defenders).`)
  return want
}
// Sail the fleet home: reverse the water path from where it is now.
function returnVoyage(s, b, r = s.rivals?.[b.voyage?.rival]) {
  const v = b.voyage
  if (!v) return
  for (const p of s.people)
    if (p.ship === b.id) {
      p.landed = false
      p.path = null
      p.dest = null
      p.step = 0
      p.status = 'Aboard'
    }
  if (v.phase === 'return') return
  const end = Math.max(1, Math.min(v.path.length, Math.round(v.t || 0) + 1))
  v.path = v.path.slice(0, end).reverse()
  v.t = 0
  v.phase = 'return'
  v.hold = 0
  clearDefenders(s, v.rival)
  s.revision++
  log(s, 'Your fleet sails for home.')
  return r
}
// Troops go ashore: they step onto the rival shore, and the rival coast guard comes out to fight.
function landParty(s, b, r, v) {
  const crew = crewOf(s, b)
  v.phase = 'landed'
  v.hold = 0
  v.landedAt = s.time
  if (!crew.length) return returnVoyage(s, b, r)
  const spots = [v.land, ...neighbors(v.land), ...nearby(s, v.land, 2, (_, j) => passable(s, j))].filter((j) => j >= 0 && passable(s, j))
  crew.forEach((p, n) => {
    p.landed = true
    p.i = spots[n % Math.max(1, spots.length)] ?? v.land
    p.path = null
    p.dest = null
    p.step = 0
    p.cool = 0
    p.rev = -1
    p.retry = 0
    p.status = 'Landing'
    p.insideHome = false
  })
  log(s, `Your troops land on ${r.name}'s shore!`)
  spawnDefenders(s, v.rival, v)
  s.revision++
}
// Hold the rival centre for CAPTURE_TIME seconds with the coast guard beaten: the island becomes yours.
function captureRival(s, k, b) {
  const r = s.rivals[k]
  if (!r || r.captured) return null
  r.war = false
  r.captured = true
  r.trust = 0
  r.pop = 0
  r.wood = r.stone = r.gold = r.grain = 0
  for (const site of r.sites) for (const j of plot(site.i, site.type)) if (s.tiles[j]?.kind === 'rival') s.tiles[j].kind = s.tiles[j].h ? 'grass' : 'water'
  r.sites = []
  s.defenders = (s.defenders || []).filter((d) => d.rival !== k)
  s.enemies = s.enemies.filter((e) => !(e.war && (e.rival || 0) === k))
  s.rivalShips = (s.rivalShips || []).filter((sh) => sh.rival !== k)
  // Raise an Outpost on the fallen centre so the player can settle and build on the captured island.
  const i = rivalCentre(s, r)
  let out = null
  if (i >= 0) {
    for (const j of plot(i, 'outpost')) {
      const t = s.tiles[j]
      if (t && !t.b && ['tree', 'rock', 'ore', 'cliff', 'rival'].includes(t.kind)) {
        t.kind = 'grass'
        t.left = 0
        s.land++
      }
    }
    if (plot(i, 'outpost').every((j) => j >= 0 && s.tiles[j] && !s.tiles[j].b && s.tiles[j].kind === 'grass')) out = place(s, 'outpost', i, 0, true)
  }
  s.revision++
  log(s, `${r.name} has fallen! The island now flies your banner${out ? ' and an Outpost keeps it' : ''}.`)
  // Every fleet in these waters turns for home.
  for (const ship of all(s)) if (ship.type === 'warship' && ship.voyage?.rival === k) returnVoyage(s, ship, r)
  return out
}
// Back at your dock: survivors step off, plunder is paid out, and a raided rival weakens.
function homeFromVoyage(s, b, r, v) {
  const spots = nearby(s, b.i, 6, (_, j) => passable(s, j)).filter((j) => j !== s.capital && !s.tiles[j].b)
  for (const p of s.people)
    if (p.ship === b.id) {
      p.landed = false
      p.path = null
      p.dest = null
      p.step = 0
      p.status = p.archer ? 'Archer' : 'Guard'
      p.insideHome = false
      if (!passable(s, p.i) || spots.length) p.i = spots[(p.id || 0) % Math.max(1, spots.length)] ?? s.capital
    }
  if (v.loot) {
    deposit(s, 'gold', v.loot)
    log(s, `Your fleet brings home ${v.loot} gold from ${r.name}.`)
  }
  if (r && !r.captured && v.kind === 'raid' && v.loot > 0) {
    r.pop = Math.max(2, (r.pop || 0) - Math.min(4, Math.floor(v.loot / 12)))
    r.trust = Math.max(0, (r.trust || 0) - 5)
    if (r.pop <= 2 && r.war) {
      r.war = false
      r.trust = 10
      s.enemies = s.enemies.filter((e) => !(e.war && (e.rival || 0) === v.rival))
      s.rivalShips = (s.rivalShips || []).filter((sh) => !(sh.rival === v.rival && sh.kind === 'war'))
      log(s, `${r.name} is beaten back and sues for peace.`)
    }
  }
  b.voyage = null
  s.revision++
  log(s, 'Your fleet is back at the dock.')
}
// The landing battle: your soldiers fight the coast guard, plunder or hold the centre, while towers shoot.
function landCombat(s, b, r, v, dt) {
  const troops = s.people.filter((p) => p.ship === b.id && p.landed && p.hp > 0)
  if (!troops.length) {
    if (!v.driven) {
      v.driven = true
      log(s, `${r.name}'s defenders drove off your landing party!`)
    }
    return returnVoyage(s, b, r)
  }
  const defenders = (s.defenders || []).filter((d) => d.rival === v.rival && d.hp > 0)
  const centre = rivalCentre(s, r)
  // Rival watchtowers on the island shoot at the nearest landing troops.
  for (const site of r.sites) {
    if (site.type !== 'tower' || (site.cool || 0) > s.time) continue
    const target = troops.filter((p) => distance(p.i, site.i) <= 5).sort((x, y) => distance(x.i, site.i) - distance(y.i, site.i))[0]
    if (target) {
      target.hp -= 8
      site.cool = s.time + 1.3
      s.shots.push({ time: s.time, from: site.i, to: target.i })
    }
  }
  for (const p of troops) {
    if (p.hp <= 0) continue
    p.cool = (p.cool || 0) - dt
    const target = defenders.filter((d) => d.hp > 0).sort((x, y) => distance(p.i, x.i) - distance(p.i, y.i))[0]
    if (target) {
      const d = distance(p.i, target.i)
      if (p.archer && d <= 5.5) {
        if (p.cool <= 0) {
          target.hp -= 10
          p.cool = 1.4
          p.status = 'Firing'
          s.shots.push({ time: s.time, from: p.i, to: target.i })
        }
      } else if (d <= 1.45) {
        if (p.cool <= 0) {
          target.hp -= 16
          p.cool = 1
          p.status = 'In combat'
        }
      } else {
        p.status = 'Advancing'
        marchUnit(s, p, target.i, 1.4, dt)
      }
    } else if (!defenders.length) {
      if (distance(p.i, centre) <= 2.4) {
        if (v.kind === 'capture') p.status = 'Capturing'
        else {
          p.status = 'Plundering'
          if (p.cool <= 0) {
            const take = Math.min(3, Math.max(0, (v.lootCap ?? RAID_LOOT_FALLBACK) - (v.loot || 0)), Math.max(0, r.gold || 0))
            if (take > 0) {
              r.gold -= take
              v.loot = (v.loot || 0) + take
              r.grain = Math.max(0, (r.grain || 0) - 1)
            }
            p.cool = 1.5
          }
        }
      } else {
        p.status = 'Advancing'
        marchUnit(s, p, centre, 1.4, dt)
      }
    }
  }
  if (!defenders.length) {
    if (v.kind === 'capture') {
      if (troops.some((p) => p.hp > 0 && distance(p.i, centre) <= 2.4)) {
        v.hold = (v.hold || 0) + dt
        if (v.hold >= CAPTURE_TIME) return captureRival(s, v.rival, b)
      }
    } else if ((v.loot || 0) >= (v.lootCap ?? RAID_LOOT_FALLBACK) || ((r.gold || 0) <= 0 && ((v.loot || 0) > 0 || s.time - (v.landedAt || 0) > 20))) {
      log(s, `Your troops plunder ${v.loot || 0} gold from ${r.name} and return to the ships.`)
      return returnVoyage(s, b, r)
    }
  }
  for (const d of defenders) {
    if (d.delay > 0) {
      d.delay -= dt
      continue
    }
    d.cool = (d.cool || 0) - dt
    const target = troops.filter((p) => p.hp > 0).sort((x, y) => distance(d.i, x.i) - distance(d.i, y.i))[0]
    if (!target) continue
    if (distance(d.i, target.i) <= 1.45) {
      if (d.cool <= 0) {
        target.hp -= 8
        d.cool = 1.5
      }
    } else marchUnit(s, d, target.i, 1.15, dt)
  }
  const live = (s.defenders || []).filter((d) => d.rival === v.rival && d.hp > 0).length
  for (const d of defenders) if (d.hp <= 0 && !d.fell) {
    d.fell = true
    log(s, `A ${r.name} defender falls.`)
  }
  s.defenders = (s.defenders || []).filter((d) => d.hp > 0)
  if (defenders.length && !live) log(s, `${r.name}'s defenders are beaten!`)
}
// Advance every player fleet: sail, fight rival war ships at sea, land, fight, plunder and capture.
export function updateFleet(s, dt) {
  const fleet = all(s).filter((b) => b.type === 'warship' && b.voyage)
  if (!fleet.length) {
    if ((s.defenders || []).length) s.defenders = []
    return
  }
  for (const b of fleet) {
    const v = b.voyage,
      r = s.rivals?.[v.rival]
    // A missing or captured rival sends the fleet home; a fleet already sailing home keeps its course.
    if ((!r || r.captured) && v.phase !== 'return') {
      returnVoyage(s, b, r)
      continue
    }
    if (v.phase === 'out' || v.phase === 'return') {
      // Hold the fleet while it fights a rival war ship within 3 tiles.
      const at = shipTile(v)
      const locked = at >= 0 && (s.rivalShips || []).some((sh) => sh.rival === v.rival && sh.kind === 'war' && (sh.hp ?? RIVAL_SHIP_HP) > 0 && shipTile(sh) >= 0 && distance(at, shipTile(sh)) <= 3)
      if (!locked) v.t = (v.t || 0) + FLEET_SPEED * dt
      if (v.t >= v.path.length - 1 + 1) {
        v.t = v.path.length - 1
        if (v.phase === 'out') landParty(s, b, r, v)
        else homeFromVoyage(s, b, r, v)
      }
    } else if (v.phase === 'landed') landCombat(s, b, r, v, dt)
  }
  // Sea fights: a fleet afloat and a rival war ship within 3 tiles damage each other every tick.
  for (const b of all(s).filter((x) => x.type === 'warship' && x.voyage && x.voyage.phase !== 'landed')) {
    const v = b.voyage,
      r = s.rivals?.[v.rival]
    if (!r || r.captured) continue
    const at = shipTile(v)
    if (at < 0) continue
    const crew = s.people.filter((p) => p.ship === b.id && p.hp > 0)
    const archers = crew.filter((p) => p.archer).length
    const attack = FLEET_ATTACK + crew.length * 2 + archers * 2
    for (const sh of [...(s.rivalShips || [])]) {
      if (sh.rival !== v.rival || sh.kind !== 'war' || (sh.hp ?? RIVAL_SHIP_HP) <= 0) continue
      const sat = shipTile(sh)
      if (sat < 0 || distance(at, sat) > 3) continue
      sh.hp = (sh.hp ?? RIVAL_SHIP_HP) - attack * dt
      b.hp -= rivalShipAttack(r) * dt
      // Show the locked ships exchanging shots: gold bolts from your fleet, red bolts from the war ship.
      if (s.time - (v.seaShot ?? -9) >= 0.4) {
        v.seaShot = s.time
        s.shots.push({ time: s.time, from: at, to: sat, low: true })
        s.shots.push({ time: s.time, from: sat, to: at, heavy: true, low: true })
      }
      if (sh.hp <= 0) {
        s.rivalShips = (s.rivalShips || []).filter((x) => x !== sh)
        log(s, `Your warship has sunk a war ship of ${r.name}!`)
      }
      if (b.hp <= 0) {
        for (const p of s.people.filter((p) => p.ship === b.id)) {
          p.ship = 0
          p.landed = false
          p.path = null
          p.i = s.capital
          p.hp = 0
        }
        b.voyage = null
        remove(s, b, true)
        // The rival war ship that won the fight sails on to your coast.
        const tgt = shipTarget(s, r, 'war')
        if (tgt?.to != null) {
          const rest = seaPath(s, shipTile(sh), tgt.to)
          if (rest && rest.length >= 2) {
            sh.path = rest
            sh.t = 0
            sh.land = tgt.land
          }
        }
        log(s, `Your warship was sunk by ${r.name}!`)
        break
      }
    }
  }
}
// Fleet orders from the Warship panel: embark, disembark, raid:<rival> or capture:<rival>.
export function fleetAct(s, id, act, extra = '') {
  const b = s.buildings[id]
  if (!b || b.type !== 'warship' || !ready(b)) return false
  const crew = crewOf(s, b)
  if (act === 'embark') {
    if (b.voyage) return false
    let n = 0
    for (const p of s.people) {
      if (crew.length + n >= FLEET_CAP) break
      if (!(p.guard || p.archer) || p.ship || p.hp <= 0) continue
      p.ship = b.id
      p.landed = false
      p.insideHome = false
      p.status = 'Aboard'
      n++
    }
    if (!n) return false
    log(s, `${n} ${n === 1 ? 'soldier boards' : 'soldiers board'} the warship.`)
    return true
  }
  if (act === 'disembark') {
    if (b.voyage || !crew.length) return false
    for (const p of crew) {
      p.ship = 0
      p.landed = false
      p.status = p.archer ? 'Archer' : 'Guard'
    }
    log(s, 'Your soldiers return to their posts.')
    return true
  }
  if (act === 'raid' || act === 'capture') {
    const k = +extra,
      r = s.rivals?.[k]
    if (b.voyage || !r || r.captured || !r.seen) return false
    if (r.harbor == null) chooseHarbor(s, r)
    if (r.harbor == null) return false
    if (crew.length < (act === 'capture' ? 3 : 1)) return false
    const path = seaPath(s, b.i, r.harbor)
    if (!path || path.length < 2) return false
    const land = landingSpot(s, r)
    if (land == null) return false
    b.voyage = { rival: k, kind: act, phase: 'out', path, t: 0, land, loot: 0, lootCap: raidLootCap(r), hold: 0 }
    r.seen = true
    if (!r.war) {
      r.war = true
      r.trust = 0
      r.nextRaid = s.time + RIVAL_WAR_PERIOD
    }
    // The rival sends a war ship down your own sea lane to meet your fleet: time the meeting point for both speeds.
    const meetAt = Math.max(1, Math.min(path.length - 2, Math.round((FLEET_SPEED / (FLEET_SPEED + SHIP_SPEED.war)) * (path.length - 1))))
    const meet = path[meetAt], lane = path.slice(meetAt).reverse()
    if (meet != null && lane.length >= 2 && !(s.rivalShips || []).some((sh) => sh.rival === k && sh.kind === 'war') && (r.grain || 0) >= 4) {
      if (sendShip(s, k, 'war', { to: meet, land: r.port, path: lane })) {
        r.grain -= 4
        log(s, `${r.name} sends a war ship to intercept your fleet!`)
      }
    }
    log(s, act === 'capture' ? `Your fleet sets sail to capture ${r.name}!` : `Your fleet sets sail to raid ${r.name}!`)
    return true
  }
  return false
}
// Wolf packs live in forest dens 16-34 tiles from the Keep. Each pack has its own den and hunts together.
export function spawnWolves(s, packs = 2, per = 4) {
  const spots = []
  for (let i = 0; i < s.tiles.length; i++) {
    const t = s.tiles[i]
    if (t.kind !== 'tree' || t.b) continue
    const d = distance(i, s.capital)
    if (d < 16 || d > 34) continue
    if (!neighbors(i).some((j) => passable(s, j))) continue
    if (route(s, i, [s.capital], true) == null) continue
    spots.push(i)
  }
  const dens = []
  for (let k = 0; k < packs && spots.length; k++) {
    const pool = spots.filter((i) => dens.every((d) => distance(i, d) > 12))
    if (!pool.length) break
    const den = pool[Math.floor(random(s) * pool.length)]
    dens.push(den)
    const pack = (s.nextPack = (s.nextPack || 0) + 1),
      near = neighbors(den).filter((j) => passable(s, j))
    for (let n = 0; n < per; n++) {
      const at = near.length ? near[n % near.length] : den
      s.enemies.push({ id: s.next++, kind: 'wolf', pack, i: at, den, hp: foes.wolf.hp, step: 0, cool: 0, delay: n * 0.4, war: false })
    }
  }
  return dens.length
}
// ── The Witch's Hut ────────────────────────────────────────────────────────────────────────────────
// One witch's hut spawns in the home island's woods after landfall (as in Kingdoms and Castles' Halloween
// update). She wakes when you knock on her door, asks three requests in turn, and each completed request raises
// her trust and unlocks spells. Spells cost gold and have a long cooldown. Casting any spell while a Chapel,
// Church or Cathedral stands turns the clergy against you: −15 happiness for a year.
export const WITCH_REQUESTS = [
  { food: 30, text: '30 food (grain, bread, fruit, fish, meat or fillets)' },
  { wood: 60, stone: 40, gold: 35, text: '60 wood, 40 stone and 35 gold' },
  { gold: 150, text: '150 gold' },
]
export const WITCH_SPELLS = [
  { id: 'feed', name: 'Feed Peasants', cost: 150, cooldown: 2, trust: 1, info: 'Every resident gets a meal at once: current hunger is cleared and each resident is fed for a year.' },
  { id: 'trees', name: 'Tree Double Yield', cost: 200, cooldown: 2, trust: 1, info: 'Every tree felled in the next year gives double wood.' },
  { id: 'vikings', name: 'Viking Smite', cost: 300, cooldown: 3, trust: 2, info: 'Lightning kills every Viking raider, looter and ogre, and any stolen gold comes back.' },
  { id: 'dragons', name: 'Dragon Smite', cost: 350, cooldown: 3, trust: 2, info: 'Lightning kills every dragon attacking the kingdom.' },
  { id: 'plague', name: 'Plague Cure', cost: 250, cooldown: 2, trust: 3, info: 'Cures every sick resident at once.' },
]
export const WITCH_TRUST = ['She watches you from the window.', 'The witch likes you.', 'The witch really likes you.', 'The witch trusts you completely.']
export const witchState = (s) => (s.witch ??= { awake: false, done: 0, cool: {}, treeUntil: 0 })
export function placeWitch(s) {
  if (all(s).some((b) => b.type === 'witchhut')) return false
  const reach = walkReach(s),
    cands = []
  for (let i = 0; i < s.tiles.length; i++) {
    const t = s.tiles[i]
    if (t.kind !== 'grass' || t.h !== 0.32 || t.b) continue
    const d = distance(i, s.capital)
    if (d < 14 || d > 30) continue
    const area = cells(i, 2, 2)
    if (area.some((j) => !colony(s, j) || !s.tiles[j] || s.tiles[j].kind !== 'grass' || s.tiles[j].h !== 0.32 || s.tiles[j].b)) continue
    if (!area.flatMap(neighbors).some((j) => j >= 0 && !area.includes(j) && reach.has(j))) continue
    cands.push(i)
  }
  if (!cands.length) return false
  const b = place(s, 'witchhut', cands[Math.floor(random(s) * cands.length)], 0, true)
  if (!b) return false
  s.witch = { awake: false, done: 0, cool: {}, treeUntil: 0 }
  return true
}
// Spend n units of any food from the stores (bread, grain, meat, fish, fillets, fruit in that order).
function spendFood(s, n) {
  const t = stock(s),
    cost = {}
  let left = n
  for (const k of ['bread', 'grain', 'meat', 'fish', 'fillets', 'fruit']) {
    const take = Math.min(left, t[k] || 0)
    if (take) {
      cost[k] = take
      left -= take
    }
    if (!left) break
  }
  return left === 0 && spend(s, cost, s.capital)
}
function castSpell(s, id) {
  if (id === 'feed') {
    for (const p of s.people) if (!p.baby) p.meal = Math.max(p.meal, s.time + rules.meal)
    log(s, 'The witch feeds the peasants! Nobody is hungry.')
  } else if (id === 'trees') {
    s.witch.treeUntil = s.time + rules.year
    log(s, 'The witch doubles the yield of the woods for a year.')
  } else if (id === 'vikings') {
    let n = 0
    for (const e of s.enemies) if (['raider', 'looter', 'ogre'].includes(e.kind) && e.hp > 0) (e.hp = 0), n++
    log(s, n ? `Lightning strikes the Vikings! ${n} ${n === 1 ? 'enemy is' : 'enemies are'} slain.` : 'The witch calls down lightning, but no Vikings are in the kingdom.')
  } else if (id === 'dragons') {
    let n = 0
    for (const e of s.enemies) if (e.kind === 'drake' && e.hp > 0) (e.hp = 0), n++
    log(s, n ? 'Lightning strikes the dragon!' : 'The witch calls down lightning, but no dragon is in the kingdom.')
  } else if (id === 'plague') {
    for (const p of s.people) p.sick = false
    log(s, 'The witch cures every sick peasant.')
  }
}
// Actions from the witch's hut panel: knock (wake her), give (answer her current request) or cast:<spell id>.
export function witchAct(s, act, spell) {
  const w = witchState(s),
    hut = all(s).find((b) => b.type === 'witchhut')
  if (!hut) return false
  if (act === 'knock') {
    if (w.awake) return false
    w.awake = true
    log(s, 'You knock on the witch\'s door. She smiles and sets her first request.')
    return true
  }
  if (!w.awake) return false
  if (act === 'give') {
    const req = WITCH_REQUESTS[w.done]
    if (!req) return false
    if (req.food) {
      if (!spendFood(s, req.food)) return false
    } else {
      const cost = { ...req }
      delete cost.text
      if (!spend(s, cost, hut.i)) return false
    }
    w.done++
    log(s, ['The witch takes the gift and smiles. Her first spells are yours to buy.', 'The witch is pleased. Her stronger spells are unlocked.', 'The witch trusts you completely. Her deepest spell is unlocked.'][w.done - 1])
    return true
  }
  if (act === 'cast') {
    const sp = WITCH_SPELLS.find((x) => x.id === spell)
    if (!sp || w.done < sp.trust || (w.cool[sp.id] || 0) > s.time) return false
    if (!spend(s, { gold: sp.cost }, hut.i)) return false
    w.cool[sp.id] = s.time + sp.cooldown * rules.year
    castSpell(s, sp.id)
    if (all(s).some((b) => ready(b) && ['chapel', 'church', 'cathedral'].includes(b.type))) {
      s.mood = s.mood || {}
      s.mood.witchUntil = s.time + rules.year
      log(s, 'Churches dislike your dabbling in witchcraft! (-15 happiness for a year)')
    }
    return true
  }
  return false
}
export function found(s, i, rot = 0) {
  if (!s.founding) return false
  const keep = place(s, 'keep', i, rot)
  if (!keep) return false
  s.founding = false
  s.fogOff = false
  keep.stock = { ...rules.founding }
  // Clear trees and rocks in the one-tile border (corners included) around the Keep so every door connects.
  const xs = keep.area.map(X),
    zs = keep.area.map(Z)
  for (let z = Math.min(...zs) - 1; z <= Math.max(...zs) + 1; z++)
    for (let x = Math.min(...xs) - 1; x <= Math.max(...xs) + 1; x++) {
      const j = index(x, z)
      if (j < 0 || keep.area.includes(j)) continue
      const t = s.tiles[j]
      if (t && (t.kind === 'tree' || t.kind === 'rock' || t.kind === 'ore')) {
        t.kind = 'grass'
        t.left = 0
        s.land++
      }
    }
  // The Keep is a real construction site: residents become builders and raise it before moving on.
  keep.work = rules.keepWork || 24
  keep.builtAt = 0
  for (let n = 0; n < 5; n++) resident(s)
  assign(s)
  // The rival kingdoms claim the other three large islands that you did not choose.
  placeRival(s)
  spawnWolves(s)
  placeWitch(s)
  log(s, 'Landfall! Your Keep is under construction. Lay a road and build hovels for your people.')
  return true
}
function plot(i, type) {
  return cells(i, book[type].w, book[type].d)
}
function outpost(s, r, i, type) {
  r.sites.push({ i, type })
  for (const j of plot(i, type)) s.tiles[j].kind = 'rival'
  s.revision++
}
export function diplomacy(s, act, who = 0) {
  const r = s.rivals?.[who]
  if (!r || r.captured) return false
  const space = stores(s)
    .filter((b) => accepts(b, 'wood'))
    .reduce((n, b) => n + capacity(b) - count(b.stock), 0)
  if (act === 'gift' && !r.war && r.trust < 100 && spend(s, { gold: rules.gift })) {
    r.trust = Math.min(100, r.trust + 25)
    r.seen = true
  } else if (act === 'trade' &&
    !r.war &&
    r.seen &&
    r.wood >= rules.trade.wood &&
    space + rules.trade.gold >= rules.trade.wood &&
    spend(s, { gold: rules.trade.gold })
  ) {
    deposit(s, 'wood', rules.trade.wood)
    r.wood -= rules.trade.wood
    r.trust = Math.min(100, r.trust + 3)
  } else if (act === 'war' && !r.war) {
    r.trust = 0
    r.war = true
    r.seen = true
    // The first war ship sails at once; if there is no sea route it lands a party straight away instead.
    if (!sendShip(s, who, 'war')) raid(s, 1, true, who)
    r.nextRaid = s.time + RIVAL_WAR_PERIOD
  } else if (act === 'peace' && r.war && spend(s, { gold: peaceCost(r) })) {
    r.trust = 15
    r.war = false
    s.enemies = s.enemies.filter((e) => !(e.war && (e.rival || 0) === who))
    s.rivalShips = (s.rivalShips || []).filter((sh) => !(sh.rival === who && sh.kind === 'war'))
    // Peace calls your fleets home and sends the rival's coast guard back to its homes.
    for (const ship of all(s)) if (ship.type === 'warship' && ship.voyage?.rival === who) returnVoyage(s, ship, r)
    s.defenders = (s.defenders || []).filter((d) => d.rival !== who)
  } else return false
  log(s, `${r.name}: ${r.war ? 'at war' : r.trust >= 70 ? 'allied' : 'at peace'}.`)
  return true
}
// Merchant deals: sell charcoal, buy stone and food, tools or fine rugs (the special item that warms every home).
const MERCHANT_DEALS = {
  sell: { give: { coal: 6 }, take: { gold: 4 } },
  buy: { give: { gold: 5 }, take: { stone: 8 } },
  grain: { give: { gold: 5 }, take: { grain: 10 } },
  fruit: { give: { gold: 4 }, take: { fruit: 8 } },
  fish: { give: { gold: 5 }, take: { fish: 8 } },
  tools: { give: { gold: 8 }, take: { tools: 4 } },
}
export const RUGS_COST = 40
const merchantInPort = (s) =>
  !!s.ship && s.ship.until > s.time && !!s.ship.orders && all(s).some((b) => b.type === 'dock' && b.active && !b.paused)
export function merchant(s, deal) {
  if (!merchantInPort(s)) return false
  if (deal === 'rugs') {
    if (s.rugsUntil > s.time || !spend(s, { gold: RUGS_COST })) return false
    s.rugsUntil = s.time + rules.year
    s.ship.orders--
    log(s, 'Fine rugs delivered: every home is warmer and happier (+6 happiness for a year).')
    return true
  }
  const offer = MERCHANT_DEALS[deal]
  if (!offer) return false
  const [[pay, n]] = Object.entries(offer.give), [[get, m]] = Object.entries(offer.take)
  const room = stores(s)
    .filter((b) => accepts(b, get))
    .reduce((sum, b) => sum + capacity(b) - count(b.stock), 0)
  if (room < m || !spend(s, { [pay]: n })) return false
  deposit(s, get, m)
  s.ship.orders--
  return true
}
const RIVAL_COST = {
  farm: { wood: 8 },
  logger: { wood: 8 },
  hovel: { wood: 8 },
  cottage: { wood: 10, stone: 4 },
  quarry: { wood: 8 },
  tower: { wood: 10, stone: 8 },
}
const rivalSites = (r, type) => r.sites.filter((a) => a.type === type).length
const rivalBeds = (r) => rivalSites(r, 'keep') * 6 + rivalSites(r, 'hovel') * 4 + rivalSites(r, 'cottage') * 8
// One new rival building on open ground within 6 tiles of its Keep, nearest spot first.
function buildRival(s, r, type) {
  const spots = nearby(s, r.i, 6, (_, i) => {
    if (i === r.port || s.tiles[i]?.kind !== 'grass' || s.tiles[i].b || s.people.some((p) => p.i === i)) return false
    if (!plot(i, type).every((j) => j >= 0 && j !== r.port && !s.tiles[j].b && s.tiles[j].kind === 'grass' && !s.people.some((p) => p.i === j))) return false
    return type !== 'quarry' || neighbors(i).some((j) => s.tiles[j].kind === 'rock')
  })
  if (!spots.length) return false
  outpost(s, r, spots[0], type)
  return true
}
// Rival kingdoms run on the same annual clock as the player: every per-year number uses the one game-speed
// factor (rules.annual = 3) and is paid out evenly through the year. A rival grows by one resident at each
// season turn (peace, or every second turn at war) when it has 6 grain in store and a spare bed.
function neighbor(s) {
  const share = 30 / rules.year
  for (const [k, r] of (s.rivals || []).entries()) {
    if (r.captured) continue
    const farms = rivalSites(r, 'farm'),
      loggers = rivalSites(r, 'logger'),
      quarries = rivalSites(r, 'quarry')
    r.stone ??= 0
    r.gold ??= 0
    r.grain ??= 0
    // A rival with your landing party ashore stops growing and building until the raid is over.
    const raided = (s.defenders || []).some((d) => d.rival === k && d.hp > 0)
    r.wood += Math.min(loggers, Math.floor(r.pop / 3)) * 45 * share
    r.stone += quarries * 60 * share
    r.gold += (Math.floor(r.pop / 4) * rules.annual + (r.trust >= 70 ? 2 * rules.annual : 0)) * share
    r.grain += (farms * 24 - r.pop * rules.annual) * share
    if (r.grain < 0) {
      r.pop = Math.max(2, r.pop - 1)
      r.grain = 0
    } else if (!raided && s.time % (r.war ? rules.season * 2 : rules.season) === 0 && r.grain >= 6 && r.pop < Math.min(RIVAL_CAP, rivalBeds(r))) r.pop++
    if (s.time % 30 === 0 && r.sites.length < 30 && !raided) {
      const wish = []
      if (r.pop >= rivalBeds(r)) wish.push(r.pop >= 12 ? 'cottage' : 'hovel')
      if (farms * 6 < r.pop) wish.push('farm')
      if (loggers * 6 < r.pop) wish.push('logger')
      if (r.pop >= 12 && quarries < 1 + Math.floor(r.pop / 12)) wish.push('quarry')
      if (r.pop >= 14 && rivalSites(r, 'tower') < Math.floor(r.pop / 12)) wish.push('tower')
      if (r.pop >= 10 && rivalSites(r, 'cottage') < Math.floor(r.pop / 10)) wish.push('cottage')
      wish.push('hovel')
      for (const type of wish) {
        const cost = RIVAL_COST[type] || { wood: 8 }
        if (r.wood < cost.wood || r.stone < (cost.stone || 0)) continue
        if (buildRival(s, r, type)) {
          r.wood -= cost.wood
          r.stone -= cost.stone || 0
          break
        }
      }
    }
    // War ships carry landing parties; one sails every two and a half minutes while the war lasts.
    if (r.war && s.time >= (r.nextRaid || 0) && r.grain >= 6 && !(s.rivalShips || []).some((sh) => sh.rival === k && sh.kind === 'war')) {
      if (sendShip(s, k, 'war')) {
        r.grain -= 4
        r.nextRaid = s.time + RIVAL_WAR_PERIOD
      } else r.nextRaid = s.time + 60
    }
    // At peace, a trusting rival sends a merchant ship to a working dock.
    if (!r.war && r.trust >= 35 && s.time >= (r.nextTrade || 0) && s.time >= 90 && !(s.rivalShips || []).some((sh) => sh.rival === k && sh.kind === 'trade')) {
      r.nextTrade = sendShip(s, k, 'trade') ? s.time + 180 : s.time + 60
    }
    if (r.trust >= 70 && r.grain >= 20 && s.time % rules.day === 0) {
      r.grain -= 6 - deposit(s, 'grain', 6)
    }
  }
  // Discovery: your Keep, buildings, Outposts or Exploration Ship make their island visible.
  if ((s.rivals || []).some((r) => !r.seen)) {
    const vis = revealMap(s)
    for (const r of s.rivals || [])
      if (!r.seen && (vis[r.i] || r.sites.some((site) => vis[site.i]))) {
        r.seen = true
        log(s, `Your scouts have sighted the rival kingdom of ${r.name}!`)
      }
  }
}
// Heavy rain floods coastal farms (within 2 tiles of water) and washes out the crop growing in the field.
// Orchards never flood. Returns how many farms lost a growing crop.
export function floodFarms(s) {
  const risk = s.weather === 'Storm' ? rules.flood : rules.flood * 0.4
  let washed = 0
  for (const b of all(s)) {
    if (b.type !== 'farm' || !ready(b) || b.paused) continue
    if (!nearby(s, b.i, 2, (t) => !t.h).length) continue
    if (random(s) < risk) {
      if (b.progress > 0) washed++
      b.progress = 0
    }
  }
  if (washed) log(s, `Flood water washed out ${washed === 1 ? 'a coastal Farm' : `${washed} coastal Farms`}.`)
  return washed
}
export function weather(s) {
  const list = all(s),
    pick = (a) => a[Math.floor(random(s) * a.length)]
  // Weather is rolled once a day, weighted by season: spring rain, summer drought, autumn storms, winter calm.
  if (s.time % rules.day === 0) {
    const season = Math.floor(s.time / rules.season) % 4
    const table = [
      ['Clear', 'Clear', 'Rain', 'Storm', 'Drought'],
      ['Clear', 'Clear', 'Drought', 'Drought', 'Rain'],
      ['Clear', 'Clear', 'Rain', 'Storm', 'Storm'],
      ['Clear', 'Clear', 'Clear', 'Rain', 'Storm'],
    ][season]
    s.weather = pick(table)
    log(s, `${s.weather} over the bay.`)
    if (s.weather === 'Rain' || s.weather === 'Storm') floodFarms(s)
    // Lightning fires only start once the settlement is big enough for disasters to be in play.
    if (s.weather === 'Storm' && rules.danger[s.mode] && (s.peak || 0) >= rules.threatAt) {
      const b = pick(list.filter((b) => ready(b) && !book[b.type].pass))
      if (b) {
        b.fire = 1
        log(s, `Lightning struck the ${book[b.type].name}!`)
      }
    }
    if ((s.peak || 0) >= rules.threatAt && s.people.length > 20 && random(s) < 0.3) {
      for (const p of s.people) if (random(s) < 0.16) p.sick = true
      log(s, 'Marsh fever is spreading.')
    }
  }
  for (const b of list)
    if (b.fire) {
      const brigade = list.some(
        (w) =>
          w.type === 'firebrigade' &&
          ready(w) &&
          w.active &&
          !w.paused &&
          distance(w.i, b.i) <= book.firebrigade.radius,
      )
      if (brigade) {
        b.fire = 0
        continue
      }
      // Rain drowns a blaze; otherwise it slowly grows until villagers carry water onto it.
      if (s.weather === 'Rain') {
        b.fire = Math.max(0, b.fire - 2)
        if (!b.fire) continue
      } else b.fire++
      b.hp -= 2
      if (b.fire && b.fire % 8 === 0) {
        const next = pick(list.filter((a) => !a.fire && !book[a.type].pass && distance(a.i, b.i) <= 2.3))
        if (next && random(s) < 0.5) {
          next.fire = 1
          log(s, `Fire spread to the ${book[next.type].name}!`)
        }
      }
      if (b.hp <= 0) remove(s, b, true)
    }
}
// Advance the simulation by one rendered frame of `dt` real seconds at the chosen speed (0 pause, 1, 2, 4).
// Every part of the game — walking, harvesting, building, fires, seasons — runs on the same fixed ticks, so
// 4× gives four times the normal simulation: resources arrive and buildings finish four times as fast.
// Returns the leftover time (under one tick) that the renderer uses to smooth motion between ticks.
export function step(s, accum, speed, dt) {
  if (s.founding || s.lost) return 0
  accum += dt * speed
  while (accum >= rules.tick) {
    tick(s)
    accum -= rules.tick
  }
  return accum
}
export function tick(s) {
  if (s.lost || s.founding) return
  s.time += rules.tick
  const season = Math.floor(s.time / rules.season)
  if (season !== s.season) {
    s.season = season
    s.land++
    const label = ['Spring', 'Summer', 'Autumn', 'Winter'][season % 4]
    if (label === 'Spring' && season > 0) {
      // Winter's end, and the end of the food year. Food keeps forever in a typed store (granary, produce
      // storage, fishery, butcher, fishmonger, stockpile, market, tavern larder) or a home pantry, but half
      // of any food left in a general store (Keep, Storehouse) is lost to exposure.
      let lost = 0
      for (const b of stores(s)) {
        if (book[b.type].accepts) continue
        for (const k of food) {
          const n = Math.round((b.stock[k] || 0) * rules.exposure)
          if (n) {
            b.stock[k] -= n
            lost += n
            record(s, k, -n)
            if (s.yearBook) s.yearBook.exposure = (s.yearBook.exposure || 0) + n
          }
        }
      }
      s.winterLoss = lost
      if (lost)
        log(s, `${lost} food spoiled from exposure in general stores. Keep food in granaries, produce storage, markets, taverns or home pantries over winter.`)
      // Turn the yearly food books so the Food supply report can show last year's produced / eaten / exposure.
      s.lastYear = s.yearBook || { made: {}, used: {}, eaten: 0, exposure: 0 }
      s.yearBook = { made: {}, used: {}, eaten: 0, exposure: 0 }
    }
    log(s, `${label} begins.`)
  }
  updateShips(s)
  updateFleet(s, rules.tick)
  population(s, rules.tick)
  combat(s, rules.tick)
  if (s.time % 1 === 0) {
    council(s)
    weather(s)
    // Fishing shoals slowly recover; overfished shoals come back once fishing stops.
    for (const i of s.shoals || []) {
      const t = s.tiles[i]
      if (!t || t.kind !== 'shoal' || t.left >= SHOAL_MAX) continue
      const was = t.left
      t.left = Math.min(SHOAL_MAX, t.left + rules.shoalRegen)
      if (!was && t.left) s.land++
    }
    // Merchant ships visit at random, about once a year on average: an 8% chance each day once a working
    // Dock stands, and the ship stays for one day with six trade orders.
    if (
      s.time > 0 &&
      s.time % rules.day === 0 &&
      !(s.ship && s.ship.until > s.time) &&
      all(s).some((b) => b.type === 'dock' && b.active && !b.paused) &&
      random(s) < 0.08
    ) {
      s.ship = { until: s.time + rules.day, orders: 6 }
      log(s, 'A merchant has docked for a day.')
    }
  }
  if (s.time % 30 === 0) neighbor(s)
}
export function restore(text) {
  const s = JSON.parse(text)
  if (s?.version === 1 && s.buildings && (Array.isArray(s.rivals) || s.rival?.sites)) {
    // Old saves hold a single rival kingdom in `rival`; it becomes the first of the rival list.
    if (!Array.isArray(s.rivals) || !s.rivals.length) s.rivals = s.rival ? [s.rival] : []
    for (const r of s.rivals.filter(Boolean)) {
      r.name ??= 'Greyhaven'
      r.port ??= null
      r.harbor ??= null
      r.seen ??= false
      r.stone ??= 6
      r.gold ??= 12
      r.nextRaid ??= 0
      r.nextTrade ??= 0
      r.captured ??= false
    }
    s.rivalShips ??= []
    for (const sh of s.rivalShips) sh.hp ??= sh.kind === 'war' ? RIVAL_SHIP_HP : 40
    s.defenders ??= []
    for (const b of all(s)) {
      if (b.type !== 'warship') continue
      b.voyage ??= null
      // Old saves have voyages without a loot cap: take it from the target rival, or fall back to the old flat 24.
      if (b.voyage && b.voyage.lootCap == null) {
        const r = s.rivals?.[b.voyage.rival]
        b.voyage.lootCap = r ? raidLootCap(r) : RAID_LOOT_FALLBACK
      }
    }
    s.rugsUntil ??= 0
    for (const b of [...all(s), ...s.rivals.flatMap((r) => r?.sites ?? [])]) {
      if (b.type === 'house') b.type = 'cottage'
      else if (b.type === 'cottage' && (b.area?.length === 1 || (!b.area && !s.corpses))) b.type = 'hovel'
    }
    s.mode = modeName(s.mode)
    // Old saves may hold wolves from an earlier version: keep them and fill in the pack fields.
    if (Array.isArray(s.enemies))
      for (const e of s.enemies)
        if (e.kind === 'wolf') {
          e.den ??= e.i
          e.pack ??= e.id ?? 0
        }
    // Wolf marker tiles from the very first version become plain grass.
    for (const t of s.tiles)
      if (t.kind === 'wolf') {
        t.kind = 'grass'
        t.left = 0
      }
    s.corpses ??= []
    s.guests ??= []
    s.yearBook ??= { made: {}, used: {}, eaten: 0, exposure: 0 }
    s.lastYear ??= null
    if (!Array.isArray(s.shoals)) s.shoals = s.tiles.map((t, i) => (t.kind === 'shoal' ? i : -1)).filter((i) => i >= 0)
    s.festival ??= 0
    s.festivals ??= s.festival > s.time ? [s.festival] : []
    s.research ??= {}
    s.achievements ??= {}
    s.mood ??= {}
    s.dragonSeen ??= null
    s.nextDragon ??= null
    s.season ??= Math.floor(s.time / rules.season)
    s.witch ??= { awake: false, done: 0, cool: {}, treeUntil: 0 }
    s.witch.cool ??= {}
    s.witch.done ??= 0
    s.witch.treeUntil ??= 0
    if (!hasTreasury(s)) s.tax = 0
  }
  if (
    s?.version !== 1 ||
    s.tiles?.length !== N * N ||
    !Array.isArray(s.rivals) ||
    !s.rivals.length ||
    !Object.hasOwn(rules.danger, s.mode) ||
    s.rivals.some((r) => !r || !Array.isArray(r.sites) || r.sites.some((b) => !Object.hasOwn(book, b.type))) ||
    !Array.isArray(s.people) ||
    !s.buildings ||
    !Number.isFinite(s.time) ||
    all(s).some((b) => !Object.hasOwn(book, b.type) || !Array.isArray(b.area))
  )
    throw Error('Invalid Kingdoms save')
  linkRival(s)
  // Older saves get a witch's hut too (if there is room), as in the original's Halloween update.
  if (s.version === 1 && !s.founding && !all(s).some((b) => b.type === 'witchhut')) placeWitch(s)
  return s
}
