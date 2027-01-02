import { book, rules, foes, fleetPeriod } from './catalog.js'
import { neighbors, distance, random } from './world.js'
import { all, remove, passable, log, reach, hasBuilding, spend, ready, stock } from './town.js'
import { nearest, route, walk, entrances } from './routes.js'
import { ration } from './people.js'
import { award } from './kingdom.js'
import { deposit } from './town.js'
// The settlement can defend itself once a tower, barracks or archery school stands finished.
export const defended = (s) =>
  all(s).some((b) => ready(b) && ['tower', 'ballista', 'greekfire', 'cannon', 'barracks', 'archery'].includes(b.type))
export function raid(s, wave = 1, war = false, who = 0, landAt = null) {
  const coast = []
  for (let i = 0; i < s.tiles.length; i++)
    if (passable(s, i, true) && neighbors(i).some((j) => !s.tiles[j].h) && distance(i, s.capital) > 7)
      coast.push(i)
  const start = Math.floor(random(s) * coast.length)
  // Vikings keep returning to the same landing beach unless it has been blocked off.
  const shore =
    (s.raidSpot != null && coast.includes(s.raidSpot) && route(s, s.raidSpot, [s.capital], true) ? s.raidSpot : null) ??
    coast
      .slice(start)
      .concat(coast.slice(0, start))
      .find((i) => route(s, i, [s.capital], true)) ??
    null
  const r = war ? s.rivals?.[who] : null
  const land = landAt ?? r?.port ?? shore
  if (land == null) return
  if (!war && shore != null) s.raidSpot = shore
  // A war party grows with the rival's population: 2 raiders for a small kingdom, up to 6 for a large one.
  const n = war ? Math.max(2, Math.min(6, 1 + Math.floor((r?.pop || 5) / 6))) : Math.min(24, Math.ceil((1 + wave + s.peak / 30) * rules.danger[s.mode]))
  // Dragon-kind follow their own year clock (see combat below), so Viking waves bring raiders, ogres and
  // looters only. A second wave brings an ogre; a later wave of three or more brings a looter.
  for (let a = 0; a < n; a++) {
    const kind = war ? 'raider' : a === 1 && wave % 2 === 0 ? 'ogre' : a === n - 1 && wave >= 2 && n >= 3 ? 'looter' : 'raider'
    s.enemies.push({ id: s.next++, kind, i: land, hp: foes[kind].hp, step: 0, cool: 0, delay: a * 0.75, war, rival: who })
  }
  log(s, war ? `${r?.name ?? 'Greyhaven'} sent a war party of ${n}!` : `Sails on the coast! ${n} invaders landed.`)
}
function strike(s, e, b) {
  if (!b || e.cool > 0) return
  const d = foes[e.kind]
  e.cool = d.period
  b.hp -= d.hit
  // Raiders grab gold from the Keep or treasury and flee once they have a haul. Looters (Viking thieves)
  // march faster, only go for gold, take up to 200 gold and run for the coast; stolen gold is recovered
  // if the looter is killed before it gets away.
  if (!e.war && (e.kind === 'raider' || e.kind === 'looter') && ['keep', 'throne', 'bigtreasure'].includes(b.type)) {
    const cap = e.kind === 'looter' ? 200 : 20
    const size = e.kind === 'looter' ? 50 : 10
    const loot = Math.min(size, cap - (e.stolen || 0), stock(s).gold || 0)
    if (loot > 0 && spend(s, { gold: loot }, b.i)) {
      e.stolen = (e.stolen || 0) + loot
      if (e.stolen >= cap) {
        e.hp = 0
        e.fled = true
        log(s, `A ${e.kind === 'looter' ? 'looter' : 'raider'} fled with ${e.stolen} gold!`)
      } else log(s, `A ${e.kind === 'looter' ? 'looter' : 'raider'} stole ${loot} gold!`)
    }
  }
  if (e.kind === 'drake' || (e.kind === 'raider' && random(s) < 0.08)) b.fire = 1
  if (b.hp <= 0) {
    if (e.kind === 'drake') {
      s.mood = s.mood || {}
      s.mood.failUntil = s.time + rules.year
      log(s, `The dragon set the ${book[b.type].name} ablaze!`)
    }
    remove(s, b, true)
  }
}
function invade(s, e, dt, prey = null) {
  if (e.delay > 0) {
    e.delay -= dt
    return
  }
  const d = foes[e.kind]
  e.cool -= dt
  if (e.kind === 'wolf') {
    // Wolves live in packs. They roam around their forest den, chase villagers together and bite anyone
    // they catch. A villager who is bitten fights back and can kill the wolf, or die to the pack.
    const den = e.den ?? e.i
    if (prey && (prey.hp <= 0 || prey.insideHome || distance(den, prey.i) > 16)) prey = null
    if (prey) {
      if (distance(e.i, prey.i) <= 1.45) {
        e.path = null
        e.step = 0
        if (e.cool <= 0) {
          e.cool = d.period
          prey.hp -= d.hit
          // Humans fight back: each bitten villager strikes the wolf that holds them.
          if (s.time >= (prey.fightCool || 0)) {
            prey.fightCool = s.time + 1.1
            e.hp -= 6 + random(s) * 5
          }
        }
        return
      }
      if (e.chase !== prey.id || e.rev !== s.revision || !e.path?.length || s.time >= (e.repathAt || 0)) {
        e.chase = prey.id
        e.rev = s.revision
        e.repathAt = s.time + 1.5
        const path = route(s, e.i, [prey.i], true)
        e.path = path?.length ? path : null
      }
      if (e.path?.length) {
        e.step += dt * d.speed * 0.95
        if (e.step >= 1) {
          e.i = e.path.shift()
          e.step -= 1
        }
      }
      return
    }
    if (!e.path?.length) {
      const around = neighbors(e.i).filter((j) => passable(s, j) && distance(j, den) <= 5)
      if (around.length) e.path = [around[Math.floor(random(s) * around.length)]]
    }
    if (e.path?.length) {
      e.step += dt * d.speed * 0.4
      if (e.step >= 1) {
        e.i = e.path.shift()
        e.step -= 1
      }
    }
    return
  }
  const fly = e.kind === 'drake'
  const victim = s.people.find((p) => distance(e.i, p.i) < 1.2 && p.hp > 0)
  if (victim && !fly && e.cool <= 0) {
    victim.hp -= d.hit * 1.5
    e.cool = d.period
    return
  }
  if (fly) {
    const target = all(s).find((b) => b.type === 'granary') || s.buildings[s.tiles[s.capital].b]
    if (!target) return
    if (distance(e.i, target.i) < 1.5) {
      strike(s, e, target)
      return
    }
    e.path = neighbors(e.i)
      .sort((a, b) => distance(a, target.i) - distance(b, target.i))
      .slice(0, 1)
  } else {
    if (e.rev !== s.revision) {
      e.rev = s.revision
      e.path = route(s, e.i, [s.capital], true)
    }
    if (!e.path?.length) return
    const block = s.buildings[s.tiles[e.path[0]].b]
    if (block && !passable(s, e.path[0], true)) {
      e.step = 0
      strike(s, e, block)
      return
    }
    const soft = neighbors(e.i)
      .map((i) => s.buildings[s.tiles[i].b])
      .find((b) => b && b.type !== 'keep' && !book[b.type].pass)
    if (soft && (e.kind === 'raider' || e.kind === 'looter')) {
      e.step = 0
      strike(s, e, soft)
      return
    }
  }
  e.step += dt * d.speed
  if (e.step >= 1) {
    e.i = e.path.shift()
    e.step -= 1
  }
}
export function combat(s, dt) {
  const danger = rules.danger[s.mode]
  // Fleets wait until the settlement is large AND has standing defences; a 45 s warning always precedes the first raid.
  if (danger) {
    if ((s.peak || 0) >= rules.threatAt && s.threatSince == null) s.threatSince = s.time
    if (defended(s) && s.defenceAt == null) s.defenceAt = s.time
    // Vikings sail in spring only, years apart. The first fleet needs a real settlement (peak >= threatAt),
    // standing defences and year 3 (day 36), and always gets a 45-second warning before it lands.
    const springTurn = s.time > 0 && s.time % rules.year === 0
    if (springTurn && s.nextRaid == null && s.threatSince != null && s.defenceAt != null) {
      const due = Math.max(rules.firstRaid, s.raidDue || 0)
      if (s.time >= due) {
        s.nextRaid = s.time + rules.raidNotice
        log(s, `Scouts report a fleet. Landing in ${rules.raidNotice} seconds.`)
      }
    }
    if (s.nextRaid != null && s.time >= s.nextRaid) {
      s.wave = (s.wave || 0) + 1
      raid(s, s.wave)
      s.nextRaid = null
      s.raidDue = s.time + fleetPeriod(s.mode)
    }
    // Dragons: the first sighting is a harmless flyover ("worried about future dragon attacks", -15 for a
    // year) at 70 residents (40 on Vintar) or by day 60 at the latest. Real attacks follow every 7-14 years,
    // in spring only, and never come with a Viking wave.
    s.mood = s.mood || {}
    const firstDragon = s.mode === 'Vintar' ? 40 : 70
    if (s.dragonSeen == null && ((s.peak || 0) >= firstDragon || s.time >= rules.firstDragonDay * rules.day)) {
      s.dragonSeen = s.time
      s.mood.worryUntil = s.time + rules.year
      s.nextDragon = s.time + Math.round((7 + random(s) * 7) * rules.year)
      log(s, 'Dragon sighted! It flies over the kingdom and leaves. The peasants worry about future attacks.')
    } else if (
      s.nextDragon != null &&
      s.time >= s.nextDragon &&
      springTurn &&
      !s.enemies.some((e) => e.kind === 'drake')
    ) {
      s.nextDragon = s.time + Math.round((7 + random(s) * 7) * rules.year)
      const spot = s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && passable(s, i) && distance(i, s.capital) > 10)
      if (spot >= 0) {
        s.enemies.push({ id: s.next++, kind: 'drake', i: spot, hp: foes.drake.hp, step: 0, cool: 0, delay: 0 })
        log(s, 'A dragon attacks the kingdom!')
      }
    }
  }
  s.shots = s.shots.filter((a) => s.time - a.time < 0.5)
  const live = (i) =>
    nearest(
      s.enemies.filter((e) => e.hp > 0 && e.delay <= 0),
      i,
    )
  for (const b of all(s)) {
    const d = book[b.type]
    if (!d.range || !b.active || !s.enemies.length || b.cool > s.time) continue
    if (d.requires && d.requires !== 'throne' && !hasBuilding(s, d.requires)) continue
    // A crew whose yearly wage went unpaid stops work until the wage is paid.
    if (b.unpaid) continue
    if (d.fuel && !spend(s, { [d.fuel]: d.fuelCost || 2 }, b.i)) continue
    // Greek Fire cannot hit dragons; Dragon Stakes hit only flying dragons (drakes). Other towers hit anything.
    const e = live(b.i).find(
      (foe) => !(d.noAir && foe.kind === 'drake') && !(d.onlyAir && foe.kind !== 'drake') && distance(foe.i, b.i) <= reach(b),
    )
    if (e) {
      // Great Library research: Armor Piercing Arrows (archer towers) and Ballista bolts add 25% damage.
      const tech = (b.type === 'tower' && s.research?.archers) || (b.type === 'ballista' && s.research?.ballista) ? 1.25 : 1
      const damage = d.damage * b.level * (hasBuilding(s, 'chamber') ? 1.15 : 1) * tech
      for (const foe of s.enemies)
        if (e === foe || distance(e.i, foe.i) <= d.splash) foe.hp -= damage
      b.cool = s.time + d.reload
      s.shots.push({ time: s.time, from: b.i, to: e.i, heavy: !!d.splash })
    }
  }
  for (const p of s.people)
    // Soldiers aboard a warship fight under the player's fleet orders instead of at their home post.
    if ((p.guard || p.archer) && !p.ship) {
      const post = s.buildings[p.guard || p.archer]
      if (!post || p.hp <= 0) continue
      ration(s, p)
      p.cool -= dt
      const e = live(p.i).find((e) => p.archer || e.kind !== 'drake')
      if (!e) {
        p.status = 'On patrol'
        walk(s, p, entrances(s, post), 'post' + post.id, dt)
      } else if (p.archer && distance(p.i, e.i) <= 5.5) {
        if (p.cool <= 0) {
          e.hp -= 10
          s.shots.push({ time: s.time, from: p.i, to: e.i })
          p.cool = 1.4
          p.status = 'Firing'
        }
      } else if (distance(p.i, e.i) > 1.45) {
        p.status = 'Intercepting'
        walk(s, p, [e.i], 'chase' + e.i, dt)
      } else if (p.cool <= 0) {
        e.hp -= 16
        p.cool = 1
        p.status = 'In combat'
      }
    }
  // Wolf packs hunt together: a villager close to any wolf of a pack draws the whole pack after them.
  const packPrey = new Map()
  for (const e of s.enemies) {
    if (e.kind !== 'wolf' || e.hp <= 0 || e.delay > 0) continue
    const den = e.den ?? e.i,
      near = s.people
        .filter((p) => p.hp > 0 && !p.insideHome && distance(e.i, p.i) <= 6 && distance(den, p.i) <= 16)
        .sort((a, b) => distance(e.i, a.i) - distance(e.i, b.i))[0]
    if (near) {
      const d = distance(e.i, near.i)
      if (!packPrey.has(e.pack) || d < packPrey.get(e.pack).d) packPrey.set(e.pack, { p: near, d })
    }
  }
  for (const e of s.enemies) if (e.hp > 0) invade(s, e, dt, packPrey.get(e.pack)?.p ?? null)
  const hadInvaders = s.enemies.some((e) => e.kind !== 'wolf')
  // Kills: stolen gold comes back with a dead looter, a dragon killed on land drops dragon pork,
  // and slaying a dragon or an ogre unlocks its achievement.
  for (const e of s.enemies)
    if (e.hp <= 0) {
      if (e.stolen && !e.fled) {
        const left = deposit(s, 'gold', e.stolen)
        if (!left) log(s, `Recovered ${e.stolen} gold from the dead ${e.kind}!`)
        e.stolen = 0
      }
      if (e.kind === 'drake') {
        s.mood = s.mood || {}
        s.mood.slainUntil = s.time + rules.year
        deposit(s, 'meat', 20)
        log(s, 'The dragon is slain! Its carcass yields dragon pork, and the peasants celebrate.')
        award(s, 'dragonslayer')
      } else if (e.kind === 'wolf') {
        deposit(s, 'meat', foes.wolf.meat || 4)
        log(s, 'A wolf is slain. Its carcass yields meat.')
      } else if (e.kind === 'ogre') {
        s.mood = s.mood || {}
        s.mood.routUntil = s.time + rules.year
        award(s, 'ogreslayer')
      }
      // A beaten rival war party weakens that kingdom: it loses people and gold, and sues for peace when spent.
      if (e.war && typeof e.rival === 'number' && s.rivals?.[e.rival]?.war) {
        const r = s.rivals[e.rival]
        r.pop = Math.max(2, (r.pop || 0) - 1)
        r.gold = Math.max(0, (r.gold || 0) - 3)
        r.grain = Math.max(0, (r.grain || 0) - 1)
        if (r.pop <= 2 && r.war) {
          r.war = false
          r.trust = 10
          s.enemies = s.enemies.filter((x) => !(x.war && (x.rival || 0) === e.rival))
          s.rivalShips = (s.rivalShips || []).filter((sh) => !(sh.rival === e.rival && sh.kind === 'war'))
          log(s, `${r.name} is beaten back and sues for peace.`)
        }
      }
    }
  s.enemies = s.enemies.filter((e) => e.hp > 0)
  if (hadInvaders && !s.enemies.some((e) => e.kind !== 'wolf')) log(s, 'The coast is clear. The defenders held!')
}
