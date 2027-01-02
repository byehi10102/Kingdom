import test from 'node:test'
import assert from 'node:assert/strict'
import { start, recruit, resident } from '../src/people.js'
import { all, place, stock, passable, costOf } from '../src/town.js'
import { index, X, Z, N, WATER_DEEP } from '../src/world.js'
import { combat, raid } from '../src/combat.js'
import { book, rules, goods } from '../src/catalog.js'
import {
  doResearch,
  finishResearch,
  hasResearch,
  award,
  checkAchievements,
  advisors,
  feast,
  feastCost,
  yearlyUpkeep,
  payUpkeep,
  taxPerHouse,
  annualTax,
  taxPenalty,
  moodJoy,
} from '../src/kingdom.js'
const at = (s, dx, dz) => index(s.home.x + dx, s.home.z + dz)
const keepOf = (s) => all(s).find((b) => b.type === 'keep')
// Finds an empty patch of grass large enough for a building footprint.
function spotFor(s, type) {
  const d = book[type]
  for (let i = 0; i < s.tiles.length; i++) {
    if (X(i) + d.w >= N - 2 || Z(i) + d.d >= N - 2) continue
    let ok = true
    for (let dz = 0; dz < d.d && ok; dz++)
      for (let dx = 0; dx < d.w && ok; dx++) {
        const t = s.tiles[i + dx + N * dz]
        if (t.kind !== 'grass' || t.b) ok = false
      }
    if (ok) return i
  }
  return -1
}
const putReady = (s, type) => {
  const b = place(s, type, spotFor(s, type), 0, true)
  assert(b, 'placed ' + type)
  return b
}

test('armaments are a good and recruits cost 2 gold and 1 armament (wiki)', () => {
  const s = start()
  assert(goods.includes('armaments'))
  assert.deepEqual(rules.recruit, { gold: 2, armaments: 1 })
  const keep = keepOf(s)
  Object.assign(keep.stock, { gold: (keep.stock.gold || 0) + 30, armaments: (keep.stock.armaments || 0) + 3 })
  const post = putReady(s, 'barracks')
  resident(s)
  const gold = stock(s).gold
  assert(recruit(s, post))
  assert.equal(stock(s).gold, gold - 2)
  assert.equal(stock(s).armaments, 2)
})

test('Great Library research needs a staffed Great Library and gold; construction research cuts costs', () => {
  const s = start()
  const keep = keepOf(s)
  keep.stock.gold = 5000
  assert(!doResearch(s, 'bakery'), 'no Great Library yet')
  const lib = putReady(s, 'greatlibrary')
  assert(!doResearch(s, 'bakery'), 'librarians must be at work')
  lib.staff = 1
  assert(doResearch(s, 'bakery'))
  assert(!hasResearch(s, 'bakery'), 'a study takes time before its bonus applies')
  assert(s.researching && s.researching.until >= s.time + 3 * rules.day, 'about one season of study')
  assert.equal(stock(s).gold, 5000 - 845)
  assert(!doResearch(s, 'bakery'), 'one study runs at a time')
  s.time = s.researching.until
  assert(finishResearch(s))
  assert(hasResearch(s, 'bakery'))
  assert(!doResearch(s, 'bakery'), 'a technology is only bought once')
  assert(!doResearch(s, 'nonsense'))
  assert(!hasResearch(s, 'construction'))
  assert.deepEqual(costOf(s, book.cottage), book.cottage.cost)
  s.research.construction = true
  assert.deepEqual(costOf(s, book.cottage), { wood: 18, stone: 10 })
})

test('a Great Feast costs wheat and apples scaled to the population and lasts two days', () => {
  const s = start()
  const keep = keepOf(s)
  Object.assign(keep.stock, { grain: 100, fruit: 100 })
  const hall = putReady(s, 'greathall')
  s.time = 10
  assert.deepEqual(feastCost(s), { grain: Math.ceil(s.people.length * 0.4), fruit: Math.ceil(s.people.length * 0.15) })
  assert(feast(s, hall))
  assert.equal(hall.feastUntil, 10 + rules.day * 2)
  assert(!feast(s, hall), 'no second feast while one is running')
  s.time = hall.feastUntil + 1
  assert(feast(s, hall))
})

test('yearly upkeep: towers and ballistas draw gold, and unpaid crews stop working', () => {
  const s = start()
  const keep = keepOf(s)
  const base = yearlyUpkeep(s)
  const tower = putReady(s, 'tower')
  tower.staff = 2
  const ballista = putReady(s, 'ballista')
  ballista.staff = 1
  ballista.paused = true // a paused crew draws no wage
  const due = base + 6
  assert.equal(yearlyUpkeep(s), due, 'the Archer Tower adds 6 gold a year; the paused Ballista Tower adds nothing')
  keep.stock.gold = due - 1
  const first = payUpkeep(s)
  assert.equal(first.due, due)
  assert(first.paid < due)
  assert.equal(tower.unpaid, true)
  keep.stock.gold = due * 2
  const second = payUpkeep(s)
  assert.equal(second.due, due)
  assert.equal(tower.unpaid, false)
})

test('taxes come from each home and unhappiness follows the wiki table', () => {
  assert.deepEqual([0, 5, 10, 15, 20, 25, 30].map(taxPenalty), [0, 3, 7, 12, 18, 30, 40])
  const s = start()
  putReady(s, 'throne')
  s.tax = 10
  const homes = all(s).filter((b) => taxPerHouse[b.type] && b.residents > 0)
  assert(homes.length > 0)
  assert.equal(annualTax(s), homes.length * taxPerHouse.hovel * 2)
})

test('Vikings wade shallow water, never deep water, and later waves bring a looter', () => {
  const s = start()
  const water = s.tiles.map((t, i) => ({ t, i })).filter(({ t }) => t.kind === 'water')
  const shallow = water.find(({ t }) => t.water !== WATER_DEEP).i
  const deep = water.find(({ t }) => t.water === WATER_DEEP).i
  assert(passable(s, shallow, true), 'enemies wade shallow water')
  assert(!passable(s, shallow), 'villagers still need a bridge')
  assert(!passable(s, deep, true), 'nobody wades deep water')
  raid(s, 2)
  assert(s.enemies.some((e) => e.kind === 'looter'), 'the second wave includes a looter')
})

test('a dragon flyover worries the peasants for a year, then real attacks follow', () => {
  const s = start()
  s.time = 100
  s.peak = 70
  combat(s, 0.25)
  assert.equal(s.dragonSeen, 100)
  assert.equal(moodJoy(s), -15)
  assert(s.nextDragon >= 100 + 7 * rules.year)
  assert(!s.enemies.some((e) => e.kind === 'drake'))
  s.time = rules.year * 2
  s.nextDragon = s.time
  combat(s, 0.25)
  assert(s.enemies.some((e) => e.kind === 'drake'), 'a drake attacks in spring when its year comes')
})

test('achievements unlock once and advisors report on the realm', () => {
  const s = start()
  assert(award(s, 'hamlet'))
  assert(!award(s, 'hamlet'), 'an achievement unlocks once')
  s.peak = 25
  checkAchievements(s)
  assert(s.achievements.village)
  assert(!s.achievements.town)
  const roster = advisors(s)
  assert.deepEqual(
    roster.map((a) => a.id),
    ['agriculture', 'city', 'military'],
  )
  assert(roster.every((a) => a.lines.length > 0))
})
