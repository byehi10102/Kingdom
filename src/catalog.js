// Kingdoms gameplay balance. Costs, footprints and effects follow the supplied K&C building research
// where practical; simulation timings, worker counts and unpublished values are Kingdoms approximations.
// One clock for everything: 1 day = 60 s, 1 season = 3 days, 1 year = 12 days. Every per-year number uses the
// same annual pace (rules.annual = 3): a resident eats 3 food a year, a farm yields 12-33 grain, a quarry makes
// 60 stone, an iron mine 15, a woodcutter 90 wood. Events fire on that same year: crops grow over the 9 growing
export const rules = {
  tick: 0.25,
  day: 60,
  season: 180,
  year: 720, // four seasons: 12 days. One clock for food, industry, events and rivals.
  annual: 3, // one game-speed factor for every per-year number (see the note above)
  meal: 240, // three meals a year (year / annual): each resident eats 3 food a year from the home pantry
  growing: 540, // the 9 growing days of the year: crops bring in their yearly harvest over these days, then rest in winter
  arrival: 360, // migrant boats come at the spring and autumn turns (twice a year)
  visit: 60, // visitors look around for one day
  visitJoy: 48,
  birth: 180, // a household with room may welcome a baby once a season
  birthJoy: 55,
  growUp: 720, // children grow up into workers after one year
  firstRaid: 36 * 60, // first Vikings: year 3 (day 36), in spring
  raidDays: { Summon: 36, Vintar: 24 }, // years between fleets: 3 years on Summon, 2 on Vintar, always in spring
  firstDragonDay: 60, // a dragon flies over by day 60 (year 5) at the latest
  gearBonus: 1.5,
  repair: 3,
  recruit: { gold: 2, armaments: 1 },
  upgrade: { wood: 8, stone: 5 },
  gift: 10,
  trade: { wood: 6, gold: 5 },
  danger: { Paxlon: 0, Summon: 0.7, Vintar: 1.7 },
  founding: { wood: 15, bread: 35 },
  load: 24,
  festival: { gold: 50, joy: 15, arrivals: 10, stack: [15, 10, 5, 5, 3] }, // stacked festivals: 15, 25, 30, 35, 38
  taxSteps: 5, // taxes change in 5-point steps
  exposure: 0.5, // share of food left in general stores (Keep, Storehouse) that spoils at winter's end
  masterAt: 2160, // three years at the same crop job makes a master farmer or orchardist
  fetchRadius: 30, // heads of household fetch food only from stores within 30 tiles of their home
  flood: 0.25, // heavy rain can wash out the crop of a farm within 2 tiles of water
  taxMax: 50,
  shoalRegen: 0.6,
  threatAt: 50, // raids, storm fires, illness and plague begin at 50 residents (peak)
  raidNotice: 45,
  bucket: 10,
  fireCrew: 4,
  keepWork: 24,
  winterCoal: 3, // charcoal a household burns on each of the 3 winter days: 9/18/36 a house a year
}
export const food = ['bread', 'meat', 'fillets', 'fish', 'fruit', 'grain']
// Four pantry families: grain (grain + bread), fruit, meat, fish (fish + fillets). Any food feeds a resident;
// a varied diet (staples, fruit, protein) keeps them healthy. Taverns need both grain and fruit.
export const families = ['grain', 'fruit', 'meat', 'fish']
export const familyOf = (k) => (k === 'fruit' ? 'fruit' : k === 'meat' ? 'meat' : k === 'fish' || k === 'fillets' ? 'fish' : 'grain')
export const foes = {
  raider: { hp: 34, speed: 1.05, hit: 6, period: 1.6 },
  looter: { hp: 26, speed: 1.35, hit: 4, period: 1.6 },
  ogre: { hp: 145, speed: 0.63, hit: 24, period: 2.5 },
  drake: { hp: 104, speed: 1.4, hit: 10, period: 2.8 },
  // Wolves live in packs in the forest. They are faster than a villager on grass, slower than on a road,
  // and each dead wolf yields meat.
  wolf: { hp: 26, speed: 2.1, hit: 5, period: 1.3, meat: 4 },
}
export const goods = ['wood', 'stone', ...food, 'pigs', 'coal', 'iron', 'tools', 'armaments', 'gold']
// Taxes lower happiness by a fixed table (wiki): 5% -3, 10% -7, 15% -12, 20% -18, 25% -30, 30% -40.
export const taxPenaltyTable = [0, 3, 7, 12, 18, 30, 40, 50, 60, 70, 80]
export const groups = ['Village', 'Food', 'Industry', 'Civic', 'Defense', 'Castle', 'Town', 'Advanced', 'Maritime', 'Dragon', 'Parks']
export const modeName = (mode) => ({ Calm: 'Paxlon', Frontier: 'Summon', Siege: 'Vintar' })[mode] ?? mode
// Kingdom names: a new game offers a random name built from a first and a second part (Aldermere, Briarwick,
// Thornhollow…). The player can type any name of up to 24 letters instead, roll another, or rename later.
export const DEFAULT_KINGDOM = 'Aldermere'
const NAME_FIRST = ['Alder', 'Ash', 'Briar', 'Cinder', 'Dun', 'Elder', 'Fair', 'Glen', 'Gold', 'Grey', 'Harrow', 'Hearth', 'High', 'Iron', 'Kings', 'Lark', 'Moss', 'Oak', 'Raven', 'River', 'Rook', 'Silver', 'Stone', 'Storm', 'Thorn', 'Vale', 'West', 'Wind', 'Wolf', 'Wyn'],
  NAME_LAST = ['mere', 'ford', 'wick', 'holm', 'crest', 'hollow', 'vale', 'reach', 'fall', 'brook', 'moor', 'stead', 'haven', 'gate', 'ridge', 'field', 'wood', 'march', 'port', 'bury', 'ton', 'shire', 'well', 'dale']
