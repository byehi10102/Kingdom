import test from 'node:test'
import assert from 'node:assert/strict'
import { start, resident } from '../src/people.js'
import { council, tier, tierLevel } from '../src/council.js'
import { place } from '../src/town.js'
import { book } from '../src/catalog.js'
import { index } from '../src/world.js'

test('settlement titles follow the original progression', () => {
  assert.equal(tier(5), 'Quiet Hamlet')
  assert.equal(tier(24), 'Quiet Hamlet')
  assert.equal(tier(25), 'Small Village')
  assert.equal(tier(99), 'Small Village')
  assert.equal(tier(100), 'Burgeoning Town')
  assert.equal(tier(250), 'Bustling City')
  assert.equal(tier(249), 'Burgeoning Town')
  assert.equal(tier(600), 'Bustling City')
  assert.equal(tier(999), 'Bustling City')
  assert.equal(tier(1000), 'Humble Kingdom')
  assert.equal(tier(1500), 'Thriving Kingdom')
  assert.equal(tier(2000), 'Dignified Kingdom')
  assert.equal(tier(3499), 'Dignified Kingdom')
  assert.equal(tier(3500), 'Magnificent Kingdom')
  assert.equal(tier(5000), 'Kingdom of the Gods')
  assert.equal(tierLevel(250), 3)
})

test('title milestones are announced once from peak population', () => {
  const s = start()
  s.time = 10
  s.peak = 25
  council(s)
  assert.equal(s.tierLevel, 1)
  assert.equal(s.log.filter((l) => /Small Village/.test(l.text)).length, 1)
  council(s)
  assert.equal(s.log.filter((l) => /Small Village/.test(l.text)).length, 1)
})

test('residents demand a Tavern after 50 and a Church or Library after 70', () => {
  const s = start()
  while (s.people.length < 55) resident(s)
  for (const p of s.people) p.meal = 999
  council(s)
  assert(s.wants.tavern && !s.wants.faith)
  const before = s.joy
  const t = place(s, 'tavern', index(s.home.x + 3, s.home.z), 0, true)
  t.active = true
  t.ale = s.time + 42
  council(s)
  assert(!s.wants.tavern)
  assert(s.joy > before)
  while (s.people.length < 75) resident(s)
  for (const p of s.people) p.meal = 999
  council(s)
  assert(s.wants.faith)
  const low = s.joy
  const c = place(s, 'chapel', index(s.home.x + 2, s.home.z + 4), 0, true)
  c.active = true
  council(s)
  assert(!s.wants.faith)
  assert(s.joy > low)
})

test('Charcoal Makers need a Forester and dragon taming needs a Great Library', () => {
  assert.equal(book.kiln.requires, 'nursery')
  assert.equal(book.bigkiln.requires, 'nursery')
  for (const t of ['dragonnest', 'dragonbath', 'dragonflight', 'dragondoctor']) assert.equal(book[t].requires, 'greatlibrary')
})
