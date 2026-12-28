import { index, random, distance, neighbors, X, Z } from './world.js'
import { book, food, rules } from './catalog.js'
import { all, ready, count, log, settlement, stores, record, stock, spend, passable } from './town.js'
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
export function promoteSector(s, key, steps = 1) {
  const order = (s.priorities ??= [...priorities])
  let i = order.indexOf(key)
  if (i < 0) return false
  while (i > 0 && steps-- > 0) {
    ;[order[i - 1], order[i]] = [order[i], order[i - 1]]
    i--
  }
  return i !== order.indexOf(key)
}
// +/- controls from the Job Priority panel. Each click changes a real crew target now.
export function adjustCrew(s, b, delta) {
  if (!b || !crewMax(b)) return false
  const max = crewMax(b)
  const target = crewTarget(b)
  if (delta > 0) {
    if (target >= max && b.staff >= max) return false
    if (target < max) b.limit = target + 1
    if (b.staff < crewTarget(b)) {
      b.boost = (b.boost || 0) + 1
      assign(s)
      const order = (s.priorities ??= [...priorities])
      const key = occupation(b)
      while (b.staff < crewTarget(b) && order.indexOf(key) > 0) {
        promoteSector(s, key)
        assign(s)
      }
    } else assign(s)
  } else {
    if (target <= 0) return false
    b.limit = target - 1
    b.boost = 0
    assign(s)
  }
  return true
}
export function autofillJobs(s) {
  for (const b of all(s)) {
    b.limit = undefined
    b.boost = 0
  }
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
  for (const p of s.people) {
    const h = s.buildings[p.home]
    if (h && h.residents < book[h.type].beds * h.level) h.residents++
    else p.home = 0
    if (enlisted(p) && s.buildings[enlisted(p)]) {
      p.job = 0
      continue
    }
    p.guard = 0
    p.archer = 0
  }
  // Spread residents evenly over the houses with free beds so households can grow (and have babies).
  for (const p of s.people)
    if (!p.home) {
      const h = homes
        .filter((b) => b.residents < book[b.type].beds * b.level)
        .sort((a, b) => a.residents - b.residents || a.id - b.id)[0]
      if (h) {
        p.home = h.id
        h.residents++
      }
    }
  // Keep incumbents on funded shifts so a new assignment doesn't reset a delivery every second.
  const order = s.priorities || priorities
  const queue = list
    .filter((b) => vacancies[b.id])
    .sort(
      (a, b) =>
        order.indexOf(occupation(a)) - order.indexOf(occupation(b)) ||
        (b.boost || 0) - (a.boost || 0) ||
        a.id - b.id,
    )
  // Babies stay with their families and do not take jobs until they grow up.
  const workers = s.people.filter((p) => !enlisted(p) && !p.baby)
  let left = workers.length
  for (const b of queue) {
    vacancies[b.id] = Math.min(left, vacancies[b.id])
    left -= vacancies[b.id]
  }
  const free = []
  for (const p of workers) {
    const j = s.buildings[p.job]
    if (j && j.staff < vacancies[j.id] && p.builder === !!j.work) {
      j.staff++
      continue
    }
    if (p.job) {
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
    free.push(p)
  }
  for (const b of queue)
    while (b.staff < vacancies[b.id]) {
      const p = free.shift()
      p.job = b.id
      p.builder = !!b.work
      p.dest = null
      b.staff++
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
    if (!p.baby && s.time > p.meal + 12) p.hp -= dt * 1.15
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
    else if (count(p.cargo)) deliver(s, p, dt)
    else if (p.job) {
      p.status = 'Available'
      const dest = home || keep
      walk(s, p, entrances(s, dest), `idle${dest.id}`, dt)
    } else {
      // Villagers without a job are Idle: they stroll between the Keep doors while waiting for work.
      p.status = 'Idle'
      const doors = entrances(s, keep)
      if (doors.length) {
        const door = doors[(Math.floor((s.time + p.id * 3) / 5) + p.id) % doors.length]
        walk(s, p, [door], `idle${door}`, dt)
      }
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
      if (s.joy < rules.birthJoy || total <= s.people.length * 2) continue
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
    if (entrances(s, keep).length && beds(s) > s.people.length && meals(stock(s)) > s.people.length * 2) {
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
      room = happy ? Math.max(0, Math.min(guest.n, beds(s) - s.people.length, meals(stock(s)) - s.people.length * 2)) : 0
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