export function kingdomName(rand = Math.random) {
  const pick = (list) => list[Math.min(list.length - 1, Math.max(0, Math.floor(rand() * list.length)))]
  return pick(NAME_FIRST) + pick(NAME_LAST)
}
// Time between Viking fleets. Fleets sail in spring only; Paxlon has no scheduled fleets.
export const fleetPeriod = (mode) => (rules.danger[mode] ? rules.raidDays[mode] * rules.day : Infinity)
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
add('road', 'Road', 0, 11, 1, 0, 1, { pass: true, info: 'Peasants walk much faster on roads. Houses must be built within 3 tiles of a road, bridge or stone road.' })
more('stoneroad', 'Stone Road', 'Town', 11, { stone: 5, gold: 5 }, 2, { pass: true, fastRoad: true, info: 'Paved road. Peasants travel 50% faster than on a dirt road.' })
more('bridge', 'Bridge', 'Maritime', 11, { wood: 2 }, 2, { pass: true, info: 'Cross shallows on foot. Joins roads, bridges and piers.' })

/* ── Housing ─────────────────────────────────────────────────────── */
add('hovel', 'Hovel', 0, 11, 5, 0, 5, { beds: 5, households: 1, pantry: { grain: 18 }, info: 'Houses 5 peasants. Small pantry: 18 grain or bread. One head of household fetches food home.' })
add('cottage', 'Cottage', 0, 12, 20, 10, 10, { beds: 12, households: 2, pantry: { grain: 45, fruit: 36, meat: 36, fish: 36 }, info: 'Houses 12 peasants. Pantry: 45 grain/bread, 36 fruit, 36 meat and 36 fish. Two heads of household fetch food home.' })
add('manor', 'Manor', 0, 22, 50, 35, 16, { beds: 25, households: 4, pantry: { grain: 60, fruit: 60, meat: 60, fish: 60 }, gold: 25, info: 'Houses 25 peasants. Pantry: 60 of each food family. Four heads of household fetch food home. Demands charcoal.' })

/* ── Castle blocks, gates and military ──────────────────────────── */
more('woodwall', 'Wood Castle Block', 'Castle', 11, { wood: 7 }, 3, { hp: 110, info: 'Cheap stackable wall block. Flammable and weaker than stone.' })
more('woodgate', 'Wood Gate', 'Castle', 11, { wood: 25 }, 4, { hp: 120, pass: true, info: 'Peasants pass; invaders do not. Cannot be reinforced.' })
more('wall', 'Stone Castle Block', 'Castle', 11, { wood: 3, stone: 12 }, 4, { hp: 200, fireproof: true, info: 'Stackable stone wall. Supports emplacements and resists fire.' })
more('gate', 'Stone Gate', 'Castle', 13, { wood: 15, stone: 40 }, 6, { hp: 220, pass: true, fireproof: true, info: 'Stone wall gate: residents pass, enemies are stopped.' })
more('stairs', 'Castle Stairs', 'Castle', 11, { wood: 3, stone: 12 }, 4, { hp: 160, pass: true, info: 'Lets military units reach the wall walk. Keep them inside the walls.' })
add('tower', 'Archer Tower', 4, 11, 25, 5, 9, { jobs: 2, range: 5, damage: 10, reload: 1.3, gold: 20, upkeep: 6, requires: 'throne', info: 'Rapid arrows. Range rises with tower upgrades. 2 archers, 6 gold a year upkeep.' })
add('ballista', 'Ballista Tower', 4, 11, 35, 5, 14, { jobs: 4, range: 8, damage: 30, reload: 4, splash: 1.8, iron: 0, gold: 25, upkeep: 12, requires: 'chamber', info: 'Slow, long-range bolts. Strong against ogres, dragons and groups. 4 operators, 12 gold a year upkeep.' })
more('greekfire', 'Greek Fire Tower', 'Castle', 11, { wood: 25, stone: 5, gold: 125, iron: 25 }, 8, { jobs: 8, range: 5, damage: 78, reload: 6, splash: 2.1, fuel: 'coal', fuelCost: 10, store: 75, accepts: ['coal'], upkeep: 36, noAir: true, requires: 'chamber', hp: 180, info: 'Short-range fire blast. Burns groups, cannot target dragons. 8 workers, 36 gold a year upkeep, stores 75 charcoal and burns 10 per shot.' })
// Cannon and Dragon Stakes are original Kingdoms additions requested for this project; neither is an official
// Kingdoms and Castles building. Cannon: a slow, long-range iron gun with burst damage. Dragon Stakes: a cheap
// ring of iron-tipped stakes that only strikes flying dragons (drakes).
more('cannon', 'Cannon', 'Castle', 21, { wood: 40, stone: 50, iron: 30, gold: 40 }, 14, { jobs: 3, range: 9, damage: 55, reload: 5, splash: 2, upkeep: 18, requires: 'chamber', hp: 200, info: 'Heavy iron cannon on a stone platform. Slow, long-range shots that burst over a group of enemies, including dragons. 3 crew, 18 gold a year upkeep.' })
more('dragonstakes', 'Dragon Stakes', 'Castle', 11, { wood: 20, iron: 15, gold: 10 }, 6, { jobs: 2, range: 4, damage: 55, reload: 3, onlyAir: true, requires: 'chamber', hp: 160, info: 'A ring of tall iron-tipped stakes. Strikes only flying dragons (drakes) that come within 4 tiles. 2 crew. Original addition — not an official Kingdoms and Castles building.' })
add('barracks', 'Barracks', 4, 23, 35, 100, 16, { jobs: 0, gold: 50, hp: 300, requires: 'chamber', info: 'Trains melee guards. Each recruit uses one free resident, 2 gold and 1 armament.' })
more('archery', 'Archer School', 'Castle', 23, { wood: 125, stone: 40, gold: 125 }, 16, { jobs: 2, requires: 'chamber', hp: 280, info: 'Trains mobile archer detachments. Needs a working instructor.' })
more('chamber', 'Chamber of War', 'Castle', 13, { wood: 25, stone: 75, gold: 75 }, 14, { jobs: 2, requires: 'throne', hp: 330, info: 'Unlocks Ballista, Barracks, Archer School, Siege Workshop and Greek Fire.' })
more('siege', 'Siege Workshop', 'Castle', 23, { wood: 45, stone: 75, gold: 50 }, 14, { jobs: 2, requires: 'chamber', approx: true, note: 'Cost, workers and footprint approximate: wiki page unavailable.', hp: 260, info: 'Builds catapult crews for siege work (Kingdoms abstract workshop).' })
more('moat', 'Moat', 'Castle', 11, { gold: 25 }, 2, { pass: false, requires: 'chamber', hp: 70, info: 'Fresh-water ditch. Slows enemies and supplies nearby wells and fountains. Each home it touches, even diagonally, gets +5 happiness like open water.' })
add('throne', 'Treasure Room', 3, 11, 10, 40, 10, { taxes: true, store: 1000, accepts: ['gold'], jobs: 0, hp: 200, info: 'Enables taxation and stores 1,000 gold. Additional rooms raise capacity.' })
more('bigtreasure', 'Large Treasure Room', 'Castle', 21, { wood: 20, stone: 70, gold: 20 }, 12, { taxes: true, store: 2200, accepts: ['gold'], approx: true, note: 'Cost approximated from the 2023 update; capacity inferred.', hp: 330, info: 'Holds more than two Treasure Rooms. Enables taxation.' })
more('greathall', 'Great Hall', 'Castle', 23, { wood: 35, stone: 150 }, 18, { jobs: 3, feast: true, radius: 12, hp: 420, info: 'Host a Great Feast: it costs wheat and apples scaled to the population and gives +20 morale to homes within 12 tiles for two days.' })
more('diplomacy', 'Hall of Diplomacy', 'Castle', 23, { wood: 40, stone: 65, gold: 50 }, 16, { jobs: 1, joy: 2, radius: 8, approx: true, note: 'Exact cost and footprint unpublished; based on a Great Hall plot.', hp: 310, info: 'Trains envoys. Slowly raises trust with every rival kingdom at peace while staffed.' })

