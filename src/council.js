import { book, rules, food, DEFAULT_KINGDOM } from './catalog.js'
import { all, ready, deposit, stock, log, spend, hasTreasury, irrigation, soil, stores, capacity, count } from './town.js'
import { distance, random, neighbors, isWater, index, X, Z } from './world.js'
// A Moat counts as open water for the houses it touches; the eight tiles around each home count, diagonals too.
function touchesMoat(s, area) {
  for (const a of area)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const j = index(X(a) + dx, Z(a) + dz)
        const m = j >= 0 ? s.buildings[s.tiles[j].b] : null
        if (m?.type === 'moat' && ready(m)) return true
      }
  return false
}
// Waterfront homes (Tiles reference): a house next to any water — fresh, salt or deep — gives its residents
// +5 happiness. A Moat gives the same +5 to every home it touches (see touchesMoat).
export function waterfront(s, b) {
  return !!b && (b.area.some((a) => neighbors(a).some((j) => isWater(s.tiles[j]))) || touchesMoat(s, b.area))
}
import { meals, enlisted, variety, resident, crewMax, assign, pantryMeals, pantryTotal, foodReserve } from './people.js'
import { taxPenalty, annualTax, payUpkeep, checkAchievements, moodJoy, finishResearch } from './kingdom.js'
// Settlement titles follow the original game's achievements: Quiet Hamlet, Small Village, Burgeoning Town,
// Bustling City, Humble Kingdom (1,000), Thriving Kingdom (1,500), Dignified Kingdom (2,000),
// Magnificent Kingdom (3,500), Kingdom of the Gods (5,000).
export const tiers = [
  [5, 'Quiet Hamlet'],
  [25, 'Small Village'],
  [100, 'Burgeoning Town'],
  [250, 'Bustling City'],
  [1000, 'Humble Kingdom'],
  [1500, 'Thriving Kingdom'],
  [2000, 'Dignified Kingdom'],
  [3500, 'Magnificent Kingdom'],
  [5000, 'Kingdom of the Gods'],
]
export const tier = (n) => tiers.reduce((name, [min, label]) => (n >= min ? label : name), 'Quiet Hamlet')
export const tierLevel = (n) => tiers.reduce((lvl, [min], i) => (n >= min ? i : lvl), 0)
export const operating = (b) => ready(b) && !b.paused && (!book[b.type].jobs || b.active)
// A Great Library within 12 tiles raises the knowledge cap of Libraries in its range from 12 to 15.
export const libraryCap = (s, b) =>
  all(s).some((g) => g.type === 'greatlibrary' && ready(g) && !g.paused && distance(g.i, b.i) <= book.greatlibrary.radius)
    ? 15
    : 12
