import { icon, pic, crest } from './icons.js'
import { rules, goods, groups, book, amounts, describe, foes, fleetPeriod, familyOf, DEFAULT_KINGDOM } from './catalog.js'
import { X, Z, N, distance, isWater, WATER_FRESH, WATER_DEEP } from './world.js'
import { all, stock, ready, capacity, count, stores, size, hasTreasury, hasBuilding, soil, soilName, reach, revealMap, costOf } from './town.js'
import { meals, beds, enlisted, variety, crewMax, crewTarget, sectorInfo, workforce, pantryMeals, pantryTotal, pantryCap, pantryFood, blockedReport } from './people.js'
import { tier, neighborhood, foodReport, waterfront, libraryCap } from './council.js'
import { harvest, masterAt, adjacentDeposits, depositBonus } from './work.js'
import { defended } from './combat.js'
import { WITCH_SPELLS, WITCH_REQUESTS, WITCH_TRUST, FLEET, raidLootCap, peaceCost } from './game.js'
import { research, hasResearch, researchDays, achievements, advisors, feastCost, yearlyUpkeep, moodJoy, annualTax, taxPenalty } from './kingdom.js'

const $ = (id) => document.getElementById(id)
// Escape a kingdom name for HTML text and input values.
// Label for the Diplomacy peace button; it always shows the gold that diplomacy() charges.
export const peaceLabel = (r) => `Make peace · ${peaceCost(r)} gold`
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// A home has clean water when a Well (5 tiles), Fountain (8) or Large Fountain (12) covers it.
export const waterAt = (s, home) =>
  !!home &&
  all(s).some(
    (w) =>
      ready(w) &&
      !w.paused &&
      ['well', 'fountain', 'bigfountain'].includes(w.type) &&
      distance(w.i, home.i) <= book[w.type].radius,
  )
const btn = (act, txt, title = '', cls = '', disabled = false) =>
  `<button data-act="${act}" class="${cls}" ${disabled ? 'disabled' : ''} ${title ? `title="${title}" aria-label="${title}"` : ''}>${txt}</button>`
const ib = (act, k, title, cls = '') => btn(act, icon(k), title, cls)
const row = (a, b) => `<div class="line"><span>${a}</span><b>${b}</b></div>`
const metric = (k, v, label, act = 'ledger') => btn(act, pic(k) + `<span>${v}</span>`, label, 'stat')
const bar = (n, max) => `<div class="bar"><i style="width:${Math.min(100, (100 * n) / max)}%"></i></div>`
const frame = (title, body) => `<div class="head"><h2>${title}</h2>${ib('close', 'X', 'Close')}</div>${body}`
const day = (s) => Math.floor(s.time / rules.day) + 1
// Fire risk (wiki): 1 within 2 tiles of a Well, Fountain or Large Fountain, 2 at 3 tiles, 3 at 4, 4 at 5, 5 at 6+.
const fireRisk = (s, b) => {
  const wells = all(s).filter((w) => ready(w) && !w.paused && ['well', 'fountain', 'bigfountain'].includes(w.type))
  const d = Math.min(99, ...wells.map((w) => distance(w.i, b.i)))
  return d <= 2 ? 1 : d <= 3 ? 2 : d <= 4 ? 3 : d <= 5 ? 4 : 5
}
const fireBar = (risk) =>
  `<div class="riskbar" title="Fire risk ${risk} of 5"><i style="left:${((risk - 1) / 4) * 100}%"></i></div><div class="risklegend"><span>Low</span><b>Fire Risk ${'▮'.repeat(risk)}</b><span>High</span></div>`
const facility = (ok, label, glyph) =>
  `<span class="facility ${ok ? 'ok' : 'no'}" title="${label}: ${ok ? 'yes' : 'no'}">${icon(glyph)}<i>${ok ? '✓' : '✕'}</i></span>`
