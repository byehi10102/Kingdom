import test from 'node:test'
import assert from 'node:assert/strict'
import { game, tick } from '../src/game.js'
import { place, all, stock, invalid, build, passable } from '../src/town.js'
import { assign, adjustCrew } from '../src/people.js'
import { N } from '../src/world.js'

const fishIn = (s) => stock(s).fish + s.people.reduce((n, p) => n + (p.cargo.fish || 0), 0)

test('fishing huts send a boat to a shoal, catch fish, shelter in storms and shoals recover', () => {
  const s = game(71, 'Paxlon')
  s.peak = 25
  const keep = all(s).find((b) => b.type === 'keep')
  Object.assign(keep.stock, { wood: keep.stock.wood + 60, stone: keep.stock.stone + 30, gold: keep.stock.gold + 10 })
  for (const p of s.people) p.meal = 99999
  assert(s.shoals.length > 20, 'world has coastal shoals')
  assert(s.shoals.every((i) => s.tiles[i].kind === 'shoal' && s.tiles[i].h === 0))
  // Pick the valid shore plot nearest the Keep so the worker reaches the hut quickly whatever the island shape.
  let spot = -1,
    best = 1e9
  s.tiles.forEach((_, i) => {
    if (invalid(s, 'fishery', i)) return
    const d = Math.hypot((i % N) - (s.capital % N), Math.floor(i / N) - Math.floor(s.capital / N))
    if (d < best) {
      best = d
      spot = i
    }
  })
  assert(spot >= 0, 'a Fishing Hut fits beside the home coast near a shoal')
  const site = place(s, 'fishery', spot, 0, false)
  build(s, site, 100)
  s.weather = 'Clear'
  // The new hut has no worker from auto-staffing yet; + on the hut moves a worker into it.
  assert(adjustCrew(s, site, 1))
  assert((site.staff || 0) >= 1)
  assign(s)
  const hut = all(s).find((b) => b.type === 'fishery')
  let caught = false
  for (let i = 0; i < 200 * 4 && !caught; i++) {
    tick(s)
    caught = fishIn(s) > 0
  }
  assert(caught, 'the Fishing Hut catches fish')
  assert(hut.source != null && s.tiles[hut.source].kind === 'shoal', 'it fished a shoal within range')
  assert(s.tiles[hut.source].left < 90, 'fishing takes fish from the shoal')
  // Boats shelter from storms.
  s.weather = 'Storm'
  let shelter = false
  for (let i = 0; i < 30 * 4 && !shelter; i++) {
    tick(s)
    shelter = s.people.some((p) => p.status === 'Sheltering from the storm')
  }
  assert(shelter, 'boats shelter from storms')
  s.weather = 'Clear'
  // A depleted shoal slowly recovers and its fish reappear.
  s.tiles[hut.source].left = 0
  s.revision++
  const land = s.land
  for (let i = 0; i < 6 * 4; i++) tick(s)
  assert(s.tiles[hut.source].left > 0, 'the shoal recovers')
  assert(s.land > land, 'a recovered shoal redraws its fish')
})
