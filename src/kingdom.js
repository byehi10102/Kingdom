// Kingdom-wide systems taken from the Kingdoms and Castles wiki: Advisors, Achievements,
// Great Library research, Great Hall feasts, yearly upkeep (wages) and per-house taxes.
import { book, rules, food } from './catalog.js'
import { all, ready, stock, spend, deposit, log } from './town.js'
import { distance } from './world.js'

/* ── Great Library research ─────────────────────────────────────── */
export const research = [
  { id: 'bakery', name: 'Improved Bread Ovens', cost: 845, info: 'Bakers make bread 25% faster.' },
  {
    id: 'construction',
    name: 'Improved Construction Technique',
    cost: 3150,
    info: 'New buildings cost 10% less wood and 5% less stone.',
  },
  { id: 'sails', name: 'Stronger Sails', cost: 2450, info: 'Transport ships sail faster.' },
  { id: 'archers', name: 'Armor Piercing Arrows', cost: 1250, info: 'Archer Towers deal 25% more damage.' },
  { id: 'ballista', name: 'Armor Piercing Ballista', cost: 1300, info: 'Ballista Towers deal 25% more damage.' },
]
export const hasResearch = (s, id) => !!(s.research && s.research[id] != null && s.research[id] !== false)
// Research takes time: one season (3 days) for the cheapest study up to two seasons (12 days) for the dearest.
export const researchDays = (r) => Math.min(12, Math.max(3, Math.ceil((r?.cost || 0) / 400)))
// Start a research project. The gold is paid at the start and the bonus applies when the study finishes
// (finishResearch runs once a second from council). Only one study runs at a time.
export function doResearch(s, id) {
  const r = research.find((x) => x.id === id)
  if (!r || hasResearch(s, id) || s.researching) return false
  if (!all(s).some((b) => b.type === 'greatlibrary' && ready(b) && !b.paused && b.staff > 0)) return false
  if (!spend(s, { gold: r.cost })) return false
  s.researching = { id, until: s.time + researchDays(r) * rules.day }
  log(s, `Research started: ${r.name}. It will finish in ${researchDays(r)} days.`)
  return true
}
export function finishResearch(s) {
  const run = s.researching
  if (!run || s.time < run.until) return false
  const r = research.find((x) => x.id === run.id)
  s.researching = null
  if (!r) return false
  s.research = s.research || {}
  s.research[r.id] = true
  log(s, `Research complete: ${r.name}.`)
  return true
}

/* ── Achievements (wiki list) ───────────────────────────────────── */
export const achievements = [
  { id: 'hamlet', name: 'Your First Hamlet', info: 'Build the Keep.' },
  { id: 'village', name: 'Your First Village', info: 'Reach 25 peasants.' },
  { id: 'town', name: 'Your First Town', info: 'Reach 100 peasants.' },
  { id: 'city', name: 'Your First City', info: 'Reach 250 peasants.' },
  { id: 'humble', name: 'Humble Kingdom', info: 'Reach 1,000 peasants.' },
  { id: 'thriving', name: 'Thriving Kingdom', info: 'Reach 1,500 peasants.' },
  { id: 'dignified', name: 'Dignified Kingdom', info: 'Reach 2,000 peasants.' },
  { id: 'magnificent', name: 'Magnificent Kingdom', info: 'Reach 3,500 peasants.' },
  { id: 'gods', name: 'Kingdom of the Gods', info: 'Reach 5,000 peasants.' },
  { id: 'babel', name: 'Tower of Babel', info: 'Raise a tower from 30 castle blocks.' },
  { id: 'dragonslayer', name: 'Slayer of Dragons', info: 'Kill a dragon with Archer or Ballista Towers.' },
  { id: 'ogreslayer', name: 'Slayer of Ogres', info: 'Kill an ogre with your army, Archer Towers or Ballista Towers.' },
]
export function award(s, id) {
  s.achievements = s.achievements || {}
  if (s.achievements[id]) return false
  const a = achievements.find((x) => x.id === id)
  if (!a) return false
  s.achievements[id] = true
  log(s, `Achievement unlocked: ${a.name} — ${a.info}`)
  return true
}
// Called once a second from council(). Peak population never goes down, so achievements stay unlocked.
export function checkAchievements(s) {
  const peak = s.peak || s.people.length
  if (all(s).some((b) => b.type === 'keep')) award(s, 'hamlet')
  for (const [n, id] of [
    [25, 'village'],
    [100, 'town'],
    [250, 'city'],
    [1000, 'humble'],
    [1500, 'thriving'],
    [2000, 'dignified'],
    [3500, 'magnificent'],
    [5000, 'gods'],
  ])
    if (peak >= n) award(s, id)
  const blocks = all(s).filter((b) => ['wall', 'woodwall'].includes(b.type) && ready(b)).length
  if (blocks >= 30) award(s, 'babel')
}