/* ── Food and farming ───────────────────────────────────────────── */
add('farm', 'Farm', 1, 11, 3, 0, 6, { jobs: 1, out: { grain: 1 }, grass: true, pass: true, info: 'Grows wheat: about 12 grain a year at full crew, +3 on fertile soil (+6 on very fertile), +9 beside a staffed Windmill, +3 when irrigated or beside a Well, +3 from a master farmer (3 years on the job) — up to 33. Crops grow over the 9 growing days and the field lies fallow in winter; farms within 2 tiles of water can flood in heavy rain. Villagers can walk across farms.' })
add('orchard', 'Orchard', 1, 22, 15, 0, 8, { jobs: 3, out: { fruit: 1 }, grass: true, pass: true, info: 'Apple orchard on a 2×2 plot: 54 fruit a year at full crew, +3 per fertile tile (+6 very fertile), +12 when irrigated or beside a Well, +12 from a master orchardist (3 years on the job) — up to 102. Never floods. Fallow in winter. Villagers can walk across orchards.' })
add('fishery', 'Fishing Hut', 1, 11, 40, 20, 9, { jobs: 5, gold: 5, out: { fish: 1 }, cycle: 60, shore: true, source: 'shoal', radius: 10, store: 20, accepts: ['fish'], info: 'Houses a fishing boat that sails to a fish shoal within 10 tiles, circles it and returns with 1 fish per trip per worker. Stores 20 fish. Shelters in storms; overfishing a shoal depletes it until it recovers.' })
add('granary', 'Small Granary', 1, 12, 14, 4, 6, { jobs: 2, store: 200, accepts: ['grain', 'bread'], info: 'Stores 200 grain and bread and protects it from winter exposure.' })
more('biggranary', 'Granary', 'Food', 22, { wood: 50, stone: 30 }, 12, { jobs: 4, store: 450, accepts: ['grain', 'bread'], hp: 210, info: 'Large grain store: 450 grain and bread protected through winter.' })
add('mill', 'Windmill', 1, 11, 25, 35, 10, { jobs: 2, gold: 15, radius: 1, bonus: 9, cycle: 1, hp: 190, info: 'Staffed mill adds +9 grain a year to each adjacent farm. Does not affect orchards.' })
add('bakery', 'Baker', 1, 12, 25, 25, 9, { jobs: 3, input: { grain: 1, coal: 1 }, out: { bread: 5 }, cycle: 72, joy: 3, radius: 3, store: 18, accepts: ['grain', 'coal', 'bread'], info: 'Bakes 1 wheat + 1 charcoal into 5 bread. Three bakers bake about 30 batches (150 bread) a year. Stores 18 bread. +3 morale within 3 tiles.' })
add('sty', 'Swineherd', 1, 23, 45, 10, 11, { jobs: 6, gold: 10, input: { grain: 1 }, out: { pigs: 3 }, cycle: 240, joy: -5, radius: 2, store: 50, accepts: ['grain', 'pigs'], hp: 140, info: 'Raises pigs on wheat: 1 grain → 3 pigs every 240s per worker (about 54 pigs a year at full crew). Stores 50 wheat. Smell costs 5 morale to homes within 2 tiles.' })
add('butcher', 'Butcher', 1, 12, 50, 25, 9, { jobs: 7, gold: 30, input: { pigs: 1, tools: 1 }, out: { meat: 4 }, cycle: 90, store: 100, accepts: ['pigs', 'meat', 'tools'], info: 'Turns 1 pig + 1 tool into 4 meat. Stores 100 meat safely through winter.' })
add('fishmonger', 'Fishmonger', 1, 12, 40, 10, 9, { jobs: 7, gold: 15, input: { fish: 1, tools: 1 }, out: { fillets: 4 }, cycle: 90, joy: -5, radius: 2, store: 72, accepts: ['fish', 'fillets', 'tools'], info: 'Turns 1 fish + 1 tool into 4 prepared fish. Stores 72 fish and fillets safely through winter. Smell costs 5 morale to homes within 2 tiles.' })
add('produce', 'Produce Storage', 1, 11, 25, 15, 6, { jobs: 1, store: 125, accepts: ['fruit'], info: 'Stores 125 fruit and protects apples through winter.' })
more('bigproduce', 'Large Produce Storage', 'Food', 21, { wood: 45, stone: 25 }, 9, { jobs: 1, store: 280, accepts: ['fruit'], approx: true, note: 'Capacity/cost approximated: wiki page unavailable.', info: 'Stores more fruit than two Produce Storages.' })
more('smallmarket', 'Small Market', 'Food', 11, { wood: 15, stone: 7, gold: 10 }, 7, { jobs: 3, store: 85, accepts: [...food, 'coal'], hp: 90, info: 'Small food and charcoal distribution stall for nearby households. Stores 85 food and charcoal.' })
more('noria', 'Noria', 'Food', 21, { wood: 45, stone: 85, gold: 75 }, 14, { jobs: 5, upkeep: 12, shore: true, fresh: true, radius: 9, irrigation: true, joy: 2, approx: true, note: 'Structure and range approximated. Needs fresh water: a river or lake must touch its plot (the sea is too salty).', info: 'Waterwheel that lifts fresh water from a river or lake. Irrigates barren soil and feeds fountains. 5 workers, 12 gold a year upkeep.' })
more('aqueduct', 'Aqueduct', 'Food', 11, { wood: 5, stone: 40, gold: 15 }, 4, { pass: true, info: 'Raised water channel connecting irrigation. Can be built over roads.' })
more('reservoir', 'Reservoir', 'Food', 11, { wood: 5, stone: 15 }, 5, { radius: 8, irrigation: true, jobs: 0, info: 'Irrigates barren tiles within 8 tiles. Allows farms with no fertility bonus.' })
more('bigreservoir', 'Large Reservoir', 'Food', 22, { wood: 10, stone: 40, gold: 20 }, 11, { radius: 15, irrigation: true, jobs: 1, approx: true, note: 'Radius/cost approximate from the 2023 update.', hp: 180, info: 'Large cistern irrigating a much wider radius.' })

