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
} from './town.js'
import { index, random, distance, cells, neighbors, N, X, Z, SHOAL_MAX } from './world.js'
import { rules, book, modeName, food, foes } from './catalog.js'
import { combat, raid } from './combat.js'
import { council } from './council.js'
import { route } from './routes.js'

const RIVAL_NAMES = ['Greyhaven', 'Valeholm', 'Dunmarch']
const makeRival = (name) => ({ name, i: index(146, 50), pop: 5, wood: 8, grain: 15, trust: 25, war: false, sites: [], port: null })
// `rival` is a read-only alias for the first rival kingdom; saves store the list once, in `rivals`.
const linkRival = (s) =>
  Object.defineProperty(s, 'rival', { get: () => s.rivals[0], enumerable: false, configurable: true })
export function game(seed, mode = 'Summon', woods, pioneer = false) {
  const s = start(seed, mode, woods, pioneer)
  s.weather = 'Clear'
  s.rugsUntil = 0
  // Three rival kingdoms — one for each of the other three large islands, never the player's island.
  s.rivals = RIVAL_NAMES.map(makeRival)
  linkRival(s)
  if (!pioneer) placeRival(s)
  // Every game has one witch's hut in the home island's woods: the established hamlet gets it now, a fresh
  // landfall gets it in found(). Then loading a save never has to add a building the running game lacks.
  if (!pioneer) placeWitch(s)
  return s
}
// Moves each rival kingdom (and its outposts) onto its own large island that is not the player's, and finds its war port.
function placeRival(s, avoid = s.capital) {
  for (const r of s.rivals) {
    for (const site of r.sites) for (const j of plot(site.i, site.type)) if (s.tiles[j]?.kind === 'rival') s.tiles[j].kind = s.tiles[j].h ? 'grass' : 'water'
    r.sites = []
    r.port = null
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
  if (!r) return false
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
    raid(s, 1, true, who)
  } else if (act === 'peace' && r.war && spend(s, { gold: 15 })) {
    r.trust = 15
    r.war = false
    s.enemies = s.enemies.filter((e) => !(e.war && (e.rival || 0) === who))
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
function neighbor(s) {
  for (const [k, r] of (s.rivals || []).entries()) {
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
        outpost(s, r, i, type)
        r.wood -= 12
      }
    }
    if (r.war && s.time % 120 === 0 && r.grain >= 4) {
      r.grain -= 4
      raid(s, 1, true, k)
    }
    if (r.trust >= 70 && r.grain >= 20 && s.time % rules.day === 0) {
      r.grain -= 6 - deposit(s, 'grain', 6)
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
  if (s?.version === 1 && s.buildings && (Array.isArray(s.rivals) || s.rival?.sites)) {
    // Old saves hold a single rival kingdom in `rival`; it becomes the first of the rival list.
    if (!Array.isArray(s.rivals) || !s.rivals.length) s.rivals = s.rival ? [s.rival] : []
    for (const r of s.rivals.filter(Boolean)) {
      r.name ??= 'Greyhaven'
      r.port ??= null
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