/* ── Advisors (3 in the Keep) ───────────────────────────────────── */
const mealCount = (s) => {
  const t = stock(s)
  return food.reduce((n, k) => n + (t[k] || 0), 0)
}
export function advisors(s) {
  const list = all(s),
    n = s.people.length,
    t = stock(s),
    meals = mealCount(s),
    taverns = list.filter((b) => b.type === 'tavern' && ready(b)).length,
    year = s.lastYear || {}
  const agri = []
  if (n && meals + taverns < n) agri.push('Sire, the peasants worry about food for the winter. We must do something about our food supply!')
  else if (n && meals < n * 1.5) agri.push('Sire, our food stores are running low. Perhaps more farms could help?')
  if (s.winterLoss > 0) agri.push(`${s.winterLoss} food spoiled from exposure last winter. Keep food in granaries, produce storage or home pantries.`)
  const storesFull = list.some((b) => book[b.type].store && (b.stock.grain || 0) + (b.stock.bread || 0) >= (book[b.type].store || 0) * (b.level || 1) && book[b.type].accepts)
  if (storesFull) agri.push('Our granaries are full, sire. Extra harvests will go to waste until we build more storage.')
  if (!agri.length) agri.push('The fields look healthy, sire. The granaries are in good order.')

  const city = []
  if (s.joy >= 75 && s.tax < rules.taxMax) city.push(`The people are happy, sire (${s.joy}%). We could raise the taxes a little.`)
  if (s.joy < 50) city.push(`The people are unhappy, sire (${s.joy}%). Check charcoal, water, roads and food variety.`)
  const idle = s.people.filter((p) => !p.job && !p.guard && !p.archer && !p.baby).length
  if (idle) city.push(`${idle} ${idle === 1 ? 'peasant is' : 'peasants are'} idle, sire. Give them work in Job Priority.`)
  const clogged = list.filter((b) => ready(b) && book[b.type].jobs && b.stall).length
  if (clogged) city.push(`${clogged} workplace${clogged === 1 ? '' : 's'} cannot deliver because the stores are full, sire.`)
  if (n > 70 && s.wants?.faith) city.push('Our churches and libraries are too crowded, try building more.')
  if (n > 50 && s.wants?.tavern) city.push('Taverns are too crowded, try building more.')
  if (!city.length) city.push('The town is calm, sire. A road here and a house there will do.')

  const army = [],
    foesHere = s.enemies || [],
    invaders = foesHere.filter((e) => e.kind !== 'wolf').length,
    wolves = foesHere.filter((e) => e.kind === 'wolf').length
  if (invaders) army.push(`${invaders} invader${invaders === 1 ? '' : 's'} are in the kingdom, sire!`)
  if (wolves) army.push(`${wolves} wolf${wolves === 1 ? '' : 's'} hunt in the woods near the keep, sire.`)
  if (s.nextRaid != null) army.push(`Vikings are approaching, sire. Landing in ${Math.max(0, Math.ceil(s.nextRaid - s.time))} seconds.`)
  if (s.dragonSeen != null && s.nextDragon != null) army.push(`A dragon was sighted, sire. Expect its return in about ${Math.max(1, Math.ceil((s.nextDragon - s.time) / rules.year))} years.`)
  if ((s.peak || 0) >= 40 && s.dragonSeen == null && rules.danger[s.mode]) army.push('Scouts speak of a dragon in the hills, sire. Build Archer or Ballista Towers on tall walls.')
  if (!army.length) army.push('Good day, your highness. The coast is quiet for now.')
  return [
    { id: 'agriculture', name: 'Agriculture Advisor', lines: agri },
    { id: 'city', name: 'City Advisor', lines: city },
    { id: 'military', name: 'Military Advisor', lines: army },
  ]
}