/* ── Industry ───────────────────────────────────────────────────── */
add('nursery', 'Forester', 2, 11, 15, 5, 7, { jobs: 4, cycle: 192, radius: 4, info: 'Plants and replants trees for a renewable wood supply (one sapling per worker every 192s). One per grove. Keep Foresters 4 tiles apart.' })
add('logger', 'Woodcutter', 2, 11, 4, 0, 5, { jobs: 1, source: 'tree', out: { wood: 4 }, cycle: 64, radius: 7, info: 'Kingdoms extra: repeatedly fells nearby trees, 4 wood per worker every 64s (about 90 wood a year at full crew). Pair with a Forester.' })
add('cut', 'Fell tree', 2, 11, 0, 0, 4, { info: 'Mark a tree for cutting. A worker brings the timber back.' })
add('quarry', 'Quarry', 2, 11, 15, 0, 7, { jobs: 4, source: 'rock', out: { stone: 4 }, cycle: 192, radius: 5, store: 45, accepts: ['stone'], adjBonus: { per: 1, max: 3 }, info: 'Produces 4 stone per worker every 192s beside a pale rock deposit: about 60 stone a year at full crew. Each extra stone tile touching the Quarry adds +1 stone per batch (up to +3). Stores 45 stone.' })
more('bigquarry', 'Large Quarry', 'Industry', 33, { wood: 35, stone: 20, gold: 30 }, 16, { jobs: 2, source: 'rock', out: { stone: 12 }, cycle: 288, radius: 7, store: 180, accepts: ['stone'], adjBonus: { per: 2, max: 6 }, approx: true, note: 'Cost/workers approximate. Footprint and placement from 2023 notes.', hp: 190, info: 'Large quarry producing more stone than three small Quarries. Each extra stone tile touching it adds +2 stone per batch (up to +6).' })
add('mine', 'Iron Mine', 2, 11, 25, 5, 8, { jobs: 1, gold: 25, source: 'ore', out: { iron: 3 }, cycle: 864, radius: 5, store: 27, accepts: ['iron'], info: 'Mines iron beside rust-coloured ore: 3 iron per worker every 864s (about 15 iron a year at full crew). Stores 27 iron.' })
more('bigmine', 'Large Iron Mine', 'Industry', 33, { wood: 35, stone: 20, gold: 45 }, 16, { jobs: 2, source: 'ore', out: { iron: 9 }, cycle: 864, radius: 7, store: 120, accepts: ['iron'], approx: true, note: 'Cost/workers approximate. Footprint and placement from 2023 notes.', hp: 190, info: 'Large mine producing more iron than three small Iron Mines.' })
add('kiln', 'Charcoal Maker', 2, 11, 15, 0, 6, { jobs: 3, input: { wood: 2 }, out: { coal: 4 }, cycle: 180, store: 40, accepts: ['wood', 'coal'], requires: 'nursery', info: 'Turns wood into charcoal for heating, baking and smithing: 2 wood into 4 charcoal per worker every 180s (about 48 charcoal a year at full crew). Needs a Forester. Must be built at least 3 tiles from every house; smoke lowers nearby morale.' })
more('bigkiln', 'Large Charcoal Maker', 'Industry', 22, { wood: 35, stone: 25, gold: 20 }, 12, { jobs: 2, input: { wood: 6 }, out: { coal: 14 }, cycle: 140, store: 120, accepts: ['wood', 'coal'], requires: 'nursery', approx: true, note: 'Cost/workers approximate from the 2023 update.', hp: 150, info: 'Large charcoal works producing far more than a small kiln. Needs a Forester. Must be built at least 3 tiles from every house.' })
add('smith', 'Blacksmith', 2, 22, 25, 50, 11, { jobs: 5, gold: 75, input: { iron: 2, coal: 1 }, out: { tools: 4 }, altOut: { armaments: 4 }, cycle: 9, store: 54, accepts: ['iron', 'coal', 'tools', 'armaments'], joy: -3, radius: 2, hp: 290, info: 'Forges tools and armaments from iron and charcoal, one batch of each in turn. Tools boost resource gathering; armaments equip Barracks and Archer School recruits. Stores 27 tools and 27 armaments.' })
more('mason', 'Mason', 'Industry', 12, { wood: 10, stone: 20, gold: 45 }, 10, { jobs: 2, radius: 10, hp: 150, info: 'Stonemasons repair damaged buildings within a 10-tile radius.' })
more('smallstockpile', 'Small Stockpile', 'Industry', 11, { wood: 7, stone: 3 }, 5, { jobs: 2, store: 240, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'armaments', 'meat', 'fillets', 'fish'], hp: 76, info: 'Small local store for wood, stone, fuel, iron, tools, armaments, fish and meat.' })
add('warehouse', 'Storehouse', 2, 21, 10, 2, 8, { store: 180, info: 'Kingdoms extra: general-purpose drop-off for every good.' })
add('stockpile', 'Stockpile', 2, 22, 30, 15, 8, { jobs: 10, gold: 15, store: 990, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'armaments', 'meat', 'fillets', 'fish'], hp: 160, info: 'Large industrial store: 990 units of wood, stone, fuel, iron, tools, armaments, fish and meat.' })
more('remove', 'Rock Removal', 'Industry', 11, { wood: 30, gold: 45, tools: 10 }, 10, { note: 'Costs 30 wood, 45 gold and 10 tools (Tiles reference).', info: 'Temporary work order that clears a rock, ore or unusable stone (cliff) tile and leaves grass. Unusable stone blocks building and walking until it is cleared.' })

