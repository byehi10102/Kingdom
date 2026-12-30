// Kingdoms gameplay balance. Costs, footprints and effects follow the supplied K&C building research
// where practical; simulation timings, worker counts and unpublished values are Kingdoms approximations.
export const rules = {
  tick: 0.25,
  day: 60,
  season: 180,
  year: 720, // four seasons: 12 days. Food is counted per year, as in Kingdoms and Castles.
  meal: 720, // one meal a year: each resident eats 1 food per year, from the home pantry
  arrival: 18,
  visit: 14,
  visitJoy: 48,
  birth: 45,
  birthJoy: 55,
  growUp: 240,
  raid: 360,
  gearBonus: 1.5,
  repair: 3,
  recruit: { gold: 8, tools: 1 },
  upgrade: { wood: 8, stone: 5 },
  gift: 10,
  trade: { wood: 6, gold: 5 },
  danger: { Paxlon: 0, Summon: 0.7, Vintar: 1.7 },
  founding: { wood: 15, bread: 35 },
  load: 8,
  festival: { gold: 50, joy: 15, arrivals: 10 },
  exposure: 0.5, // share of food left in general stores (Keep, Storehouse) that spoils at winter's end
  masterAt: 2160, // three years at the same crop job makes a master farmer or orchardist
  fetchRadius: 30, // heads of household fetch food only from stores within 30 tiles of their home
  flood: 0.25, // heavy rain can wash out the crop of a farm within 2 tiles of water
  taxMax: 40,
  shoalRegen: 0.6,
  threatAt: 100,
  raidGrace: 120,
  raidNotice: 45,
  bucket: 10,
  fireCrew: 4,
  keepWork: 24,
}
export const food = ['bread', 'meat', 'fillets', 'fish', 'fruit', 'grain']
// Four pantry families: grain (grain + bread), fruit, meat, fish (fish + fillets). Any food feeds a resident;
// a varied diet (staples, fruit, protein) keeps them healthy. Taverns need both grain and fruit.
export const families = ['grain', 'fruit', 'meat', 'fish']
export const familyOf = (k) => (k === 'fruit' ? 'fruit' : k === 'meat' ? 'meat' : k === 'fish' || k === 'fillets' ? 'fish' : 'grain')
export const foes = {
  raider: { hp: 34, speed: 1.05, hit: 6, period: 1.6 },
  ogre: { hp: 145, speed: 0.63, hit: 24, period: 2.5 },
  drake: { hp: 104, speed: 1.4, hit: 10, period: 2.8 },
}
export const goods = ['wood', 'stone', ...food, 'pigs', 'coal', 'iron', 'tools', 'gold']
export const groups = ['Village', 'Food', 'Industry', 'Civic', 'Defense', 'Castle', 'Town', 'Advanced', 'Maritime', 'Dragon', 'Parks']
export const modeName = (mode) => ({ Calm: 'Paxlon', Frontier: 'Summon', Siege: 'Vintar' })[mode] ?? mode
export const fleetPeriod = (mode) =>
  rules.danger[mode] ? Math.floor(rules.raid / Math.max(1, rules.danger[mode])) : Infinity
export const book = {}
function add(type, name, group, size, wood, stone, work, extra = {}) {
  const cost = {}
  if (wood) cost.wood = wood
  if (stone) cost.stone = stone
  if (extra.gold) cost.gold = extra.gold
  book[type] = {
    type, name, group: groups[group], w: Math.floor(size / 10), d: size % 10, cost, work,
    hp: 60 + stone * 4, jobs: 0, unlock: 0, ...extra,
  }
}
// Catalog entries added from the K&C research. Cost is a full resource dictionary.
function more(type, name, group, size, cost, work, extra = {}) {
  const base = extra.hp ?? Math.max(55, 60 + (cost.stone || 0) * 3 + (cost.wood || 0))
  book[type] = {
    type, name, group, w: Math.floor(size / 10), d: size % 10, cost: { ...cost }, work,
    hp: base, jobs: 0, unlock: 0, ...extra,
  }
}

/* ── Castle and capital ─────────────────────────────────────────── */
add('keep', 'Keep', 0, 33, 0, 0, rules.keepWork || 24, {
  beds: 0, store: 500, hp: 480, pass: true,
  info: 'Home, court and general store (500 of every resource). Villagers walk through its courtyard, so land on both sides of the Keep is one connected area. Gains towers as castle buildings are added.',
})
add('road', 'Road', 0, 11, 1, 0, 1, { pass: true, info: 'Peasants walk much faster on roads. Buildings do not need a road nearby.' })
more('stoneroad', 'Stone Road', 'Town', 11, { stone: 5, gold: 5 }, 2, { pass: true, fastRoad: true, info: 'Paved road. Peasants travel 50% faster than on a dirt road.' })
more('bridge', 'Bridge', 'Maritime', 11, { wood: 2 }, 2, { pass: true, info: 'Cross shallows on foot. Joins roads, bridges and piers.' })

