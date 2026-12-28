import test from 'node:test'
import assert from 'node:assert/strict'
import { start, population } from '../src/people.js'
import { council } from '../src/council.js'
import { place, stock, discard, all } from '../src/town.js'
import { index } from '../src/world.js'
test('service radius, taxation, treatment and daily accounting', () => {
  const s = start()
  for (const p of s.people) p.meal = 90
  council(s)
  const joy = s.joy
  place(s, 'throne', index(35, 35), 0, true)
  s.tax = 35
  council(s)
  assert(s.joy < joy)
  const low = s.joy
  const b = place(s, 'clinic', index(32, 35), 0, true)
  b.active = true
  const p = s.people[0]
  p.hp = 40
  p.sick = true
  for (let i = 1; i <= 40; i++) {
    s.time = i
    council(s)
  }
  assert(!p.sick && p.hp > 40)
  assert(s.joy > low)
  s.time = 60
  council(s)
  assert(stock(s).gold > 18)
  assert.equal(s.last.made.gold, 14)
  discard(s, 'gold')
  assert.equal(stock(s).gold, 22)
})
test('council records the breakdown of happiness and health modifiers', () => {
  const s = start()
  for (const p of s.people) p.meal = 999
  council(s)
  assert(s.joyWhy && typeof s.joyWhy.base === 'number')
  assert(s.healthWhy && typeof s.healthWhy.clean === 'number')
  place(s, 'throne', index(35, 35), 0, true)
  s.tax = 20
  council(s)
  assert.equal(s.joyWhy.tax, -20, 'taxes are listed as a happiness modifier')
  assert(s.healthWhy.clean > 0, 'residents covered by the village well are counted as having clean water')
})
test('first harvest uses granary while shared storage remains available', () => {
  const s = start()
  for (let i = 1; i < 120; i++) {
    s.time = i / 4
    population(s, 0.25)
    if (i % 4 === 0) council(s)
  }
  assert(all(s).find((b) => b.type === 'granary').stock.grain > 0)
})
