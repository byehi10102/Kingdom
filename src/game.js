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
} from './town.js'
import { index, random, distance, cells, neighbors, N, X, Z, SHOAL_MAX } from './world.js'
import { rules, book, modeName, foes, food } from './catalog.js'
import { combat, raid } from './combat.js'
import { council } from './council.js'
import { route } from './routes.js'

export function game(seed, mode = 'Summon', woods, pioneer = false) {
  const s = start(seed, mode, woods, pioneer)
  s.weather = 'Clear'
  // Greyhaven gets a large island of its own — never the player's island.
  s.rival = { i: index(146, 50), pop: 5, wood: 8, grain: 15, trust: 25, war: false, sites: [] }
  if (!pioneer) placeRival(s)
  return s
}
// Moves Greyhaven (and its outposts) onto a large island that is not the player's, and finds its war port.
export function placeRival(s, avoid = s.capital) {
  const r = s.rival
  for (const site of r.sites) for (const j of plot(site.i, site.type)) if (s.tiles[j]?.kind === 'rival') s.tiles[j].kind = s.tiles[j].h ? 'grass' : 'water'
  r.sites = []
  const big = (s.isles || []).filter((c) => c.r >= 18).sort((a, b) => b.r - a.r)
  const far = big.filter((c) => distance(index(Math.round(c.cx), Math.round(c.cz)), avoid) > c.r * 0.85 + 10)
  const pick = far[(s.initialSeed || 0) % Math.max(1, far.length)] || far[0]
  if (!pick) return false
  const cx = Math.round(pick.cx),
    cz = Math.round(pick.cz)
  // Greyhaven's opening buildings around its keep: the centre must leave room for all four plots.
  const starter = [
    [0, -2, 'cottage'],
    [-3, -1, 'hovel'],
    [3, 0, 'farm'],
    [-3, 2, 'logger'],
  ]
  const free = (k) => k >= 0 && s.tiles[k].h === 0.32 && !s.tiles[k].b && s.tiles[k].kind !== 'rival' && s.tiles[k].kind !== 'water' && s.tiles[k].kind !== 'shoal' && s.tiles[k].kind !== 'cliff'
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
  if (centre < 0) return false
  r.i = centre
  for (const [dx, dz, type] of starter) outpost(s, index(X(centre) + dx, Z(centre) + dz), type)
  choosePort(s)
  return true
}
// Any war fleet lands on a coast tile of the player's island that can reach the capital on foot.
function choosePort(s) {
  const r = s.rival
  const coast = nearby(
    s,
    s.capital,
    28,
    (_, i) => passable(s, i) && distance(s.capital, i) > 7 && neighbors(i).some((j) => !s.tiles[j].h),
  )
  r.port = coast.find((i) => route(s, i, [s.capital], true)) ?? null
}
// A few wolves roam the forests near the player's Keep — not many, and they stay around their dens.
export function spawnWolves(s, n = 4) {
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
  for (let k = 0; k < n && spots.length; k++) {
    const i = spots[Math.floor(random(s) * spots.length)]
    s.enemies.push({ id: s.next++, kind: 'wolf', i, den: i, hp: foes.wolf.hp, step: 0, cool: 0, delay: random(s) * 3, war: false })
  }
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
  // Greyhaven claims one of the other large islands that you did not choose.
  placeRival(s)
  spawnWolves(s, 4)
  log(s, 'Landfall! Your Keep is under construction. Lay a road and build hovels for your people.')
  return true
}
function plot(i, type) {
  return cells(i, book[type].w, book[type].d)
}
function outpost(s, i, type) {
  const r = s.rival
  r.sites.push({ i, type })
  for (const j of plot(i, type)) s.tiles[j].kind = 'rival'
  s.revision++
}
export function diplomacy(s, act) {
  const r = s.rival
  const space = stores(s)
    .filter((b) => accepts(b, 'wood'))
    .reduce((n, b) => n + capacity(b) - count(b.stock), 0)
  if (act === 'gift' && !r.war && r.trust < 100 && spend(s, { gold: rules.gift }))
    r.trust = Math.min(100, r.trust + 25)
  else if (
    act === 'trade' &&
    !r.war &&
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
    raid(s, 1, true)
  } else if (act === 'peace' && r.war && spend(s, { gold: 15 })) {
    r.trust = 15
    r.war = false
    s.enemies = s.enemies.filter((e) => !e.war)
  } else return false
  log(s, `Greyhaven: ${r.war ? 'at war' : r.trust >= 70 ? 'allied' : 'at peace'}.`)
  return true
}
export function merchant(s, deal) {
  const offer = { sell: ['coal', 6, 'gold', 4], buy: ['gold', 5, 'stone', 8] }[deal]
  if (
    !offer ||
    !s.ship ||
    s.ship.until <= s.time ||
    !s.ship.orders ||
    !all(s).some((b) => b.type === 'dock' && b.active && !b.paused)
  )
    return false
  const [pay, n, get, m] = offer
  const room = stores(s)
    .filter((b) => accepts(b, get))
    .reduce((sum, b) => sum + capacity(b) - count(b.stock), 0)
  if (room < m || !spend(s, { [pay]: n })) return false
  deposit(s, get, m)
  s.ship.orders--
  return true
}
function neighbor(s) {
  const r = s.rival
  const count = (t) => r.sites.filter((a) => a.type === t).length
  r.grain += Math.min(count('farm'), r.pop) * 6 - Math.ceil(r.pop * 0.6)
  r.wood += Math.min(count('logger'), Math.floor(r.pop / 3)) * 4
  if (r.grain < 0) {
    r.pop = Math.max(2, r.pop - 1)
    r.grain = 0
  } else if (r.grain > 4 && r.pop < count('cottage') * 5 + count('hovel') * 3) r.pop++
  if (r.wood >= 12 && r.sites.length < 22) {
    const type = r.pop >= count('farm') * 8 ? 'farm' : count('logger') < r.pop / 7 ? 'logger' : 'hovel'
    const i = nearby(s, r.i, 5, (_, i) =>
      plot(i, type).every(
        (j) =>
          j !== r.port && !s.tiles[j]?.b && s.tiles[j]?.kind === 'grass' && !s.people.some((p) => p.i === j),
      ),
    )[0]
    if (i != null) {
      outpost(s, i, type)
      r.wood -= 12
    }
  }
  if (r.war && s.time % 120 === 0 && r.grain >= 4) {
    r.grain -= 4
    raid(s, 1, true)
  }
  if (r.trust >= 70 && r.grain >= 20 && s.time % rules.day === 0) {
    r.grain -= 6 - deposit(s, 'grain', 6)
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
  if (s.time % 90 === 0) {
    s.weather = pick(['Clear', 'Clear', 'Drought', 'Rain', 'Storm'])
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
    if (s.time % 120 === 0 && all(s).some((b) => b.type === 'dock' && b.active && !b.paused)) {
      s.ship = { until: s.time + 55, orders: 6 }
      log(s, 'A merchant has docked for 55 seconds.')
    }
  }
  if (s.time % 30 === 0) neighbor(s)
}
export function restore(text) {
  const s = JSON.parse(text)
  if (s?.version === 1 && s.buildings && s.rival?.sites) {
    for (const b of [...all(s), ...s.rival.sites]) {
      if (b.type === 'house') b.type = 'cottage'
      else if (b.type === 'cottage' && (b.area?.length === 1 || (!b.area && !s.corpses))) b.type = 'hovel'
    }
    s.mode = modeName(s.mode)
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
    s.season ??= Math.floor(s.time / rules.season)
    if (!hasTreasury(s)) s.tax = 0
  }
  if (
    s?.version !== 1 ||
    s.tiles?.length !== N * N ||
    !Array.isArray(s.rival?.sites) ||
    !Object.hasOwn(rules.danger, s.mode) ||
    s.rival.sites.some((b) => !Object.hasOwn(book, b.type)) ||
    !Array.isArray(s.people) ||
    !s.buildings ||
    !Number.isFinite(s.time) ||
    all(s).some((b) => !Object.hasOwn(book, b.type) || !Array.isArray(b.area))
  )
    throw Error('Invalid Kingdoms save')
  return s
}
