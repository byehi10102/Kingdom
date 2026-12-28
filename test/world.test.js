import test from 'node:test'
import assert from 'node:assert/strict'
import { world, cells, index, ground, neighbors, N, X, Z } from '../src/world.js'
import { game, found } from '../src/game.js'
import { invalid, revealMap, place } from '../src/town.js'
test('seed, coast, occupied and off-map plots', () => {
  const s = world()
  assert.deepEqual(s, world())
  assert.notDeepEqual(s.tiles, world(61).tiles)
  const plot = cells(index(30, 30), 3, 3)
  assert(ground(s, plot))
  s.tiles[plot[1]].b = 1
  assert(!ground(s, plot))
  assert(!ground(s, cells(index(N - 1, 31), 2)))
  assert(ground(s, [0], true))
})
test('archipelago is large: several big islands plus a bunch of small ones, each settleable', () => {
  assert.equal(N, 192)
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
    const big = islands.filter((a) => a.length > 1000),
      small = islands.filter((a) => a.length > 30 && a.length <= 1000)
    assert(big.length >= 3 && big.length <= 5, `expected 3-5 big islands, got ${big.length}`)
    assert(small.length >= 6, `expected a bunch of small islands, got ${small.length}`)
    for (const a of islands.filter((a) => a.length > 30)) {
      assert(a.some((i) => !invalid(s, 'keep', i)), 'island needs a valid Keep site')
      assert(a.some((i) => s.tiles[i].kind === 'tree'), 'island needs trees')
    }
  }
})
test('after choosing an island, Greyhaven claims another large island and fog hides the rest', () => {
  for (const [tx, tz] of [[146, 50], [140, 146], [50, 148], [46, 46]]) {
    const s = game(71, 'Summon', 1, true)
    let best = -1, bd = 1e9
    for (let i = 0; i < s.tiles.length; i++) {
      if (invalid(s, 'keep', i)) continue
      const d = Math.hypot(X(i) - tx, Z(i) - tz)
      if (d < bd) { bd = d; best = i }
    }
    assert(best >= 0 && found(s, best))
    const big = s.isles.filter((c) => c.r >= 18)
    const isleOf = (i) => big.map((c) => ({ c, d: Math.hypot(X(i) - c.cx, Z(i) - c.cz) })).sort((a, b) => a.d - b.d)[0].c
    assert.notEqual(isleOf(s.capital), isleOf(s.rival.i), 'Greyhaven must not share the player island')
    assert(s.rival.sites.length >= 3)
    const vis = revealMap(s)
    assert.equal(vis[s.capital], 1, 'the Keep area is visible')
    assert.equal(vis[s.rival.i], 0, 'Greyhaven is hidden until you have sight of its island')
    // An Exploration Ship charts Greyhaven's buildings from up to 34 tiles away.
    let water = -1,
      wd = 1e9
    for (let i = 0; i < s.tiles.length; i++) {
      if (s.tiles[i].h || s.tiles[i].b) continue
      const d = Math.hypot(X(i) - X(s.rival.i), Z(i) - Z(s.rival.i))
      if (d < wd) {
        wd = d
        water = i
      }
    }
    assert(water >= 0 && wd <= 34, 'the nearest coast to Greyhaven is within the Exploration Ship range')
    place(s, 'explorership', water, 0, true)
    assert.equal(revealMap(s)[s.rival.i], 1, 'the Exploration Ship reveals the enemy island')
  }
  assert.equal(world().tiles.some((t) => t.kind === 'cliff'), false, 'no unusable cliff stones')
})