/* ── Town, faith, learning and health ───────────────────────────── */
add('square', 'Town Square', 3, 22, 20, 10, 6, { jobs: 1, joy: 3, radius: 14, pass: true, info: 'Gathering plaza. Hold a festival for 50 gold: +15 morale and more newcomers.' })
add('market', 'Market', 3, 22, 25, 25, 10, { jobs: 10, gold: 10, joy: 4, radius: 8, store: 180, accepts: [...food, 'coal'], info: 'Large market distributing food and charcoal to surrounding homes. 10 workers, stores 180.' })
add('tavern', 'Tavern', 3, 12, 25, 15, 9, { jobs: 4, joy: 10, radius: 9, store: 20, accepts: ['grain', 'fruit'], annualFood: 42, info: 'Drinks and company: +4 morale for wheat, +4 for fruit, +2 for master brewers (up to +10) within 9 tiles. Eats 42 food a year: 21 grain + 21 fruit. One per 150 peasants.' })
more('largetavern', 'Large Tavern', 'Town', 22, { wood: 70, stone: 40 }, 13, { jobs: 10, joy: 10, radius: 11, store: 40, accepts: ['grain', 'fruit'], annualFood: 84, hp: 190, info: 'Large inn serving a broad neighborhood: +10 morale within 11 tiles while staffed and supplied. Eats 84 food a year: 42 grain + 42 fruit. One per 150 peasants.' })
more('firebrigade', 'Fire Brigade', 'Town', 11, { wood: 25, stone: 45, gold: 35 }, 10, { jobs: 5, upkeep: 18, radius: 12, hp: 120, info: 'Professional firefighters: every Fire Brigade on the island runs to a fire at once, 3× faster than villagers, if it is within 12 tiles. 5 workers, 18 gold a year upkeep.' })
add('well', 'Well', 0, 11, 5, 5, 5, { radius: 5, joy: 5, info: 'Limited range (5 tiles): clean water for homes (+5 morale, better health), lets farms grow on barren soil and resist drought, and villagers draw bucket water from it to put out fires.' })
more('garden', 'Garden', 'Advanced', 11, { wood: 5, stone: 5, gold: 25 }, 4, { joy: 3, radius: 4, pass: true, info: 'Garden: +3 morale within four tiles, more beside other gardens and when irrigated.' })
more('caretaker', 'Cemetery Caretaker', 'Advanced', 11, { wood: 20, stone: 20, gold: 5 }, 6, { jobs: 3, upkeep: 12, radius: 12, service: true, hp: 140, info: 'Collects the dead and buries them in cemetery plots within 12 tiles. 3 workers, 12 gold a year upkeep.' })
more('cemetery', 'Cemetery', 'Advanced', 11, { stone: 20, gold: 7 }, 5, { burialCap: 9, hp: 90, info: 'Grave plot holding nine burials. Needs a staffed Cemetery Caretaker.' })
add('church', 'Church', 3, 23, 50, 85, 12, { jobs: 4, gold: 25, joy: 6, radius: 10, hp: 330, info: 'Church: +4 morale within 10 tiles, +6 with master clergy. Staffed clergy strengthen the effect.' })
more('chapel', 'Chapel', 'Advanced', 21, { wood: 30, stone: 50, gold: 10 }, 9, { jobs: 2, joy: 6, radius: 6, requires: 'throne', hp: 230, info: 'Small stone chapel: +6 morale within six tiles.' })
more('library', 'Library', 'Advanced', 11, { wood: 15, stone: 30, gold: 75 }, 8, { jobs: 6, upkeep: 24, joy: 12, radius: 7, dynamic: 'knowledge', hp: 130, info: 'Librarians turn study into morale: +1 at first, rising by +1 a year to +12 (+15 near a Great Library). 6 workers, 24 gold a year upkeep.' })
add('clinic', 'Clinic', 3, 11, 5, 20, 7, { jobs: 2, gold: 10, upkeep: 9, joy: 4, radius: 8, hp: 120, info: 'Small infirmary: 2 plague doctors treat illness within eight tiles. Serves about 200 people. 9 gold a year upkeep.' })
add('hospital', 'Hospital', 3, 22, 10, 85, 14, { jobs: 10, gold: 45, upkeep: 36, joy: 6, radius: 14, requires: 'clinic', hp: 330, info: 'Large hospital: 10 doctors treat plague across a broad district. Serves about 1,000 people. 36 gold a year upkeep.' })
more('fountain', 'Fountain', 'Advanced', 11, { stone: 25, gold: 25 }, 7, { joy: 7, radius: 8, needsIrrigation: true, hp: 130, info: 'Clean water and +7 morale within eight tiles. Requires irrigation.' })
more('bigfountain', 'Large Fountain', 'Advanced', 22, { stone: 50, gold: 45 }, 11, { joy: 9, radius: 12, needsIrrigation: true, approx: true, note: 'Cost/values approximate: wiki page unavailable.', hp: 180, info: 'Grand fountain: +9 morale and clean water across 12 tiles. Requires irrigation.' })
more('bathhouse', 'Bath House', 'Advanced', 33, { wood: 40, stone: 125, gold: 85 }, 18, { jobs: 8, joy: 9, radius: 18, needsIrrigation: true, hp: 420, info: 'Bath house: +9 morale in an 18-tile radius. Must be supplied with water from a Noria. Serves about 1,000 peasants.' })
more('greatlibrary', 'Great Library', 'Advanced', 44, { wood: 125, stone: 325, gold: 550 }, 28, { jobs: 30, joy: 7, radius: 12, requires: 'library', hp: 680, info: 'Grand library: +7 morale within 12 tiles (falling after 6), raises the Libraries in its range to +15, and sells permanent Research for gold. 30 librarians.' })
add('cathedral', 'Cathedral', 3, 35, 150, 525, 28, { jobs: 20, gold: 325, joy: 6, radius: 16, requires: 'church', hp: 900, info: 'Grand cathedral: +4 morale within 16 tiles, +6 with master clergy. Vikings may be converted.' })
more('theatre', 'Theatre', 'Advanced', 33, { wood: 170, stone: 70, gold: 100 }, 16, { jobs: 8, joy: 9, radius: 13, requires: 'throne', input: { grain: 1 }, cycle: 240, store: 40, accepts: ['grain', 'meat', 'fish', 'fruit'], hp: 290, info: 'Open-air theatre: +9 morale within 13 tiles while supplied with food. 8 workers.' })
more('jousting', 'Jousting Arena', 'Advanced', 64, { wood: 300, stone: 55, gold: 125, iron: 25 }, 24, { jobs: 15, joy: 17, radius: 14, input: { grain: 1, armaments: 1 }, cycle: 240, store: 75, accepts: ['grain', 'fruit', 'armaments'], hp: 390, info: 'Tiltyard and stands: up to +17 morale within 14 tiles while supplied with food and armaments. Stores 25 food, 25 fruit and 25 armaments. 15 workers.' })
more('lordlevi', 'Lord Levi', 'Advanced', 22, { stone: 150, gold: 200 }, 16, { joy: 3, radius: 15, hp: 400, info: 'Stone statue: +3 morale within 15 tiles. Guardian of the forest.' })
more('queenbarbara', 'Queen Barbara', 'Advanced', 22, { stone: 150, gold: 200 }, 16, { joy: 3, radius: 15, hp: 400, info: 'Crowned stone statue: +3 morale within 15 tiles. In Fig we trust.' })
more('lordnextraztus', 'Lord Nextraztus', 'Advanced', 22, { stone: 150, gold: 200 }, 16, { joy: 3, radius: 13, hp: 400, info: 'Dragon statue: +3 morale within 13 tiles. Dragons may stop to circle it.' })
more('valkyrie', 'Victory Valkyrie', 'Advanced', 11, { stone: 75, gold: 95 }, 10, { joy: 3, radius: 6, hp: 180, info: 'Winged warrior statue: +3 morale within six tiles.' })