/* ── Housing ─────────────────────────────────────────────────────── */
add('hovel', 'Hovel', 0, 11, 5, 0, 5, { beds: 5, households: 1, pantry: { grain: 6 }, info: 'Houses 5 peasants. Small pantry: 6 grain or bread. One head of household fetches food home.' })
add('cottage', 'Cottage', 0, 12, 20, 10, 10, { beds: 12, households: 2, pantry: { grain: 15, fruit: 12, meat: 12, fish: 12 }, info: 'Houses 12 peasants. Pantry: 15 grain/bread, 12 fruit, 12 meat and 12 fish. Two heads of household fetch food home.' })
add('manor', 'Manor', 0, 22, 50, 35, 16, { beds: 25, households: 4, pantry: { grain: 20, fruit: 20, meat: 20, fish: 20 }, gold: 25, info: 'Houses 25 peasants. Pantry: 20 of each food family. Four heads of household fetch food home. Demands charcoal.' })

/* ── Castle blocks, gates and military ──────────────────────────── */
more('woodwall', 'Wood Castle Block', 'Castle', 11, { wood: 7 }, 3, { hp: 110, info: 'Cheap stackable wall block. Flammable and weaker than stone.' })
more('woodgate', 'Wood Gate', 'Castle', 11, { wood: 25 }, 4, { hp: 120, pass: true, info: 'Peasants pass; invaders do not. Cannot be reinforced.' })
more('wall', 'Stone Castle Block', 'Castle', 11, { wood: 3, stone: 12 }, 4, { hp: 200, fireproof: true, info: 'Stackable stone wall. Supports emplacements and resists fire.' })
more('gate', 'Stone Gate', 'Castle', 13, { wood: 15, stone: 40 }, 6, { hp: 220, pass: true, fireproof: true, info: 'Stone wall gate: residents pass, enemies are stopped.' })
more('stairs', 'Castle Stairs', 'Castle', 11, { wood: 3, stone: 12 }, 4, { hp: 160, pass: true, info: 'Lets military units reach the wall walk. Keep them inside the walls.' })
add('tower', 'Archer Tower', 4, 11, 25, 5, 9, { jobs: 1, range: 5, damage: 10, reload: 1.3, gold: 20, requires: 'throne', info: 'Rapid arrows. Range rises with tower upgrades.' })
add('ballista', 'Ballista Tower', 4, 11, 35, 5, 14, { jobs: 1, range: 8, damage: 30, reload: 4, splash: 1.8, iron: 0, gold: 25, requires: 'chamber', info: 'Slow, long-range bolts. Strong against ogres, dragons and groups.' })
more('greekfire', 'Greek Fire Tower', 'Castle', 11, { wood: 25, stone: 5, gold: 125, iron: 25 }, 8, { jobs: 1, range: 5, damage: 78, reload: 6, splash: 2.1, fuel: 'coal', noAir: true, requires: 'chamber', hp: 180, info: 'Short-range fire blast. Burns groups, cannot target dragons, uses charcoal.' })
add('barracks', 'Barracks', 4, 23, 35, 100, 16, { jobs: 0, gold: 50, hp: 300, requires: 'chamber', info: 'Trains melee guards. Each recruit uses one free resident, 8 gold and 1 tool.' })
more('archery', 'Archer School', 'Castle', 23, { wood: 125, stone: 40, gold: 125 }, 16, { jobs: 2, requires: 'chamber', hp: 280, info: 'Trains mobile archer detachments. Needs a working instructor.' })
more('chamber', 'Chamber of War', 'Castle', 13, { wood: 25, stone: 75, gold: 75 }, 14, { jobs: 2, requires: 'throne', hp: 330, info: 'Unlocks Ballista, Barracks, Archer School, Siege Workshop and Greek Fire.' })
more('siege', 'Siege Workshop', 'Castle', 23, { wood: 45, stone: 75, gold: 50 }, 14, { jobs: 2, requires: 'chamber', approx: true, note: 'Cost, workers and footprint approximate: wiki page unavailable.', hp: 260, info: 'Builds catapult crews for siege work (Kingdoms abstract workshop).' })
more('moat', 'Moat', 'Castle', 11, { gold: 25 }, 2, { pass: false, requires: 'chamber', hp: 70, info: 'Fresh-water ditch. Slows enemies and supplies nearby wells and fountains.' })
add('throne', 'Treasure Room', 3, 11, 10, 40, 10, { taxes: true, store: 1000, accepts: ['gold'], jobs: 0, hp: 200, info: 'Enables taxation and stores 1,000 gold. Additional rooms raise capacity.' })
more('bigtreasure', 'Large Treasure Room', 'Castle', 21, { wood: 20, stone: 70, gold: 20 }, 12, { taxes: true, store: 2200, accepts: ['gold'], approx: true, note: 'Cost approximated from the 2023 update; capacity inferred.', hp: 330, info: 'Holds more than two Treasure Rooms. Enables taxation.' })
more('greathall', 'Great Hall', 'Castle', 23, { wood: 35, stone: 150 }, 18, { jobs: 1, joy: 8, radius: 12, hp: 420, info: 'Grand hall for feasts. Raises morale for homes in a 12-tile radius.' })
more('diplomacy', 'Hall of Diplomacy', 'Castle', 23, { wood: 40, stone: 65, gold: 50 }, 16, { jobs: 1, joy: 2, radius: 8, approx: true, note: 'Exact cost and footprint unpublished; based on a Great Hall plot.', hp: 310, info: 'Trains envoys. Improves relations with Greyhaven while staffed.' })

