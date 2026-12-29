import test from 'node:test'
import assert from 'node:assert/strict'
import { world, worldDetails, N, X, Z, BIG_ISLAND, neighbors } from '../src/world.js'
import { settlement } from '../src/town.js'

const seeds = [1, 7, 42, 71, 128, 2024, 31337, 5]

// Land tiles connected (4-way) to a start tile.
function landComponent(w, start) {
  const seen = new Set([start]),
    q = [start]
  for (let n = 0; n < q.length; n++)
    for (const j of neighbors(q[n])) if (!seen.has(j) && w.tiles[j].h) seen.add(j), q.push(j)
  return q
}

// All landmasses of a world, each with its tile count and centre.
function landComponents(w) {
  const seen = new Set(),
    comps = []
  for (let i = 0; i < N * N; i++) {
    if (seen.has(i) || !w.tiles[i].h) continue
    const list = landComponent(w, i)
    for (const j of list) seen.add(j)
    let sx = 0,
      sz = 0
    for (const j of list) (sx += X(j)), (sz += Z(j))
    comps.push({ list, size: list.length, cx: sx / list.length, cz: sz / list.length })
  }
  return comps
}

test('heightfield islands have varied shapes, terrain tiers and cliffs', () => {
  const shapes = new Set()
  for (const seed of seeds) {
    const w = world(seed, 1)
    const kinds = {}
    for (const t of w.tiles) kinds[t.kind] = (kinds[t.kind] || 0) + 1
    for (const k of ['sand', 'grass', 'cliff', 'water', 'tree', 'rock', 'ore', 'shoal'])
      assert(kinds[k] > 0, `seed ${seed} has ${k} tiles`)
    assert(
      w.tiles.some((t) => t.h === 0.44),
      `seed ${seed} has raised highland hills`,
    )
    for (const t of w.tiles) {
      if (t.kind === 'cliff') assert.equal(t.h, 0.56, 'cliffs stand tall')
      if (t.kind === 'sand') assert.equal(t.h, 0.18, 'beaches are low')
      if (t.kind === 'water' || t.kind === 'shoal') assert.equal(t.h, 0, 'water is flat')
    }
    shapes.add(w.tiles.map((t) => (t.h ? '#' : '.')).join(''))
  }
  assert.equal(shapes.size, seeds.length, 'every seed makes a different coastline')
})

test('rivers run to the sea and lakes sit inland; both hold fish', () => {
  let lakeTotal = 0
  for (const seed of seeds) {
    const { world: w, rivers, lakes } = worldDetails(seed, 1)
    assert.deepEqual(w, world(seed, 1), 'worldDetails builds the same world as world')
    assert(rivers.length >= 1, `seed ${seed} has at least one river`)
    assert(Array.isArray(lakes), `seed ${seed} reports its lakes`)
    for (const path of rivers) {
      assert(path.length >= 6, 'a river is a real stream, not a puddle')
      assert(
        path.every((i) => w.tiles[i].h === 0),
        'river tiles are water tiles',
      )
      assert(
        path.some((i) => w.tiles[i].kind === 'shoal' && w.tiles[i].left > 0),
        'every river has a fish shoal',
      )
    }
    for (const body of lakes) {
      assert(
        body.every((i) => w.tiles[i].h === 0),
        'lake tiles are water tiles',
      )
      assert(
        body.every((i) => X(i) > 0 && Z(i) > 0 && X(i) < N - 1 && Z(i) < N - 1),
        'an inland lake never touches the open sea at the map border',
      )
      assert(
        body.some((i) => w.tiles[i].kind === 'shoal' && w.tiles[i].left > 0),
        'every lake has a fish shoal',
      )
      lakeTotal++
    }

  }
  assert(lakeTotal > 0, 'some seeds have inland lakes')
})

test('river and lake lists are test-only and stay out of the game state', () => {
  assert(!('rivers' in world(71, 1)) && !('lakes' in world(71, 1)), 'world() returns no river or lake lists')
  const s = settlement(71)
  const saved = JSON.parse(JSON.stringify(s))
  assert(!('rivers' in saved) && !('lakes' in saved), 'a new settlement holds no river or lake lists')
})

