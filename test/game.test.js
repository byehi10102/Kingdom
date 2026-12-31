import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, restore, diplomacy, weather } from '../src/game.js'
import { all, stock, place, invalid } from '../src/town.js'
import { X, Z, WATER_SALT } from '../src/world.js'
test('a saved world advances identically after loading; rival expands', () => {
  const s = game()
  for (let i = 0; i < 433; i++) tick(s)
  assert(s.rival.sites.length > 4)
  const a = restore(JSON.stringify(s))
  for (let i = 0; i < 680; i++) {
    tick(s)
    tick(a)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(a)))
  assert.throws(() => restore('{}'))
})
test('trades, war parties and villagers fetching well water to put out a fire', () => {
  const s = game(),
    w = stock(s).wood
  assert(diplomacy(s, 'gift', 0), 'an envoy opens talks and reveals the rival')
  assert.equal(s.rival.seen, true)
  assert(diplomacy(s, 'trade'))
  assert.equal(stock(s).wood, w + 6)
  assert.equal(s.rival.wood, 2)
  assert(diplomacy(s, 'war'))
  assert(s.rivalShips.some((sh) => sh.rival === 0 && sh.kind === 'war'), 'war sends a war ship')
  // The war ship is covered by combat tests; here let the villagers tackle a burning hovel beside the well.
  s.enemies = []
  s.rival.war = false
  s.rivalShips = []
  const h = all(s).find((b) => b.type === 'hovel')
  h.fire = 1
  for (let i = 0; i < 70 * 4 && h.fire; i++) tick(s)
  assert.equal(h.fire, 0, 'villagers should put the fire out with well water')
  assert(h.hp < 60 && h.hp >= 40)
})
test('rival kingdoms grow, are discovered by sight, trade by ship and land war parties by ship', () => {
  const s = game(),
    r = s.rivals[0],
    before = r.sites.length
  for (let i = 0; i < 300; i++) tick(s)
  assert(r.sites.length > before, 'a rival kingdom builds new buildings over time')
  assert(!r.seen, 'a rival across the sea stays unknown until you sight it')
  // An Exploration Ship within 34 tiles of the rival Keep reveals the kingdom on the next rival tick.
  let water = -1,
    bd = 1e9
  for (let i = 0; i < s.tiles.length; i++) {
    if (s.tiles[i].h || s.tiles[i].b) continue
    const d = Math.hypot(X(i) - X(r.i), Z(i) - Z(r.i))
    if (d < 34 && d < bd) {
      bd = d
      water = i
    }
  }
  assert(water >= 0)
  place(s, 'explorership', water, 0, true)
  for (let i = 0; i < 160 && !r.seen; i++) tick(s)
  assert.equal(r.seen, true, 'sighting a rival building discovers the kingdom')
  assert(s.log.some((l) => l.text.includes(`sighted the rival kingdom of ${r.name}`)), 'discovery is announced')
  // A trusting rival with a working dock to sail to sends a merchant ship; it pays gold and raises trust.
  const keepB = all(s).find((b) => b.type === 'keep')
  keepB.stock.wood += 60
  keepB.stock.stone += 60
  keepB.stock.gold += 60
  const seaNear = (i) => {
    for (let dz = -5; dz <= 5; dz++) for (let dx = -5; dx <= 5; dx++) {
      const j = i + dx + 256 * dz
      if (j >= 0 && s.tiles[j] && !s.tiles[j].h && s.tiles[j].water === WATER_SALT) return true
    }
    return false
  }
  const dockSpot = s.tiles.findIndex((_, i) => seaNear(i) && !invalid(s, 'dock', i))
  assert(dockSpot >= 0, 'the home coast has room for a dock on the sea')
  const dock = place(s, 'dock', dockSpot, 0, true)
  for (let i = 0; i < 80; i++) tick(s)
  dock.active = true
  r.trust = 50
  r.nextTrade = 0
  for (let i = 0; i < 160 && !s.rivalShips.some((sh) => sh.kind === 'trade'); i++) tick(s)
  const trade = s.rivalShips.find((sh) => sh.kind === 'trade')
  assert(trade, 'a trade ship sails to the dock')
  const trust0 = r.trust
  trade.t = 1e9
  tick(s)
  assert(r.trust > trust0, 'the trade ship raises trust')
  assert(s.log.some((l) => l.text.includes(`merchant ship from ${r.name} has traded`)), 'the trade ship is announced')
  // Declaring war sends a war ship to the landing beach; its party appears when it arrives.
  assert(diplomacy(s, 'war', 0))
  const war = s.rivalShips.find((sh) => sh.rival === 0 && sh.kind === 'war')
  assert(war && war.path.length >= 2 && !s.tiles[war.path[0]].h, 'a war ship sails on water')
  war.t = 1e9
  tick(s)
  assert(s.enemies.some((e) => e.war && e.rival === 0), 'the war ship lands its party on the coast')
  // Beating the war party weakens the rival; a spent rival sues for peace.
  r.pop = 3
  for (const e of s.enemies) if (e.war && e.rival === 0) e.hp = 0
  tick(s)
  assert.equal(r.war, false, 'a beaten rival sues for peace')
  assert.equal(r.trust, 10)
  assert(!s.enemies.some((e) => e.war && e.rival === 0), 'peace removes its landing party')
  assert(s.log.some((l) => l.text.includes(`${r.name} is beaten back and sues for peace`)), 'the peace is announced')
})
