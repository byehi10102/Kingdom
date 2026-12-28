import test from 'node:test'
import assert from 'node:assert/strict'
import { start, recruit, resident, assign } from '../src/people.js'
import { all, place, passable, remove } from '../src/town.js'
import { index } from '../src/world.js'
import { combat, raid } from '../src/combat.js'
import { council } from '../src/council.js'
import { weather } from '../src/game.js'
import { rules } from '../src/catalog.js'

function fight(s, n) {
  for (let i = 0; i < n * 4 && !s.lost; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
}

test('raiders can destroy an undefended capital', () => {
  const s = start()
  s.people = []
  raid(s, 4)
  fight(s, 180)
  assert(s.lost)
})

test('gate excludes raiders, a staffed ballista with Chamber of War fires, defenders recruit', () => {
  const s = start()
  place(s, 'chamber', index(24, 26), 0, true)
  place(s, 'throne', index(32, 35), 0, true)
  const gate = place(s, 'gate', index(35, 35), 0, true)
  assert(passable(s, gate.i))
  assert(!passable(s, gate.i, true))
  const b = place(s, 'ballista', index(34, 35), 0, true)
  b.active = true
  raid(s, 1)
  for (const e of s.enemies) {
    e.i = index(36, 35)
    e.delay = 0
  }
  fight(s, 0.25)
  assert.equal(s.shots.length, 1)
  assert(s.enemies.every((e) => e.hp <= 0))
  const post = place(s, 'barracks', index(23, 26), 0, true)
  const free = resident(s)
  assert(recruit(s, post))
  assert(s.people.some((p) => p.guard === post.id))
  fight(s, 1)
  assert(!s.lost)
})

test('a drake can fly over terrain and ignite food storage', () => {
  const s = start()
  raid(s, 3)
  s.enemies = s.enemies.slice(0, 1)
  fight(s, 36)
  assert(!all(s).some((b) => b.type === 'granary' && !b.fire))
})

test('raids, storm fires and illness wait until the settlement has grown', () => {
  const s = start()
  for (const b of all(s)) if (b.type === 'tower') remove(s, b)
  for (const p of s.people) p.meal = 99999
  for (let i = 0; i < 2600; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert.equal(s.enemies.length, 0, 'no fleets while the settlement is small')
  for (let i = 0; i < 1500; i++) {
    s.time = i * 90 + 90
    weather(s)
  }
  assert(!all(s).some((b) => b.fire), 'no lightning fires while the settlement is small')
  for (let i = 0; i < 800; i++) council(s)
  assert(!s.people.some((p) => p.sick), 'no natural illness while the settlement is small')
  // Once the settlement reaches the threshold there are still no fleets until real defences stand.
  s.peak = rules.threatAt
  for (let i = 0; i < 800; i++) {
    s.time += 0.25
    combat(s, 0.25)
  }
  assert.equal(s.enemies.length, 0, 'no fleets without a tower or barracks')
  // With a finished tower, the fleet warns first and then lands.
  place(s, 'tower', index(34, 35), 0, true)
  let warned = false
  for (let i = 0; i < 1400 && !s.enemies.length; i++) {
    s.time += 0.25
    combat(s, 0.25)
    if (s.log.some((l) => /Scouts report a fleet/.test(l.text))) warned = true
  }
  assert(warned, 'a fleet warning is logged before the first raid')
  assert(s.enemies.length > 0, 'fleets arrive once defences stand')
  for (let i = 0; i < 40 && !all(s).some((b) => b.fire); i++) {
    s.time = 90 * 1000 + i * 90
    weather(s)
  }
  assert(all(s).some((b) => b.fire), 'storms can spark fires after the threshold')
})
