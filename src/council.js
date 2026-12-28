import { book, rules } from './catalog.js'
import { all, ready, deposit, stock, log, spend, hasTreasury, irrigation } from './town.js'
import { distance, random, neighbors } from './world.js'
import { meals, enlisted, variety, resident } from './people.js'
// Settlement titles follow the original game's progression: Quiet Hamlet, Small Village, Burgeoning Town,
// Bustling City, then the larger kingdom titles. Upper thresholds are Tidehold's pacing.
export const tiers = [
  [5, 'Quiet Hamlet'],
  [25, 'Small Village'],
  [100, 'Burgeoning Town'],
  [250, 'Bustling City'],
  [600, 'Large City'],
  [1500, 'Thriving Kingdom'],
  [3000, 'Magnificent Kingdom'],
  [5000, 'Kingdom of the Gods'],
]
export const tier = (n) => tiers.reduce((name, [min, label]) => (n >= min ? label : name), 'Quiet Hamlet')
export const tierLevel = (n) => tiers.reduce((lvl, [min], i) => (n >= min ? i : lvl), 0)
export const operating = (b) => ready(b) && !b.paused && (!book[b.type].jobs || b.active)
export function serviceJoy(s, b) {
  const d = book[b.type]
  if (!d.joy) return 0
  if (b.type === 'library') return Math.max(1, Math.min(d.joy, b.knowledge || 1))
  if (b.type === 'garden') {
    const adjacent = b.area
      .flatMap(neighbors)
      .filter((j) => s.buildings[s.tiles[j]?.b]?.type === 'garden').length
    return d.joy + Math.min(4, adjacent) + (s.tiles[b.i]?.soil >= 1 && canIrrigated(s, b.i) ? 1 : 0)
  }
  if (b.type === 'greatlibrary') return d.joy
  return d.joy
}
const canIrrigated = (s, i) =>
  all(s).some((b) => book[b.type]?.irrigation && ready(b) && !b.paused && distance(b.i, i) <= book[b.type].radius)
