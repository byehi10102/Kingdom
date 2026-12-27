import test from 'node:test'
import assert from 'node:assert/strict'
import { game } from '../src/game.js'
import { all, invalid, place } from '../src/town.js'
import { crewMax, crewTarget, adjustCrew, autofillJobs } from '../src/people.js'

test('crew + / - controls change real staffing and pull workers from lower-priority trades', () => {
  const s = game(71, 'Paxlon')
  const quarry = all(s).find((b) => b.type === 'quarry')
  assert.equal(crewMax(quarry), 4)
  assert.equal(crewTarget(quarry), 4)
  assert.equal(quarry.staff, 1)
  assert(adjustCrew(s, quarry, 1))
  assert.equal(quarry.staff, 4) // + promotes its trade until the workplace is actually staffed
  assert(s.priorities.indexOf('Industry') < s.priorities.indexOf('Defense'))
  assert(adjustCrew(s, quarry, -1))
  assert.equal(crewTarget(quarry), 3)
  assert.equal(quarry.staff, 3)
  while (crewTarget(quarry) > 0) adjustCrew(s, quarry, -1)
  assert.equal(crewTarget(quarry), 0)
  assert.equal(quarry.staff, 0)
  assert(!adjustCrew(s, quarry, -1))
  adjustCrew(s, quarry, 1)
  assert.equal(quarry.staff, 1)
  autofillJobs(s)
  assert.equal(quarry.limit, undefined)
  assert.equal(crewTarget(quarry), 4)
  const farm = all(s).find((b) => b.type === 'farm')
  assert.equal(crewMax(farm), 1)
  assert(!adjustCrew(s, farm, 1)) // already fully staffed at its maximum, so no phantom extra worker
})

test('quarries and mines need an adjacent deposit; woodcutters and foresters need a grove', () => {
  const s = game(71, 'Paxlon')
  const quarryBad = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && invalid(s, 'quarry', i).includes('adjacent stone'))
  const quarryGood = s.tiles.findIndex((_, i) => !invalid(s, 'quarry', i))
  assert(quarryBad >= 0 && quarryGood >= 0)
  const bigBad = s.tiles.findIndex((_, i) => invalid(s, 'bigquarry', i).includes('adjacent stone'))
  assert(bigBad >= 0)
  assert(place(s, 'quarry', quarryGood))
  const woodBad = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && invalid(s, 'logger', i).includes('grove'))
  const woodGood = s.tiles.findIndex((_, i) => !invalid(s, 'logger', i))
  assert(woodBad >= 0 && woodGood >= 0)
  assert.match(invalid(s, 'nursery', woodBad), /grove/)
  assert(place(s, 'logger', woodGood))
})