/* ── Food and farming ───────────────────────────────────────────── */
add('farm', 'Farm', 1, 11, 3, 0, 6, { jobs: 1, out: { grain: 1 }, grass: true, pass: true, info: 'Grows wheat: about 4 grain a year, +1 on fertile soil (+2 on very fertile), +3 beside a staffed Windmill, +1 when irrigated or beside a Well, +1 from a master farmer (3 years on the job) — up to 11. Fallow in winter; farms within 2 tiles of water can flood in heavy rain. Villagers can walk across farms.' })
add('orchard', 'Orchard', 1, 22, 15, 0, 8, { jobs: 1, out: { fruit: 1 }, grass: true, pass: true, info: 'Apple orchard on a 2×2 plot: 18 fruit a year, +1 per fertile tile (+2 very fertile), +4 when irrigated or beside a Well, +4 from a master orchardist (3 years on the job) — up to 34. Never floods. Fallow in winter. Villagers can walk across orchards.' })
add('fishery', 'Fishing Hut', 1, 11, 40, 20, 9, { jobs: 1, gold: 5, out: { fish: 1 }, cycle: 60, shore: true, source: 'shoal', radius: 10, store: 20, accepts: ['fish'], info: 'Houses a fishing boat that sails to a fish shoal within 10 tiles, circles it and returns with 1 fish per trip: about 12 fish a year per worker (24 with two). Stores 20 fish. Shelters in storms; overfishing a shoal depletes it until it recovers.' })
add('granary', 'Small Granary', 1, 12, 14, 4, 6, { jobs: 1, store: 200, accepts: ['grain', 'bread'], info: 'Stores 200 grain and bread and protects it from winter exposure.' })
more('biggranary', 'Granary', 'Food', 22, { wood: 50, stone: 30 }, 12, { jobs: 2, store: 450, accepts: ['grain', 'bread'], hp: 210, info: 'Large grain store: 450 grain and bread protected through winter.' })
add('mill', 'Windmill', 1, 11, 25, 35, 10, { jobs: 1, gold: 15, radius: 1, bonus: 3, cycle: 1, hp: 190, info: 'Staffed mill adds +3 grain a year to each adjacent farm. Does not affect orchards.' })
add('bakery', 'Baker', 1, 12, 25, 25, 9, { jobs: 1, input: { grain: 1, coal: 1 }, out: { bread: 5 }, cycle: 144, joy: 3, radius: 3, accepts: ['grain', 'coal', 'bread'], info: 'Bakes 1 wheat + 1 charcoal into 5 bread. Two bakers bake about 10 batches (50 bread) a year. +3 morale within 3 tiles.' })
add('sty', 'Swineherd', 1, 23, 45, 10, 11, { jobs: 1, gold: 10, input: { grain: 1 }, out: { pigs: 3 }, cycle: 60, joy: -5, radius: 2, hp: 140, info: 'Raises pigs on wheat: 1 grain → 3 pigs every 60s per worker, up to 24 grain → 72 pigs a year with two workers. Smell costs 5 morale to homes within 2 tiles.' })
add('butcher', 'Butcher', 1, 12, 50, 25, 9, { jobs: 1, gold: 30, input: { pigs: 1, tools: 1 }, out: { meat: 3 }, cycle: 90, store: 100, accepts: ['pigs', 'meat', 'tools'], info: 'Turns 1 pig + 1 tool into 3 meat; two butchers make about 16 batches a year. Stores 100 meat safely through winter.' })
add('fishmonger', 'Fishmonger', 1, 12, 40, 10, 9, { jobs: 1, gold: 15, input: { fish: 1, tools: 1 }, out: { fillets: 3 }, cycle: 90, joy: -5, radius: 2, store: 72, accepts: ['fish', 'fillets', 'tools'], info: 'Turns 1 fish + 1 tool into 3 prepared fish; two fishmongers make about 16 batches a year. Stores 72 fish and fillets safely through winter. Smell costs 5 morale to homes within 2 tiles.' })
add('produce', 'Produce Storage', 1, 11, 25, 15, 6, { jobs: 1, store: 125, accepts: ['fruit'], info: 'Stores 125 fruit and protects apples through winter.' })
more('bigproduce', 'Large Produce Storage', 'Food', 21, { wood: 45, stone: 25 }, 9, { jobs: 1, store: 280, accepts: ['fruit'], approx: true, note: 'Capacity/cost approximated: wiki page unavailable.', info: 'Stores more fruit than two Produce Storages.' })
more('smallmarket', 'Small Market', 'Food', 11, { wood: 15, stone: 7, gold: 10 }, 7, { jobs: 1, joy: 2, radius: 4, store: 85, accepts: [...food, 'coal'], info: 'Small food and charcoal distribution stall for nearby households.' })
more('noria', 'Noria', 'Food', 21, { wood: 45, stone: 85, gold: 75 }, 14, { jobs: 2, shore: true, fresh: true, radius: 9, irrigation: true, joy: 2, approx: true, note: 'Structure and range approximated. Needs fresh water: a river or lake must touch its plot (the sea is too salty).', info: 'Waterwheel that lifts fresh water from a river or lake. Irrigates barren soil and feeds fountains.' })
more('aqueduct', 'Aqueduct', 'Food', 11, { wood: 5, stone: 40, gold: 15 }, 4, { pass: true, info: 'Raised water channel connecting irrigation. Can be built over roads.' })
more('reservoir', 'Reservoir', 'Food', 11, { wood: 5, stone: 15 }, 5, { radius: 8, irrigation: true, jobs: 0, info: 'Irrigates barren tiles within 8 tiles. Allows farms with no fertility bonus.' })
more('bigreservoir', 'Large Reservoir', 'Food', 22, { wood: 10, stone: 40, gold: 20 }, 11, { radius: 15, irrigation: true, jobs: 1, approx: true, note: 'Radius/cost approximate from the 2023 update.', hp: 180, info: 'Large cistern irrigating a much wider radius.' })