/* ── Great Hall feast ───────────────────────────────────────────── */
// A Great Feast costs wheat and apples scaled to the population and gives +20 happiness in the
// Great Hall's area for two days.
export function feastCost(s) {
  const n = Math.max(1, s.people.length)
  return { grain: Math.ceil(n * 0.4), fruit: Math.ceil(n * 0.15) }
}
export function feast(s, b) {
  if (!b || b.type !== 'greathall' || !ready(b) || b.paused) return false
  if (b.feastUntil > s.time) return false
  if (!spend(s, feastCost(s), b.i)) return false
  b.feastUntil = s.time + rules.day * 2
  log(s, 'Great Feast! Every home near the Great Hall rejoices.')
  return true
}

/* ── Yearly upkeep (wages) ──────────────────────────────────────── */
export const upkeepOf = (b) => (book[b.type].upkeep || 0) * (b.level || 1)
export const paysUpkeep = (b) =>
  ready(b) && !b.paused && upkeepOf(b) > 0 && (b.staff > 0 || !book[b.type].jobs)
export const yearlyUpkeep = (s) => all(s).filter(paysUpkeep).reduce((n, b) => n + upkeepOf(b), 0)
// Paid once a year at the spring turn (s.time % rules.year === 0). A crew whose wage cannot be paid stops
// working (b.unpaid) until a year is paid.
export function payUpkeep(s) {
  let due = 0,
    paid = 0
  for (const b of all(s)) {
    if (!paysUpkeep(b)) continue
    // Try to pay everyone; the wage is drawn from the treasury like any other gold cost.
    due += upkeepOf(b)
    if (spend(s, { gold: upkeepOf(b) }, b.i)) {
      paid += upkeepOf(b)
      b.unpaid = false
    } else {
      b.unpaid = true
      log(s, `No gold to pay the ${book[b.type].name} crew. They stop work until the wage is paid.`)
    }
  }
  if (due) log(s, `Yearly upkeep: ${paid} of ${due} gold paid.`)
  return { due, paid }
}

/* ── Taxes ──────────────────────────────────────────────────────── */
// Per-house tax for each 5% of tax, per year: Hovel 1.25, Cottage 2.5, Manor 6.25 gold.
export const taxPerHouse = { hovel: 1.25, cottage: 2.5, manor: 6.25 }
export function annualTax(s) {
  const step = Math.max(0, Math.round(s.tax / 5))
  if (!step) return 0
  return all(s)
    .filter((b) => ready(b) && taxPerHouse[b.type] && b.residents > 0)
    .reduce((n, b) => n + taxPerHouse[b.type] * step, 0)
}
// Unhappiness from tax (wiki table): 0% 0, 5% −3, 10% −7, 15% −12, 20% −18, 25% −30, 30% −40, then +10 a step
// up to the 50% tax cap shown in the tutorial video: 35% −50, 40% −60, 45% −70, 50% −80.
const taxTable = [0, 3, 7, 12, 18, 30, 40, 50, 60, 70, 80]
export const taxPenalty = (rate) => taxTable[Math.min(taxTable.length - 1, Math.max(0, Math.round(rate / 5)))]

/* ── Dragon mood events ─────────────────────────────────────────── */
export function moodJoy(s) {
  const m = s.mood || {}
  let joy = 0
  if (m.worryUntil > s.time) joy -= 15
  if (m.failUntil > s.time) joy -= 25
  if (m.routUntil > s.time) joy += 10
  if (m.slainUntil > s.time) joy += 20
  return joy
}
// Distance from a tile to the nearest of a set of building types.
export const nearType = (s, i, types, r) =>
  all(s).some((b) => types.includes(b.type) && ready(b) && distance(i, b.i) <= r)