// Current town problem shown in the top-left alarm (clicking it runs main.js fixTownIssue()).
export function townIssue(s) {
  const t = stock(s),
    n = s.people.length
  return meals(t) < n
    ? 'Food running low'
    : s.wants?.tavern
      ? 'Peasants want a Tavern'
      : s.wants?.faith
        ? 'Build a Church or Library'
        : s.people.some((p) => p.status === 'Storage full or blocked')
          ? 'Check storage access'
          : s.people.some((p) => p.status === 'No path')
            ? 'Blocked path'
            : s.people.some((p) => p.sick)
              ? 'Illness in town'
              : ''
}
export const slot = 'tidehold:1'
// Guidance order mirrors a normal Kingdoms and Castles run, from landing through the first kingdom titles.
const objective = (s) => {
  const keep = all(s).find((b) => b.type === 'keep'),
    built = (t) => all(s).some((b) => b.type === t)
  return [
    [
      keep && ready(keep),
      'Finish your Keep',
      keep?.work > 0 ? `${Math.ceil(keep.work)}s builder labor left` : 'Under construction',
      keep ? Math.max(0, Math.min(1, 1 - (keep.work || 0) / (rules.keepWork || 24))) : 0,
    ],
    [built('road'), 'Lay a road by the Keep', 'Village', 0],
    [beds(s) > 0, 'Build a Hovel', 'Village', 0],
    [built('farm'), 'Sow a wheat field', 'Food', 0],
    [built('quarry'), 'Quarry pale stone', 'Stone', 0],
    [built('logger') || built('nursery'), 'Start a Woodcutter or Forester', 'Timber', 0],
    [built('nursery'), 'Plant a Forester for steady wood', 'Timber', 0],
    [built('well'), 'Dig a Well for clean water', 'Village', 0],
    [built('kiln'), 'Build a Charcoal Maker', 'Industry', 0],
    [s.peak >= 25, 'Grow into a Small Village', `${s.peak} / 25`, s.peak / 25],
    [built('granary') || built('biggranary'), 'Store the harvest in a Granary', 'Food', 0],
    [built('orchard'), 'Plant an Orchard for fruit', 'Food', 0],
    [built('mill'), 'Raise a Windmill beside your farms', 'Food', 0],
    [built('bakery'), 'Bake bread in a Baker', 'Food', 0],
    [built('square'), 'Open a Town Square', 'Town', 0],
    [built('tavern') || built('largetavern'), 'Raise a Tavern', 'Town', 0],
    [built('smallmarket') || built('market'), 'Open a Market', 'Food', 0],
    [hasTreasury(s), 'Build a Treasure Room', 'Castle', 0],
    [s.peak >= 50, 'Reach 50 residents', `${s.peak} / 50`, s.peak / 50],
    [built('mine'), 'Open an Iron Mine', 'Industry', 0],
    [built('smith'), 'Forge tools in a Blacksmith', 'Industry', 0],
    [built('chamber'), 'Build a Chamber of War', 'Castle', 0],
    [built('tower'), 'Raise an Archer Tower', 'Defense', 0],
    [built('clinic'), 'Open a Clinic', 'Advanced', 0],
    [s.peak >= 70, 'Reach 70 residents', `${s.peak} / 70`, s.peak / 70],
    [built('chapel') || built('church') || built('library'), 'Build a Chapel or Library', 'Advanced', 0],
    [s.peak >= 100, 'Grow into a Burgeoning Town', `${s.peak} / 100`, s.peak / 100],
    [built('theatre'), 'Build a Theatre', 'Advanced', 0],
    [built('hospital'), 'Build a Hospital', 'Advanced', 0],
    [s.peak >= 150, 'Reach 150 residents', `${s.peak} / 150`, s.peak / 150],
    [built('cathedral') || built('greatlibrary'), 'Raise a Cathedral or Great Library', 'Advanced', 0],
    [s.peak >= 250, 'Grow into a Bustling City', `${s.peak} / 250`, s.peak / 250],
  ].find((a) => !a[0])
}
function ledger(s, t) {
  const f = s.last || s.flow,
    depots = stores(s),
    used = depots.reduce((n, b) => n + count(b.stock), 0),
    cap = depots.reduce((n, b) => n + capacity(b), 0)
  return frame(
    'Stores & trade',
    `${row('Storage', `${used} / ${cap}`)}${bar(used, cap)}<p>${s.last ? 'Previous day' : 'Today'} · production and use. Click − to discard up to 10 units.</p><div class="goods intro"><span>Resource</span><b>Stock</b><b>Made</b><b>Used</b></div>` +
      goods
        .map(
          (k) =>
            `<div class="goods"><span>${k}</span><b>${t[k]}</b><b class="green">${f.made[k] || '–'}</b><b>${f.used[k] || '–'}</b>${btn('drop:' + k, '−', 'Discard ' + k, 'tiny', !t[k])}</div>`,
        )
        .join('') +
      `<hr>${row('Food on hand', `${meals(t) + pantryMeals(s)} <small>(${meals(t)} extra in stores · ${pantryMeals(s)} taken home to pantries)</small>`)}${row('Yearly upkeep (wages)', `${yearlyUpkeep(s)} gold`)}${row('Last winter exposure loss', s.winterLoss || 0)}${row(
        'In transit',
        amounts(
          s.people.reduce((a, p) => {
            for (const k in p.cargo) a[k] = (a[k] || 0) + p.cargo[k]
            return a
          }, {}),
        ) || 'None',
      )}${btn('council', icon('Coins') + ' Tax policy')}`,
  )
}
function panel(s, u, t) {
  const n = s.people.length,
    free = s.people.filter((p) => !p.job && !enlisted(p) && !p.baby).length
  const people = (a) =>
    a
      .map((p) => btn('person:' + p.id, `<span>${p.name}</span><small>${p.status}</small>`, '', 'person'))
      .join('')
  switch (u.panel) {
    case 'ledger':
      return ledger(s, t)
    case 'advisors': {
      // The three advisors who live in the Keep, as in Kingdoms and Castles: Agriculture, City, Military.
      const roster = advisors(s)
      return frame(
        'Advisors',
        `<p>Your advisors live in the Keep. They report on food, the city and the defence of the realm.</p>` +
          roster
            .map(
              (a) =>
                `<div class="advisor"><div class="advisor-face">${icon(a.id === 'agriculture' ? 'Wheat' : a.id === 'city' ? 'Users' : 'Swords')}</div><div><h3>${a.name}</h3>${a.lines.map((l) => `<p>“${l}”</p>`).join('')}</div></div>`,
            )
            .join(''),
      )
    }
    case 'achievements': {
      const got = s.achievements || {}
      const count = achievements.filter((a) => got[a.id]).length
      return frame(
        'Achievements',
        `<p><b>${count} / ${achievements.length}</b> unlocked.</p>` +
          achievements
            .map(
              (a) =>
                `<div class="ach ${got[a.id] ? 'got' : ''}"><b>${got[a.id] ? '★' : '☆'} ${a.name}</b><small>${a.info}</small></div>`,
            )
            .join(''),
      )
    }
    case 'jobs': {
      // Fields only: people counts on top as stat tiles, then one card per field with a worker bar and − / +
      // controls. Everything is read live from the town, so newcomers and reassignments show up right away.
      const fields = sectorInfo(s)
      const workers = workforce(s)
      const used = fields.reduce((n, r) => n + r.staff, 0)
      const open = fields.reduce((n, r) => n + Math.max(0, r.cap - r.staff), 0)
      const help = {
        Construction: 'Raises buildings and clears rock',
        Timber: 'Woodcutters, Foresters and felled trees',
        Food: 'Farms, fishing, mills and bakeries',
        Defense: 'Towers, barracks and war machines',
        Industry: 'Quarries, mines, kilns and smiths',
        Civic: 'Stores, markets, taverns and services',
      }
      const fieldRows = fields
        .map((r) => {
          const full = workers <= 0 || r.staff >= r.cap
          const pct = Math.round((100 * Math.min(r.staff, r.cap)) / Math.max(1, r.cap))
          return (
            `<div class="job-card${r.staff ? '' : ' job-empty'}">` +
            `<div class="job-head"><span class="job-name">${r.key}</span><span class="job-count"><b>${r.staff}</b><small>/ ${r.cap}</small></span><div class="job-btns">` +
            btn('sector:-:' + r.key, '−', 'Remove one ' + r.key + ' worker', 'job-btn', r.staff <= 0) +
            btn('sector:+:' + r.key, '+', full ? (r.unlimited ? 'Everyone already works here' : 'All ' + r.key + ' jobs are full') : 'Add one ' + r.key + ' worker', 'job-btn', full) +
            `</div></div><div class="job-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>` +
            (help[r.key] ? `<small class="job-help">${help[r.key]}</small>` : '') +
            `</div>`
          )
        })
        .join('')
      const note = s.emergency?.food
        ? `<p class="job-alert">Food is running low.</p>${btn('food', icon('CircleAlert') + ' Food supply')}`
        : free > 0 && open > 0
          ? `<p class="job-alert">${free} idle — press + to give them a job.</p>`
          : free > 0
            ? `<p class="job-alert">${free} idle — all jobs are full. Build another workplace.</p>`
            : ''
      return frame(
        'Job priority',
        `<div class="job-stats"><div><span>People</span><b>${n}</b></div><div><span>Workers</span><b>${workers}</b></div><div><span>Working</span><b class="${workers > 0 && used >= workers ? 'good' : ''}">${used}</b></div><div><span>Idle</span><b class="${free ? 'bad' : 'good'}">${free}</b></div></div>` +
          note +
          `<div class="job-actions">${btn('autofill', icon('Users') + ' Auto-balance')}${btn('military', icon('Swords') + ' Guards &amp; archers')}</div>` +
          `<div class="job-sub"><span>Fields</span><small>workers assigned</small></div>` +
          `<div class="job-list">${fieldRows || '<p>No workplaces yet. Place a Woodcutter, Farm or Quarry to open jobs.</p>'}</div>`,
      )
    }
    case 'food': {
      const rep = foodReport(s),
        surplus = rep.produced - rep.eaten - rep.exposure
      return frame(
        'Food supply',
        `<div class="job-total"><span>Food on hand</span><b>${rep.have}</b><span>Eaten a year</span><b>${rep.need}</b><span>Years of food</span><b class="${rep.years >= 1.25 ? 'good' : rep.years >= 1 ? '' : 'bad'}">${rep.need ? rep.years.toFixed(1) : '–'}</b></div>` +
          `<p>Every resident eats <b>${rules.annual} food a year</b> (one meal every ${(rules.meal / rules.day).toFixed(1)} days), a random type from their home pantry. Each tavern eats <b>${book.tavern.annualFood} a year</b> (a large tavern ${book.largetavern.annualFood}). Plan for <b>1.25×</b> your yearly need in steady state and <b>1.5×</b> while growing.</p>` +
          `<p><b>Households take food home automatically.</b> The grain, bread, fruit, fish and meat counters on the HUD show the extra food left in stores; Food on hand adds what people have already taken home to their pantries.</p>` +
          `<div class="job-total"><span>In stores</span><b>${rep.storeFood}</b><span>In pantries</span><b>${rep.pantryFood}</b><span>Taverns eat</span><b>${rep.taverns} / yr</b></div>` +
          `<p>${s.lastYear ? 'Last year' : 'This year so far'}: produced <b>${rep.produced}</b> · eaten <b>${rep.eaten}</b> · lost to exposure <b class="${rep.exposure ? 'danger' : 'green'}">${rep.exposure}</b> · surplus <b class="${surplus >= 0 ? 'green' : 'danger'}">${surplus}</b>. A new house fills its pantry once: Hovel ${book.hovel.pantry.grain}, Cottage ${book.cottage.pantry.grain}, Manor ${book.manor.pantry.grain} (upgrades double the pantry).</p>` +
          (rep.healthy ? `<p>${rep.reasons[0]}</p>` : `<p class="job-alert">Food is running low. Here is why:</p><ul class="food-why">${rep.reasons.map((r) => `<li>${r}</li>`).join('')}</ul>`) +
          (() => {
            const y = s.lastYear || s.yearBook || { made: {}, eaten: 0, exposure: 0 }
            const lines = [
              ...['grain', 'bread', 'fruit', 'fish', 'fillets', 'meat'].map((k) => `+ ${y.made?.[k] || 0} ${k} from farms, fishing and kitchens`),
              `- ${y.eaten || 0} eaten by homes and taverns`,
              `- ${y.exposure || 0} lost to exposure`,
              `- ${rep.taverns} eaten by taverns (a year)`,
            ]
            return `<h3>Last Year's Report</h3><div class="report">${lines.map((l) => `<span class="${l.startsWith('+') ? 'green' : 'danger'}">${l}</span>`).join('')}<b>${surplus >= 0 ? '+' : ''}${surplus} total change last year</b></div>`
          })() +
          (rep.healthy && rep.reasons.length > 1 ? `<h3>Notes</h3><ul class="food-why">${rep.reasons.slice(1).map((r) => `<li>${r}</li>`).join('')}</ul>` : '') +
          (rep.advice.length ? `<h3>${rep.healthy ? 'Good to know' : 'What to do'}</h3><ul class="food-tips">${rep.advice.map((r) => `<li>${r}</li>`).join('')}</ul>` : '') +
          '<p>When stores run low you get a warning only — Kingdoms never changes your job counts for you. Change how many people work Food in Job Priority (J).</p>' +
          btn('jobs', icon('Hammer') + ' Job Priority · J') +
          btn('group:Food', icon('Wheat') + ' Open Food buildings'),
      )
    }
    case 'council': {
      const taxes = hasTreasury(s)
      return frame(
        'Town council',
        `${row('Residents', `${n} / ${beds(s)} beds`)}${row('Children', s.people.filter((p) => p.baby).length)}${row('Visitors looking around', (s.guests || []).reduce((a, g) => a + g.n, 0))}${row('Homes without water', all(s).filter((b) => ready(b) && book[b.type].beds && b.residents > 0 && !waterAt(s, b)).length)}${row('Idle workers', free)}${btn('jobs', icon('Hammer') + ' Job priority · J')}${btn('advisors', icon('BookOpen') + ' Advisors')}${btn('achievements', icon('Crown') + ' Achievements')}${btn('rename', icon('Crown') + ' Rename kingdom')}${row('Happiness', s.joy + '%')}${row('Health', Math.round(s.people.reduce((a, p) => a + p.hp, 0) / Math.max(n, 1)) + '%')}${row('Sick', s.people.filter((p) => p.sick).length)}${row('Awaiting burial', s.corpses?.length || 0)}${row('Tax per day', taxes ? (annualTax(s) / 12).toFixed(1) + ' gold' : 'Build throne room')}${row('Yearly upkeep', yearlyUpkeep(s) + ' gold')}<div class="line">Tax rate <div>${btn('tax:-5', '−', 'Lower taxes', 'tiny', !taxes || !s.tax)} <b>${s.tax}%</b> ${btn('tax:5', '+', 'Raise taxes', 'tiny', !taxes || s.tax >= rules.taxMax)}</div></div><p>Taxes come from each home: Hovel 1.25, Cottage 2.5 and Manor 6.25 gold per 5% a year, from 0% up to ${rules.taxMax}%. Unhappiness: 5% −3, 10% −7, 15% −12, 20% −18, 25% −30, 30% −40, 35% −50, 40% −60, 45% −70, 50% −80. At ${s.tax}% taxes cost <b>−${taxPenalty(s.tax)}</b> happiness.</p><h3>What affects happiness</h3>${(() => {
          const jw = s.joyWhy || {}
          const names = [
            ['Base mood', 'base'], ['Taxes', 'tax'], ['Services', 'services'], ['Neighborhood', 'neighborhood'],
            ['Waterfront homes (next to water or a moat)', 'waterfront'],
            ['Festivals (stacked)', 'festival'], ['Food variety', 'diet'], ['Hunger', 'hunger'], ['Unmet demands', 'demands'],
            ['Housing quality', 'housing'], ['No charcoal for heating (Cottage −8, Manor −16)', 'fuel'], ['Fine rugs', 'rugs'],
            ['Dragon news (worried −15, slain +20, driven off +10, attack −25)', 'events'],
            ['Church disapproval of witchcraft (−15 for a year after a spell)', 'witch'],
            ['Homeless', 'homeless'], ['Unemployed', 'jobless'], ['Sickness', 'sick'], ['Low health', 'health'],
          ]
          const rows = names.filter(([, k]) => jw[k]).map(([label, k]) => row(label, `<b class="${jw[k] > 0 ? 'green' : 'danger'}">${jw[k] > 0 ? '+' : ''}${jw[k]}</b>`)).join('')
          return rows || '<p>No mood modifiers yet.</p>'
        })()}<h3>What affects health</h3>${(() => {
          const hw = s.healthWhy || {}
          return (
            row('Average health', (hw.avg ?? 0) + '%') +
            row('Clean water at home', `${hw.clean ?? 0} / ${n}`) +
            row('Clinic / Hospital cover', `${hw.care ?? 0} / ${n}`) +
            row('Diet variety', `${hw.diet ?? 0} / 3`) +
            row('Sick residents', `<b class="${hw.sick ? 'danger' : 'green'}">${hw.sick ?? 0}</b>`) +
            row('Unburied dead', `<b class="${hw.corpses ? 'danger' : 'green'}">${hw.corpses ?? 0}</b>`)
          )
        })()}${s.visitors ? row('Last visitors', `${s.visitors.settled} / ${s.visitors.visitors} stayed`) + `<small>${s.visitors.reason}</small>` : ''}<p><b>Visitors</b> arrive in groups and stay only if they enjoy their visit (${rules.visitJoy}%+ happiness) with a spare bed and stored food. <b>Babies</b> are born in finished houses with two grown residents, a free bed, ${rules.birthJoy}%+ happiness and food, and grow up into workers after ${Math.round(rules.growUp / rules.day)} days. A finished house immediately adds its beds.</p><h3>Households</h3>${people(s.people)}`,
      )
    }
    case 'diplomacy': {
      const rivals = s.rivals || [],
        ships = s.rivalShips || [],
        guards = s.defenders || []
      return frame(
        'Diplomacy',
        `<p>The violet banners mark ${rivals.length} rival kingdoms, each on its own island. Discover a kingdom before you can visit, trade with it or sail against it: sail close, build an Outpost or send an Exploration Ship — or send an envoy to open talks. Gifts raise trust. At 70 trust a kingdom shares its surplus grain and sends merchant ships to your dock. At war, war ships land parties on your coast; beat them back and the rival weakens and asks for peace. Build a <b>Warship</b> beside your dock to raid a rival's gold or capture its island.</p>` +
          rivals
            .map((r, k) => {
              if (!r.seen && !r.captured)
                return `<h3>Unknown kingdom</h3><p>Its island lies across the sea. Sail close, build an Outpost or send an Exploration Ship to discover who lives there.</p>${btn(`deal:gift:${k}`, 'Send envoy · 10 gold', '', '', r.war)}`
              if (r.captured)
                return `<h3>${r.name}</h3>${row('Relations', 'Captured')}<p>Your troops took this island. It is yours to settle and build on.</p>${btn('locate:' + r.i, icon('MapPin') + ' Visit ' + r.name)}`
              const warShip = ships.some((sh) => sh.rival === k && sh.kind === 'war'),
                tradeShip = ships.some((sh) => sh.rival === k && sh.kind === 'trade'),
                guard = guards.filter((d) => d.rival === k).length,
                fleet = all(s).filter((b) => b.type === 'warship' && b.voyage?.rival === k),
                fleetText = fleet
                  .map((b) => (b.voyage.phase === 'landed' ? 'Landing party ashore' : b.voyage.phase === 'return' ? 'Sailing home' : 'Sailing to ' + r.name))
                  .join(' · ')
              return `<h3>${r.name}</h3>${row('Relations', r.war ? 'War' : r.trust >= 70 ? 'Allies' : 'Peace')}${row('Trust', Math.round(r.trust) + ' / 100')}${bar(r.trust, 100)}${row('Residents', r.pop)}${row('Buildings', r.sites.length)}${row('Coast guard', guard ? guard + ' defenders at home' : 'At their homes')}${row('Timber', r.wood)}${row('Stone', r.stone ?? 0)}${row('Gold', r.gold ?? 0)}${row('Grain', r.grain)}${fleetText ? row('Your fleet', fleetText) : ''}${warShip ? row('War ship', 'Approaching your coast') : ''}${tradeShip ? row('Trade ship', 'Sailing to your dock') : ''}<hr>${btn('locate:' + r.i, icon('MapPin') + ' Visit ' + r.name)}${r.war ? btn(`deal:peace:${k}`, peaceLabel(r)) : btn(`deal:gift:${k}`, 'Send gift · 10 gold', '', '', r.trust >= 100) + btn(`deal:trade:${k}`, 'Buy 6 wood · 5 gold', '', '', r.wood < 6) + btn(`warnwar:${k}`, 'Declare war', '', 'danger')}`
            })
            .join(''),
      )
    }
    case 'military':
      return frame(
        'Coast guard',
        `${row('Guards', s.people.filter((p) => p.guard).length)}${row('Archers', s.people.filter((p) => p.archer).length)}${row('Invaders', s.enemies.filter((e) => e.kind !== 'wolf').length)}${row('Wolves', s.enemies.filter((e) => e.kind === 'wolf').length)}${row('Defences', defended(s) ? 'Ready' : 'None yet')}${row('Ready towers', all(s).filter((b) => book[b.type].range && b.active).length)}${row('Warships', all(s).filter((b) => b.type === 'warship').length)}${row('Landed troops', s.people.filter((p) => p.landed).length)}${row('Next fleet', fleet(s))}${row('Next dragon', s.nextDragon != null ? Math.max(1, Math.ceil((s.nextDragon - s.time) / rules.year)) + ' years' : rules.danger[s.mode] ? `After ${s.mode === 'Vintar' ? 40 : 70} residents` : 'None')}${row('Yearly upkeep', yearlyUpkeep(s) + ' gold')}<p>Raiders come in <b>spring</b>, once a year at most, and only once your settlement has <b>${rules.threatAt} residents</b> (peak) with real defences — an Archer Tower, Barracks, Archer School, Ballista, Greek Fire Tower or Cannon. The first fleet lands in year 3, and every fleet gets a ${rules.raidNotice}-second warning. Staff towers and train guards at a barracks. Raiders attack homes, ogres breach defenses and looters steal gold and run for the coast. Burning buildings can be saved: villagers carry water from a nearby Well, or run to the sea if there is none. Wolves live in packs in the forests; villagers fight back and can survive, and every wolf killed by a tower, guard or archer yields meat. A Cannon fires slow, long-range bursts at ground and air; Dragon Stakes strike only flying dragons (drakes). The Witch's Hut in the woods sells spells for gold once you earn the witch's trust.</p>${s.enemies.map((e) => btn('locate:' + e.i, `${icon('Crosshair')} ${e.kind} · ${Math.ceil(e.hp)} / ${foes[e.kind].hp}`)).join('')}${btn('group:Defense', icon('Shield') + ' Build defenses')}`,
      )
    case 'log':
      return frame('Chronicle', s.log.map((l) => `<p><b>Day ${day(l)}</b> · ${l.text}</p>`).join(''))
    case 'help':
      return frame(
        'Field guide',
        `<h3>Time and progression</h3><p>One clock runs everything: <b>1 day = 60 s, 1 season = 3 days, 1 year = 12 days</b>. One game year is the unit for every yield and cost. A resident eats <b>${rules.annual} food a year</b>; a farm brings in 12–33 grain a year over the 9 growing days and lies fallow in winter; a quarry makes 60 stone a year at full crew, an iron mine 15, a woodcutter 90 wood, a charcoal maker 48 charcoal and a baker about 150 bread. Taxes pay a twelfth each day with a fractional carry; upkeep is paid at the spring turn; the year's food books close at winter's end. Migrant boats come at the spring and autumn turns (5–8 settlers); babies grow up after ${Math.round(rules.growUp / rules.day)} days; a merchant ship calls at random, about once a year, and stays for a day. Vikings sail in spring, years apart (the first in year 3), dragons fly over by day 60 at the latest and attack every 7–14 years in spring, and rival kingdoms earn and grow on the same yearly clock. <b>Buildings unlock as your village grows (peak residents):</b> the basics at once (road, tree felling, Hovel, well, farm, orchard, woodcutter, forester, quarry, charcoal); village services at 25 (Cottage, Granary, Produce store, Market stall, Tavern, Mill, Baker, Dock, Treasure Room, first tower and walls); town buildings at 50–75 (Manor, Iron Mine, Smith, Clinic, Barracks, Chapel, Church, Fire Brigade, Large Quarry and large stores); city buildings at 100–150 (Great Treasure, Great Hall, Large Tavern, Hospital, Theatre, Great Library, Cathedral, Jousting); Outpost and dragon yards at 250. The build tray shows what each building needs. <b>Research, upgrades and repairs take time:</b> an upgrade or repair needs half the building's build time from builders, and research takes 3–12 days at a staffed Great Library, one study at a time.</p><h3>Settle an island</h3><p>For a fresh start choose Menu → New kingdom. Explore the archipelago and place your Keep on clear ground near trees, dark green soil and pale stone. Press X to mark trees (an axe appears over each marked tree) and J to prioritize work.</p><p>R rotates, Shift repeats and Esc cancels. <b>Drag to build:</b> roads and 1×1 buildings (farms, walls, wells…) are painted along the drag; with X held, drag a box to mark a whole patch of trees for felling. The building menu closes as soon as you pick a building. All islands and their resources are always visible; only <b>rival kingdoms’ buildings</b> stay hidden until your Keep, buildings, Outposts, roads or an Exploration Ship have sight of them. Every world seed rolls a different 256×256 archipelago from a heightfield: four islands of similar size (each 19–31% of the land, the biggest at most 1.45 times the smallest), each thick-armed and elongated with a deep bay on a rolled side and inland lakes, separated by wide deep-water channels; open sea surrounds them all, so no island is ever cut off by the map edge. The hamlet plateau with its starter grove, stone and ore sits on your home island, in a different region of the map in every seed. Ground is level grass that shows its soil in the tile colour — green fertile, dark green very fertile — with no muddy brown barren tiles and no sandy beaches or raised hills; a warped moisture field paints very fertile patches across every island. Houses (Hovel, Cottage, Manor) must be built within 3 tiles of a road, stone road or bridge. Dark rock tiles are unusable stone: they block building and walking until you clear them with Rock Removal (30 wood, 45 gold, 10 tools). Water comes in three kinds: fresh water (rivers and lakes), salt water (pale coastal sea shallows) and deep water (dark open sea far from land, where nothing can be built). Rivers, lakes and shallows all hold fish shoals. Each island has its own tree cover, groves, clearings, 1–3 little dark rock groups scattered across the island and stone or iron outcrops. The island picker starts zoomed in on the home island, so pan to find the island you want; the three rival kingdoms each settle on one of the other three main islands you did not choose. Click a construction site to see its materials (“3 / 5 wood · 2 needed”) and progress bars. <b>Construction has no builder limit:</b> every builder carries their own load and works, so more builders finish faster. A builder does only that job: they fetch materials, build and repeat until the site is done, with no rest breaks. The full cost is taken once when you place the site and set aside for it, so builders never cost you twice. When no other store accepts a good, the Keep stores it (500 of every resource). If every store is full, builders wait with their materials instead of losing them. A site workers cannot walk to is refused with the reason; build a bridge to another island first. Villagers walk through the courtyard of your Keep and Outposts, so land on both sides of a Keep on a ridge or narrow shore stays connected. A marked tree, rock or unusable stone tile needs only its own tile: the worker chops or clears it from the nearest open ground they can walk to, even deep inside a clump. If a resident ever gets stuck, they step out to open ground on their own. Every site shows a timber frame traced around every part of the finished building — each tower, turret, merlon, hall, roof slope, spire and chimney gets its own little frame, so the site shows the exact silhouette to come — while roads, farms and orchards use a flat ground frame. Sites also show construction effects: a soft flat ring of pale cream dust puffs hugs the ground at the plot’s edge and re-puffs while builders work (roads get only a small puff at the drawing end; walls and gates get none), tiny white debris specks flick inside it, and white and pale-yellow square sparkles flicker inside the frame — more sparkles on bigger plots and as the building nears completion. Milestone buildings (Keep, Throne Room, Chamber of War and the great halls) finish with a short sparkle burst. Villagers walk straight across farms and orchards, so they never block a path and need no entrance of their own. <b>Buildings need no road nearby:</b> people can walk anywhere on their island, they simply walk much faster on Roads and Stone Roads — so lay roads for speed, not for permission.</p><h3>Tiles</h3><p><b>Soil:</b> Barren (yellow) grows farms and orchards only with irrigation and gives +1 food when irrigated; Fertile (green) gives +1 food, +2 if irrigated; Very fertile (dark green) gives +2 food, +3 if irrigated. <b>Water:</b> Fresh (rivers and lakes — a Noria must touch it and Vikings can wade across it), Salt (pale coastal shallows — maritime buildings go here) and Deep (dark open sea — no buildings at all). Every water type gives +5 happiness to homes next to it. <b>Unusable stone</b> (dark cliffs) blocks building and walking until Rock Removal clears it. Click any tile to read its description and bonus.</p><h3>Resources</h3><p><b>Wood</b> — cut trees with X (Foresters replant, Woodcutters harvest a grove). Used by almost every building and by charcoal kilns.<br><b>Stone</b> — a Quarry beside pale grey rock: 4 stone per batch (about 60 stone a year at full crew), +1 for each extra stone tile touching it (Large Quarry +2, up to +6). Walls, Keep, churches and industry.<br><b>Iron</b> — an Iron Mine beside rust-brown ore. Forged into tools by a Blacksmith.<br><b>Charcoal</b> — a Charcoal Maker burns wood (1 wood → 2 charcoal); heats homes, feeds Bakers and Blacksmiths.<br><b>Tools</b> — a Blacksmith forges iron + charcoal into tools; they speed up quarries, mines and foresters, equip soldiers and help Butchers and Fishmongers.<br><b>Food</b> — every resident eats <b>${rules.annual} food a year</b> (one meal every ${(rules.meal / rules.day).toFixed(1)} days), a random type from their home pantry. A Hovel pantry holds ${book.hovel.pantry.grain} grain or bread, a Cottage ${book.cottage.pantry.grain} grain/bread + ${book.cottage.pantry.fruit} fruit + ${book.cottage.pantry.meat} meat + ${book.cottage.pantry.fish} fish, a Manor ${book.manor.pantry.grain} of each family; upgrading a house doubles its beds, pantry and heads of household. Heads of household fetch food from the nearest store within 30 tiles whenever the pantry drops below half, so a new house fills its pantry from scratch; a house with an empty pantry goes hungry even when a store elsewhere is full. Farms yield 12–33 grain a year: 12 base, +3 on fertile soil, +6 on very fertile soil (barren soil has no soil bonus, so an irrigated barren farm gets only +3 for irrigation), +9 beside a staffed Windmill, +3 when irrigated or beside a Well, +3 for a master farmer after 3 years on the job. Orchards (2×2) yield 54–102 fruit a year: 54 base, +3 per fertile tile (+6 very fertile), +12 watered, +12 master orchardist, and never flood. Farms within 2 tiles of water can lose their growing crop in heavy rain. A Baker bakes 1 grain + 1 charcoal into 5 bread; a Swineherd turns 1 grain into 3 pigs; a Butcher turns 1 pig + 1 tool into 3 meat; a Fishmonger turns 1 fish + 1 tool into 3 fillets; a Fishing Hut boat catches about 12 fish a year per worker from a shoal within 10 tiles. Taverns eat <b>${book.tavern.annualFood} food a year</b> (${book.tavern.annualFood / 2} grain + ${book.tavern.annualFood / 2} fruit; large tavern ${book.largetavern.annualFood}). At winter's end, <b>half of any food still in the Keep or Storehouse spoils from exposure</b> — granaries (grain and bread), produce storage (fruit), fisheries, butchers, fishmongers, stockpiles, markets, taverns and home pantries keep food safe. Plan for 1.25× your yearly food need in steady state and 1.5× while growing. Households take food home automatically: the grain, bread, fruit, fish and meat counters on the HUD show the extra food left in stores, and the <b>Food</b> counter adds what people have already taken home. Click the <b>Food</b> count on the HUD, or the low-food alarm, for a report with food on hand, years of food, and last year's produced, eaten and exposure.<br><b>Gold</b> — a Treasure Room collects taxes (0–${rules.taxMax}%), a staffed Dock trades, and gifts win trust with rival kingdoms.</p><h3>Work and priorities · J</h3><p>Villagers without a job are <b>Idle</b>: housed ones rest inside their home (hidden, so large towns stay fast) and homeless ones wait by the Keep. <b>Job Priority (J)</b> is a simple field list: People, Workers (everyone except children, guards and archers), Working and Idle on top, then one row per field with <b>− / +</b>. To change one workplace, use the − / + buttons on that building’s own panel. Farms have 1 job, a Forester 3, and construction sites have <b>no limit</b>. If everyone is already working, + moves one worker out of another field. A newcomer appears in the counts as soon as they arrive. Auto-staffing fills open jobs fairly and never overrides your counts; <b>Auto-balance</b> clears manual counts. Speed 1×, 2× and 4× run the whole game — walking, harvesting, building and the seasons — 1, 2 or 4 times as fast. When food runs low you only get a warning: click it (or the Food count) to see the reason and a recommendation. Villagers head home to eat from their pantry shortly before a meal is due, so a hungry bubble only appears when the pantry is empty (keep a store within 30 tiles of the house). A Woodcutter fells trees near its hut and a Forester replants them. Click <b>Happiness</b> or <b>Health</b> to see every modifier; each 1% of tax lowers happiness by 1.</p><p>Quarries and Iron Mines must sit directly beside a deposit. Woodcutters and Foresters need a real grove: three trees within two tiles.</p><h3>Before winter</h3><p>Wheat fields and orchards rest in winter. At winter's end half of any food left in the Keep or Storehouse spoils from exposure — keep grain and bread in granaries, fruit in produce storage, meat and fish in butchers, fishmongers or stockpiles, and fill home pantries. Keep homes near wells and away from kiln smoke. A Treasure Room enables taxes.</p><h3>Growth: beds, visitors and babies</h3><p>A house only adds its beds once it is <b>finished</b> (Hovel 5, Cottage 12, Manor 25; upgrades double them). <b>Visitors</b> arrive in groups of 5–8 at the spring and autumn turns (twice a year, more when happy) and look around for ${Math.round(rules.visit / rules.day)} day; they stay only if they enjoyed the visit — at least ${rules.visitJoy}% happiness — with a spare bed and stored food. <b>Babies</b> are born in finished houses that have two grown residents, a free bed, ${rules.birthJoy}%+ happiness and food; they stay with family and grow into workers after ${Math.round(rules.growUp / rules.day)} days. Aim for spare beds, food and morale above 55% to grow quickly.</p><h3>Wells, fire and water</h3><p>A <b>Well</b> (5 wood, 5 stone) has a <b>limited range of ${book.well.radius} tiles</b>: inside it, homes get clean water (+5 morale and better health), farms survive drought and barren soil counts as fertile, and it is the first water source for fires. A housed villager whose home is outside every Well, Fountain or Large Fountain shows a blue <b>water-drop bubble</b> above their head — build a Well nearby to clear it. Fires spread and burn buildings down unless they are put out. Up to ${rules.fireCrew} villagers drop their work and carry buckets: from a Well covering the fire, or — if no well covers it — they run to the nearest shore for sea water and back. Rain slowly drowns fires (storms do not), and a staffed <b>Fire Brigade</b> puts out fires in its radius at once. Each bucket removes ${rules.bucket} fire. A <b>Noria</b> works only beside fresh water: a river or lake must touch its plot, sea water is too salty.</p><h3>Peaceful opening</h3><p>Raids, lightning fires, marsh fever and natural illness stay away until your settlement has grown to <b>${rules.threatAt} residents</b> (peak). Fleets <b>also wait until you have raised real defences</b> — an Archer Tower, Barracks, Archer School, Ballista, Greek Fire Tower or Cannon — sail in <b>spring only</b>, years apart (the first in year 3), and you always get a ${rules.raidNotice}-second warning before they land. Build a Well near homes so fires can be put out quickly.</p><h3>Town alarms & hazards</h3><p>Click the top-left alarm to get help: illness starts placing a Clinic or Hospital, unmet demands start a Tavern or Chapel, low food opens the Food supply report with reasons and advice, full stores open the Ledger, and a blocked path opens a report that says who is stuck, what they are trying to reach, why the way is closed and what to do — with a button that clears blocking walls or cancels the unreachable site for free. Build an <b>Exploration Ship</b> on any coast to reveal rival-kingdom buildings within 34 tiles.</p><h3>Fleet, raids and captures</h3><p>Build a <b>Warship</b> on shallow water beside a finished <b>Dock</b>. Each Warship carries up to 6 guards or archers: recruit them at a Barracks or Archer School, then press <b>Embark</b> on the Warship panel. Select a discovered rival kingdom and press <b>Raid</b> (1 soldier or more) or <b>Capture</b> (3 soldiers or more). The rival sends a war ship down your sea lane to intercept your fleet: when the two ships come within 3 tiles, they lock and fight until one sinks. Rival war ships get stronger as the rival town grows. On arrival your troops land, the rival coast guard rallies to defend the island (3 defenders plus more for larger towns and watchtowers), and rival watchtowers shoot at your soldiers. A raid plunders up to half the rival's gold — more from larger kingdoms — for your treasury; a capture holds the rival centre for 10 seconds once the coast guard is beaten. A captured rival island becomes yours and an Outpost rises on its centre, so you can build there. Make peace in Diplomacy to call your fleets home.</p><h3>Controls</h3><p>Drag or WASD to pan · hold Shift and drag (or right-drag) to orbit and tilt · wheel to zoom · Q / E to turn · Home to center · Space to pause · 1 / 2 / 3 for speed. Click the map to travel.</p>${btn('military', 'Coast guard')}`,
      )
    case 'person': {
      const p = s.people.find((p) => p.id === u.id)
      if (!p) return frame('Resident', 'This resident has left.')
      const blk = p.status === 'No path' ? blockedReport(s).find((r) => r.p === p) : null
      return frame(
        p.name,
        `${p.baby ? row('Age', `Child · grows up in ${Math.max(0, Math.ceil(rules.growUp - (s.time - p.born)))}s`) : ''}${row('Health', `${Math.ceil(p.hp)}%${p.sick ? ' · sick' : ''}`)}${row('Diet variety', variety(s, p) + ' / 3')}${row('Happiness', p.joy + '%')}${row('Home', book[s.buildings[p.home]?.type]?.name || 'Homeless')}${row('Water', !p.home ? '–' : waterAt(s, s.buildings[p.home]) ? 'Clean' : 'Needs a well nearby')}${row('Work', p.baby ? 'Child' : p.ship ? (p.landed ? 'Soldier ashore' : 'Aboard a warship') : p.archer ? 'Archer' : p.guard ? 'Guard' : book[s.buildings[p.job]?.type]?.name || 'Available')}${row('Activity', p.status)}${blk ? `<p class="job-alert"><b>${blk.title}.</b> ${blk.where ? blk.where + '. ' : ''}${blk.why} <b>What to do:</b> ${blk.advice}</p>` : ''}${row('Next meal', p.baby ? '–' : s.time >= p.meal ? 'Due now' : Math.ceil(p.meal - s.time) + 's')}${row('Cargo', amounts(p.cargo) || 'None')}${btn('locate:' + p.i, 'Find resident')}${enlisted(p) ? btn('dismiss:' + p.id, 'Return to civilian work') : ''}`,
      )
    }
    case 'blocked': {
      // "Blocked path" explained: who is stuck, where, why and what to do, with one button that clears the way.
      const list = blockedReport(s)
      const body = list.length
        ? list
            .map(
              (r) =>
                `<div class="blocked-item"><h3>${r.title}</h3><p><b>Where:</b> ${r.where || '—'} · ${r.p.name} stands at (${X(r.p.i)}, ${Z(r.p.i)})</p><p><b>Why:</b> ${r.why}</p><p><b>What to do:</b> ${r.advice}</p>${btn('locate:' + r.p.i, icon('MapPin') + ' Find ' + r.p.name)}</div>`,
            )
            .join('') +
          btn('unblock', icon('Hammer') + ' Clear the way for me', 'Frees stuck residents, clears nearby walls or cancels the unreachable site for free', 'primary')
        : '<p>No one is blocked right now. Villagers do not need roads: they walk anywhere on open ground, through the courtyard of your Keep and Outposts, and across farms. Only walls, buildings, cliffs, water or a missing bridge stop them. Houses are the exception: a Hovel, Cottage or Manor must stand within 3 tiles of a road, stone road or bridge.</p>'
      return frame('Blocked path — why?', body)
    }
    case 'tile': {
      const a = s.tiles[u.id]
      if (a.kind === 'grass') {
        const raw = a.soil ?? 1,
          irrigated = raw === 0 && soil(s, u.id) > 0
        const lines = [
          'Barren soil — muddy yellow ground. New maps have no barren tiles; this tile comes from an older save. A Farm or Orchard can be built here only with irrigation from a Reservoir, Noria or Well. Bonus: +3 grain if irrigated.',
          'Fertile soil — green ground. Bonus: +1 food; +2 food if irrigated.',
          'Very fertile soil — dark green ground. Bonus: +2 food; +3 food if irrigated.',
        ]
        return frame(
          soilName(s, u.id) + ' soil',
          `<p>${lines[raw]}</p>` +
            (irrigated ? '<p>This barren tile is irrigated, so crops grow here at +3 grain.</p>' : '') +
            `<p><b>Farm</b> (1 tile): 12 grain a year, +${raw * 3} from its soil, +3 if irrigated or beside a Well, +9 beside a staffed Windmill, +3 for a master farmer. <b>Orchard</b> (2×2): 54 fruit, +3 per fertile tile (+6 very fertile), +12 if watered, +12 for a master orchardist.</p>${btn('group:Food', 'Open Food')}`,
        )
      }
      if (isWater(a)) {
        const kind = a.water === WATER_FRESH ? 'Fresh water' : a.water === WATER_DEEP ? 'Deep water' : 'Salt water'
        const text =
          a.water === WATER_FRESH
            ? 'River or lake water. Fishing Huts, Docks, Piers and bridges can be built on it, and a Noria must touch fresh water to work. Vikings can wade across it.'
            : a.water === WATER_DEEP
              ? 'Open sea far from land. No buildings can be built on deep water — bridge across salt water closer to shore instead.'
              : 'Coastal sea shallows next to land. Docks, Fishing Huts, Piers, bridges and other maritime buildings can be built on it.'
        return frame(
          kind + (a.kind === 'shoal' ? ' shoal' : ''),
          (a.kind === 'shoal' ? row('Fish', `${Math.round(a.left)} / 90`) : '') +
            `<p>${text}</p><p>Fish shoals in any water within 10 tiles feed a Fishing Hut boat; overfishing depletes a shoal and it slowly recovers when left alone.</p><p>Homes next to any water — fresh, salt or deep — get +5 happiness.</p>${btn('group:Maritime', 'Open Maritime')}`,
        )
      }
      if (a.kind === 'cliff')
        return frame(
          'Unusable stone',
          `<p>Dark cliff rock. It blocks building and walking. Clear it with Rock Removal (${amounts(book.remove.cost)}) and the tile becomes grass.</p>${btn('group:Industry', 'Open Industry')}`,
        )
      const info =
        a.kind === 'tree'
          ? 'Woodcutters must be placed beside a grove: 3 trees within 2 tiles, touching the hut footprint. Foresters need the same grove to replant it. A marked tree needs only its own tile: the cutter walks to the nearest open ground, even deep inside a clump.'
          : a.kind === 'rock'
            ? 'A Quarry must touch a stone deposit (including diagonally). Large Quarries also need an adjacent deposit.'
            : 'An Iron Mine must touch an ore deposit (including diagonally). Large Iron Mines also need an adjacent deposit.'
      return frame(
        a.kind === 'rock' ? 'Stone deposit' : a.kind === 'tree' ? 'Woodland' : 'Iron deposit',
        row('Remaining', a.left) + `<p>${info}</p>` +
          (a.kind === 'tree' ? btn('cut:' + u.id, 'Fell this tree') : '') +
          btn('group:Industry', 'Open Industry'),
      )
    }
    case 'building': {
      const b = s.buildings[u.id]
      if (!b) return frame('Ruins', 'This building has been lost.')
      const d = book[b.type],
        workers = s.people.filter((p) => p.job === b.id || enlisted(p) === b.id),
        level = b.level
      const hpMax = d.hp * level
      let text =
        `<p>${describe(d)}</p>` +
        `<div class="split2"><div><label>Health</label><div class="hpbar"><i style="width:${Math.min(100, (100 * b.hp) / hpMax)}%"></i><b>${Math.ceil(b.hp)} / ${hpMax}</b></div></div>` +
        (d.fireproof
          ? '<div class="fir-proof"><label>Fire Risk</label><b>Fireproof</b></div>'
          : `<div><label>Fire Risk</label>${fireBar(fireRisk(s, b))}</div>`) +
        `</div>` +
        (b.fire ? '<p class="job-alert">On fire!</p>' : '')
      if (!ready(b)) {
        // Materials delivered / required for this site, plus the building progress bar.
        const mats = Object.entries(d.cost || {}).map(([k, n]) => {
          const left = (b.loads || []).filter((l) => l.k === k).reduce((a, l) => a + l.n, 0)
          return { k, n, got: Math.max(0, n - left), left }
        })
        const need = mats.reduce((a, r) => a + r.n, 0),
          pending = mats.reduce((a, r) => a + r.left, 0)
        text +=
          (mats.length
            ? `<h3>Materials <small>delivered / needed</small></h3>${mats
                .map(
                  (r) =>
                    `<div class="line matrow"><span>${pic(r.k)} ${r.k}</span><b>${r.got} / ${r.n}${r.left ? ` <small>(${r.left} needed)</small>` : ' <small class="green">ready</small>'}</b></div>`,
                )
                .join('')}${bar(need - pending, need || 1)}`
            : '') +
          row('Construction', `${Math.ceil(b.work)}s labor · ${Math.round((100 * ((b.fullWork || d.work) - b.work)) / (b.fullWork || d.work || 1))}%`) +
          bar((b.fullWork || d.work) - b.work, b.fullWork || d.work || 1) +
          row(b.staff ? 'Building' : 'Awaiting builder', `${b.staff} builder${b.staff === 1 ? '' : 's'} · no limit${crewTarget(b) !== Infinity ? ` <small>target ${crewTarget(b)}</small>` : ''} ${btn('crew:-:' + b.id, '−', 'Remove a builder', 'tiny', crewTarget(b) <= 0)}${btn('crew:+:' + b.id, '+', 'Add a builder (moves one from another job if everyone is working)', 'tiny', crewTarget(b) <= 0 ? false : workforce(s) <= 0)}`)
        if (!b.staff) text += '<p class="job-alert">No builder yet: open Job Priority (J) and give Construction workers, or use + above.</p>'
        for (const r of blockedReport(s).filter((r) => r.p.job === b.id))
          text += `<p class="job-alert"><b>${r.title}.</b> ${r.why} ${r.advice}</p>`
        if (workers.some((p) => p.status === 'Storage full'))
          text += '<p class="job-alert">Storage full: a builder is waiting with materials. Free space in a store, or build a Storehouse — the Keep counts as storage.</p>'
      } else {
        for (const r of blockedReport(s).filter((r) => r.p.job === b.id))
          text += `<p class="job-alert"><b>${r.title}.</b> ${r.why} ${r.advice}</p>`
        if (b.type === 'witchhut') {
          // The witch's hut: knock, answer her three requests, then buy spells with gold.
          const w = s.witch || {},
            done = w.done || 0
          text += `<h3>Witch's Hut</h3><p>${WITCH_TRUST[Math.min(3, done)]}</p>`
          if (!w.awake) text += btn('witch:knock', 'Knock on the door', 'Wake the witch and hear her first request', 'primary')
          else {
            const req = WITCH_REQUESTS[done]
            text += req
              ? `<p><b>Request ${done + 1} of ${WITCH_REQUESTS.length}:</b> give her ${req.text}.</p>${btn('witch:give', 'Give ' + req.text)}`
              : '<p>She has no more requests. All her spells are unlocked.</p>'
            text +=
              `<h3>Spells <small>cost gold · long cooldown</small></h3>` +
              WITCH_SPELLS.map((sp) => {
                const cool = (w.cool?.[sp.id] || 0) > s.time,
                  locked = done < sp.trust,
                  poor = (t.gold || 0) < sp.cost
                const why = locked
                  ? `Needs her trust: answer ${sp.trust} of her requests first.`
                  : cool
                    ? `Ready in ${Math.ceil((w.cool[sp.id] - s.time) / rules.day)} days.`
                    : `Cast for ${sp.cost} gold.`
                return `<div class="ach${locked ? '' : ' got'}"><b>${sp.name}</b><small>${sp.info}</small>${locked || cool ? `<small>${why}</small>` : btn('witch:cast:' + sp.id, `Cast · ${sp.cost} gold`, why, 'cast', poor) + (poor ? '<small class="danger">Not enough gold.</small>' : '')}</div>`
              }).join('')
            text += '<p>Using any spell while a Chapel, Church or Cathedral stands costs <b>15 happiness for a year</b>.</p>'
          }
        }
        if (d.beds) text += row('Occupied beds', `${b.residents} / ${d.beds * level}`)
        if (d.pantry) {
          const p0 = b.pantry || {},
            fam = (f) => Object.entries(p0).reduce((n, [k, v]) => n + (familyOf(k) === f ? v : 0), 0)
          text +=
            row('In Pantry', `${pantryTotal(b)} / ${pantryCap(b)}`) +
            bar(pantryTotal(b), pantryCap(b)) +
            Object.entries(d.pantry)
              .map(
                ([f, n]) =>
                  `<div class="line pantry"><span>${pic(f === 'grain' ? 'bread' : f)} ${f === 'grain' ? 'wheat / bread' : f}</span><b class="${fam(f) ? '' : 'bad'}">${fam(f)} / ${n * level}${fam(f) ? '' : ' - None available'}</b></div>`,
              )
              .join('')
        }
        if (d.annualFood)
          text += row('Food use', `${d.annualFood} a year (${d.annualFood / 2} grain + ${d.annualFood / 2} fruit) · ${b.ale > s.time ? 'supplied' : 'not supplied'}`)
        if (d.beds) {
          const h = neighborhood(s, b)
          text +=
            `<div class="facilities">${facility(h.warm, 'Has access to charcoal (+5 happiness)', 'Flame')}${facility(h.neighbor, 'Has neighbours (+3)', 'House')}${facility(h.street, 'Road access (+3)', 'Compass')}${facility(waterAt(s, b), 'Drinkable water (+5 to +10)', 'Droplets')}</div>` +
            `<p class="fac-note">${h.warm ? 'Heated with charcoal: +5. ' : `No charcoal: ${b.type === 'hovel' ? 'no penalty for a Hovel' : b.type === 'manor' ? '−16 happiness' : '−8 happiness'}. `}${h.smoke ? 'Kiln smoke nearby: −6. ' : ''}${waterfront(s, b) ? 'Waterfront: +5.' : ''}</p>`
        }
        if (d.range) text += row('Current range', reach(b) + ' tiles')
        if (d.grass) {
          const crop = Object.keys(d.out)[0]
          text +=
            row('Harvest a year', `about ${harvest(s, b)} ${crop} at full crew${masterAt(s, b) ? ' · master worker' : ''}`) +
            (b.progress > 0 ? row('Next harvest', Math.min(99, Math.round(b.progress * 100)) + '%') : '')
        }
        if (b.type === 'well') text += row('Water range', `${book.well.radius} tiles · homes, farms & firefighting`)
        if (b.type === 'keep')
          text += btn('advisors', icon('BookOpen') + ' Advisors') + btn('jobs', 'Job priority') + btn('council', 'Town council')
        if (d.upkeep && ready(b))
          text +=
            row('Upkeep', `${d.upkeep * level} gold a year`) +
            (b.unpaid ? '<p class="job-alert">Wages unpaid: this crew stopped work until a year is paid.</p>' : '')
        if (b.type === 'library' && ready(b)) text += row('Knowledge', `${b.knowledge || 1} / ${libraryCap(s, b)} (up to +${libraryCap(s, b)} happiness)`)
        if (b.type === 'greathall' && ready(b)) {
          const fc = feastCost(s)
          text +=
            b.feastUntil > s.time
              ? row('Great Feast', Math.ceil(b.feastUntil - s.time) + 's left · +20 happiness in range')
              : btn('feast', `Hold Great Feast · ${fc.grain} grain, ${fc.fruit} fruit`)
        }
        if (b.type === 'greatlibrary' && ready(b)) {
          text +=
            '<h3>Research <small>permanent, needs staffed librarians · takes 3–12 days</small></h3>' +
            (s.researching
              ? row('In progress', `${research.find((x) => x.id === s.researching.id)?.name || s.researching.id} · ${Math.max(1, Math.ceil((s.researching.until - s.time) / rules.day))} days left`)
              : '') +
            research
              .map((r) =>
                hasResearch(s, r.id)
                  ? `<div class="ach got"><b>★ ${r.name}</b><small>${r.info}</small></div>`
                  : `<div class="ach"><b>${r.name}</b><small>${r.info} · ${r.cost} gold · ${researchDays(r)} days</small>${btn('research:' + r.id, `Research · ${r.cost} gold`, '', 'tiny', !b.staff || b.paused || !!s.researching)}</div>`,
              )
              .join('')
        }
        if (b.type === 'cemetery') text += row('Burials', `${b.burials || 0} / ${book.cemetery.burialCap || 9}`)
        if (b.type === 'dock')
          text +=
            s.ship?.until > s.time
              ? row('Orders left', s.ship.orders) +
                btn('trade:sell', 'Sell 6 charcoal · gain 4 gold') +
                btn('trade:buy', 'Buy 8 stone · pay 5 gold') +
                btn('trade:grain', 'Buy 10 wheat · pay 5 gold') +
                btn('trade:fruit', 'Buy 8 apples · pay 4 gold') +
                btn('trade:fish', 'Buy 8 fish · pay 5 gold') +
                btn('trade:tools', 'Buy 4 tools · pay 8 gold') +
                (s.rugsUntil > s.time
                  ? row('Fine rugs', `${Math.ceil((s.rugsUntil - s.time) / rules.day)} days of +6 happiness`)
                  : btn('trade:rugs', 'Buy fine rugs · pay 40 gold · +6 happiness for a year'))
              : '<p>Staff the dock: a merchant calls at random, about once a year, and stays for a day.</p>'
        if (b.type === 'warship') {
          const crew = s.people.filter((p) => p.ship === b.id)
          const v = b.voyage,
            rv = v ? s.rivals?.[v.rival] : null
          text += row('Crew', `${crew.length} / ${FLEET.cap} soldiers`)
          if (v) {
            const label = v.phase === 'landed' ? `Landing party ashore at ${esc(rv?.name || 'the enemy')}` : v.phase === 'return' ? 'Sailing home' : `Sailing to ${esc(rv?.name || 'the enemy')}`
            text +=
              row('Voyage', label) +
              (v.phase === 'landed'
                ? v.kind === 'capture'
                  ? row('Capture', `${Math.round(Math.min(1, (v.hold || 0) / FLEET.captureTime) * 100)}% · hold the centre`)
                  : row('Plunder', `${v.loot || 0} / ${v.lootCap ?? FLEET.loot} gold`)
                : '') +
              '<p>Your warship fights rival war ships it meets at sea. Make peace in Diplomacy to call it home.</p>'
          } else {
            const targets = (s.rivals || []).map((r, k) => ({ r, k })).filter(({ r }) => r.seen && !r.captured)
            text +=
              (crew.length >= FLEET.cap ? '' : btn('fleet:' + b.id + ':embark', 'Embark guards & archers', `Move guards and archers from their posts aboard (up to ${FLEET.cap})`)) +
              (crew.length ? btn('fleet:' + b.id + ':disembark', 'Disembark') : '') +
              (targets.length
                ? '<h3>Expeditions <small>1 soldier to raid · 3 to capture</small></h3>' +
                  targets
                    .map(
                      ({ r, k }) =>
                        `<div class="line"><span>${esc(r.name)} · ${r.pop} residents · ${r.gold ?? 0} gold · up to ${raidLootCap(r)} gold to raid</span><b>${btn('fleet:' + b.id + ':raid:' + k, 'Raid', 'Sail to ' + r.name + ', beat its coast guard and plunder its gold', 'tiny', crew.length < 1)} ${btn('fleet:' + b.id + ':capture:' + k, 'Capture', 'Sail to ' + r.name + ', beat its coast guard and hold its centre for ' + FLEET.captureTime + ' seconds', 'tiny', crew.length < 3)}</b></div>`,
                    )
                    .join('')
                : '<p>Sail close, build an Outpost or send an Exploration Ship to discover a rival kingdom first.</p>')
          }
        }
        if (d.store)
          text +=
            row('Stored', `${count(b.stock)} / ${capacity(b)}`) + `<p>${amounts(b.stock) || 'Empty'}</p>`
        if (d.jobs)
          text +=
            row('Staff', `${b.staff} / ${crewTarget(b)} of ${crewMax(b)} ${btn('crew:-:' + b.id, '−', 'Remove a worker', 'tiny', crewTarget(b) <= 0)}${btn('crew:+:' + b.id, '+', b.staff >= crewMax(b) ? 'All job slots are filled' : 'Add a worker (moves one from another job if everyone is working)', 'tiny', b.staff >= crewMax(b) || workforce(s) <= 0)}`) +
            btn('toggle', b.paused ? 'Resume work' : 'Pause work')
        if (d.cycle)
          text +=
            row('Current batch', Math.round((100 * b.progress) / d.cycle) + '%') + bar(b.progress, d.cycle)
        if (d.adjBonus) {
          const adj = adjacentDeposits(s, b, d.source),
            bonus = depositBonus(s, b)
          text += row('Deposits touching', `${adj} ${d.source} tile${adj === 1 ? '' : 's'} · +${bonus} ${d.source === 'rock' ? 'stone' : 'iron'} per batch`)
        }
        if (['barracks', 'archery'].includes(b.type))
          text += btn(
            'recruit',
            b.type === 'archery'
              ? b.active
                ? 'Train archer · 2 gold, 1 armament'
                : 'Waiting for an instructor'
              : 'Recruit guard · 2 gold, 1 armament',
            '',
            '',
            b.type === 'archery' && !b.active,
          )
        if (b.type === 'square')
          text +=
            s.festival > s.time
              ? row('Festival', Math.ceil(s.festival - s.time) + 's left')
              : btn('festival', `Hold festival · ${rules.festival.gold} gold`)
        if (['throne', 'bigtreasure'].includes(b.type)) text += btn('council', 'Set tax rate')
        if (b.hp < d.hp * level || b.fire) text += btn('repair', 'Repair · 3 wood')
        if ((d.beds || d.store || d.range || d.out || b.type === 'wall') && level === 1)
          text += btn('upgrade', 'Upgrade ×2 · 8 wood, 5 stone')
        if (level > 1) text += '<p>Level II · double capacity, yield or damage and durability.</p>'
      }
      text += people(workers)
      if (d.beds) text += people(s.people.filter((p) => p.home === b.id))
      if (b.type !== 'keep' && b.type !== 'witchhut')
        text += btn(
          b.work ? 'remove' : 'warnremove',
          icon('Trash2') + (b.work ? ' Cancel & refund' : ' Demolish'),
          '',
          'danger',
        )
      return frame(d.name, text)
    }
  }
  return ''
}
function modal(s, u) {
  const back = btn(u.back || 'menu', 'Back')
  const name = s.kingdom || DEFAULT_KINGDOM,
    kingdom = esc(name)
  const saved = u.back === 'mainmenu' ? (() => { try { return !!localStorage.getItem(slot) } catch { return false } })() : false
  const cfg = u.newGame || { name: DEFAULT_KINGDOM, mode: 'Summon', woods: 1, seed: '' }
  switch (u.modal) {
    case 'mainmenu':
      return (
        `<div class="title-screen">` +
        `<div class="title-top"><span class="title-chip">${icon('Castle')} A living medieval kingdom</span></div>` +
        `<div class="title-center"><div class="title-crest">${crest}</div><h1 class="title-logo">Kingdoms</h1>` +
        `<div class="title-rule"><i></i><b>${icon('Crown')}</b><i></i></div>` +
        `<p class="menu-tag">Plant one banner. Raise a kingdom.</p>` +
        `<div class="menu-buttons">${btn('newgame', icon('Flag') + ' <span>New Game</span>', '', 'primary menu-main')}${btn('mainload', icon('FolderOpen') + ' <span>Load Saved Kingdom</span>', '', 'menu-btn', !saved)}${btn('mainsettings', icon('Settings') + ' <span>Settings</span>', '', 'menu-btn')}${btn('mainguide', icon('BookOpen') + ' <span>Field Guide</span>', '', 'menu-btn')}</div></div>` +
        `<div class="title-foot"><span>Procedural islands</span><i></i><span>Rivers, lakes &amp; shoals</span><i></i><span>Build a living realm</span></div>` +
        `</div>`
      )
    case 'menu':
      return `<div class="menutitle">${crest}<h1>${kingdom}</h1><small>${s.mode} · Day ${day(s)} · Seed ${s.initialSeed}</small></div>${s.lost ? `<p>${s.lost}</p>` : btn('resume', icon('Play') + ' Resume', '', 'primary') + btn('save', icon('Save') + ' Save kingdom')}${btn('rename', icon('Crown') + ' Rename kingdom')}${btn('load', icon('FolderOpen') + ' Load saved kingdom')}${btn('new', icon('Flag') + ' New kingdom')}${btn('settings', icon('Settings') + ' Settings')}${btn('guide', icon('BookOpen') + ' Field guide')}`
    case 'new':
      return `<div class="newgame-head"><h2>New Game</h2><p>Name your kingdom and choose how dangerous the coast will be.</p></div><label>Kingdom name<span class="namerow"><input id="kingdom" type="text" maxlength="24" value="${esc(cfg.name)}" placeholder="${DEFAULT_KINGDOM}"><button type="button" data-act="newrandom" title="Roll another random name">${icon('RotateCw')} Random name</button></span></label><p class="tiny-help">Edit the name (up to 24 letters), roll another, or leave it blank for a random name.</p><label>Difficulty<select id="mode"><option ${cfg.mode === 'Paxlon' ? 'selected' : ''}>Paxlon</option><option ${cfg.mode === 'Summon' ? 'selected' : ''}>Summon</option><option ${cfg.mode === 'Vintar' ? 'selected' : ''}>Vintar</option></select></label><p class="tiny-help">Paxlon has no scheduled raids. Summon is the standard experience. Vintar brings larger fleets sooner.</p><label>Land character<select id="woods"><option value="1" ${cfg.woods == 1 ? 'selected' : ''}>Mixed groves</option><option value="1.55" ${cfg.woods == 1.55 ? 'selected' : ''}>Dense forest</option><option value="0.6" ${cfg.woods == 0.6 ? 'selected' : ''}>Open country</option></select></label><label>World seed <small>(optional — leave blank for a random map)</small><input id="worldseed" type="number" min="1" max="999999" value="${cfg.seed || ''}" placeholder="Random"></label><p class="newgame-note">You begin with <b>five settlers</b>, an unfinished <b>Keep</b>, and landing supplies. You must build hovels, roads, farms and everything else yourself.</p>${btn('startworld', icon('Compass') + ' Explore the islands →', '', 'primary')}${back}`
    case 'rename':
      return `<div class="newgame-head"><h2>Rename kingdom</h2><p>Edit the name of your kingdom. It can be up to 24 letters and appears on your banner, in the menu and in messages.</p></div><label>Kingdom name<input id="rename-name" type="text" maxlength="24" value="${esc(name)}" placeholder="${DEFAULT_KINGDOM}"></label><p class="tiny-help">Type a new name, roll a random one, or save it as it is. Leave it blank to use a random name.</p>${btn('namesave', icon('Save') + ' Save name', '', 'primary')}${btn('namerandom', icon('RotateCw') + ' Random name')}${u.back === 'menu' ? back : btn('cancel', 'Cancel')}`
    case 'settings':
      return `<h2>Settings</h2>${btn('sound', 'Sound effects · ' + (u.sound ? 'On' : 'Off'))}${btn('cycle', 'Day & night · ' + (u.cycle ? 'On' : 'Off'))}${btn('shadows', 'Shadows · ' + (u.shadows ? 'On' : 'Off'))}${back}`
    case 'remove':
      return `<h2>Demolish?</h2><p>Stored goods and building materials will be lost. Workers will be reassigned.</p>${btn('remove', 'Demolish', '', 'danger') + btn('cancel', 'Keep building')}`
    case 'war': {
      const who = u.warWho || 0,
        r = s.rivals?.[who]
      return `<h2>Declare war?</h2><p>${r?.name || 'Greyhaven'} will send troops until a peace treaty is signed.</p>${btn('deal:war:' + who, 'Declare war', '', 'danger') + btn('cancel', 'Cancel')}`
    }
    case 'load':
      return `<h2>Load save?</h2><p>This replaces unsaved progress in the current settlement.</p>${btn('restore', 'Load kingdom', '', 'primary') + back}`
    case 'overwrite':
      return `<h2>Replace save?</h2><p>This browser stores one kingdom at a time.</p>${btn('write', 'Replace save', '', 'primary') + back}`
    default:
      return ''
  }
}
function fleet(s) {
  // Raids wait for a large settlement with standing defences, then always warn before landing.
  if (!isFinite(fleetPeriod(s.mode))) return 'None'
  if ((s.peak || 0) < rules.threatAt) return `After ${rules.threatAt} residents`
  if (!defended(s) && s.defenceAt == null) return 'Raise a Tower or Barracks first'
  if (s.nextRaid != null) return Math.max(0, Math.ceil(s.nextRaid - s.time)) + 's'
  return 'Scouts are watching'
}
const cost = (d) =>
  Object.entries(d.cost)
    .map(([k, n]) => pic(k) + n)
    .join(' ')