/* ── Industry ───────────────────────────────────────────────────── */
add('nursery', 'Forester', 2, 11, 15, 5, 7, { jobs: 1, cycle: 14, radius: 4, info: 'Plants and replants trees for a renewable wood supply. One per grove.' })
add('logger', 'Woodcutter', 2, 11, 4, 0, 5, { jobs: 1, source: 'tree', out: { wood: 4 }, cycle: 7, radius: 7, info: 'Kingdoms extra: repeatedly fells nearby trees. Pair with a Forester.' })
add('cut', 'Fell tree', 2, 11, 0, 0, 4, { info: 'Mark a tree for cutting. A worker brings the timber back.' })
add('quarry', 'Quarry', 2, 11, 15, 0, 7, { jobs: 1, source: 'rock', out: { stone: 4 }, cycle: 9, radius: 5, store: 45, accepts: ['stone'], adjBonus: { per: 1, max: 3 }, info: 'Produces 4 stone per batch beside one pale rock deposit. Each extra stone tile touching the Quarry adds +1 stone per batch (up to +3). Stores 45 stone.' })
more('bigquarry', 'Large Quarry', 'Industry', 33, { wood: 35, stone: 20, gold: 30 }, 16, { jobs: 2, source: 'rock', out: { stone: 12 }, cycle: 9, radius: 7, store: 180, accepts: ['stone'], adjBonus: { per: 2, max: 6 }, approx: true, note: 'Cost/workers approximate. Footprint and placement from 2023 notes.', hp: 190, info: 'Large quarry producing more stone than three small Quarries. Each extra stone tile touching it adds +2 stone per batch (up to +6).' })
add('mine', 'Iron Mine', 2, 11, 25, 5, 8, { jobs: 1, gold: 25, source: 'ore', out: { iron: 3 }, cycle: 10, radius: 5, store: 27, accepts: ['iron'], info: 'Mines iron beside rust-coloured ore. Stores 27 iron.' })
more('bigmine', 'Large Iron Mine', 'Industry', 33, { wood: 35, stone: 20, gold: 45 }, 16, { jobs: 2, source: 'ore', out: { iron: 9 }, cycle: 10, radius: 7, store: 120, accepts: ['iron'], approx: true, note: 'Cost/workers approximate. Footprint and placement from 2023 notes.', hp: 190, info: 'Large mine producing more iron than three small Iron Mines.' })
add('kiln', 'Charcoal Maker', 2, 11, 15, 0, 6, { jobs: 1, input: { wood: 2 }, out: { coal: 4 }, cycle: 6, store: 45, accepts: ['wood', 'coal'], requires: 'nursery', info: 'Turns wood into charcoal for heating, baking and smithing. Needs a Forester; smoke lowers nearby morale.' })
more('bigkiln', 'Large Charcoal Maker', 'Industry', 22, { wood: 35, stone: 25, gold: 20 }, 12, { jobs: 2, input: { wood: 6 }, out: { coal: 14 }, cycle: 8, store: 120, accepts: ['wood', 'coal'], requires: 'nursery', approx: true, note: 'Cost/workers approximate from the 2023 update.', hp: 150, info: 'Large charcoal works producing far more than a small kiln. Needs a Forester.' })
add('smith', 'Blacksmith', 2, 22, 25, 50, 11, { jobs: 1, gold: 75, input: { iron: 2, coal: 1 }, out: { tools: 4 }, cycle: 9, store: 60, accepts: ['iron', 'coal', 'tools'], joy: -3, radius: 2, hp: 290, info: 'Forges tools from iron and charcoal. Tools boost resource gathering and recruit soldiers.' })
more('mason', 'Mason', 'Industry', 12, { wood: 10, stone: 20, gold: 45 }, 10, { jobs: 1, radius: 10, hp: 150, info: 'Stonemasons repair damaged buildings within a 10-tile radius.' })
more('smallstockpile', 'Small Stockpile', 'Industry', 11, { wood: 7, stone: 3 }, 5, { jobs: 1, store: 240, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'meat', 'fillets', 'fish'], info: 'Small local store for wood, stone, fuel, iron, tools and meat.' })
add('warehouse', 'Storehouse', 2, 21, 10, 2, 8, { store: 180, info: 'Kingdoms extra: general-purpose drop-off for every good.' })
add('stockpile', 'Stockpile', 2, 22, 30, 15, 8, { jobs: 2, gold: 15, store: 990, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'meat', 'fillets', 'fish'], hp: 160, info: 'Large industrial store: 990 units of wood, stone, fuel, iron, tools and meat.' })
more('remove', 'Rock Removal', 'Industry', 11, { wood: 30, gold: 45, tools: 10 }, 10, { note: 'Costs 30 wood, 45 gold and 10 tools (Tiles reference).', info: 'Temporary work order that clears a rock, ore or unusable stone (cliff) tile and leaves grass. Unusable stone blocks building and walking until it is cleared.' })

