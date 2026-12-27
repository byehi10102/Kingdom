import test from 'node:test'
import assert from 'node:assert/strict'
import { start, population, beds } from '../src/people.js'
import { place, stock, passable, stores } from '../src/town.js'
import { index } from '../src/world.js'
function run(s, n) {
  for (let i = 0; i < n * 4; i++) {
    s.time += 0.25
    population(s, 0.25)
  }
}
test('residents build, move, eat and settle in available housing', () => {
  const s = start(),
    b = place(s, 'cottage', index(34, 35))
  run(s, 110)
  assert.equal(b.work, 0)
  assert.equal(beds(s), 27)
  assert(s.people.length >= 10)
  assert(s.people.every((p) => p.home && passable(s, p.i)))
  assert(s.flow.used.bread > 0)
  assert(stock(s).wood > 48)
})
test('without food residents starve and growth stops', () => {
  const s = start()
  for (const b of Object.values(s.buildings)) b.paused = true
  for (const b of stores(s)) b.stock = {}
  run(s, 160)
  assert.equal(s.people.length, 0)
  assert(s.lost)
})