const replace = (id, html) => {
  const el = $(id)
  if (el._old !== html) {
    el._old = html
    el.innerHTML = html
  }
}
// Rendered building thumbnails come from main.js (off-screen render of each procedural model).
let thumbnailer = null,
  hoverType = ''
export function setThumbnailer(fn) {
  thumbnailer = fn
}
const thumb = (type) => {
  try {
    return thumbnailer ? thumbnailer(type) : ''
  } catch {
    return ''
  }
}
function trayInfo(d) {
  const prod = d.grass
      ? `${d.type === 'farm' ? 'Grain' : 'Fruit'}: ${d.type === 'farm' ? '12–33' : '54–102'} a year`
      : d.out
        ? Object.entries(d.out).map(([k, n]) => `${pic(k)} ${n} ${k}`).join(' · ') + (d.cycle > 1 ? ` / ${d.cycle}s` : '')
        : '',
    need = d.input ? Object.entries(d.input).map(([k, n]) => `${pic(k)} ${n} ${k}`).join(' · ') : ''
  const rows = [
    ['Workers', d.jobs || 0],
    d.beds && ['Beds', d.beds],
    d.store && ['Storage', d.store],
    prod && ['Produces', prod],
    d.pantry && ['Pantry', Object.entries(d.pantry).map(([k, n]) => `${n} ${k === 'grain' ? 'grain/bread' : k}`).join(' · ')],
    d.annualFood && ['Eats', `${d.annualFood} food / year`],
    need && ['Needs', need],
    d.joy && ['Morale', `+${d.joy} within ${d.radius} tiles`],
    d.requires && ['Requires', book[d.requires]?.name || d.requires],
  ].filter(Boolean)
  return `<div class="ti-head"><b>${d.name}</b><em>${d.w}×${d.d}</em></div><p class="ti-desc">${d.info || describe(d)}</p><div class="ti-rows">${rows.map(([k, v]) => `<span><i>${k}</i><b>${v}</b></span>`).join('')}</div><div class="ti-cost"><i>Cost</i><b>${cost(d) || 'Free'}</b></div>`
}
function refreshTrayInfo() {
  const el = $('trayinfo')
  if (!el) return
  const d = hoverType && $('tray').childElementCount ? book[hoverType] : null
  const html = d ? trayInfo(d) : ''
  if (el._old !== html) {
    el._old = html
    el.innerHTML = html
  }
}
export function setup() {
  $('ui').innerHTML =
    `<div id="status" class="plate"><div id="title"></div><div id="goods"></div></div><div id="nav" class="plate">${ib('help', 'CircleHelp', 'Field guide') + ib('log', 'Bell', 'Chronicle') + ib('menu', 'Menu', 'Game menu')}</div><div id="goal"></div><div id="clock" class="plate"></div><div id="dock" class="plate"></div><section id="side" class="plate"></section><section id="tray" class="plate"></section><aside id="map"><button id="mapbtn" aria-label="Explore map"><canvas width="192" height="192" id="mini"></canvas></button><span id="north">N</span>${ib('home', 'Castle', 'Return to your Keep', 'home')}</aside><div id="markers"></div><div id="dragbox" aria-hidden="true"><span></span></div><div id="trayinfo"></div><div id="hint"></div><div id="toast" role="status"></div><div id="veil"><section id="modal" role="dialog" class="plate"></section></div><div id="landing" aria-hidden="true"><div class="cloud c1"></div><div class="cloud c2"></div><div class="cloud c3"></div><div class="cloud c4"></div><div class="landing-copy"><small>LANDFALL</small><b id="landing-name">Aldermere</b><span>Five settlers · one banner · an unfinished Keep</span></div></div><div id="placeui"><div class="place-title plate"><span class="place-crest">${crest}</span><span><strong id="place-name">Aldermere</strong><small>An Unpopulated Land</small></span></div><div class="place-banner">Build your Keep near fertile land, trees, and stone.</div><div class="place-controls">${btn('backsetup', 'Back to setup')}</div><div class="place-foot"><div id="placehint" class="place-hint plate"></div><div class="place-keys"><span><b>LMB</b> Place Keep</span><span><b>R</b> Rotate</span><span><b>Drag / WASD</b> Move</span><span><b>Wheel</b> Zoom</span><span><b>Esc</b> Back</span></div></div></div>`
  // Hovering a building card shows the detail popover above the tray, like the original build menu.
  const root = $('ui')
  root.addEventListener('pointerover', (e) => {
    const card = e.target.closest?.('.card[data-act^="build:"]')
    if (!card) return
    hoverType = card.dataset.act.slice(6)
    refreshTrayInfo()
  })
  root.addEventListener('pointerout', (e) => {
    const card = e.target.closest?.('.card[data-act^="build:"]')
    if (!card || card.contains(e.relatedTarget)) return
    hoverType = ''
    refreshTrayInfo()
  })
}
export function renderUI(s, u, v) {
  const t = stock(s),
    pf = pantryFood(s),
    n = s.people.length,
    season = ['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor(s.time / rules.season) % 4],
    year = Math.floor(s.time / (rules.season * 4)) + 1
  const kingdom = esc(s.kingdom || DEFAULT_KINGDOM)
  document.title = `${s.kingdom || DEFAULT_KINGDOM} · Kingdoms`
  const bedsN = beds(s),
    free = s.people.filter((p) => !p.job && !enlisted(p) && !p.baby).length,
    health = n ? Math.round(s.people.reduce((a, p) => a + p.hp, 0) / n) : 0,
    built = all(s).filter((b) => !['cut', 'remove'].includes(b.type)),
    integrity = Math.round(
      (100 * built.reduce((a, b) => a + Math.min(b.hp, book[b.type].hp * b.level), 0)) /
        Math.max(1, built.reduce((a, b) => a + book[b.type].hp * b.level, 0)),
    ),
    taxes = hasTreasury(s),
    goal = objective(s),
    raids = rules.danger[s.mode] && (s.peak || 0) >= rules.threatAt,
    invaders = s.enemies.filter((e) => e.kind !== 'wolf').length,
    warn = invaders || (raids && parseInt(fleet(s)) <= 45),
    issue = townIssue(s),
    goldCap = built.reduce((n, b) => n + (ready(b) && (!book[b.type].accepts || book[b.type].accepts.includes('gold')) ? capacity(b) : 0), 0)
  replace(
    'title',
    btn(
      'council',
      `${crest}<span><strong>${kingdom}</strong><small>${s.founding ? 'Landfall' : tier(Math.max(n, s.peak || 0))} · Year ${year}</small></span>`,
      'Town council',
    ),
  )
  replace(
    'goods',
    `<div class="kc-top">
      <div class="kc-people">
        <div class="kc-total">${icon('Users')}<b>${n}</b></div>
        <div class="kc-row"><span>Idle</span><b>${free}</b></div>
        <div class="kc-row"><span>Beds</span><b>${bedsN}</b></div>
      </div>
      <button class="kc-jobs" data-act="jobs" title="Open Job Priority">Job Priority</button>
      <div class="kc-vitals">
        ${btn('council', `${icon('Smile')}<b class="${s.joy >= 50 ? 'good' : 'bad'}">${s.joy}</b>`, 'Happiness — click for the town council', 'kc-vital')}
        ${btn('council', `${icon('Plus')}<b class="${health >= 60 ? 'good' : 'bad'}">${health}</b>`, 'Health — diet, clinics and hospitals', 'kc-vital')}
        ${btn('council', `${icon('Hammer')}<b class="${integrity >= 80 ? 'good' : 'bad'}">${integrity}</b>`, 'Building integrity — masons repair damage', 'kc-vital')}
      </div>
      <div class="kc-tax">
        <small>Tax Rate</small>
        <div>${btn('tax:-5', '◀', 'Lower taxes', 'kc-arrow', !taxes || !s.tax)}<b>${s.tax}%</b>${btn('tax:5', '▶', taxes ? 'Raise taxes' : 'Build a Treasure Room first', 'kc-arrow', !taxes || s.tax >= rules.taxMax)}</div>
      </div>
    </div>
    <div class="kc-res kc-res-main">
      ${metric('wood', t.wood, 'Wood')}
      ${metric('stone', t.stone, 'Stone')}
      ${metric('coal', t.coal, 'Charcoal')}
      ${metric('meals', meals(t) + pantryMeals(s), `Food: ${meals(t)} extra in stores + ${pantryMeals(s)} already taken home to pantries — click for the Food supply report`, 'food')}
      ${metric('iron', t.iron, 'Iron')}
      ${metric('tools', t.tools, 'Tools')}
      ${metric('armaments', t.armaments, 'Armaments: forged by a Blacksmith from iron and charcoal; used to train guards and archers')}
      ${metric('gold', t.gold, `Gold ${t.gold} of ${goldCap} storage — click for stores`)}
    </div>
    <div class="kc-res kc-res-food">
      ${metric('grain', t.grain, `Extra grain in stores (people already took ${pf.grain} home to pantries) — click for stores`)}
      ${metric('bread', t.bread, `Extra bread in stores (people already took ${pf.bread} home to pantries) — click for stores`)}
      ${metric('fruit', t.fruit, `Extra fruit in stores (people already took ${pf.fruit} home to pantries) — click for stores`)}
      ${metric('fish', (t.fish || 0) + (t.fillets || 0), `Extra fish and fillets in stores (people already took ${pf.fish + pf.fillets} home to pantries) — click for stores`)}
      ${metric('meat', t.meat, `Extra meat in stores (people already took ${pf.meat} home to pantries) — click for stores`)}
      ${warn || issue ? `<button class="kc-alert" data-act="${invaders ? 'military' : 'fixtown'}" title="${invaders ? 'Invaders!' : issue} — click to fix" aria-label="${invaders ? 'Invaders!' : issue}">!</button>` : ''}
    </div>`,
  )
  const quest =
    u.hideGoal || u.panel || !goal
      ? ''
      : `<div class="plate quest">${ib('hideGoal', 'X', 'Hide objective', 'hide')}${icon('Flag')}<div><small>Town objective</small><b>${goal[1]}</b>${bar(goal[3], 1)}<span>${goal[2]}</span></div></div>`
  replace(
    'goal',
    warn
      ? btn(
          'military',
          icon('Swords') + (invaders ? `${invaders} invaders!` : `Fleet in ${fleet(s)}`),
          '',
          'plate alarm',
        )
      : issue
        ? (() => {
            // A blocked path says right away who is stuck and what they cannot reach; clicking opens the full report.
            const blocked = issue === 'Blocked path' ? blockedReport(s) : []
            const text = blocked.length
              ? `Blocked path — ${blocked[0].p.name} can't reach ${blocked[0].target}${blocked.length > 1 ? ` (+${blocked.length - 1} more)` : ''}`
              : issue
            const tip = blocked.length ? `${blocked[0].title}: ${blocked[0].why} Click for the full reason and a fix.` : 'Click to fix: ' + issue
            return btn('fixtown', icon('CircleAlert') + text, tip, 'plate alarm')
          })()
        : quest,
  )
  replace(
    'clock',
    `<div class="date">${icon(['Rain', 'Storm'].includes(s.weather) ? 'CloudRain' : s.time % 60 > 43 ? 'Moon' : 'Sun')}<div>${season}, Day ${day(s)}<small>${u.speed && !u.modal ? s.weather : 'Paused'} · ${s.mode}</small></div></div><div class="speeds">${ib('speed:0', 'Pause', 'Pause', 'speed ' + (!u.speed ? 'on' : ''))}${[1, 2, 4].map((a, i) => btn('speed:' + a, icon(i === 0 ? 'Play' : 'FastForward') + (i === 2 ? '<small>4</small>' : ''), a + '× speed', 'speed ' + (a === u.speed ? 'on' : ''))).join('')}</div>`,
  )
  replace(
    'dock',
    s.founding
      ? `<div class="founding-guide"><b>Five settlers · ${rules.founding.wood} wood · ${rules.founding.bread} bread</b><small>Look for trees, dark green soil and pale stone.</small></div>`
      : groups
          .map((g) =>
            btn('group:' + g, `${pic(g)}<span>${g}</span>`, g, 'category ' + (u.group === g ? 'chosen' : '')),
          )
          .join('') +
          `<div class="divider"></div><div class="acts">${ib('ledger', 'ScrollText', 'Stores and trade')}${ib('military', 'Swords', 'Coast guard')}${ib('diplomacy', 'Handshake', 'Diplomacy')}</div>`,
  )
  // The tray hides as soon as a building is picked so it never blocks the world while placing.
  if (hoverType && (!u.group || u.type || book[hoverType]?.group !== u.group)) hoverType = ''
  const choices = Object.values(book).filter((d) => d.group === u.group && d.type !== 'keep' && !d.hidden)
  const tray =
    u.group && !u.type && !s.founding
      ? `<div class="head"><h2>${u.group}</h2>${ib('close', 'X', 'Close')}</div><div class="cards">${choices.map((d) => {
          const missing = d.requires && !hasBuilding(s, d.requires)
          const locked = s.peak < d.unlock || missing
          const src = thumb(d.type)
          return btn(
            'build:' + d.type,
            `<span class="bthumb">${src ? `<img src="${src}" alt="" draggable="false">` : pic(u.group)}</span><b>${d.name}</b><span class="bcost">${cost(d) || 'Free'}</span><small>${s.peak < d.unlock ? 'At ' + d.unlock + ' residents' : missing ? 'Needs ' + book[d.requires].name : d.w + '×' + d.d + ' · ' + d.jobs + ' staff'}</small>`,
            describe(d),
            'card' + (u.type === d.type ? ' chosen' : ''),
            locked,
          )
        }).join('')}</div>`
      : ''
  replace('tray', tray)
  document.documentElement.style.setProperty('--trayh', $('tray').offsetHeight + 'px')
  refreshTrayInfo()
  replace('side', panel(s, u, t))
  const d = book[u.type]
  replace(
    'hint',
    d
      ? `<div class="plate buildhint"><div><b>${d.name} · ${size(d, u.rot).join('×')}</b><small>${amounts(d.cost) || 'Free'} · ${d.work}s ${u.detail || ''}</small></div>${ib('rotate', 'RotateCw', 'Rotate (R)')}${s.founding ? '' : ib('close', 'X', 'Cancel (Esc)')}<p class="${u.reason ? 'bad' : ''}">${u.reason || (s.founding ? 'Click to found your kingdom' : u.type === 'cut' ? 'Click trees to mark · Esc to finish' : 'Click to place · R rotate · Shift repeat')}</p></div>`
      : '',
  )
  if (u.choosing) {
    const pn = $('place-name'),
      want = s.kingdom || DEFAULT_KINGDOM
    if (pn && pn.textContent !== want) pn.textContent = want
    replace('placehint', `<span class="${u.reason ? 'bad' : ''}">${u.reason || 'Click an open patch of land to build your Keep here.'}</span>`)
  }
  const modalEl = $('modal')
  modalEl.className = 'plate' + (u.modal === 'mainmenu' ? ' mainmenu' : '')
  $('veil').hidden = !u.modal
  $('veil').classList.toggle('title', u.modal === 'mainmenu')
  // Keep live form fields from being rebuilt by the HUD ticker while the player is typing.
  const keepModal = (u.modal === 'new' && $('kingdom')) || (u.modal === 'rename' && $('rename-name'))
  if (!keepModal) replace('modal', modal(s, u))
  drawMap(s, v)
}
export function renderMarkers(s, v, alpha = 0) {
  const el = $('markers')
  if (!el) return
  if (!s || s.founding) {
    if (el._keys !== '') { el._keys = ''; el.innerHTML = ''; el._nodes = [] }
    return
  }
  const alerts = []
  for (const p of s.people) {
    const needsHome = !p.home
    const thirsty = !needsHome && !waterAt(s, s.buildings[p.home])
    const hungry = !needsHome && !thirsty && (p.status === 'Hungry' || s.time > p.meal + 6)
    if (!needsHome && !thirsty && !hungry) continue
    // Follow the same interpolated position the villager model is drawn at, so the marker tracks them between tiles.
    const i = p.i, j = p.path?.[0] ?? i, f = Math.min(1, (p.step || 0) + (i !== j ? alpha * 1.8 : 0))
    const wx = X(i) * (1 - f) + X(j) * f, wz = Z(i) * (1 - f) + Z(j) * f
    const [x, y] = v.project(wx, (s.tiles[i]?.h || 0.32) + 1.06, wz)
    if (x < -30 || y < -30 || x > innerWidth + 30 || y > innerHeight + 30) continue
    const kind = needsHome ? 'home' : thirsty ? 'water' : 'food'
    alerts.push({ id: p.id, kind, x, y, label: needsHome ? 'Needs a home' : thirsty ? 'Needs water' : 'Hungry' })
  }
  // Rebuild the icon nodes only when the set of alerts changes; every frame just moves them.
  const keys = alerts.map((a) => a.id + a.kind).join(',')
  if (el._keys !== keys) {
    el._keys = keys
    el.innerHTML = alerts
      .map((a) => `<div class="person-alert ${a.kind}" title="${a.label}" aria-label="${a.label}">${icon(a.kind === 'home' ? 'House' : a.kind === 'water' ? 'Droplets' : 'Utensils')}</div>`)
      .join('')
    el._nodes = [...el.children]
  }
  const nodes = el._nodes || []
  alerts.forEach((a, n) => {
    const d = nodes[n]
    if (!d) return
    d.style.left = `${a.x.toFixed(1)}px`
    d.style.top = `${a.y.toFixed(1)}px`
  })
}
function drawMap(s, v) {
  const ctx = $('mini').getContext('2d'),
    k = 192 / N,
    vis = revealMap(s)
  ctx.fillStyle = '#318899'
  ctx.fillRect(0, 0, 192, 192)
  s.tiles.forEach((t, i) => {
    const px = X(i) * k,
      pz = Z(i) * k
    if (!t.h && !t.b) {
      // Water by class: pale shoals, light blue salt water, mid blue fresh water, dark blue deep sea.
      ctx.fillStyle = t.kind === 'shoal' ? '#8ad6d6' : t.water === WATER_DEEP ? '#27708c' : t.water === WATER_FRESH ? '#3d9fc0' : '#3f9fb4'
      ctx.fillRect(px, pz, Math.ceil(k), Math.ceil(k))
      return
    }
    // Enemy land is drawn as ordinary ground until your settlement has sight of it.
    const hiddenRival = t.kind === 'rival' && !vis[i]
    ctx.fillStyle = t.b
      ? '#f4d299'
      : { tree: '#326944', grass: '#84ab59', cliff: '#5c6874', rival: hiddenRival ? '#84ab59' : '#bc6aad', shoal: '#8ad6d6' }[t.kind] || '#d6c4a1'
    ctx.fillRect(px, pz, Math.ceil(k), Math.ceil(k))
  })
  for (const e of s.enemies) {
    ctx.fillStyle = e.kind === 'wolf' ? '#8a5a2b' : '#f03425'
    ctx.fillRect(X(e.i) * k - 2, Z(e.i) * k - 2, 7, 7)
  }
  // Rival ships: violet dots for war ships, gold dots for trade ships.
  for (const sh of s.rivalShips || []) {
    const i = sh.path?.[Math.max(0, Math.min(sh.path.length - 1, Math.round(sh.t || 0)))]
    if (i == null) continue
    ctx.fillStyle = sh.kind === 'war' ? '#c04be0' : '#f0c14b'
    ctx.fillRect(X(i) * k - 1.5, Z(i) * k - 1.5, 6, 6)
  }
  // Your fleet (blue), landed soldiers (green) and rival defenders (dark violet).
  for (const b of all(s)) {
    if (b.type !== 'warship' || !b.voyage) continue
    const p = b.voyage.path || [],
      i = p[Math.max(0, Math.min(p.length - 1, Math.round(b.voyage.t || 0)))]
    if (i == null) continue
    ctx.fillStyle = '#39a9ff'
    ctx.fillRect(X(i) * k - 2, Z(i) * k - 2, 7, 7)
  }
  for (const p of s.people) if (p.landed) {
    ctx.fillStyle = '#1f7a3a'
    ctx.fillRect(X(p.i) * k - 1.5, Z(p.i) * k - 1.5, 6, 6)
  }
  for (const d of s.defenders || []) {
    ctx.fillStyle = '#5b2d8e'
    ctx.fillRect(X(d.i) * k - 1.5, Z(d.i) * k - 1.5, 6, 6)
  }
  ctx.save()
  ctx.translate(v.focus.x * k + k / 2, v.focus.z * k + k / 2)
  ctx.rotate(-v.angle)
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 2.5
  const w = v.cam.right * k,
    h = v.cam.top * k * 1.33
  ctx.strokeRect(-w, -h, w * 2, h * 2)
  ctx.restore()
}