test('home island is irregular, its starter plateau is level and every big island has a Keep clearing', () => {
  for (const seed of seeds) {
    const w = world(seed, 1)
    const home = landComponent(w, 32 + N * 32)
    assert(home.length >= 1000, `seed ${seed}: home landmass is big enough for a kingdom`)
    // Perimeter walk: a circle scores 1.0. Warped heightfield islands are far more ragged.
    let per = 0
    for (const i of home) {
      const x = X(i),
        z = Z(i)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx,
          nz = z + dz
        if (nx < 0 || nz < 0 || nx >= N || nz >= N || !w.tiles[nx + N * nz].h) per++
      }
    }
    const compact = (4 * Math.PI * home.length) / (per * per)
    assert(compact < 0.75, `seed ${seed}: home island is not a near-circle (compactness ${compact.toFixed(2)})`)
    // Level buildable starter ground around the hamlet centre.
    let flat = 0
    for (let dz = -10; dz <= 10; dz++)
      for (let dx = -10; dx <= 10; dx++) {
        if ((dx * dx) / 110 + (dz * dz) / 80 > 1) continue
        const t = w.tiles[32 + dx + N * (32 + dz)]
        if (t.h === 0.32 && !t.left) flat++
      }
    assert(flat >= 190, `seed ${seed}: home plateau has level buildable ground`)
    // Outlying large islands each carry a 3x3 level clearing for a Keep / outpost.
    const big = w.isles.filter((c) => c.r >= 18)
    assert(big.length >= 2 && big.length <= 4, `seed ${seed}: 2-4 large islands (home plus 1-3 medium)`)
    for (const c of big) {
      const near = home.some((i) => Math.hypot(X(i) - c.cx, Z(i) - c.cz) < 4)
      if (near) continue
      let pad = false
      for (let z = Math.max(1, Math.floor(c.cz - 9)); z <= Math.min(N - 2, c.cz + 9) && !pad; z++)
        for (let x = Math.max(1, Math.floor(c.cx - 9)); x <= Math.min(N - 2, c.cx + 9) && !pad; x++) {
          let ok = true
          for (let dz = -1; dz <= 1 && ok; dz++)
            for (let dx = -1; dx <= 1 && ok; dx++) {
              const t = w.tiles[x + dx + N * (z + dz)]
              if (t.h !== 0.32 || !['grass', 'sand'].includes(t.kind)) ok = false
            }
          pad = ok
        }
      assert(pad, `seed ${seed}: large island at (${c.cx.toFixed(0)}, ${c.cz.toFixed(0)}) keeps a level 3x3 Keep clearing`)
    }
  }
})

test('every seed keeps 2-4 large islands by the r >= 18 rule the picker and Greyhaven use', () => {
  // Seeds 80, 275 and 351 once slipped under the old area threshold (> 1000 vs r >= 18 = area 1018).
  for (let seed = 1; seed <= 12; seed++) {
    const w = world(seed, 1)
    const big = w.isles.filter((c) => c.r >= 18).length
    assert(big >= 2 && big <= 4, `seed ${seed}: ${big} large islands`)
  }
  for (const seed of [80, 275, 351, 2024]) {
    const w = world(seed, 1)
    const big = w.isles.filter((c) => c.r >= 18).length
    assert(big >= 2 && big <= 4, `seed ${seed}: ${big} large islands`)
  }
})

test('every seed hits the land, forest and outcrop targets: few large landmasses, 30-45% land, 25-45% trees, 300-600 stone and 150-350 iron', () => {
  for (const seed of seeds) {
    const w = world(seed, 1)
    const comps = landComponents(w)
    const land = comps.reduce((n, c) => n + c.size, 0),
      share = land / (N * N)
    assert(share >= 0.3 && share <= 0.45, `seed ${seed}: land covers ${(share * 100).toFixed(1)}% of the map`)
    const tree = w.tiles.filter((t) => t.kind === 'tree').length,
      treeShare = tree / land
    assert(treeShare >= 0.25 && treeShare <= 0.45, `seed ${seed}: trees cover ${(treeShare * 100).toFixed(1)}% of the land`)
    const rock = w.tiles.filter((t) => t.kind === 'rock').length,
      ore = w.tiles.filter((t) => t.kind === 'ore').length
    assert(rock >= 300 && rock <= 600, `seed ${seed}: ${rock} stone outcrop tiles`)
    assert(ore >= 150 && ore <= 350, `seed ${seed}: ${ore} iron outcrop tiles`)
    // Few landmasses: the home island, 1-3 other large islands and 2-4 small islands.
    const home = comps.find((c) => c.list.includes(32 + N * 32)),
      large = comps.filter((c) => c.size >= BIG_ISLAND),
      small = comps.filter((c) => c.size > 30 && c.size < BIG_ISLAND)
    assert(home && home.size >= 2828, `seed ${seed}: large home island (${home?.size} tiles)`)
    assert(large.length >= 2 && large.length <= 4, `seed ${seed}: ${large.length} large islands`)
    assert(small.length >= 2 && small.length <= 4, `seed ${seed}: ${small.length} small islands`)
    assert(large.length + small.length <= 8, `seed ${seed}: a few landmasses, not a scatter of dots`)
    for (const c of comps) {
      const r = Math.sqrt(c.size / Math.PI)
      if (c === home) assert(r >= 30 && r <= 48, `seed ${seed}: home island radius ${r.toFixed(1)}`)
      else if (c.size >= BIG_ISLAND) assert(r >= 18 && r <= 36, `seed ${seed}: medium island radius ${r.toFixed(1)}`)
      else if (c.size > 30) assert(r >= 6 && r <= 18, `seed ${seed}: small island radius ${r.toFixed(1)}`)
      if (c !== home && c.size > 30) assert(home.size >= c.size, `seed ${seed}: the home island stays the largest landmass`)
      if (c.size > 30) {
        // Ragged coasts: a circle scores 1.0; every settleable island stays well below that.
        let per = 0
        for (const i of c.list) {
          const x = X(i),
            z = Z(i)
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx,
              nz = z + dz
            if (nx < 0 || nz < 0 || nx >= N || nz >= N || !w.tiles[nx + N * nz].h) per++
          }
        }
        const compact = (4 * Math.PI * c.size) / (per * per)
        assert(compact < 0.7, `seed ${seed}: island at (${c.cx.toFixed(0)}, ${c.cz.toFixed(0)}) is too round (compactness ${compact.toFixed(2)})`)
      }
    }
  }
})
