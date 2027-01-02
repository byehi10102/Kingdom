import test from 'node:test'
import assert from 'node:assert/strict'
import { start, population, beds } from '../src/people.js'
import { place, stock, passable, stores } from '../src/town.js'
import { entrances, walk } from '../src/routes.js'
import { index } from '../src/world.js'
function run(s, n) {
  for (let i = 0; i < n * 4; i++) {
    s.time += 0.25
    population(s, 0.25)
  }
}
test('residents build, move, eat and settle in available housing', () => {
  const s = start()
  s.peak = 25
  const b = place(s, 'cottage', index(s.home.x + 3, s.home.z + 4))
  // Make every grown resident due for a meal now, so eating is certain within the window whatever the clock rolled.
  for (const p of s.people) if (!p.baby) p.meal = 1
  run(s, 110)
  assert.equal(b.work, 0)
  assert.equal(beds(s), 27)
  assert(s.people.length >= 10)
  assert(s.people.every((p) => p.home && passable(s, p.i)))
  assert(s.flow.used.bread > 0)
  assert(stock(s).wood > 40, 'the woodcutter adds new wood and the site is never charged twice')
})
test('a building placed over villagers moves them out, and a villager trapped inside steps out', () => {
  const s = start()
  const p = s.people[0]
  const b = place(s, 'greatlibrary', p.i, 0, true)
  assert(b)
  assert(!b.area.includes(p.i) && passable(s, p.i), 'villagers step aside when a plot is built over them')
  // Even someone forced into the middle of a large finished building can find their way out.
  p.i = b.area[5]
  p.dest = null
  p.path = null
  p.step = 0
  p.rev = s.revision
  const keep = Object.values(s.buildings).find((v) => v.type === 'keep')
  assert.equal(walk(s, p, entrances(s, keep), 'probe', 0.25), false)
  assert(!b.area.includes(p.i) && passable(s, p.i), 'the trapped villager steps out to open ground')
})

test('without food residents starve slowly enough to react, and growth stops', () => {
  const s = start()
  for (const b of Object.values(s.buildings)) b.paused = true
  for (const b of stores(s)) b.stock = {}
  for (const p of s.people) p.meal = 20 // every resident's first meal falls due early
  run(s, 180)
  assert(s.people.length > 0, 'starvation is slow enough to fix a food shortage')
  assert(s.people.every((p) => p.hp < 100), 'everyone is weakened by going hungry')
  run(s, 420)
  assert.equal(s.people.length, 0)
  assert(s.lost)
})