/* ── Maritime and island expansion ──────────────────────────────── */
more('pier', 'Pier', 'Maritime', 11, { wood: 25, stone: 50, gold: 10 }, 5, { pass: true, waterBuild: true, hp: 100, info: 'Quay on shallow water. Buildings and walls can sit on piers.' })
more('drawbridge', 'Drawbridge', 'Maritime', 21, { wood: 5, stone: 15, gold: 25 }, 6, { pass: true, waterBuild: true, hp: 120, info: 'Cross on foot while ships pass through. Requires road and water access.' })
more('stonebridge', 'Stone Bridge', 'Maritime', 11, { wood: 3, stone: 35, gold: 25 }, 4, { pass: true, waterBuild: true, fastRoad: true, hp: 160, info: 'Faster stone crossing over shallow water. Blocks ships.' })
more('seagate', 'Sea Gate', 'Maritime', 11, { wood: 20, stone: 60, gold: 40 }, 8, { pass: false, waterBuild: true, hp: 220, approx: true, note: 'Cost/workers approximate: wiki page unavailable. Added in AI Kingdoms update.', info: 'Harbour gate: blocks enemy ships while friendly vessels pass.' })
add('dock', 'Dock', 1, 22, 30, 5, 10, { jobs: 10, gold: 25, shore: true, hover: false, store: 630, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'armaments', 'grain', 'bread', 'fish', 'fruit', 'pigs', 'meat'], hp: 160, info: 'Port for merchant ships. Stores 630 resources. Allows buying stone and selling charcoal. 10 workers.' })
more('outpost', 'Outpost', 'Maritime', 33, { wood: 100, stone: 200, gold: 250 }, 24, { store: 225, pass: true, accepts: ['wood', 'stone', 'grain', 'bread', 'fruit', 'tools', 'gold'], hp: 380, info: 'Distant settlement seed: stores supplies for a new island colony. Its courtyard is open ground you can walk through.' })
more('cargoship', 'Transport Ship', 'Maritime', 11, { wood: 45, gold: 50 }, 8, { waterBuild: true, store: 270, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'armaments', 'grain', 'bread', 'fish', 'fruit', 'pigs', 'meat'], hp: 100, needsDock: true, approx: true, note: 'Kingdoms treats the ship as a floating dock store at a dock.', info: 'Cargo ship ordered at a dock. Carries up to 270 mixed resources between docks.' })
more('troopship', 'Troop Transport Ship', 'Maritime', 11, { wood: 60, gold: 150 }, 10, { waterBuild: true, hp: 150, needsDock: true, approx: true, note: 'Unit approximated as a harbour building. Crew/worker counts unverified.', info: 'Sturdy transport for troops, envoys and siege engines.' })
more('merchantship', 'Merchant Ship', 'Maritime', 11, { wood: 45, stone: 10, gold: 90 }, 10, { waterBuild: true, store: 270, accepts: ['wood', 'stone', 'coal', 'iron', 'tools', 'armaments', 'grain', 'bread', 'fish', 'fruit', 'pigs', 'meat'], hp: 110, needsDock: true, approx: true, note: 'Cost unpublished. Uses dock-adjacent water placement in Kingdoms.', info: 'Player-built trading vessel for dock-to-dock commerce.' })
more('explorership', 'Exploration Ship', 'Maritime', 11, { wood: 45, gold: 60 }, 8, { waterBuild: true, hp: 110, radius: 34, info: 'Kingdoms extra: a swift scout ship. Place it on the water beside any coast to chart the seas — it reveals rival-kingdom buildings within 34 tiles (islands and resources are always visible).' })
more('warship', 'Warship', 'Maritime', 11, { wood: 60, gold: 100 }, 12, { waterBuild: true, hp: 170, needsDock: true, fleetCap: 6, approx: true, note: 'Original Kingdoms addition for the player fleet. Not in the Kingdoms and Castles research.', info: 'Your fleet ship. Build it on water beside a finished Dock. Embark up to 6 guards or archers from their posts, then sail to a discovered rival island to raid its gold or capture it. Your warship fights rival war ships that meet it at sea; the rival coast guard and watchtowers defend the shore.' })