/* ── Town, faith, learning and health ───────────────────────────── */
add('square', 'Town Square', 3, 22, 20, 10, 6, { jobs: 1, joy: 3, radius: 14, pass: true, info: 'Gathering plaza. Hold a festival for 50 gold: +15 morale and more newcomers.' })
add('market', 'Market', 3, 22, 25, 25, 10, { jobs: 2, gold: 10, joy: 4, radius: 8, store: 180, accepts: [...food, 'coal'], info: 'Large market distributing food and charcoal to surrounding homes.' })
add('tavern', 'Tavern', 3, 12, 25, 15, 9, { jobs: 1, joy: 10, radius: 9, store: 20, accepts: ['grain', 'fruit'], annualFood: 14, info: 'Drinks and company: +10 morale within nine tiles while staffed and supplied. Eats 14 food a year: 7 grain + 7 fruit.' })
more('largetavern', 'Large Tavern', 'Town', 22, { wood: 70, stone: 40 }, 13, { jobs: 1, joy: 12, radius: 11, store: 40, accepts: ['grain', 'fruit'], annualFood: 28, hp: 190, info: 'Large inn serving a broad neighborhood. +12 morale within 11 tiles while staffed and supplied. Eats 28 food a year: 14 grain + 14 fruit.' })
more('firebrigade', 'Fire Brigade', 'Town', 11, { wood: 25, stone: 45, gold: 35 }, 10, { jobs: 2, radius: 12, hp: 120, info: 'Professional firefighters extinguish fires in a 12-tile radius.' })
add('well', 'Well', 0, 11, 5, 5, 5, { radius: 5, joy: 5, info: 'Limited range (5 tiles): clean water for homes (+5 morale, better health), lets farms grow on barren soil and resist drought, and villagers draw bucket water from it to put out fires.' })
more('garden', 'Garden', 'Advanced', 11, { wood: 5, stone: 5, gold: 25 }, 4, { joy: 3, radius: 4, pass: true, info: 'Garden: +3 morale within four tiles, more beside other gardens and when irrigated.' })
more('caretaker', 'Cemetery Caretaker', 'Advanced', 11, { wood: 20, stone: 20, gold: 5 }, 6, { jobs: 1, radius: 12, service: true, info: 'Collects the dead and buries them in cemetery plots within 12 tiles.' })
more('cemetery', 'Cemetery', 'Advanced', 11, { stone: 20, gold: 7 }, 5, { burialCap: 9, hp: 90, info: 'Grave plot holding nine burials. Needs a staffed Cemetery Caretaker.' })
add('church', 'Church', 3, 23, 50, 85, 12, { jobs: 1, gold: 25, joy: 6, radius: 10, hp: 330, info: 'Church: +6 morale within 10 tiles. Staffed clergy strengthen the effect.' })
more('chapel', 'Chapel', 'Advanced', 21, { wood: 30, stone: 50, gold: 10 }, 9, { jobs: 1, joy: 6, radius: 6, requires: 'throne', hp: 230, info: 'Small stone chapel: +6 morale within six tiles.' })
more('library', 'Library', 'Advanced', 11, { wood: 15, stone: 30, gold: 75 }, 8, { jobs: 1, joy: 12, radius: 7, dynamic: 'knowledge', hp: 130, info: 'Librarians turn study into morale: +1 at first, rising to +12 as knowledge grows.' })
add('clinic', 'Clinic', 3, 11, 5, 20, 7, { jobs: 1, gold: 10, joy: 4, radius: 8, hp: 120, info: 'Small infirmary: doctors treat plague and illness within eight tiles.' })
add('hospital', 'Hospital', 3, 22, 10, 85, 14, { jobs: 2, gold: 45, joy: 6, radius: 14, requires: 'clinic', hp: 330, info: 'Large hospital: doctors treat plague across a broad district.' })
more('fountain', 'Fountain', 'Advanced', 11, { stone: 25, gold: 25 }, 7, { joy: 7, radius: 8, needsIrrigation: true, hp: 130, info: 'Clean water and +7 morale within eight tiles. Requires irrigation.' })
more('bigfountain', 'Large Fountain', 'Advanced', 22, { stone: 50, gold: 45 }, 11, { joy: 9, radius: 12, needsIrrigation: true, approx: true, note: 'Cost/values approximate: wiki page unavailable.', hp: 180, info: 'Grand fountain: +9 morale and clean water across 12 tiles. Requires irrigation.' })
more('bathhouse', 'Bath House', 'Advanced', 33, { wood: 40, stone: 125, gold: 85 }, 18, { jobs: 2, joy: 9, radius: 18, needsIrrigation: true, hp: 420, info: 'Bath house: +9 morale in an 18-tile radius. Must be supplied with water.' })
more('greatlibrary', 'Great Library', 'Advanced', 44, { wood: 125, stone: 325, gold: 550 }, 28, { jobs: 4, joy: 12, radius: 12, requires: 'library', hp: 680, info: 'Imposing library: +12 morale and stronger Libraries within 12 tiles.' })
add('cathedral', 'Cathedral', 3, 35, 150, 525, 28, { jobs: 3, gold: 325, joy: 6, radius: 16, requires: 'church', hp: 900, info: 'Grand cathedral: +6 morale to homes within 16 tiles. Vikings may be converted.' })
more('theatre', 'Theatre', 'Advanced', 33, { wood: 170, stone: 70, gold: 100 }, 16, { jobs: 2, joy: 9, radius: 13, requires: 'throne', input: { grain: 1 }, cycle: 240, store: 40, accepts: ['grain', 'meat', 'fish', 'fruit'], hp: 290, info: 'Open-air theatre: +9 morale within 13 tiles while supplied with food.' })
more('jousting', 'Jousting Arena', 'Advanced', 64, { wood: 300, stone: 55, gold: 125, iron: 25 }, 24, { jobs: 4, joy: 12, radius: 16, input: { grain: 1, tools: 1 }, cycle: 240, store: 80, accepts: ['grain', 'meat', 'tools'], hp: 390, info: 'Tiltyard and stands: strong morale boost to homes across the district.' })
more('lordlevi', 'Lord Levi', 'Advanced', 22, { stone: 150, gold: 200 }, 16, { joy: 3, radius: 15, hp: 400, info: 'Stone statue: +3 morale within 15 tiles. Guardian of the forest.' })
more('queenbarbara', 'Queen Barbara', 'Advanced', 22, { stone: 150, gold: 200 }, 16, { joy: 3, radius: 15, hp: 400, info: 'Crowned stone statue: +3 morale within 15 tiles. In Fig we trust.' })
more('lordnextraztus', 'Lord Nextraztus', 'Advanced', 22, { stone: 150, gold: 200 }, 16, { joy: 3, radius: 13, hp: 400, info: 'Dragon statue: +3 morale within 13 tiles. Dragons may stop to circle it.' })
more('valkyrie', 'Victory Valkyrie', 'Advanced', 11, { stone: 75, gold: 95 }, 10, { joy: 3, radius: 6, hp: 180, info: 'Winged warrior statue: +3 morale within six tiles.' })

