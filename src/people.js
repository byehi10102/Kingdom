import { index, random, distance, neighbors, X, Z } from './world.js'
import { book, food, rules } from './catalog.js'
import { all, ready, count, log, settlement, stores, record, stock, spend, passable, accepts, capacity } from './town.js'
import { entrances, walk, nearest, route } from './routes.js'
import { labor, deliver } from './work.js'

export const beds = (s) => all(s).reduce((n, b) => n + (ready(b) ? (book[b.type].beds || 0) * b.level : 0), 0)
export const meals = (t) => food.reduce((n, k) => n + (t[k] || 0), 0)
export function resident(s) {
  const id = s.next++,
    first = [
      'Alys',
      'Fenn',
      'Edra',
      'Kit',
      'Oswin',
      'Mira',
      'Bryn',
      'Nell',
      'Ivo',
      'Moss',
      'Bea',
      'Wren',
      'Jory',
      'Tor',
      'Nia',
      'Seth',
    ]
  const keep = s.buildings[s.tiles[s.capital].b],
    doors = entrances(s, keep)
  const p = {
    name: `${first[id % 16]} ${['Reed', 'Moor', 'Bay', 'Holt', 'Finch', 'Ash', 'Bell', 'West', 'Pike', 'Lark'][Math.floor(id / 16) % 10]}`,
    id,
    i: doors[id % doors.length] ?? index(29, 33),
    hp: 100,
    home: 0,
    job: 0,
    joy: 70,
    meal: s.time + 6 + Math.floor(random(s) * rules.meal),
    cargo: {},
    status: 'Arriving',
    sick: false,
  }
  s.people.push(p)
  s.peak = Math.max(s.peak, s.people.length)
  return p
}
export function start(seed = 71, mode = 'Summon', woods = 1, pioneer = false) {
  const s = settlement(seed, mode, woods, pioneer)
  if (pioneer) return s
  for (let i = 0; i < 10; i++) resident(s)
  assign(s)
  return s
}
export const enlisted = (p) => p.guard || p.archer
export const priorities = ['Construction', 'Timber', 'Food', 'Defense', 'Industry', 'Civic']
export const occupation = (b) =>
  b.type === 'cut'
    ? 'Timber'
    : b.work
      ? 'Construction'
      : book[b.type].sector || (['logger', 'nursery'].includes(b.type) ? 'Timber' : 'Civic')