/* ── Dragon taming (Dragon Husbandry research) ──────────────────── */
more('dragonnest', 'Dragon Nest', 'Dragon', 55, { wood: 120, stone: 100, gold: 300 }, 30, { requires: 'greatlibrary', jobs: 2, joy: 3, radius: 8, approx: true, note: 'Published build costs unavailable. Placement/cost are Kingdoms estimates.', hp: 300, info: 'Home for two adult dragons and an offspring. Gold and meat attract a roost.' })
more('dragonbath', 'Dragon Bath', 'Dragon', 22, { wood: 40, stone: 80, gold: 150 }, 14, { requires: 'greatlibrary', jobs: 1, joy: 2, radius: 6, needsIrrigation: true, approx: true, note: 'Footprint/cost/workers unpublished; based on beta guide estimates.', hp: 130, info: 'Dragon-sized pool supplied by the irrigation network. Keeps dragons clean.' })
more('dragonflight', 'Dragon Flight Training', 'Dragon', 33, { wood: 60, stone: 40, gold: 150 }, 16, { requires: 'greatlibrary', jobs: 1, joy: 3, radius: 10, approx: true, note: 'Footprint/cost/workers unpublished; based on beta guide estimates.', hp: 160, info: 'Aerial obstacle hoops where dragons train and keep their wings nimble.' })
more('dragondoctor', 'Dragon Doctor', 'Dragon', 33, { wood: 50, stone: 60, gold: 180 }, 16, { requires: 'greatlibrary', jobs: 1, joy: 2, radius: 8, approx: true, note: 'Footprint/cost not published; based on the 2024 preview. Upkeep unverified.', hp: 170, info: 'Dragon doctors treat teeth, scales and pests when a dragon needs a checkup.' })