/* ── Maritime and island expansion ──────────────────────────────── */
more('pier', 'Pier', 'Maritime', 11, { wood: 25, stone: 50, gold: 10 }, 5, { pass: true, waterBuild: true, hp: 100, info: 'Quay on shallow water. Buildings and walls can sit on piers.' })
more('drawbridge', 'Drawbridge', 'Maritime', 21, { wood: 5, stone: 15, gold: 25 }, 6, { pass: true, waterBuild: true, hp: 120, info: 'Cross on foot while ships pass through. Requires road and water access.' })
more('stonebridge', 'Stone Bridge', 'Maritime', 11, { wood: 3, stone: 35, gold: 25 }, 4, { pass: true, waterBuild: true, fastRoad: true, hp: 160, info: 'Faster stone crossing over shallow water. Blocks ships.' })
more('seagate', 'Sea Gate', 'Maritime', 11, { wood: 20, stone: 60, gold: 40 }, 8, { pass: false, waterBuild: true, hp: 220, approx: true, note: 'Cost/workers approximate: wiki page unavailable. Added in AI Kingdoms update.', info: 'Harbour gate: blocks enemy ships while friendly vessels pass.' })
add('dock', 'Dock', 1, 22, 30, 5, 10, { jobs: 1, gold: 25, shore: true, hover: false, store: 400, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'grain', 'bread', 'fish', 'fruit', 'pigs', 'meat'], hp: 160, info: 'Port for merchant ships. Allows buying stone and selling charcoal.' })
more('outpost', 'Outpost', 'Maritime', 33, { wood: 100, stone: 200, gold: 250 }, 24, { store: 225, pass: true, accepts: ['wood', 'stone', 'grain', 'bread', 'fruit', 'tools', 'gold'], hp: 380, info: 'Distant settlement seed: stores supplies for a new island colony. Its courtyard is open ground you can walk through.' })
more('cargoship', 'Transport Ship', 'Maritime', 11, { wood: 45, gold: 50 }, 8, { waterBuild: true, store: 270, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'grain', 'bread', 'fish', 'fruit', 'pigs', 'meat'], hp: 100, needsDock: true, approx: true, note: 'Kingdoms treats the ship as a floating dock store at a dock.', info: 'Cargo ship ordered at a dock. Carries up to 270 mixed resources between docks.' })
more('troopship', 'Troop Transport Ship', 'Maritime', 11, { wood: 60, gold: 150 }, 10, { waterBuild: true, hp: 150, needsDock: true, approx: true, note: 'Unit approximated as a harbour building. Crew/worker counts unverified.', info: 'Sturdy transport for troops, envoys and siege engines.' })
more('merchantship', 'Merchant Ship', 'Maritime', 11, { wood: 45, stone: 10, gold: 90 }, 10, { waterBuild: true, store: 270, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'grain', 'bread', 'fish', 'fruit', 'pigs', 'meat'], hp: 110, needsDock: true, approx: true, note: 'Cost unpublished. Uses dock-adjacent water placement in Kingdoms.', info: 'Player-built trading vessel for dock-to-dock commerce.' })
more('explorership', 'Exploration Ship', 'Maritime', 11, { wood: 45, gold: 60 }, 8, { waterBuild: true, hp: 110, radius: 34, info: 'Kingdoms extra: a swift scout ship. Place it on the water beside any coast to chart the seas — it reveals Greyhaven buildings within 34 tiles (islands and resources are always visible).' })

