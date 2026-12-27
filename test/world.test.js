import test from 'node:test'
import assert from 'node:assert/strict'
import { world, cells, index, ground, neighbors, N } from '../src/world.js'
import { game } from '../src/game.js'
import { invalid } from '../src/town.js'
test('seed, coast, occupied and off-map plots', () => {
  const s = world()
  assert.deepEqual(s, world())
  assert.notDeepEqual(s.tiles, world(61).tiles)
  const plot = cells(index(30, 30), 3, 3)
  assert(ground(s, plot))
  s.tiles[plot[1]].b = 1
  assert(!ground(s, plot))
  assert(!ground(s, cells(index(63, 31), 2)))
  assert(ground(s, [0], true))
})
test('archipelago has five separate settled-sized islands, each with a Keep site and resources', () => {
  for (const seed of [71, 128]) {
    const s = game(seed, 'Paxlon', 1, true),
      seen = new Set(),
      islands = []
    for (let i = 0; i < N * N; i++) {
      if (seen.has(i) || !s.tiles[i].h) continue
      const q = [i]
      seen.add(i)
      for (let n = 0; n < q.length; n++)
        for (const j of neighbors(q[n]))
          if (!seen.has(j) && s.tiles[j]?.h) seen.add(j), q.push(j)
      islands.push(q)
    }
    assert(islands.filter((a) => a.length > 30).length >= 5)
    for (const a of islands.filter((a) => a.length > 30)) {
      assert(a.some((i) => !invalid(s, 'keep', i)), 'island needs a valid Keep site')
      assert(a.some((i) => s.tiles[i].kind === 'tree'), 'island needs trees')
    }
  }
})