/* ── Map feature: Witch's Hut (not built by the player) ─────────── */
// One crooked hut appears in the woods of the home island after landfall. It is hidden from the build menu and
// placed by the game itself; the player knocks on the door and answers the witch's requests to unlock spells.
more('witchhut', "Witch's Hut", 'Advanced', 22, {}, 0, {
  hidden: true, hp: 300,
  info: "A crooked hut in the woods. Knock on the door, answer the witch's three requests and she will cast powerful spells for gold. Spells have long cooldowns, and a Chapel, Church or Cathedral makes each spell cost 15 happiness for a year.",
})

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
// The beginner tutorial shows the Obelisk as the cheapest statue: 30 stone and 20 gold for +3 happiness.
Object.assign(book.obelisk, { cost: { stone: 30, gold: 20 }, note: 'Cost 30 stone and 20 gold from the beginner tutorial video; other Parks & Statues DLC values are approximations.' })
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
  seagate: 'Maritime', cargoship: 'Maritime', troopship: 'Maritime', merchantship: 'Maritime', warship: 'Maritime',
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
// Kingdoms worker caps from the wiki: the crew each workplace accepts. The player sets the target with + / -.
const jobMax = {
  orchard: 3, fishery: 5, bakery: 3, sty: 6, butcher: 7, fishmonger: 7,
  nursery: 4, logger: 2, quarry: 4, bigquarry: 6, mine: 6, bigmine: 6, kiln: 3, bigkiln: 4,
  smith: 5, mason: 2, tavern: 4, largetavern: 10, mine: 6, church: 4, clinic: 2, hospital: 10,
  bathhouse: 8, theatre: 8, caretaker: 3, dock: 10, library: 6, produce: 1, bigproduce: 1,
}
for (const [type, n] of Object.entries(jobMax)) if (book[type]) book[type].jobs = n
// Resource extractors must sit beside the thing they harvest. Quarries and mines touch a deposit;
// Woodcutters and Foresters need a real grove around their footprint.
Object.assign(book.quarry, { source: 'rock', radius: 1.5, touchSource: true })
Object.assign(book.mine, { source: 'ore', radius: 1.5, touchSource: true })
Object.assign(book.bigquarry, { source: 'rock', radius: 4, touchSource: true })
Object.assign(book.bigmine, { source: 'ore', radius: 4, touchSource: true })
Object.assign(book.logger, { source: 'tree', radius: 8, forest: 3, forestRadius: 2 })
Object.assign(book.nursery, { forest: 3, forestRadius: 2 })
// Progression ladder: buildings unlock as the village grows (peak residents), in the Kingdoms and Castles
// phase order. Phase 1 founding (0): road, fell tree, hovel, well, farm, orchard, woodcutter, forester, quarry,
// charcoal. Phase 2 village (25): cottage, granary, produce store, market stall, tavern, square, mill, baker,
// dock, treasure room, first tower. Phase 3 town (50-75): manor, large stores, iron, smith, clinic, faith and
// library. Phase 4 city (150): great library, cathedral, jousting, bath house. Phase 6 empire (250): outpost,
// dragon taming. The build tray shows the requirement; placement refuses with 'Reach N residents first'.
const unlockAt = {
  cottage: 25, granary: 25, produce: 25, smallmarket: 25, square: 25, tavern: 25, mill: 25, bakery: 25, fishery: 25,
  stoneroad: 25, pier: 25, dock: 25, explorership: 25, throne: 25, tower: 25, chamber: 25,
  woodwall: 25, woodgate: 25, wall: 25, gate: 25, stairs: 25, stockpile: 25,
  manor: 50, biggranary: 50, bigproduce: 50, market: 50, sty: 50, butcher: 50, fishmonger: 50, clinic: 50,
  mine: 50, smith: 50, mason: 50, reservoir: 50, noria: 50, aqueduct: 50, diplomacy: 50,
  barracks: 50, archery: 50, ballista: 50, moat: 50, warship: 50,
  chapel: 70, library: 70,
  church: 75, firebrigade: 75, cemetery: 75, caretaker: 75, bigkiln: 75, bigquarry: 75, bigmine: 75,
  drawbridge: 75, stonebridge: 75, cargoship: 75, merchantship: 75,
  bigtreasure: 100, greathall: 100, largetavern: 100, hospital: 100, theatre: 100, fountain: 100,
  bigreservoir: 100, seagate: 100, greekfire: 100, cannon: 100, dragonstakes: 100, siege: 100, troopship: 100,
  jousting: 150, bathhouse: 150, bigfountain: 150, greatlibrary: 150, cathedral: 150,
  outpost: 250, dragonnest: 250, dragonbath: 250, dragonflight: 250, dragondoctor: 250,
}
for (const [type, n] of Object.entries(unlockAt)) if (book[type]) book[type].unlock = n
for (const d of Object.values(book)) if (d.dlc) d.unlock = 25
groups.splice(0, groups.length, 'Castle', 'Town', 'Food', 'Industry', 'Advanced', 'Maritime', 'Dragon', 'Parks')
// Kingdoms work orders and legacy extras are not part of the original 115-entry building count.
export const extras = ['cut', 'warehouse', 'logger', 'explorership', 'warship', 'cannon', 'dragonstakes', 'witchhut']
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
    d.range && `${d.damage} damage / ${d.reload}s · range ${d.range}${d.onlyAir ? ' · flying dragons only' : d.noAir ? ' · cannot hit dragons' : ''}`,
    d.shore && 'Build beside water.',
    d.waterBuild && 'Build on shallow water.',
    d.grass && 'Fertile grass only.',
    d.requires && `Requires ${book[d.requires]?.name || d.requires}.`,
    d.upkeep && `Upkeep ${d.upkeep} gold a year.`,
    d.feast && 'Hold a Great Feast for +20 morale in its area.',
    d.needsIrrigation && 'Needs a Reservoir or Noria in range.',
    d.dlc && 'Parks & Statues DLC building.',
    d.approx && 'Some values are documented Kingdoms approximations.',
  ].filter(Boolean).join('  ')
}