/* ── Dragon taming (Dragon Husbandry research) ──────────────────── */
more('dragonnest', 'Dragon Nest', 'Dragon', 55, { wood: 120, stone: 100, gold: 300 }, 30, { requires: 'greatlibrary', jobs: 2, joy: 3, radius: 8, approx: true, note: 'Published build costs unavailable. Placement/cost are Kingdoms estimates.', hp: 300, info: 'Home for two adult dragons and an offspring. Gold and meat attract a roost.' })
more('dragonbath', 'Dragon Bath', 'Dragon', 22, { wood: 40, stone: 80, gold: 150 }, 14, { requires: 'greatlibrary', jobs: 1, joy: 2, radius: 6, needsIrrigation: true, approx: true, note: 'Footprint/cost/workers unpublished; based on beta guide estimates.', hp: 130, info: 'Dragon-sized pool supplied by the irrigation network. Keeps dragons clean.' })
more('dragonflight', 'Dragon Flight Training', 'Dragon', 33, { wood: 60, stone: 40, gold: 150 }, 16, { requires: 'greatlibrary', jobs: 1, joy: 3, radius: 10, approx: true, note: 'Footprint/cost/workers unpublished; based on beta guide estimates.', hp: 160, info: 'Aerial obstacle hoops where dragons train and keep their wings nimble.' })
more('dragondoctor', 'Dragon Doctor', 'Dragon', 33, { wood: 50, stone: 60, gold: 180 }, 16, { requires: 'greatlibrary', jobs: 1, joy: 2, radius: 8, approx: true, note: 'Footprint/cost not published; based on the 2024 preview. Upkeep unverified.', hp: 170, info: 'Dragon doctors treat teeth, scales and pests when a dragon needs a checkup.' })

/* ── Parks & Statues DLC (24 entries) ────────────────────────────── */
const dlc = (type, name, size, kind, extra = {}) =>
  more(type, name, 'Parks', size, size > 20 ? { wood: 12, stone: 12, gold: 50 } : size > 10 ? { wood: 8, stone: 8, gold: 35 } : { wood: 5, stone: 5, gold: 25 }, 5, {
    joy: 3, radius: 4, dlc: true, kind, approx: true,
    note: 'Parks & Statues DLC cost unpublished; Kingdoms uses the equivalent Garden cost.',
    ...extra,
  })
const statue = (type, name, size) => more(type, name, 'Parks', size, size > 10 ? { stone: 50, gold: 80 } : { stone: 30, gold: 50 }, 6, {
  joy: 3, radius: 4, dlc: true, kind: 'statue', statue: type, approx: true,
  note: 'Parks & Statues DLC cost unpublished; Kingdoms uses an equivalent small stone statue cost.',
  hp: 160,
})
statue('lion', 'Reclining Lion', 21)
statue('mountedknight', 'Mounted Knight', 21)
statue('standingknight', 'Standing Knight', 11)
statue('princess', 'Princess', 11)
statue('gargoyle', 'Gargoyle', 11)
statue('gnome', 'Gnome', 11)
statue('fishstatue', 'Fish', 11)
statue('obelisk', 'Obelisk', 11)
statue('monolith', 'Stone Monolith', 11)
dlc('goblet', 'Goblet of Flowers', 22, 'goblet', { pass: false })
dlc('pond', 'Pond', 22, 'pond', { pass: false })
dlc('glorytree', 'Tree of Glory', 22, 'glorytree')
dlc('shrubrow', 'Shrub Row', 21, 'shrubrow')
dlc('spikerow', 'Spike Row', 21, 'spikerow', { pass: false })
dlc('reflectingpool', 'Reflecting Pool', 21, 'pool', { pass: false })
dlc('rowtrees', 'Row of Trees', 11, 'rowtrees')
dlc('stonepark', 'Stone Tile', 11, 'tile')
dlc('smalltrees', 'Small Trees', 11, 'smalltrees')
dlc('stonespike', 'Stone Spike', 11, 'spike', { pass: false })
dlc('bushes', 'Bushes', 11, 'bushes')
dlc('parktree', 'Tree', 11, 'tree')
dlc('pinetree', 'Pine Tree', 11, 'pine')
dlc('brazier', 'Brazier', 11, 'brazier', { pass: false })
dlc('bannerpark', 'Banner', 11, 'banner')

