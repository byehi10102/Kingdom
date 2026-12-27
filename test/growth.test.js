import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick } from '../src/game.js'
import { place, all, stock, invalid, hasTreasury } from '../src/town.js'
import { book } from '../src/catalog.js'
import { index, cells } from '../src/world.js'

test('every catalog building has a valid plot given prerequisites and resources', () => {
  const s = game(71, 'Paxlon')
  s.peak = 500
  for (const t of s.tiles) t.b = 0
  s.buildings = {}
  const keep = { id: 1, type: 'keep', work: 0, level: 1, area: [], i: index(30, 30), paused: false, stock: {} }
  s.buildings[1] = keep
  Object.assign(keep.stock, { wood: 9000, stone: 9000, gold: 9000, tools: 9000, iron: 9000, coal: 9000, bread: 9000, grain: 9000, fruit: 9000, meat: 9000, fish: 9000, fillets: 9000 })
  let id = -1
  for (const d of Object.values(book)) if (d.requires)
    s.buildings[id--] = { id, type: d.requires, work: 0, level: 1, area: [], i: index(31, 32), paused: false }
  s.buildings[-200] = { id: -200, type: 'reservoir', work: 0, level: 1, area: [], i: index(31, 32), paused: false }
  for (let i = 0; i < s.tiles.length; i++) if (!s.tiles[i].h)
    s.buildings[-300 - i] = { id: -300 - i, type: 'dock', work: 0, level: 1, area: [], i, paused: false }
  const noRoad = ['outpost', 'wall', 'woodwall', 'stairs', 'bridge', 'pier', 'drawbridge', 'stonebridge', 'seagate', 'moat', 'noria', 'aqueduct', 'cargoship', 'troopship', 'merchantship', 'remove']
  for (const type in book) {
    if (type === 'keep') continue
    const d = book[type]
    if (noRoad.includes(type)) {
      assert(s.tiles.some((_, i) => !invalid(s, type, i)), type + ': ' + invalid(s, type, index(31, 32)))
      continue
    }
    // Temporarily turn nearby land into roads to exercise the 3-tile road-access rule.
    let ok = false
    for (let z = 22; z < 39 && !ok; z++)
      for (let x = 21; x < 44 && !ok; x++) {
        const i = index(x, z)
        if (!s.tiles[i].h) continue
        const area = cells(i, d.w, d.d)
        s.tiles[i].b = -7000 - i
        s.buildings[-7000 - i] = { id: -7000 - i, type: 'road', work: 0, area: [], i, paused: false }
        const extra = []
        for (let dx = -3; dx <= d.w + 2; dx++) for (let dz = -3; dz <= d.d + 2; dz++) {
          const j = index(x + dx, z + dz)
          if (j < 0 || area.includes(j) || s.tiles[j].kind !== 'grass' || s.tiles[j].b) continue
          s.tiles[j].b = -8000 - j
          s.buildings[-8000 - j] = { id: -8000 - j, type: 'road', work: 0, area: [], i: j, paused: false }
          extra.push(j)
        }
        // Keep only the candidate centre road; clear the surrounding temporary roads except within 3 tiles of the area.
        s.tiles[i].b = 0
        delete s.buildings[-7000 - i]
        for (const j of extra) {
          const near = area.some((a) => {
            const ax = a % 64, az = Math.floor(a / 64), jx = j % 64, jz = Math.floor(j / 64)
            return Math.abs(ax - jx) <= 3 && Math.abs(az - jz) <= 3
          })
          if (!near) { s.tiles[j].b = 0; delete s.buildings[-8000 - j] }
        }
        if (!invalid(s, type, i)) ok = true
        for (const j of extra) { s.tiles[j].b = 0; delete s.buildings[-8000 - j] }
      }
    assert(ok, type + ': ' + invalid(s, type, index(31, 32)))
  }
})

test('grow the established town with full building costs, taxes, bread and healthy routes', () => {
  const s = game(71, 'Paxlon')
  const run = (n) => { for (let i = 0; i < n * 4; i++) tick(s) }
  const put = (type) => {
    for (let waited = 0; waited <= 360; waited += 5) {
      const spot = s.tiles.findIndex((_, i) => !invalid(s, type, i))
      if (spot >= 0) return assert(place(s, type, spot), type + ': ' + invalid(s, type, spot))
      run(5)
    }
    assert.fail(type + ': ' + s.tiles.map((_, i) => invalid(s, type, i)).find(Boolean))
  }
  const cutTree = () => {
    const spot = s.tiles.findIndex((_, i) => !invalid(s, 'cut', i))
    if (spot >= 0) place(s, 'cut', spot)
  }
  put('throne')
  for (let n = 0; n < 300 && !hasTreasury(s); n++) run(1)
  assert(hasTreasury(s))
  s.tax = 15
  put('nursery')
  put('kiln')
  put('bakery')
  put('cottage')
  put('cottage')
  put('farm')
  put('warehouse')
  put('clinic')
  for (let n = 0; n < 6; n++) cutTree()
  run(360)
  assert(s.people.some((p) => p.lastFood === 'bread') || stock(s).bread > 0)
  put('manor')
  put('granary')
  run(1400)
  assert(!s.lost)
  assert(s.people.length >= 40, `population ${s.people.length}, joy ${s.joy}, beds ${s.people.length}`)
  assert(s.people.every((p) => p.status !== 'No path'))
  const plots = s.rival.sites.flatMap((b) => cells(b.i, book[b.type].w, book[b.type].d))
  assert.equal(new Set(plots).size, plots.length)
})
