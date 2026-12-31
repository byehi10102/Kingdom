import test from 'node:test'
import assert from 'node:assert/strict'
import { world, cells, index, ground, neighbors, N, X, Z, BIG_ISLAND } from '../src/world.js'
import { game, found, diplomacy, restore, tick } from '../src/game.js'
import { invalid, revealMap, place, passable, all } from '../src/town.js'
const landIslands = (s) => {
  const seen = new Set(),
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
  return islands
}
test('seed, coast, occupied and off-map plots', () => {
  const s = world()
  assert.deepEqual(s, world())
  assert.notDeepEqual(s.tiles, world(61).tiles)
  const plot = cells(index(s.home.x, s.home.z), 3, 3)
  assert(ground(s, plot))
  s.tiles[plot[1]].b = 1
  assert(!ground(s, plot))
  assert(!ground(s, cells(index(N - 1, 31), 2)))
  assert(ground(s, [s.shoals[0]], true))
})
test('archipelago is large: a few big landmasses plus small islands, each settleable', () => {
  assert.equal(N, 256)
  for (const seed of [1, 61, 71, 128]) {
    const s = game(seed, 'Paxlon', 1, true),
      islands = landIslands(s)
    const named = islands.filter((a) => a.length > 25).sort((a, b) => b.length - a.length),
      large = s.isles.filter((c) => c.r >= 18)
    assert.equal(named.length, 4, `expected 4 main islands over 25 tiles, got ${named.length} for seed ${seed}`)
    assert.equal(large.length, 4, `expected 4 large islands, got ${large.length} for seed ${seed}`)
    for (const a of named) assert(a.length >= named[0].length * 0.12, 'each secondary island holds a fair share of the land')
    for (const a of named) {
      assert(a.some((i) => !invalid(s, 'keep', i)), 'island needs a valid Keep site')
      assert(a.some((i) => s.tiles[i].kind === 'tree'), 'island needs trees')
    }
  }
})
test('a new Keep on any island can walk out onto its island', () => {
  for (const seed of [71]) for (const woods of [1, 1.55]) {
    const base = game(seed, 'Paxlon', woods, true)
    const islands = landIslands(base).filter((a) => a.length > 30)
    for (let k = 0; k < islands.length; k++) {
      const a = islands[k],
        set = new Set(a)
      const cx = a.reduce((n, i) => n + X(i), 0) / a.length,
        cz = a.reduce((n, i) => n + Z(i), 0) / a.length
      let best = -1,
        bd = 1e9
      for (const i of a) {
        if (invalid(base, 'keep', i)) continue
        const d = Math.hypot(X(i) - cx, Z(i) - cz)
        if (d < bd) (bd = d), (best = i)
      }
      assert(best >= 0, `seed ${seed} woods ${woods}: island ${k} needs a valid Keep site`)
      const s = game(seed, 'Paxlon', woods, true)
      assert(found(s, best))
      const start = a.filter((i) => passable(s, i) && Math.abs(X(i) - X(best)) <= 2 && Math.abs(Z(i) - Z(best)) <= 2)
      const seen = new Set(start)
      for (let n = 0; n < start.length; n++)
        for (const j of neighbors(start[n])) if (!seen.has(j) && set.has(j) && passable(s, j)) seen.add(j), start.push(j)
      assert(start.length >= 80, `seed ${seed} woods ${woods}: the Keep clearing is sealed (${start.length} walkable tiles reachable)`)
    }
  }
})
test('every world and every island is different: shapes, positions and land cover all vary', () => {
  const layouts = new Set(),
    covers = new Set()
  for (let seed = 1; seed <= 12; seed++) {
    const s = world(seed),
      islands = landIslands(s),
      big = islands.filter((a) => a.length > 1000)
    layouts.add(
      big
        .map((a) => `${a.length}@${Math.round(X(a[0]) / 24)},${Math.round(Z(a[0]) / 24)}`)
        .sort()
        .join('|'),
    )
    const share = big.map((a) => Math.round((a.filter((i) => s.tiles[i].kind === 'tree').length / a.length) * 100))
    for (const p of share) covers.add(p)
    if (seed === 1) {
      assert.equal(big.length, 4)
      assert(Math.max(...share) - Math.min(...share) >= 2, `islands in one world should have their own tree cover: ${share}`)
      assert(new Set(big.map((a) => a.length)).size >= 2, 'large islands should differ in size')
    }
  }
  assert(layouts.size >= 10, 'large-island layouts should differ from seed to seed')
  assert(covers.size >= 8, 'islands should differ in tree cover')
})
test('after choosing an island, Greyhaven claims another large island and fog hides the rest', () => {
  for (const seed of [1, 71, 128]) {
    const targets = game(seed, 'Summon', 1, true).isles.filter((c) => c.r >= 18)
    assert(targets.length >= 2, 'Greyhaven can always claim a large island other than the player\'s')
    for (const c of targets) {
      const s = game(seed, 'Summon', 1, true)
      let best = -1,
        bd = 1e9
      for (let i = 0; i < s.tiles.length; i++) {
        if (invalid(s, 'keep', i)) continue
        const d = Math.hypot(X(i) - c.cx, Z(i) - c.cz)
        if (d < bd) {
          bd = d
          best = i
        }
      }
      assert(best >= 0 && bd <= c.r * 1.4 + 4, `seed ${seed}: every large island needs a Keep site near its middle`)
      assert(found(s, best))
      const big = s.isles.filter((x) => x.r >= 18)
      const isleOf = (i) => big.map((x) => ({ x, d: Math.hypot(X(i) - x.cx, Z(i) - x.cz) })).sort((a, b) => a.d - b.d)[0].x
      assert.notEqual(isleOf(s.capital), isleOf(s.rival.i), 'Greyhaven must not share the player island')
      assert(s.rival.sites.length >= 3)
      const vis = revealMap(s)
      assert.equal(vis[best], 1, 'the Keep area is visible')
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
  }
  // Three rival kingdoms: each holds its own large island, and diplomacy acts on one kingdom at a time.
  for (const seed of [1, 71, 128]) {
    const s = game(seed, 'Summon', 1, true)
    const c = s.isles.filter((x) => x.r >= 18).sort((a, b) => b.r - a.r)[0]
    let best = -1,
      bd = 1e9
    for (let i = 0; i < s.tiles.length; i++) {
      if (invalid(s, 'keep', i)) continue
      const d = Math.hypot(X(i) - c.cx, Z(i) - c.cz)
      if (d < bd) {
        bd = d
        best = i
      }
    }
    assert(found(s, best))
    assert.deepEqual(s.rivals.map((r) => r.name), ['Greyhaven', 'Valeholm', 'Dunmarch'])
    assert.equal(s.rival, s.rivals[0])
    const big = s.isles.filter((x) => x.r >= 18)
    const isleOf = (i) => big.map((x) => ({ x, d: Math.hypot(X(i) - x.cx, Z(i) - x.cz) })).sort((a, b) => a.d - b.d)[0].x
    const homes = new Set(s.rivals.map((r) => isleOf(r.i)))
    assert.equal(homes.size, 3, `seed ${seed}: each rival kingdom needs its own island`)
    for (const r of s.rivals) {
      assert(r.sites.length >= 3, `${r.name} should start with outposts`)
      assert.notEqual(isleOf(r.i), isleOf(s.capital), `${r.name} must not share the player island`)
    }
    const t0 = s.rivals.map((r) => r.trust)
    assert(diplomacy(s, 'war', 2))
    assert.equal(s.rivals[2].war, true)
    assert.equal(s.rivals[0].war, false)
    const warShip = s.rivalShips.find((sh) => sh.rival === 2 && sh.kind === 'war')
    assert(warShip, 'declaring war sends a Dunmarch war ship')
    assert(warShip.path.length >= 2 && !s.tiles[warShip.path[0]].h, 'the war ship sails on water')
    assert.equal(s.rivals[2].seen, true, 'declaring war reveals the rival')
    // The war ship reaches the coast, then its landing party appears on the shore.
    warShip.t = warShip.path.length
    for (let n = 0; n < 4; n++) tick(s)
    assert(s.enemies.some((e) => e.war && e.rival === 2), 'the war party belongs to Dunmarch')
    all(s).find((b) => b.type === 'keep').stock.gold = 60
    assert(diplomacy(s, 'peace', 2))
    assert.equal(s.rivals[2].war, false)
    assert(!s.enemies.some((e) => e.war), 'peace removes that kingdom\'s war party')
    assert(diplomacy(s, 'gift', 1))
    assert(s.rivals[1].trust > t0[1])
    assert.equal(s.rivals[0].trust, t0[0], 'a gift to Valeholm leaves Greyhaven unchanged')
    const a = restore(JSON.stringify(s))
    assert.equal(a.rival, a.rivals[0], 'the primary rival stays linked to the rival list after loading')
    assert(!('rival' in JSON.parse(JSON.stringify(a))), 'saves store the rival list once')
  }
  // Cliffs are real terrain now: steep or high ground turns to rock, and no cliff tile can be built on.
  let cliffCount = 0
  for (const seed of [1, 71, 128]) {
    const w = world(seed, 1)
    const cliff = w.tiles.findIndex((t) => t.kind === 'cliff')
    assert(cliff >= 0, `seed ${seed} has cliff coasts or high rocky ground`)
    assert(invalid(game(seed, 'Summon', 1, true), 'hovel', cliff), 'cliff tiles cannot be built on')
    cliffCount += w.tiles.filter((t) => t.kind === 'cliff').length
  }
  assert(cliffCount > 0)
})