/* ── Catalog grouping and source metadata ────────────────────────── */
const category = {
  keep: 'Castle', road: 'Town', stoneroad: 'Town', bridge: 'Maritime', hovel: 'Town', well: 'Town',
  cottage: 'Town', manor: 'Town', square: 'Town', tavern: 'Town', largetavern: 'Town', firebrigade: 'Town',
  warehouse: 'Industry', stockpile: 'Industry', smallstockpile: 'Industry', produce: 'Food', bigproduce: 'Food',
  farm: 'Food', orchard: 'Food', fishery: 'Food', granary: 'Food', biggranary: 'Food', mill: 'Food',
  bakery: 'Food', sty: 'Food', butcher: 'Food', fishmonger: 'Food', smallmarket: 'Food', market: 'Food',
  nursery: 'Industry', logger: 'Industry', cut: 'Industry', quarry: 'Industry', bigquarry: 'Industry',
  mine: 'Industry', bigmine: 'Industry', kiln: 'Industry', bigkiln: 'Industry', smith: 'Industry', mason: 'Industry',
  remove: 'Industry', reservoir: 'Food', bigreservoir: 'Food', noria: 'Food', aqueduct: 'Food',
  dock: 'Maritime', outpost: 'Maritime', pier: 'Maritime', drawbridge: 'Maritime', stonebridge: 'Maritime',
  seagate: 'Maritime', cargoship: 'Maritime', troopship: 'Maritime', merchantship: 'Maritime',
  throne: 'Castle', bigtreasure: 'Castle', wall: 'Castle', gate: 'Castle', woodwall: 'Castle', woodgate: 'Castle',
  stairs: 'Castle', tower: 'Castle', ballista: 'Castle', greekfire: 'Castle', barracks: 'Castle', archery: 'Castle',
  chamber: 'Castle', siege: 'Castle', moat: 'Castle', greathall: 'Castle', diplomacy: 'Castle',
  church: 'Advanced', chapel: 'Advanced', cathedral: 'Advanced', clinic: 'Advanced', hospital: 'Advanced',
  garden: 'Advanced', caretaker: 'Advanced', cemetery: 'Advanced', library: 'Advanced', greatlibrary: 'Advanced',
  fountain: 'Advanced', bigfountain: 'Advanced', bathhouse: 'Advanced', theatre: 'Advanced', jousting: 'Advanced',
  lordlevi: 'Advanced', queenbarbara: 'Advanced', lordnextraztus: 'Advanced', valkyrie: 'Advanced',
}
for (const d of Object.values(book)) {
  if (!d) continue
  if (category[d.type]) d.group = category[d.type]
  if (!d.sector) d.sector = ['logger', 'nursery', 'cut'].includes(d.type) ? 'Timber' : d.group === 'Food' ? 'Food' : d.group === 'Industry' ? 'Industry' : d.group === 'Castle' ? 'Defense' : 'Civic'
}
// Kingdoms worker caps. More workers on a site produce more batches per minute; the player sets the target with + / -.
const jobMax = {
  orchard: 2, fishery: 2, bakery: 2, sty: 2, butcher: 2, fishmonger: 2,
  nursery: 3, logger: 2, quarry: 4, bigquarry: 6, mine: 4, bigmine: 6, kiln: 2, bigkiln: 4,
  smith: 2, mason: 2, tavern: 1, largetavern: 1, church: 2, clinic: 2, hospital: 4,
  bathhouse: 3, theatre: 3, caretaker: 2, dock: 2, library: 2, produce: 1, bigproduce: 1,
}
for (const [type, n] of Object.entries(jobMax)) if (book[type]) book[type].jobs = n
// Resource extractors must sit beside the thing they harvest. Quarries and mines touch a deposit;
// Woodcutters and Foresters need a real grove around their footprint.
Object.assign(book.quarry, { source: 'rock', radius: 1.5, touchSource: true })
Object.assign(book.mine, { source: 'ore', radius: 1.5, touchSource: true, jobs: 4 })
Object.assign(book.bigquarry, { source: 'rock', radius: 4, touchSource: true })
Object.assign(book.bigmine, { source: 'ore', radius: 4, touchSource: true })
Object.assign(book.logger, { source: 'tree', radius: 8, forest: 3, forestRadius: 2 })
Object.assign(book.nursery, { forest: 3, forestRadius: 2 })
groups.splice(0, groups.length, 'Castle', 'Town', 'Food', 'Industry', 'Advanced', 'Maritime', 'Dragon', 'Parks')
// Kingdoms work orders and legacy extras are not part of the original 115-entry building count.
export const extras = ['cut', 'warehouse', 'logger', 'explorership']
export const originalBuildingEntries = 115

export const amounts = (obj) =>
  Object.entries(obj || {}).map(([k, v]) => `${v} ${k}`).join(' · ')
export function describe(d) {
  return [
    d.info,
    d.beds && `${d.beds} beds`,
    d.pantry && `Pantry: ${Object.entries(d.pantry).map(([k, n]) => `${n} ${k === 'grain' ? 'grain/bread' : k}`).join(', ')} — heads of household fetch food from stores within 30 tiles.`,
    d.store && `${d.store} storage`,
    d.source && (d.touchSource ? `Must sit next to a ${d.source} deposit.` : `Needs ${d.source} within ${d.radius} tiles.`),
    d.forest && `Needs a grove: at least ${d.forest} trees within ${d.forestRadius} tiles.`,
    d.cycle && d.cycle > 1 &&
      `${amounts(d.input)}${d.input ? ' → ' : ''}${amounts(d.out) || (d.type === 'nursery' ? '1 tree' : 'work')} / ${d.cycle}s`,
    d.joy && `${d.joy > 0 ? '+' : ''}${d.joy} morale within ${d.radius} tiles`,
    d.range && `${d.damage} damage / ${d.reload}s · range ${d.range}`,
    d.shore && 'Build beside water.',
    d.waterBuild && 'Build on shallow water.',
    d.grass && 'Fertile grass only.',
    d.requires && `Requires ${book[d.requires]?.name || d.requires}.`,
    d.needsIrrigation && 'Needs a Reservoir or Noria in range.',
    d.dlc && 'Parks & Statues DLC building.',
    d.approx && 'Some values are documented Kingdoms approximations.',
  ].filter(Boolean).join('  ')
}