// Stacked Town Square festivals have diminishing returns: +15, +25, +30, +35, +38.
export function festivalJoy(s) {
  const active = (s.festivals || []).filter((t) => t > s.time)
  return rules.festival.stack.slice(0, active.length).reduce((n, v) => n + v, 0)
}
export function serviceJoy(s, b) {
  const d = book[b.type]
  if (b.type === 'greathall') return b.feastUntil > s.time ? 20 : 0
  if (!d.joy) return 0
  if (b.type === 'library') return Math.max(1, Math.min(libraryCap(s, b), b.knowledge || 1))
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
  if (!b || b.type !== 'square' || !ready(b)) return false
  const active = (s.festivals || []).filter((t) => t > s.time)
  if (active.length >= rules.festival.stack.length || !spend(s, { gold: rules.festival.gold })) return false
  s.festivals = [...active, s.time + rules.season]
  s.festival = Math.max(...s.festivals)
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
// Why food is low and what to do about it. Advice only: it never changes jobs, quotas or production.
// Food is counted per year, as in Kingdoms and Castles: every resident eats 1 food a year from their home
// pantry, taverns eat 14 a year (large taverns 28), and half of any food left in general stores (Keep,
// Storehouse) spoils at winter's end. Plan for 1.25x the yearly need in steady state and 1.5x while growing.
export function foodReport(s) {
  const t = stock(s),
    eater = s.people.filter((p) => !p.baby).length,
    list = all(s),
    cooked = ['farm', 'orchard', 'fishery', 'bakery', 'sty', 'butcher', 'fishmonger'],
    places = list.filter((b) => cooked.includes(b.type)),
    active = places.filter((b) => ready(b) && !b.paused),
    staffed = active.filter((b) => !crewMax(b) || b.staff > 0),
    reasons = [],
    advice = [],
    storeFood = meals(t),
    pantryFood = pantryMeals(s),
    have = storeFood + pantryFood,
    taverns = list
      .filter((b) => ready(b) && book[b.type].annualFood && !b.paused && b.staff > 0)
      .reduce((n, b) => n + book[b.type].annualFood, 0),
    need = eater * rules.annual + taverns,
    years = need ? have / need : 0,
    low = need > 0 && have < need * 0.75,
    winter = Math.floor(s.time / rules.season) % 4 === 3,
    idle = s.people.filter((p) => !p.job && !enlisted(p) && !p.baby).length,
    year = s.lastYear || s.yearBook || { made: {}, eaten: 0, exposure: 0 },
    produced = food.reduce((n, k) => n + (year.made?.[k] || 0), 0),
    eaten = year.eaten || 0,
    exposure = year.exposure || 0
  const add = (r, a) => {
    if (r && !reasons.includes(r)) reasons.push(r)
    if (a && !advice.includes(a)) advice.push(a)
  }
  if (!places.length)
    add('No food buildings stand yet.', 'Build a Farm on dark green soil, an Orchard, or a Fishing Hut on the shore within 10 tiles of a shoal.')
  const paused = places.filter((b) => b.paused)
  if (paused.length) add(`${paused.length} food building${paused.length === 1 ? ' is' : 's are'} paused.`, 'Select the paused food building and press Resume work.')
  const unmanned = active.filter((b) => crewMax(b) > 0 && !b.staff)
  if (unmanned.length)
    add(
      `${unmanned.length} food building${unmanned.length === 1 ? ' has' : 's have'} no workers (${unmanned.slice(0, 3).map((b) => book[b.type].name).join(', ')}${unmanned.length > 3 ? '…' : ''}).`,
      `Open Job Priority (J) and press + on Food to put workers into those buildings.${idle ? ` ${idle} worker${idle === 1 ? ' is' : 's are'} idle.` : ''}`,
    )
  if (places.length && !staffed.length) add('No food building is producing right now.', 'Put workers on Food in Job Priority (J) — jobs are never locked.')
  if (winter)
    add(
      'It is winter: farms and orchards are fallow until spring.',
      'Before winter ends, move food into a granary, produce storage, market, tavern or home pantry: half of any food left in the Keep or Storehouse spoils from exposure.',
    )
  const farms = active.filter((b) => b.type === 'farm'),
    dry = farms.filter((b) => b.area.some((i) => !soil(s, i)))
  if (dry.length) add(`${dry.length} farm${dry.length === 1 ? ' sits' : 's sit'} on barren soil and cannot grow.`, 'Dig a Well within 5 tiles of those farms, or build a Reservoir or Noria nearby.')
  else if (s.weather === 'Drought' && farms.some((b) => !b.watered)) add('Drought is wilting farms with no Well or irrigation.', 'Build a Well within 5 tiles of your farms or a Reservoir nearby.')
  const missing = (type, keys) => active.filter((b) => b.type === type && b.staff && keys.some((k) => !(t[k] > 0) && !s.people.some((p) => p.job === b.id && (p.cargo[k] || 0) > 0)))
  const bakeGrain = missing('bakery', ['grain']),
    bakeCoal = missing('bakery', ['coal'])
  if (bakeGrain.length) add('Bakers have no grain to bake.', 'Harvest more wheat: add Food workers to farms, or keep grain instead of selling it.')
  if (bakeCoal.length) add('Bakers have no charcoal for their ovens.', 'Build a Charcoal Maker and give Industry workers; charcoal comes from wood.')
  if (missing('sty', ['grain']).length) add('Swineherds have no grain to feed pigs.', 'Grow more wheat and add Food workers to the Swineherd.')
  if (missing('butcher', ['pigs']).length) add('Butchers have no pigs to cut.', 'Staff a Swineherd and give it grain to raise pigs.')
  if (missing('butcher', ['tools']).length || missing('fishmonger', ['tools']).length) add('Butchers or Fishmongers have no tools.', 'Forge tools in a Blacksmith (iron + charcoal) and add Industry workers.')
  if (missing('fishmonger', ['fish']).length) add('Fishmongers have no fish to prepare.', 'Add workers to Fishing Huts on the shore beside a shoal.')
  const huts = active.filter((b) => b.type === 'fishery' && b.staff)
  if (huts.some((b) => b.sourceRev === s.revision && b.source == null)) add('A Fishing Hut has no fish shoal within 10 tiles, or its shoal is empty.', 'Build beside a shoal (look for little fish in the shallows) or wait for the shoal to recover.')
  else if (huts.some((b) => b.source != null && s.tiles[b.source]?.kind === 'shoal' && s.tiles[b.source].left <= 0)) add('Nearby fish shoals are overfished.', 'Wait for shoals to recover, build another Fishing Hut at a different shoal, or add Swineherds for meat.')
  const room = stores(s).reduce((n, b) => n + capacity(b) - count(b.stock), 0)
  if (room <= 0) add('Every store is full, so new harvests have nowhere to go.', 'Build a Granary, Produce Storage, Storehouse or Stockpile.')
  const emptyHomes = list.filter((b) => ready(b) && book[b.type].pantry && b.residents > 0 && pantryTotal(b) === 0)
  if (emptyHomes.length)
    add(
      `${emptyHomes.length} lived-in home${emptyHomes.length === 1 ? ' has' : 's have'} an empty pantry, so their residents go hungry.`,
      `Heads of household fetch food from stores within ${rules.fetchRadius} tiles of home. Build a market or store closer to those homes, and keep grain, fruit, meat or fish in it.`,
    )
  if (eater > 0 && have < need * 0.75) {
    add(
      `Only ${have} meals are stored in stores and home pantries for ${need} meals a year (${eater} residents × ${rules.annual}${taverns ? ` + ${taverns} for taverns` : ''}).`,
      'Open Food buildings and add a Farm, Orchard or Fishing Hut; a Baker turns 1 grain into 5 bread and a Butcher or Fishmonger stretches meat and fish.',
    )
  } else if (need > 0 && years < 1.25)
    add(
      `Food on hand covers ${years.toFixed(1)} years for ${need} meals a year. A growing town should keep about 1.5 years in stores and pantries.`,
      'Add another food building, and store food in typed stores before winter ends.',
    )
  // The report is only a low-food alarm when food on hand really is short; winter or one unmanned
  // building with a full larder stay informational notes.
  const healthy = !low && !s.people.some((p) => !p.baby && s.time > p.meal + 6)
  if (healthy) reasons.unshift(`Food supply looks healthy: ${have} meals on hand for ${need} a year (${years.toFixed(1)} years of food).`)
  return { have, storeFood, pantryFood, eater, taverns, need, years, low, healthy, reasons, advice, produced, eaten, exposure }
}
// Taverns eat like three residents each: 42 food a year (21 grain + 21 fruit), 84 for a large tavern.
// They draw from their own larder first, then from the nearest stores. A supplied tavern keeps its ale
// licence (b.ale) alive while grain and fruit keep arriving; if one runs out, the licence lapses and the
// tavern stops giving morale until it is supplied again.
function taverns(s, list) {
  for (const b of list) {
    const d = book[b.type]
    if (!d.annualFood || !operating(b)) continue
    // b.bar counts food owed per year (42 for a tavern, 84 for a large tavern). A full year's debt waits
    // for the next delivery and never grows further, so a starved tavern does not hoard a famine debt and
    // then eat a burst when restocked; overflow from a normal meal is kept, so 42 units are eaten a year.
    if ((b.bar || 0) < rules.year) b.bar = (b.bar || 0) + d.annualFood
    if (b.bar < rules.year) continue
    const k = b.barKind || 'grain'
    if (!spend(s, { [k]: 1 }, b.i)) continue
    b.bar -= rules.year
    b.barKind = k === 'grain' ? 'fruit' : 'grain'
    b.ale = s.time + 80
    if (s.yearBook) s.yearBook.eaten = (s.yearBook.eaten || 0) + 1
  }
}
export function council(s) {
  const list = all(s)
  finishResearch(s)
  taverns(s, list)
  const services = list.filter(
    (b) =>
      (book[b.type].joy || (b.type === 'greathall' && b.feastUntil > s.time)) &&
      operating(b) &&
      (!['tavern', 'largetavern'].includes(b.type) || b.ale > s.time) &&
      (b.type !== 'theatre' && b.type !== 'jousting' ? true : b.active),
  )
  const wells = services.filter((b) => b.type === 'well')
  for (const b of list) {
    if (b.type === 'farm')
      b.watered = irrigation(s, b.i) || wells.some((w) => distance(w.i, b.i) <= book.well.radius)
    if (b.type === 'library' && operating(b) && b.staff)
      b.knowledge = Math.min(libraryCap(s, b), 1 + Math.floor((s.time - (b.builtAt || s.time)) / (rules.season * 4)))
    if (b.type === 'diplomacy' && operating(b))
      for (const r of s.rivals || []) if (!r.war) r.trust = Math.min(100, r.trust + 0.003)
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
        assign(s)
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
  const reserve = foodReserve(s),
    n = s.people.length
  if (!hasTreasury(s)) s.tax = 0
  // Milestone title as the settlement grows; driven by peak population so losses never demote it.
  const lvl = tierLevel(s.peak || n)
  if (lvl > (s.tierLevel || 0)) {
    s.tierLevel = lvl
    if (s.time > 0) log(s, `${s.kingdom || DEFAULT_KINGDOM} has grown into a ${tier(tiers[lvl][0])}!`)
  }
  // Original demands: a Tavern from 51 residents (one per 150), a Church or Library from 71
  // (one per 200) and a Bath House from 850, each -10 morale while too few stand.
  const readyCount = (types) => list.filter((b) => ready(b) && !b.paused && types.includes(b.type)).length
  const needTavern = Math.max(n > 50 ? 1 : 0, Math.floor(n / 150))
  const needFaith = Math.max(n > 70 ? 1 : 0, Math.floor(n / 200))
  const needBath = Math.floor(n / 850)
  const wantsTavern = readyCount(['tavern', 'largetavern']) < needTavern
  const wantsFaith = readyCount(['chapel', 'church', 'cathedral', 'library', 'greatlibrary']) < needFaith
  const wantsBath = readyCount(['bathhouse']) < needBath
  s.wants = { tavern: wantsTavern, faith: wantsFaith, bath: wantsBath, needTavern, needFaith, needBath }
  const districts = new Map()
  // Heating burns charcoal in winter only: 3 coal per household on each of the 3 winter days, so a Hovel
  // burns 9, a Cottage 18 and a Manor 36 charcoal a year.
  const winterDay = s.time > 0 && s.time % rules.day === 0 && Math.floor(s.time / rules.season) % 4 === 3
  for (const b of list)
    if (book[b.type].beds && b.residents) {
      if (winterDay && spend(s, { coal: book[b.type].households * rules.winterCoal }, b.i))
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
  const why = { base: 0, tax: 0, services: 0, neighborhood: 0, waterfront: 0, festival: 0, diet: 0, hunger: 0, demands: 0, housing: 0, fuel: 0, rugs: 0, homeless: 0, jobless: 0, sick: 0, health: 0, events: 0, witch: 0 }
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
    if (p.sick && random(s) < (care ? 0.32 : 0.01 + 0.004 * diet)) p.sick = false
    if (p.sick) p.hp -= 0.4
    else if (s.time < p.meal) p.hp = Math.min(100, p.hp + (care ? 1.6 : 0.12))
    if (plague && !p.sick && !care && random(s) < ((clean ? 0.00004 : 0.0003) * (n > 24 ? 2 : 1)) / (diet || 1))
      p.sick = true
    const hunger = s.time > p.meal + 6 ? 36 : reserve < n * rules.annual * 0.5 ? 12 : 0
    // Each mood modifier is tracked so the Town Council can show what is affecting happiness.
    const local0 = districts.get(p.home)
    // Cottages lose 8 happiness and Manors 16 when the home has no charcoal; a Hovel has no charcoal penalty.
    const unfed = home && local0 && !local0.warm && home.type !== 'hovel' ? (home.type === 'manor' ? 16 : 8) : 0
    const parts = {
      base: 76,
      tax: -taxPenalty(s.tax),
      services: bonus,
      neighborhood: local0?.bonus || 0,
      waterfront: home && waterfront(s, home) ? 5 : 0,
      festival: festivalJoy(s),
      diet: Math.max(0, diet - 1) * 2,
      hunger: -hunger,
      demands: -(wantsTavern ? 10 : 0) - (wantsFaith ? 10 : 0) - (wantsBath ? 10 : 0),
      // Better housing raises how happy a resident can be (hovel < cottage < manor).
      housing: home ? { hovel: 0, cottage: 0, manor: 0 }[home.type] || 0 : 0,
      fuel: -unfed,
      rugs: s.rugsUntil > s.time ? 6 : 0,
      events: moodJoy(s),
      // Using the witch's spells while a Chapel, Church or Cathedral stands costs 15 happiness for a year.
      witch: s.mood?.witchUntil > s.time ? -15 : 0,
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
    // Taxes come from each household: Hovel 1.25, Cottage 2.5 and Manor 6.25 gold per 5% of tax a year.
    // They are collected each day as one twelfth of the yearly tax with a fractional carry, so small tax
    // bases are never rounded to zero and no town over- or under-collects.
    const due = hasTreasury(s) ? annualTax(s) / (rules.year / rules.day) : 0
    s.taxCarry = (s.taxCarry || 0) + due
    const pay = Math.floor(s.taxCarry)
    if (pay > 0) {
      const left = deposit(s, 'gold', pay)
      s.taxCarry -= pay - left
      if (left) log(s, 'No room for all taxes. Clear the storehouse.')
    }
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
  // Wages are paid once a year (every 12 days); achievements are checked every second.
  if (s.time > 0 && s.time % rules.year === 0) payUpkeep(s)
  checkAchievements(s)
}