// People who can take a job: grown residents who are not guards or archers.
export const workforce = (s) => s.people.filter((p) => !enlisted(p) && !p.baby).length
// Maximum crew a workplace accepts. Only buildings that come with jobs have a cap; construction has none.
export function crewMax(b) {
  return b.work ? Infinity : book[b.type]?.jobs || 0
}
// Player-controlled target. Undefined means "as many as the workplace accepts" (no cap on construction sites).
export function crewTarget(b) {
  const max = crewMax(b)
  return b.limit == null ? max : Math.min(max, Math.max(0, b.limit))
}
// Field (trade) totals for the Job Priority panel. Every non-paused workplace counts, with or without supplies.
export function sectorInfo(s) {
  const list = all(s).filter((b) => !b.paused && crewMax(b) > 0),
    total = workforce(s),
    keys = [...new Set([...priorities, ...list.map(occupation)])]
  return keys
    .map((key) => {
      const sites = list.filter((b) => occupation(b) === key),
        unlimited = sites.some((b) => crewTarget(b) === Infinity),
        cap = unlimited ? total : sites.reduce((n, b) => n + crewTarget(b), 0)
      return {
        key,
        sites,
        staff: sites.reduce((n, b) => n + (b.staff || 0), 0),
        cap: Math.max(cap, sites.reduce((n, b) => n + (b.staff || 0), 0)),
        unlimited,
      }
    })
    .filter((r) => r.sites.length)
}
// A workplace with nothing to do right now: no reachable deposit/shoal, missing inputs, or nowhere to put
// its output. Auto-staffing skips it for a short while so workers are not wasted; the player can still
// assign it by hand at any time (manual counts never check this).
export function drySite(s, b) {
  if (b.work) return false
  if (b.dryUntil > s.time) return true
  const d = book[b.type]
  let idle = false
  if (d.source && b.sourceRev === s.revision && b.source == null) {
    // No reachable deposit or shoal: look again after a short rest.
    b.sourceRev = undefined
    idle = true
  } else if (d.input) {
    const storeList = stores(s)
    for (const k in d.input)
      if (
        !storeList.some((v) => (v.stock[k] || 0) > 0) &&
        !s.people.some((p) => p.job === b.id && (p.cargo[k] || 0) > 0)
      ) {
        idle = true
        break
      }
  }
  if (!idle && d.out && !d.grass) {
    const storeList = stores(s)
    idle = !Object.keys(d.out).some((k) => storeList.some((v) => accepts(v, k) && count(v.stock) < capacity(v)))
  }
  if (idle) b.dryUntil = s.time + 12
  return idle
}
// Automatic fields fill in this order (builders last, so real trades fill first).
const autoRank = (key) => (key === 'Construction' ? priorities.length : priorities.indexOf(key) < 0 ? priorities.length : priorities.indexOf(key))
// When a worker is taken to add one to another job, take from these fields first.
const stealRank = (key) => {
  const order = ['Civic', 'Industry', 'Defense', 'Food', 'Timber', 'Construction']
  const i = order.indexOf(key)
  return i < 0 ? order.length : i
}
// Workers each field would get right now: manual counts are exact (clamped to capacity); the other fields
// share the leftover workers fairly, one at a time, so no trade is starved. Never more than the workforce.
export function fieldBudgets(s, drySet = null) {
  const rows = sectorInfo(s),
    total = workforce(s),
    quotas = s.quotas || {},
    out = {}
  // Auto fields only count workplaces that can work now; manual fields count every job slot.
  const caps = new Map(
    rows.map((r) => [
      r.key,
      r.unlimited || quotas[r.key] != null
        ? r.cap
        : r.sites.reduce((n, b) => n + ((drySet ? drySet.has(b.id) : drySite(s, b)) ? 0 : crewTarget(b)), 0),
    ]),
  )
  let explicit = 0
  for (const r of rows)
    if (quotas[r.key] != null) {
      out[r.key] = Math.max(0, Math.min(r.cap, Math.floor(quotas[r.key])))
      explicit += out[r.key]
    }
  let left = Math.max(0, total - explicit)
  const auto = rows.filter((r) => quotas[r.key] == null).sort((a, b) => autoRank(a.key) - autoRank(b.key))
  while (left > 0) {
    let gave = false
    for (const r of auto) {
      if (left <= 0) break
      if ((out[r.key] || 0) >= caps.get(r.key)) continue
      out[r.key] = (out[r.key] || 0) + 1
      left--
      gave = true
    }
    if (!gave) break
  }
  for (const r of rows) out[r.key] ??= 0
  return out
}
// Add workers to a field by setting its manual count. When every worker is already employed, the extra
// workers come out of other fields' manual counts; automatic fields give up their leftover share instead.
function raiseField(s, key, n = 1) {
  const rows = sectorInfo(s),
    row = rows.find((r) => r.key === key),
    total = workforce(s)
  if (!row || total <= 0) return false
  const cur = fieldBudgets(s),
    now = cur[key] || 0,
    next = Math.min(row.cap, total, now + n)
  if (next <= now) return false
  s.quotas ??= {}
  s.quotas[key] = next
  let explicit = 0
  for (const r of rows)
    if (s.quotas[r.key] != null) explicit += Math.max(0, Math.min(r.cap, Math.floor(s.quotas[r.key])))
  let excess = explicit - total
  const donors = rows
    .filter((r) => r.key !== key && s.quotas[r.key] > 0)
    .sort((a, b) => stealRank(b.key) - stealRank(a.key) || s.quotas[b.key] - s.quotas[a.key])
  for (const d of donors) {
    while (excess > 0 && s.quotas[d.key] > 0) {
      s.quotas[d.key]--
      excess--
    }
    if (excess <= 0) break
  }
  return true
}
// + / − on a field sets how many people work that trade. + while everyone is working moves one person
// from another job instead of being refused.
export function adjustSector(s, key, delta) {
  const row = sectorInfo(s).find((r) => r.key === key)
  if (!row) return false
  if (delta > 0) {
    if (!raiseField(s, key, delta)) return false
    assign(s)
    return true
  }
  const cur = fieldBudgets(s)[key] || 0
  if (cur <= 0 || row.staff <= 0) return false
  s.quotas ??= {}
  s.quotas[key] = Math.max(0, cur + delta)
  assign(s)
  return true
}
// + / − on one workplace. + is refused only when the building has no more job slots or nobody is free
// anywhere; otherwise it adds a worker there (moving one out of another job if everyone is working).
// A builder who leaves a site (new job, lowered crew, auto-balance) puts the load they reserved back on
// the site's list, so reserved materials are never lost in mid-air.
function releaseHaul(s, p) {
  if (!p.haul) return
  const site = s.buildings[p.haul.site]
  if (site && site.work) {
    site.loads ??= []
    const same = site.loads.find((l) => l.k === p.haul.k && l.from === p.haul.from)
    if (same) same.n += p.haul.n
    else site.loads.unshift({ from: p.haul.from, k: p.haul.k, n: p.haul.n })
  }
  p.haul = null
}
export function adjustCrew(s, b, delta) {
  if (!b || !crewMax(b)) return false
  const key = occupation(b),
    max = crewMax(b),
    target = crewTarget(b),
    total = workforce(s)
  if (delta > 0) {
    if (total <= 0) return false
    const before = b.staff,
      limit0 = b.limit,
      boost0 = b.boost
    if (target !== Infinity) {
      if (target >= max && b.staff >= max) return false
      if (target < max) b.limit = target + 1
    }
    b.boost = (b.boost || 0) + 1
    const cur = fieldBudgets(s)
    if ((cur[key] || 0) < total) {
      // Ask the field for one more worker; assign() then gives it to this boosted workplace first.
      raiseField(s, key)
      assign(s)
    } else {
      // Everyone already works in this field: move one worker from another workplace of the same field.
      const donor = all(s)
        .filter((o) => o !== b && occupation(o) === key && !o.paused && o.staff > 0 && crewTarget(o) > 0)
        .sort((x, y) => (x.boost || 0) - (y.boost || 0) || y.staff - x.staff || y.id - x.id)[0]
      const p = donor && s.people.find((q) => q.job === donor.id && !enlisted(q) && !q.baby)
      if (p) {
        releaseHaul(s, p)
        p.job = b.id
        p.dest = null
        p.store = 0
        p.insideHome = false
        assign(s)
      } else {
        b.limit = limit0
        b.boost = boost0
        return false
      }
    }
    if (b.staff <= before) {
      b.limit = limit0
      b.boost = boost0
      return false
    }
    return true
  }
  if (target <= 0) return false
  b.limit = target === Infinity ? Math.max(0, b.staff - 1) : target - 1
  b.boost = 0
  assign(s)
  return true
}
export function autofillJobs(s) {
  for (const b of all(s)) {
    b.limit = undefined
    b.boost = 0
  }
  s.quotas = {}
  assign(s)
}
export function assign(s) {
  const list = all(s),
    homes = list.filter((b) => ready(b) && book[b.type].beds)
  for (const b of list) {
    b.staff = 0
    b.residents = 0
  }
  // Homes must be reachable from the Keep so people can walk home.
  const keep = s.buildings[s.tiles[s.capital].b],
    reach = new Set()
  if (keep) {
    const q = entrances(s, keep).filter((j) => passable(s, j))
    for (const j of q) reach.add(j)
    for (let n = 0; n < q.length; n++)
      for (const k of neighbors(q[n]))
        if (!reach.has(k) && passable(s, k)) {
          reach.add(k)
          q.push(k)
        }
  }
  const reachable = (b) => !keep || entrances(s, b).some((j) => reach.has(j))
  const okHome = new Set(homes.filter(reachable).map((h) => h.id))
  const prevJob = new Map()
  for (const p of s.people) {
    const h = s.buildings[p.home]
    if (h && okHome.has(h.id) && h.residents < book[h.type].beds * h.level) h.residents++
    else p.home = 0
    if (enlisted(p) && s.buildings[enlisted(p)]) {
      p.job = 0
      continue
    }
    p.guard = 0
    p.archer = 0
    const j = s.buildings[p.job]
    if (j) prevJob.set(p, j)
  }
  // Spread residents evenly over the reachable houses with free beds so households can grow (and have babies).
  for (const p of s.people)
    if (!p.home) {
      const h = homes
        .filter((b) => okHome.has(b.id) && b.residents < book[b.type].beds * b.level)
        .sort((a, b) => a.residents - b.residents || a.id - b.id)[0]
      if (h) {
        p.home = h.id
        h.residents++
      }
    }
  // Babies stay with their families and do not take jobs until they grow up.
  const workers = s.people.filter((p) => !enlisted(p) && !p.baby)
  // Every non-paused workplace with a job slot can be staffed; missing supplies never block a job for the
  // player. Auto-staffing only skips workplaces that are dry right now so it does not waste workers.
  const quotas = s.quotas || {},
    drySet = new Set()
  for (const b of list) if (!b.work && quotas[occupation(b)] == null && drySite(s, b)) drySet.add(b.id)
  const avail = new Map()
  for (const b of list) {
    const target = crewTarget(b)
    avail.set(b.id, b.paused || target <= 0 || drySet.has(b.id) ? 0 : target === Infinity ? workers.length : target)
  }
  const groups = new Map()
  for (const b of list)
    if (avail.get(b.id) > 0) {
      const key = occupation(b)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(b)
    }
  const fieldKeys = [...priorities, ...groups.keys()].filter((k, i, arr) => arr.indexOf(k) === i && groups.has(k))
  const budgets = fieldBudgets(s, drySet),
    need = new Map(fieldKeys.map((k) => [k, budgets[k] || 0]))
  const taken = new Set()
  const moveTo = (p, b) => {
    const old = s.buildings[p.job]
    if (old && old.id !== b.id) {
      releaseHaul(s, p)
      p.store = 0
      p.dest = null
      p.returning = !!count(p.cargo)
    }
    p.insideHome = false
    avail.set(b.id, avail.get(b.id) - 1)
    b.staff++
    p.job = b.id
    p.builder = !!b.work
    p.dest = null
    taken.add(p)
  }
  // 1) Incumbents stay in their field while it still has room for them.
  for (const key of fieldKeys) {
    if (need.get(key) <= 0) continue
    const bs = groups.get(key)
    for (const p of workers) {
      if (need.get(key) <= 0) break
      if (taken.has(p)) continue
      const j = prevJob.get(p)
      if (!j || occupation(j) !== key || !bs.includes(j) || avail.get(j.id) <= 0 || p.builder !== !!j.work) continue
      avail.set(j.id, avail.get(j.id) - 1)
      j.staff++
      p.job = j.id
      p.builder = !!j.work
      taken.add(p)
      need.set(key, need.get(key) - 1)
    }
  }
  // 2) Fill every field's remaining workers: idle people first, then workers freed by fields that shrank.
  // Within a field, workers spread over all its workplaces: boosted sites first, then the fewest staff.
  for (const idleOnly of [true, false]) {
    for (const key of fieldKeys) {
      const bs = groups.get(key)
      while (need.get(key) > 0) {
        const p = workers.find((q) => !taken.has(q) && (idleOnly ? !prevJob.get(q) : true))
        if (!p) break
        const b = bs
          .filter((x) => avail.get(x.id) > 0)
          .sort((x, y) => (y.boost || 0) - (x.boost || 0) || x.staff - y.staff || x.id - y.id)[0]
        if (!b) break
        moveTo(p, b)
        need.set(key, need.get(key) - 1)
      }
    }
  }
  // Anyone still holding an old job that was not kept becomes Idle.
  for (const p of workers)
    if (!taken.has(p) && p.job) {
      releaseHaul(s, p)
      p.store = 0
      p.dest = null
      p.returning = !!count(p.cargo)
      p.insideHome = false
      p.job = 0
    }
  // Warnings only — they never override the player's job counts.
  const pantry = meals(stock(s)),
    eaters = s.people.filter((p) => !p.baby).length,
    starving =
      pantry < Math.max(2, eaters * 1.5) || s.people.some((p) => !p.baby && s.time > p.meal + 2),
    care = list.some((b) => ready(b) && ['clinic', 'hospital'].includes(b.type)),
    sick = care && s.people.some((p) => p.sick)
  const wasLow = s.emergency?.food
  s.emergency = { food: starving, health: sick }
  if (starving && !wasLow)
    log(s, 'Warning: food is running low. Open the Food supply report for the reason and a recommendation.')
}
function eat(s, p, dt) {
  const options = nearest(
    stores(s).filter((b) => meals(b.stock)),
    p.i,
  )
  const b =
    options.find((b) => p.kitchen === b.id && p.rev === s.revision) ||
    options.find((b) => route(s, p.i, entrances(s, b)))
  if (!b) {
    p.status = 'Hungry'
    return false
  }
  p.kitchen = b.id
  p.status = 'Seeking a meal'
  if (walk(s, p, entrances(s, b), `meal${b.id}`, dt)) {
    const k = food
      .filter((k) => b.stock[k])
      .sort((a, b) => (p.diet?.[foodGroup(a)] || 0) - (p.diet?.[foodGroup(b)] || 0))[0]
    p.diet ??= {}
    p.diet[foodGroup(k)] = s.time
    b.stock[k]--
    record(s, k, -1)
    p.lastFood = k
    p.meal = s.time + rules.meal
    p.starving = false
    p.kitchen = 0
  }
  return true
}
// A ready Well in range is the first choice for fire water; otherwise villagers run to the nearest shore.
function waterSource(s, b) {
  const well = all(s)
    .filter((w) => w.type === 'well' && ready(w) && !w.paused && distance(w.i, b.i) <= (book.well.radius || 5))
    .sort((x, y) => distance(x.i, b.i) - distance(y.i, b.i))[0]
  if (well) return { key: 'well' + well.id, goals: entrances(s, well), label: 'Fetching water from the well' }
  let best = null,
    bd = 1e9
  const bx = X(b.i),
    bz = Z(b.i)
  for (let dz = -16; dz <= 16; dz++)
    for (let dx = -16; dx <= 16; dx++) {
      const j = index(bx + dx, bz + dz)
      const t = j >= 0 ? s.tiles[j] : null
      if (!t || t.h) continue
      const goals = neighbors(j).filter((k) => passable(s, k))
      if (!goals.length) continue
      const d = Math.hypot(dx, dz)
      if (d < bd) {
        bd = d
        best = goals
      }
    }
  return best ? { key: 'sea' + best[0], goals: best, label: 'Running to the sea for water' } : { key: 'none', goals: [], label: 'Looking for water' }
}
// Villagers carry buckets from a well or the shore to a burning building until the fire is out.
function firefight(s, p, b, dt) {
  if (p.fireStage === 'douse') {
    p.status = 'Dousing the fire'
    if (!walk(s, p, entrances(s, b), `douse${b.id}`, dt)) return
    b.fire = Math.max(0, b.fire - rules.bucket)
    if (!b.fire) {
      log(s, `${p.name} put out the fire at the ${book[b.type].name}.`)
      p.fireJob = 0
      p.fireStage = ''
      p.dest = null
      return
    }
    p.fireStage = 'fetch'
    p.dest = null
    return
  }
  const src = waterSource(s, b)
  p.status = src.label
  if (!src.goals.length) return
  if (walk(s, p, src.goals, 'water' + src.key, dt)) {
    p.fireStage = 'douse'
    p.dest = null
  }
}
// Is there room anywhere for the goods a villager is carrying? (Storage can be full.)
const storageRoom = (s, p) => Object.keys(p.cargo).some((k) => stores(s).some((b) => accepts(b, k) && count(b.stock) < capacity(b)))
// Natural growth: a household with two adults, a free bed, decent morale and food may welcome a baby.
export function baby(s, home) {
  const p = resident(s)
  p.baby = true
  p.born = s.time
  p.home = home.id
  p.meal = s.time + rules.growUp + rules.meal
  p.status = 'With family'
  home.lastBirth = s.time
  log(s, `${p.name} was born in the ${book[home.type].name}.`)
  return p
}
export function population(s, dt) {
  const keep = s.buildings[s.tiles[s.capital].b],
    list = all(s)
  if (!keep) return
  for (const b of list) b.active = false
  if (s.time % 1 === 0) assign(s)
  const burning = list.filter((b) => b.fire > 0),
    crew = {}
  for (const p of s.people)
    if (p.fireJob && burning.some((b) => b.id === p.fireJob)) crew[p.fireJob] = (crew[p.fireJob] || 0) + 1
  for (const p of s.people) {
    if (p.hp <= 0 || p.guard || p.archer) continue
    const home = s.buildings[p.home],
      job = s.buildings[p.job]
    // Only idle, jobless villagers stay hidden inside their home; anyone with a job or errand goes outside.
    if (p.job || p.baby) p.insideHome = false
    // Starvation wears people down slowly (about five minutes from full health) so a food emergency can be fixed.
    if (!p.baby && s.time > p.meal + 12) p.hp -= dt * 0.32
    // Firefighting: up to a few villagers per blaze drop what they are doing and fetch water.
    if (p.fireJob && !burning.some((b) => b.id === p.fireJob)) {
      p.fireJob = 0
      p.fireStage = ''
      p.dest = null
    }
    if (!p.baby && burning.length) {
      if (!p.fireJob) {
        const target = burning
          .filter((b) => (crew[b.id] || 0) < rules.fireCrew)
          .sort((x, y) => distance(x.i, p.i) - distance(y.i, p.i))[0]
        if (target) {
          p.fireJob = target.id
          p.fireStage = 'fetch'
          p.dest = null
          crew[target.id] = (crew[target.id] || 0) + 1
        }
      }
      const fire = burning.find((b) => b.id === p.fireJob)
      if (fire) {
        p.insideHome = false
        firefight(s, p, fire, dt)
        continue
      }
    }
    const threatened = !book[job?.type]?.range && s.enemies.some((e) => distance(e.i, p.i) < 4)
    if (threatened || burning.some((b) => distance(b.i, p.i) < 2)) {
      p.insideHome = false
      p.status = 'Fleeing'
      walk(s, p, entrances(s, keep), 'refuge', dt)
      continue
    }
    if (p.baby) {
      if (s.time - p.born >= rules.growUp) {
        p.baby = false
        p.meal = s.time + 10
        p.status = 'Grown up'
        log(s, `${p.name} has grown up and can work.`)
        assign(s)
      } else {
        p.status = 'With family'
        if (home) walk(s, p, entrances(s, home), `home${home.id}`, dt)
        continue
      }
    }
    // Head for food a little before the meal is due so hungry bubbles only mean there is really no meal.
    if (s.time >= p.meal - 8) {
      p.insideHome = false
      if (eat(s, p, dt)) continue
    }
    if ((s.time + p.id * 2) % rules.day < 9 && home) {
      p.insideHome = false
      p.status = 'Resting'
      walk(s, p, entrances(s, home), `home${home.id}`, dt)
      continue
    }
    if (job && !job.paused && p.builder === !!job.work) labor(s, p, job, dt)
    else if (count(p.cargo) && storageRoom(s, p)) deliver(s, p, dt)
    else if (p.job) {
      p.status = 'Available'
      const dest = home || keep
      walk(s, p, entrances(s, dest), `idle${dest.id}`, dt)
    } else {
      // Idle villagers with a home stay inside it (hidden and not walking, so big towns stay fast).
      p.status = s.time >= p.meal - 8 ? 'Hungry' : 'Idle'
      if (home) {
        if (!p.insideHome) {
          p.insideHome = true
          const doors = entrances(s, home)
          if (doors.length) {
            p.i = doors[(p.id + Math.floor(s.time / 7)) % doors.length]
            p.path = null
            p.dest = null
            p.step = 0
          }
        }
        continue
      }
      // Homeless idle villagers wait by the Keep doors instead of wandering the whole map.
      p.insideHome = false
      if (entrances(s, keep).length) walk(s, p, entrances(s, keep), 'idlekeep', dt)
    }
  }
  const dead = s.people.filter((p) => p.hp <= 0)
  if (dead.length) {
    s.corpses ??= []
    for (const p of dead) s.corpses.push({ i: p.i, time: s.time, name: p.name })
    for (const p of dead) log(s, `${p.name} died.`)
  }
  s.people = s.people.filter((p) => p.hp > 0)
  if (!s.people.length) {
    s.lost = 'The last household is gone.'
    return
  }
  // Births: every settled household with two grown residents and a free bed may have a child.
  if (s.time % 1 === 0) {
    const total = meals(stock(s))
    for (const h of list) {
      if (!ready(h) || !book[h.type].beds) continue
      if (s.people.filter((p) => p.home === h.id).length < 2) continue
      if (s.people.filter((p) => p.home === h.id).length >= book[h.type].beds * h.level) continue
      // Only welcome a baby when the stores hold a real surplus (about four meals per resident).
      if (s.joy < rules.birthJoy || total <= s.people.length * 4) continue
      if (h.lastBirth != null && s.time - h.lastBirth < rules.birth) continue
      baby(s, h)
    }
  }
  // Visitors arrive in groups, look around for a while, then stay only if they enjoyed their visit.
  if (!Array.isArray(s.guests)) s.guests = []
  if (s.time === s.festival) {
    const visitors = rules.festival.arrivals,
      settled = entrances(s, keep).length
        ? Math.max(0, Math.min(visitors, beds(s) - s.people.length, meals(stock(s)) - s.people.length))
        : 0
    for (let i = 0; i < settled; i++) resident(s)
    if (settled) assign(s)
    const reason = settled === visitors ? '' : beds(s) <= s.people.length ? ' No spare beds.' : ' Limited food or access.'
    s.visitors = { visitors, settled, reason }
    log(s, `Festival ended. ${settled} of ${visitors} visitors stayed.${reason}`)
  } else if (s.time > 0 && s.time % rules.arrival === 0) {
    if (entrances(s, keep).length && beds(s) > s.people.length && meals(stock(s)) > s.people.length * 4) {
      const n = 2 + Math.floor(Math.max(0, s.joy) / 18) + Math.floor(random(s) * 3)
      s.guests.push({ n, until: s.time + rules.visit })
    }
  }
  for (let g = 0; g < s.guests.length; ) {
    const guest = s.guests[g]
    if (guest.until > s.time) {
      g++
      continue
    }
    s.guests.splice(g, 1)
    const happy = s.joy >= rules.visitJoy,
      room = happy ? Math.max(0, Math.min(guest.n, beds(s) - s.people.length, meals(stock(s)) - s.people.length * 3)) : 0
    for (let i = 0; i < room; i++) resident(s)
    if (room) assign(s)
    const reason = room === guest.n ? '' : !happy ? ' They did not enjoy their stay.' : beds(s) <= s.people.length ? ' No spare beds.' : ' Not enough food.'
    s.visitors = { visitors: guest.n, settled: room, reason }
    if (room) log(s, `${room} of ${guest.n} visitors decided to stay.${reason}`)
  }
}
const foodGroup = (k) => (k === 'fruit' ? 'fruit' : ['grain', 'bread'].includes(k) ? 'staples' : 'protein')
export const variety = (s, p) =>
  Object.values(p.diet || {}).filter((time) => s.time - time < rules.meal * 4).length
export function recruit(s, b) {
  if (
    !ready(b) ||
    !['barracks', 'archery'].includes(b.type) ||
    b.paused ||
    (b.type === 'archery' && !b.active)
  )
    return false
  const field = b.type === 'archery' ? 'archer' : 'guard'
  if (s.people.filter((p) => p[field] === b.id).length >= (field === 'archer' ? 8 : 4)) return false
  const p = s.people.find((p) => !enlisted(p) && !p.baby && !p.job && !count(p.cargo))
  if (!p || !spend(s, rules.recruit)) return false
  p[field] = b.id
  p.status = field === 'archer' ? 'Archer' : 'Guard'
  p.insideHome = false
  p.cool = 0
  return true
}
export function ration(s, p) {
  if (p.meal <= s.time) {
    const t = stock(s),
      k = food.find((k) => t[k])
    if (k) {
      spend(s, { [k]: 1 })
      p.meal = s.time + rules.meal
    } else p.hp -= rules.tick
  }
}
