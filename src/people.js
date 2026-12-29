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
export function builderSlots(b) {
  return Math.min(rules.builderSlots || 3, Math.max(1, Math.ceil((b.area?.length || 1) / 1.5)))
}
// Maximum crew a workplace can accept. Construction sites use builder slots; finished buildings use their job count.
export function crewMax(b) {
  return b.work ? builderSlots(b) : book[b.type]?.jobs || 0
}
// Player-controlled target. Undefined means "fill up to the maximum".
export function crewTarget(b) {
  const max = crewMax(b)
  return Math.min(max, Math.max(0, b.limit ?? max))
}
// Field (trade) totals for the Job Priority panel.
export function sectorInfo(s) {
  const list = all(s).filter((b) => !b.paused && crewMax(b) > 0 && !(b.dryUntil > s.time))
  const keys = [...new Set([...priorities, ...list.map(occupation)])]
  return keys
    .map((key) => {
      const sites = list.filter((b) => occupation(b) === key)
      return {
        key,
        sites,
        staff: sites.reduce((n, b) => n + (b.staff || 0), 0),
        cap: sites.reduce((n, b) => n + crewMax(b), 0),
      }
    })
    .filter((r) => r.cap > 0)
}
// + / − on a field adds or removes one worker for that whole trade; larger worker counts outrank smaller fields.
export function adjustSector(s, key, delta) {
  const row = sectorInfo(s).find((r) => r.key === key)
  if (!row) return false
  if (delta > 0 && row.staff >= row.cap) return false
  if (delta < 0 && row.staff <= 0) return false
  s.quotas ??= {}
  const base = s.quotas[key] ?? row.staff
  s.quotas[key] = Math.min(row.cap, Math.max(0, base + delta))
  assign(s)
  return true
}
// + / − on one workplace changes its crew target; + on a full-target but short-staffed workplace asks its field for another worker.
export function adjustCrew(s, b, delta) {
  if (!b || !crewMax(b)) return false
  const max = crewMax(b),
    target = crewTarget(b)
  if (delta > 0) {
    if (target >= max && b.staff >= max) return false
    if (target < max) b.limit = target + 1
    else {
      const key = occupation(b),
        cur = all(s)
          .filter((v) => occupation(v) === key)
          .reduce((n, v) => n + (v.staff || 0), 0)
      s.quotas ??= {}
      s.quotas[key] = Math.max(s.quotas[key] ?? cur, cur) + 1
    }
    b.boost = (b.boost || 0) + 1
  } else {
    if (target <= 0) return false
    b.limit = target - 1
    b.boost = 0
  }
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
    homes = list.filter((b) => ready(b) && book[b.type].beds),
    vacancies = {}
  for (const b of list) {
    b.staff = 0
    b.residents = 0
    vacancies[b.id] = b.paused ? 0 : crewTarget(b)
  }
  // Walkable tiles connected to the Keep: people only take homes/workplaces they can actually reach.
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
    else {
      p.home = 0
      p.idleBucket = null
    }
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
  // Workplaces with nothing to work on (no reachable deposit/shoal, missing input, or no room to store their
  // output) release their workers for a while instead of leaving them standing idle on the job.
  const storeList = stores(s)
  const dry = (b) => {
    if (b.work) return false
    if (b.dryUntil > s.time) return true
    const d = book[b.type]
    let idle = false
    if (d.source && b.sourceRev === s.revision && b.source == null) {
      // No deposit or shoal in reach: release the crew and look again in a little while.
      b.sourceRev = undefined
      idle = true
    } else if (d.input) {
      for (const k in d.input)
        if (
          !storeList.some((v) => (v.stock[k] || 0) > 0) &&
          !s.people.some((p) => p.job === b.id && (p.cargo[k] || 0) > 0)
        ) {
          idle = true
          break
        }
    }
    if (!idle && d.out && !d.grass)
      idle = !Object.keys(d.out).some((k) => storeList.some((v) => accepts(v, k) && count(v.stock) < capacity(v)))
    if (idle) b.dryUntil = s.time + 12
    return idle
  }
  // Group reachable workplaces by field (trade) and compute each field's worker budget for this pass.
  const groups = new Map()
  for (const b of list)
    if (vacancies[b.id]) {
      if (!reachable(b) || dry(b)) {
        vacancies[b.id] = 0
        continue
      }
      const key = occupation(b)
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(b)
    }
  for (const bs of groups.values()) bs.sort((a, b) => (b.boost || 0) - (a.boost || 0) || a.id - b.id)
  const caps = new Map([...groups].map(([key, bs]) => [key, bs.reduce((n, b) => n + vacancies[b.id], 0)]))
  const quotas = s.quotas || {}
  // Emergency priority: when food is short or people are starving, Food gets every worker it can and is
  // filled before every other field (ignoring manual quotas); when people are sick and a Clinic/Hospital
  // stands ready, Civic is boosted the same way. Otherwise fields are filled largest-requested first.
  const pantry = meals(stock(s)),
    starving =
      (caps.get('Food') || 0) > 0 &&
      (pantry < Math.max(2, s.people.length * 1.5) || s.people.some((p) => !p.baby && s.time > p.meal + 2)),
    care = list.some((b) => ready(b) && ['clinic', 'hospital'].includes(b.type)),
    sick = care && s.people.some((p) => p.sick)
  const emergency = (key) => (starving && key === 'Food' ? 3 : 0) + (sick && key === 'Civic' ? 2 : 0)
  s.emergency = { food: starving, health: sick }
  const budget = (key) => {
    const cap = caps.get(key) || 0
    if ((starving && key === 'Food') || (sick && key === 'Civic')) return cap
    return Math.max(0, Math.min(cap, quotas[key] == null ? cap : Math.floor(quotas[key])))
  }
  const keys = [...groups.keys()].sort((a, b) => {
    const ea = emergency(a),
      eb = emergency(b)
    if (ea !== eb) return eb - ea
    const qa = quotas[a] == null ? -1 : quotas[a],
      qb = quotas[b] == null ? -1 : quotas[b]
    return qa !== qb ? qb - qa : priorities.indexOf(a) - priorities.indexOf(b)
  })
  // Allocate field by field in priority order. Each field first keeps its own incumbents (so deliveries are not
  // reset), then pulls idle workers before workers from lower-priority fields.
  const taken = new Set()
  const moveTo = (p, b) => {
    const old = s.buildings[p.job]
    if (old && old.id !== b.id) {
      if (old.loads?.[0]?.worker === p.id) {
        old.loads[0].worker = null
        old.loads[0].carried = 0
      }
      p.store = 0
      p.dest = null
      p.returning = !!count(p.cargo)
    }
    vacancies[b.id]--
    b.staff++
    p.job = b.id
    p.builder = !!b.work
    p.dest = null
    taken.add(p)
  }
  for (const key of keys) {
    const bs = groups.get(key)
    let need = budget(key)
    // 1) Incumbents of this field stay put.
    for (const p of workers) {
      if (need <= 0) break
      if (taken.has(p)) continue
      const j = prevJob.get(p)
      if (!j || occupation(j) !== key || vacancies[j.id] <= 0 || p.builder !== !!j.work) continue
      vacancies[j.id]--
      j.staff++
      p.job = j.id
      p.builder = !!j.work
      taken.add(p)
      need--
    }
    // 2) Idle workers first, then workers pulled out of lower-priority fields.
    for (const idleOnly of [true, false]) {
      for (const p of workers) {
        if (need <= 0) break
        if (taken.has(p)) continue
        if (idleOnly && prevJob.get(p)) continue
        const b = bs.find((b) => vacancies[b.id] > 0)
        if (!b) break
        moveTo(p, b)
        need--
      }
    }
  }
  // Anyone still holding an old job that was not kept becomes Idle.
  for (const p of workers)
    if (!taken.has(p) && p.job) {
      const old = s.buildings[p.job]
      if (old?.loads?.[0]?.worker === p.id) {
        old.loads[0].worker = null
        old.loads[0].carried = 0
      }
      p.store = 0
      p.dest = null
      p.returning = !!count(p.cargo)
      p.job = 0
    }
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
        firefight(s, p, fire, dt)
        continue
      }
    }
    const threatened = !book[job?.type]?.range && s.enemies.some((e) => distance(e.i, p.i) < 4)
    if (threatened || burning.some((b) => distance(b.i, p.i) < 2)) {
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
    if (s.time >= p.meal - 8 && eat(s, p, dt)) continue
    if ((s.time + p.id * 2) % rules.day < 9 && home) {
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
      // Villagers without a job are Idle: they wander around the Keep and their home instead of standing still.
      p.status = 'Idle'
      const bucket = Math.floor((s.time + p.id * 3) / 6)
      if (p.idleBucket !== bucket) {
        p.idleBucket = bucket
        const centre = home || keep,
          cx = X(centre.i),
          cz = Z(centre.i)
        p.idleSpot = null
        for (let k = 0; k < 6 && p.idleSpot == null; k++) {
          const h = Math.imul(p.id * 7919 + bucket * 104729 + k * 15485863, 2654435761) >>> 0
          const dx = ((h & 0xffff) % 17) - 8,
            dz = (((h >>> 16) & 0xffff) % 17) - 8
          const j = index(cx + dx, cz + dz)
          if (j >= 0 && passable(s, j) && route(s, p.i, [j])) p.idleSpot = j
        }
      }
      if (p.idleSpot != null) walk(s, p, [p.idleSpot], `stroll${p.idleSpot}`, dt)
      else if (entrances(s, keep).length) walk(s, p, entrances(s, keep), 'idlekeep', dt)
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