const hasWell = (b) => ['well', 'fountain', 'bigfountain'].includes(b.type)
export function celebrate(s, b) {
  if (
    !b ||
    b.type !== 'square' ||
    !ready(b) ||
    s.festival > s.time ||
    !spend(s, { gold: rules.festival.gold })
  )
    return false
  s.festival = s.time + rules.day * 2
  log(s, 'Festival begins! Prepare food and beds for visitors.')
  return true
}
export function neighborhood(s, b, list = all(s)) {
  const edge = b.area
    .flatMap(neighbors)
    .map((i) => s.buildings[s.tiles[i].b])
    .filter(ready)
  const street = edge.some((h) => ['road', 'bridge', 'gate'].includes(h.type))
  const neighbor = edge.some((h) => h !== b && book[h.type].beds)
  const smoke = list.some(
    (h) => ['kiln', 'bigkiln'].includes(h.type) && ready(h) && h.staff && !h.paused && distance(h.i, b.i) <= 3,
  )
  const warm = b.heated > s.time
  return { street, neighbor, smoke, warm, bonus: 4 * street + 4 * neighbor + 5 * warm - 6 * smoke }
}
export function council(s) {
  const list = all(s),
    services = list.filter(
      (b) =>
        book[b.type].joy &&
        operating(b) &&
        (!['tavern', 'largetavern'].includes(b.type) || b.ale > s.time) &&
        (b.type !== 'theatre' && b.type !== 'jousting' ? true : b.active),
    )
  const wells = services.filter((b) => b.type === 'well')
  for (const b of list) {
    if (b.type === 'farm')
      b.watered = irrigation(s, b.i) || wells.some((w) => distance(w.i, b.i) <= book.well.radius)
    if (b.type === 'library' && operating(b) && b.staff)
      b.knowledge = Math.min(book.library.joy, 1 + Math.floor((s.time - (b.builtAt || s.time)) / (rules.season * 4)))
    if (b.type === 'diplomacy' && operating(b) && s.rival && !s.rival.war)
      s.rival.trust = Math.min(100, s.rival.trust + 0.003)
    if (b.type === 'mason' && operating(b)) {
      const target = list.find(
        (o) => o !== b && o.hp < book[o.type].hp * o.level && distance(o.i, b.i) <= book.mason.radius,
      )
      if (target) target.hp = Math.min(book[target.type].hp * target.level, target.hp + 0.6)
    }
  }
  // Cathedral bells can turn away a nearby raider (ogres and dragons are unaffected).
  if (s.enemies?.length) {
    const cathedrals = list.filter((b) => b.type === 'cathedral' && operating(b) && b.staff)
    for (const e of s.enemies) {
      if (e.kind !== 'raider' || !cathedrals.some((b) => distance(b.i, e.i) <= 3)) continue
      if (random(s) < 0.004) {
        e.hp = 0
        resident(s)
        log(s, 'The cathedral bells turned a raider from the fight.')
      }
    }
  }
  // A caretaker collects bodies and fills open cemetery plots in their district.
  const caretakers = list.filter((b) => b.type === 'caretaker' && operating(b) && b.staff)
  for (const caretaker of caretakers) {
    if (!(s.corpses?.length)) break
    const plot = list.find(
      (b) =>
        b.type === 'cemetery' &&
        ready(b) &&
        !b.paused &&
        distance(caretaker.i, b.i) <= book.caretaker.radius &&
        (b.burials || 0) < (book.cemetery.burialCap || 9),
    )
    if (!plot) continue
    const corpse = s.corpses.shift()
    plot.burials = (plot.burials || 0) + 1
    log(s, `A caretaker laid ${corpse.name || 'a resident'} to rest.`)
  }
  let total = 0
  const pantry = stock(s),
    reserve = meals(pantry),
    n = s.people.length
  if (!hasTreasury(s)) s.tax = 0
  // Milestone title as the settlement grows; driven by peak population so losses never demote it.
  const lvl = tierLevel(s.peak || n)
  if (lvl > (s.tierLevel || 0)) {
    s.tierLevel = lvl
    if (s.time > 0) log(s, `${s.kingdom || 'Tidehold'} has grown into a ${tier(tiers[lvl][0])}!`)
  }
  // Original demands: a Tavern from 51 residents and a Church or Library from 71, each -10 morale until built.
  const readyType = (types) => list.some((b) => ready(b) && types.includes(b.type))
  const wantsTavern = n > 50 && !readyType(['tavern', 'largetavern'])
  const wantsFaith = n > 70 && !readyType(['chapel', 'church', 'cathedral', 'library', 'greatlibrary'])
  s.wants = { tavern: wantsTavern, faith: wantsFaith }
  const districts = new Map()
  for (const b of list)
    if (book[b.type].beds && b.residents) {
      if (s.time % rules.day === 0 && s.time > 0 && spend(s, { coal: book[b.type].households }, b.i))
        b.heated = s.time + rules.day
      districts.set(b.id, neighborhood(s, b, list))
    }
  // Illness and fever only begin once the settlement has grown past the peaceful opening.
  const plague = (s.peak || 0) >= rules.threatAt
  for (const corpse of s.corpses || []) {
    if (plague && !corpse.festered && s.time - corpse.time > rules.day * 2 && random(s) < 0.02) {
      corpse.festered = true
      const exposed = s.people.filter((p) => !p.sick && distance(p.i, corpse.i) < 5)
      if (exposed.length) {
        exposed[Math.floor(random(s) * exposed.length)].sick = true
        log(s, 'An unattended burial spread fever nearby.')
      }
    }
  }
  const why = { base: 0, tax: 0, services: 0, neighborhood: 0, festival: 0, diet: 0, hunger: 0, demands: 0, housing: 0, homeless: 0, jobless: 0, sick: 0, health: 0 }
  let careN = 0,
    cleanN = 0,
    dietSum = 0,
    hpSum = 0
  for (const p of s.people) {
    const home = s.buildings[p.home],
      tile = home?.i ?? p.i
    const local = services.filter((b) => distance(tile, b.i) <= book[b.type].radius)
    const care = local.some((b) => ['clinic', 'hospital'].includes(b.type)),
      clean = local.some(hasWell)
    const seen = new Set()
    let bonus = 0
    for (const b of local) {
      if (seen.has(b.type)) continue
      seen.add(b.type)
      bonus += serviceJoy(s, b)
    }
    const diet = variety(s, p)
    if (p.sick && random(s) < (care ? 0.27 : 0.005 + 0.002 * diet)) p.sick = false
    if (p.sick) p.hp -= 0.8
    else if (s.time < p.meal) p.hp = Math.min(100, p.hp + (care ? 1.6 : 0.12))
    if (plague && !p.sick && !care && random(s) < ((clean ? 0.00004 : 0.0003) * (n > 24 ? 2 : 1)) / (diet || 1))
      p.sick = true
    const hunger = s.time > p.meal + 6 ? 36 : reserve < n ? 12 : 0
    // Each mood modifier is tracked so the Town Council can show what is affecting happiness.
    const parts = {
      base: 76,
      tax: -s.tax,
      services: bonus,
      neighborhood: districts.get(p.home)?.bonus || 0,
      festival: s.festival > s.time ? rules.festival.joy : 0,
      diet: Math.max(0, diet - 1) * 2,
      hunger: -hunger,
      demands: -(wantsTavern ? 10 : 0) - (wantsFaith ? 10 : 0),
      // Better housing raises how happy a resident can be (hovel < cottage < manor).
      housing: home ? { hovel: 0, cottage: 3, manor: 6 }[home.type] || 0 : 0,
      homeless: home ? 0 : -24,
      jobless: p.baby || p.job || enlisted(p) ? 0 : -7,
      sick: p.sick ? -16 : 0,
      health: p.hp < 55 ? -9 : 0,
    }
    for (const k in parts) why[k] += parts[k]
    if (care) careN++
    if (clean) cleanN++
    dietSum += diet
    hpSum += p.hp
    p.joy = Math.max(0, Math.min(100, Object.values(parts).reduce((a, v) => a + v, 0)))
    total += p.joy
  }
  s.joy = Math.round(total / Math.max(n, 1))
  const denom = Math.max(n, 1)
  s.joyWhy = Object.fromEntries(Object.entries(why).map(([k, v]) => [k, Math.round(v / denom)]))
  s.healthWhy = {
    avg: Math.round(hpSum / denom),
    care: careN,
    clean: cleanN,
    diet: Math.round((dietSum / denom) * 10) / 10,
    sick: s.people.filter((p) => p.sick).length,
    corpses: s.corpses?.length || 0,
  }
  if (s.time > 0 && s.time % rules.day === 0) {
    const due = Math.floor((n * s.tax) / 25)
    if (due && deposit(s, 'gold', due)) log(s, 'No room for all taxes. Clear the storehouse.')
    if (s.joy < 35 && n > 1) {
      const i = s.people.findIndex((p) => !p.job && !enlisted(p) && !p.baby)
      if (i >= 0) {
        const [p] = s.people.splice(i, 1)
        log(s, `${p.name} left the settlement.`)
      }
    }
    s.last = s.flow
    s.flow = { made: {}, used: {} }
  }
}
