import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick, restore, diplomacy, weather, fleetAct } from '../src/game.js'
import { all, stock, place, invalid, colony } from '../src/town.js'
import { resident, recruit, assign } from '../src/people.js'
import { raid } from '../src/combat.js'
import { X, Z, WATER_SALT, index } from '../src/world.js'
// A home dock with a finished Warship, a Barracks and a few recruited guards, ready to sail.
function fleetSetup(guards = 3) {
  const s = game(),
    keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: 150, stone: 40, gold: 160, armaments: 6, bread: 60, grain: 60 })
  const dockSpot = s.tiles.findIndex((_, i) => !invalid(s, 'dock', i))
  assert(dockSpot >= 0, 'the home coast has room for a dock')
  const dock = place(s, 'dock', dockSpot)
  assert(dock)
  dock.work = 0
  let shipSpot = -1
  for (let r = 1; r <= 5 && shipSpot < 0; r++)
    for (let dz = -r; dz <= r && shipSpot < 0; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const j = index(X(dockSpot) + dx, Z(dockSpot) + dz)
        if (j >= 0 && !invalid(s, 'warship', j)) {
          shipSpot = j
          break
        }
      }
  assert(shipSpot >= 0, 'shallow water beside the dock can hold a warship')
  const ship = place(s, 'warship', shipSpot)
  assert(ship)
  ship.work = 0
  const spot = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && t.h === 0.32 && i !== s.capital)
  const barracks = place(s, 'barracks', spot, 0, true)
  for (let n = 0; n < guards; n++) resident(s).meal = 99999
  for (let n = 0; n < guards; n++) assert(recruit(s, barracks), 'a guard is recruited')
  assign(s)
  return { s, dock, ship, barracks }
}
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
test('a player fleet embarks guards, sails to a rival, fights its coast guard, raids gold and returns home', () => {
  const { s, ship } = fleetSetup(3)
  const r = s.rivals[0]
  assert(fleetAct(s, ship.id, 'embark'), 'guards board the warship')
  const crew = s.people.filter((p) => p.ship === ship.id)
  assert.equal(crew.length, 3)
  assert(diplomacy(s, 'gift', 0), 'an envoy reveals the rival')
  assert.equal(r.seen, true)
  assert(fleetAct(s, ship.id, 'raid', '0'), 'the fleet sets sail to raid')
  assert(r.war, 'raiding a rival starts a war')
  assert(ship.voyage && ship.voyage.phase === 'out', 'the voyage starts at sea')
  assert(s.rivalShips.some((sh) => sh.rival === 0 && sh.kind === 'war'), 'the rival sends a war ship to intercept')
  // Let the interceptor go so the landing is tested on its own.
  s.rivalShips = []
  ship.voyage.t = ship.voyage.path.length + 5
  tick(s)
  assert.equal(ship.voyage.phase, 'landed')
  assert(s.people.some((p) => p.ship === ship.id && p.landed), 'the troops go ashore')
  assert.equal(s.defenders.length, 3, 'a small rival rallies 3 defenders')
  for (let n = 0; n < 800 && s.defenders.length; n++) tick(s)
  assert.equal(s.defenders.length, 0, 'the guards beat the coast guard')
  assert(s.log.some((l) => l.text.includes('defenders are beaten')), 'the victory is announced')
  for (let n = 0; n < 800 && ship.voyage?.phase !== 'return'; n++) tick(s)
  assert.equal(ship.voyage?.phase, 'return', 'the raiders take their plunder and sail home')
  assert((ship.voyage.loot || 0) > 0, 'the raid looted rival gold')
  assert((ship.voyage.loot || 0) <= 24, 'a raid takes no more than 24 gold')
  const gold0 = stock(s).gold,
    loot = ship.voyage.loot
  ship.voyage.t = ship.voyage.path.length + 5
  tick(s)
  assert.equal(ship.voyage, null, 'the fleet is home')
  assert.equal(stock(s).gold, gold0 + loot, 'the plunder reaches the treasury')
  assert.equal(s.people.filter((p) => p.ship === ship.id).length, 3, 'the soldiers are back aboard')
})
test('a player fleet can capture a rival island and settle it', () => {
  const { s, ship, barracks } = fleetSetup(2)
  const r = s.rivals[0]
  assert(diplomacy(s, 'gift', 0))
  assert(fleetAct(s, ship.id, 'embark'))
  assert.equal(fleetAct(s, ship.id, 'capture', '0'), false, 'a capture needs 3 soldiers aboard')
  assert.equal(r.war, false, 'a refused capture does not start a war')
  const p = resident(s)
  p.meal = 99999
  assert(recruit(s, barracks))
  assign(s)
  assert(fleetAct(s, ship.id, 'embark'), 'the third guard boards')
  assert.equal(s.people.filter((q) => q.ship === ship.id).length, 3)
  assert(fleetAct(s, ship.id, 'capture', '0'), 'three soldiers can sail to capture')
  s.rivalShips = []
  ship.voyage.t = ship.voyage.path.length + 5
  tick(s)
  assert.equal(ship.voyage.phase, 'landed')
  for (let n = 0; n < 800 && s.defenders.length; n++) tick(s)
  assert.equal(s.defenders.length, 0)
  for (let n = 0; n < 1600 && !r.captured; n++) tick(s)
  assert.equal(r.captured, true, 'holding the centre captures the rival island')
  assert.equal(r.war, false)
  assert.equal(r.sites.length, 0, 'its buildings are gone')
  assert(s.log.some((l) => l.text.includes(`${r.name} has fallen`)), 'the capture is announced')
  const out = all(s).find((b) => b.type === 'outpost')
  assert(out, 'an Outpost rises on the captured island')
  assert.equal(ship.voyage?.phase, 'return', 'the fleet turns for home')
  assert(colony(s, out.i), 'the captured island joins your colony')
  // The fleet keeps sailing after the capture and comes home to its dock.
  for (let n = 0; n < 2000 && ship.voyage; n++) tick(s)
  assert.equal(ship.voyage, null, 'the fleet sails home from the captured island')
  assert.equal(s.people.filter((q) => q.ship === ship.id).length, 3, 'the soldiers are aboard on the way home')
  assert(s.log.some((l) => l.text.includes('Your fleet is back at the dock')), 'the return is announced')
})
test('player warships fight rival war ships at sea; war parties scale with the rival', () => {
  const { s, ship } = fleetSetup(2)
  const r = s.rivals[0]
  assert(diplomacy(s, 'gift', 0))
  assert(fleetAct(s, ship.id, 'embark'))
  assert(fleetAct(s, ship.id, 'raid', '0'))
  const inter = s.rivalShips.find((sh) => sh.rival === 0 && sh.kind === 'war')
  assert(inter, 'the rival war ship sails to intercept')
  // The interceptor sails down the fleet's own sea lane, meets it and locks in battle.
  const hull0 = ship.hp
  let volleys = 0
  for (let n = 0; n < 600 && s.rivalShips.includes(inter); n++) {
    tick(s)
    volleys = Math.max(volleys, s.shots.length)
  }
  assert(volleys >= 2, 'the locked ships fire visible volleys at each other')
  assert(!s.rivalShips.includes(inter), 'the rival war ship is sunk at sea')
  assert(s.log.some((l) => l.text.includes('sunk a war ship')), 'the sea fight is announced')
  assert(ship.hp < hull0 && ship.hp > 0, 'the warship took damage but stayed afloat')
  s.enemies = []
  r.pop = 5
  raid(s, 1, true, 0, ship.voyage.land)
  assert.equal(s.enemies.filter((e) => e.war && e.rival === 0).length, 2, 'a small rival sends 2 raiders')
  s.enemies = []
  r.pop = 30
  raid(s, 1, true, 0, ship.voyage.land)
  assert.equal(s.enemies.filter((e) => e.war && e.rival === 0).length, 6, 'a large rival sends 6 raiders')
})
test('rival growth stops at 30 people', () => {
  const s = game()
  const r = s.rivals[0]
  for (let n = 0; n < 8; n++) r.sites.push({ i: r.i, type: 'cottage' })
  r.grain = 200
  r.pop = 29
  for (let n = 0; n < 260; n++) tick(s)
  assert.equal(r.pop, 30, 'a rival with grain and beds grows up to the cap of 30')
  for (let n = 0; n < 500; n++) tick(s)
  assert.equal(r.pop, 30, 'a rival never grows past 30 people')
})
