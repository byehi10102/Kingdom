import { N, neighbors, distance } from './world.js'
import { passable, ready } from './town.js'
const edges = Array.from({ length: N * N }, (_, i) => neighbors(i))
export const road = (s, i) => {
  const b = s.buildings[s.tiles[i].b]
  return ready(b) && ['road', 'stoneroad', 'bridge', 'stonebridge', 'drawbridge', 'gate', 'woodgate', 'pier'].includes(b.type)
}
export const walkSpeed = (s, i) => {
  const b = s.buildings[s.tiles[i].b]
  if (!ready(b)) return 1.8
  if (['stoneroad', 'stonebridge'].includes(b.type)) return 5.4
  if (['road', 'bridge', 'drawbridge', 'gate', 'woodgate'].includes(b.type)) return 3.6
  if (b.type === 'pier') return 2.7
  return 1.8
}
export function entrances(s, b) {
  return b.area.flatMap((i) => edges[i]).filter((i) => passable(s, i) && !b.area.includes(i))
}
// Integer walking costs let a bucket queue favor roads without a heap.
export function route(s, from, goals, enemy = false) {
  if (!goals.length) return null
  const ends = new Set(goals),
    cost = new Uint16Array(N * N).fill(65535),
    prev = new Int32Array(N * N)
  const q = [[from]]
  cost[from] = 0
  for (let n = 0; n < q.length; n++) {
    if (!q[n]) continue
    for (const i of q[n]) {
      if (cost[i] !== n) continue
      if (ends.has(i)) {
        const path = []
        for (let j = i; j !== from; j = prev[j]) path.push(j)
        return path.reverse()
      }
      for (const j of edges[i]) {
        const b = s.buildings[s.tiles[j].b],
          breach = enemy && b && !passable(s, j, true)
        if (!breach && !passable(s, j, enemy)) continue
        const v = n + (breach ? Math.ceil(b.hp / 6) : road(s, j) ? 1 : 2)
        if (v >= cost[j]) continue
        cost[j] = v
        prev[j] = i
        ;(q[v] ??= []).push(j)
      }
    }
  }
  return null
}
// Move a resident off a tile that cannot be walked on (a building put over them, a pier or bridge removed,
// a plot change). Searches outwards for the nearest open tile and clears the old path.
export function stepOut(s, p) {
  if (passable(s, p.i)) return false
  const seen = new Set([p.i]),
    q = [p.i]
  for (let n = 0; n < q.length && n < 500; n++)
    for (const j of edges[q[n]]) {
      if (seen.has(j)) continue
      if (passable(s, j)) {
        p.i = j
        p.dest = null
        p.path = null
        p.step = 0
        p.retry = 0
        return true
      }
      seen.add(j)
      q.push(j)
    }
  return false
}
export function walk(s, p, goals, key, dt) {
  if (p.dest !== key || p.rev !== s.revision) {
    p.dest = key
    p.rev = s.revision
    p.path = route(s, p.i, goals)
    p.step = 0
  } else if (!p.path && s.time >= (p.retry ?? 0)) {
    // Retry a failed route once a second instead of caching "No path" forever.
    p.path = route(s, p.i, goals)
    p.step = 0
  }
  if (!p.path) {
    // A walker left inside a building that was built over them steps out to the nearest open tile.
    if (stepOut(s, p)) return false
    p.retry = s.time + 1
    p.status = 'No path'
    return false
  }
  if (!p.path.length) return true
  p.step += dt * walkSpeed(s, p.path[0])
  if (p.step >= 1) {
    p.i = p.path.shift()
    p.step -= 1
  }
  return !p.path.length
}
export function nearest(list, i) {
  return list.sort((a, b) => distance(a.i, i) - distance(b.i, i))
}
