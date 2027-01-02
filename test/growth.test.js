import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick } from '../src/game.js'
import { place, all, stock, invalid, hasTreasury } from '../src/town.js'
import { book } from '../src/catalog.js'
import { index, cells, X, Z, N, distance } from '../src/world.js'

test('every catalog building has a valid plot given prerequisites, resources and roads', () => {
  const s = game(71, 'Paxlon')
  s.peak = 500
  for (const t of s.tiles) t.b = 0
  s.buildings = {}
  const hx = s.home.x, hz = s.home.z
  const keep = { id: 1, type: 'keep', work: 0, level: 1, area: [index(hx, hz)], i: index(hx, hz), paused: false, stock: {} }
  s.buildings[1] = keep
  s.tiles[keep.i].b = 1
  Object.assign(keep.stock, { wood: 9000, stone: 9000, gold: 9000, tools: 9000, iron: 9000, coal: 9000, bread: 9000, grain: 9000, fruit: 9000, meat: 9000, fish: 9000, fillets: 9000 })
  // A road ring beside the Keep: houses must stand within 3 tiles of a road, stone road or bridge.
  let rid = -1
  for (let dz = -5; dz <= 5; dz++)
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== 4) continue
      const j = index(hx + dx, hz + dz)
      if (j < 0 || s.tiles[j].b || s.tiles[j].kind !== 'grass' || s.tiles[j].h !== 0.32) continue
      s.tiles[j].b = rid
      s.buildings[rid] = { id: rid, type: 'road', work: 0, level: 1, area: [j], i: j, paused: false }
      rid--
    }
  let id = -1
  for (const d of Object.values(book)) if (d.requires)
    s.buildings[id--] = { id, type: d.requires, work: 0, level: 1, area: [], i: index(hx, hz + 1), paused: false }
  s.buildings[-200] = { id: -200, type: 'reservoir', work: 0, level: 1, area: [], i: index(hx, hz + 1), paused: false }
  // A few fake docks on the nearest home coast so ships can satisfy their 5-tile dock requirement.
  const R = 36,
    hi = index(hx, hz),
    shore = []
  for (let z = Math.max(4, hz - R); z <= Math.min(N - 5, hz + R); z++)
    for (let x = Math.max(4, hx - R); x <= Math.min(N - 5, hx + R); x++) {
      const j = index(x, z)
      if (s.tiles[j].kind !== 'water') continue
      if (![index(x + 1, z), index(x - 1, z), index(x, z + 1), index(x, z - 1)].some((k) => k >= 0 && s.tiles[k].kind === 'grass')) continue
      shore.push(j)
    }
  shore.sort((a, b) => distance(a, hi) - distance(b, hi))
  for (const j of shore.slice(0, 20)) {
    const jid = -300 - j
    s.tiles[j].b = jid
    s.buildings[jid] = { id: jid, type: 'dock', work: 0, level: 1, area: [j], i: j, paused: false }
  }
  const region = []
  for (let z = Math.max(4, hz - R); z <= Math.min(N - 5, hz + R); z++)
    for (let x = Math.max(4, hx - R); x <= Math.min(N - 5, hx + R); x++) region.push(index(x, z))
  for (const type in book) {
    if (type === 'keep') continue
    const ok = region.find((i) => !invalid(s, type, i))
    assert.notEqual(ok, undefined, type + ': ' + invalid(s, type, index(hx, hz + 1)))
  }
})

test('grow the established town with full building costs, taxes, bread and healthy routes', () => {
  const s = game(71, 'Paxlon')
  s.peak = 500
  // A bread and grain buffer: the annual clock makes stone income slower, so the build-up takes longer.
  Object.assign(all(s).find((b) => b.type === 'keep').stock, { bread: 300, grain: 300 })
  const run = (n) => { for (let i = 0; i < n * 4; i++) tick(s) }
  // Search outward from the Keep so sites are reachable over open ground without needing roads.
  const order = () =>
    Array.from({ length: s.tiles.length }, (_, i) => i).sort(
      (a, b) => Math.hypot(X(a) - X(s.capital), Z(a) - Z(s.capital)) - Math.hypot(X(b) - X(s.capital), Z(b) - Z(s.capital)),
    )
  const put = (type) => {
    for (let waited = 0; waited <= 1200; waited += 5) {
      const spot = order().find((i) => !invalid(s, type, i))
      if (spot !== undefined) return assert(place(s, type, spot), type + ': ' + invalid(s, type, spot))
      run(5)
    }
    assert.fail(type + ': ' + s.tiles.map((_, i) => invalid(s, type, i)).find(Boolean))
  }
  const cutTree = () => {
    const spot = order().find((i) => !invalid(s, 'cut', i))
    if (spot !== undefined) place(s, 'cut', spot)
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
