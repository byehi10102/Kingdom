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
import { index, random, distance, cells, neighbors, N, SHOAL_MAX } from './world.js'
import { rules, book, modeName } from './catalog.js'
import { combat, raid } from './combat.js'
import { council } from './council.js'
import { route } from './routes.js'

export function game(seed, mode = 'Summon', woods, pioneer = false) {
  const s = start(seed, mode, woods, pioneer)
  s.weather = 'Clear'
  // Greyhaven sits on the large island east of the home island.
  s.rival = { i: index(100, 34), pop: 5, wood: 8, grain: 15, trust: 25, war: false, sites: [] }
  for (const [x, z, type] of [
    [100, 33, 'cottage'],
    [99, 34, 'hovel'],
    [101, 35, 'farm'],
    [98, 35, 'logger'],
  ])
    outpost(s, index(x, z), type)
  if (!pioneer) choosePort(s)
  return s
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
export function found(s, i, rot = 0) {
  if (!s.founding) return false
  const keep = place(s, 'keep', i, rot)
  if (!keep) return false
  s.founding = false
  keep.stock = { ...rules.founding }
  // The Keep is a real construction site: residents become builders and raise it before moving on.
  keep.work = rules.keepWork || 24
  keep.builtAt = 0
  for (let n = 0; n < 5; n++) resident(s)
  assign(s)
  choosePort(s)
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
export function weather(s) {
  const list = all(s),
    pick = (a) => a[Math.floor(random(s) * a.length)]
  if (s.time % 90 === 0) {
    s.weather = pick(['Clear', 'Clear', 'Drought', 'Rain', 'Storm'])
    log(s, `${s.weather} over the bay.`)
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
export function tick(s) {
  if (s.lost || s.founding) return
  s.time += rules.tick
  const season = Math.floor(s.time / rules.season)
  if (season !== s.season) {
    s.season = season
    s.land++
    const label = ['Spring', 'Summer', 'Autumn', 'Winter'][season % 4]
    if (label === 'Winter') {
      let lost = 0
      for (const b of stores(s)) {
        if (book[b.type].accepts) continue
        for (const k of ['grain', 'fruit']) {
          const n = Math.floor((b.stock[k] || 0) * rules.winterLoss)
          if (n) {
            b.stock[k] -= n
            lost += n
            record(s, k, -n)
          }
        }
      }
      s.winterLoss = lost
      if (lost) log(s, `${lost} grain and fruit spoiled in general stores.`)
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
    throw Error('Invalid Tidehold save')
  return s
}
