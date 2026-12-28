# Tidehold

A Three.js browser city-builder inspired by the medieval kingdom-building loop of *Kingdoms and Castles*. This is an independent project with original code, procedural models and its own balance. The building catalog and mechanics were expanded using the supplied building research, official wiki extracts, Steam patch notes and 15 gameplay transcripts. See [REFERENCE.md](REFERENCE.md) for the full generated catalog, source notes and approximations.

![Tidehold gameplay — a growing Quiet Hamlet around the finished Keep, with wheat fields, windmill, orchard and townsfolk](docs/screenshots/hamlet.png)

## Screenshots

Every screenshot below is captured from the running game.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/main-menu.png" alt="Tidehold main menu"><br><sub><b>Main menu</b> over a living settlement.</sub></td>
    <td width="50%"><img src="docs/screenshots/new-game.png" alt="New Game setup form"><br><sub><b>New Game</b> — name your kingdom, pick <b>Paxlon</b>, <b>Summon</b> or <b>Vintar</b>, land character and an optional world seed.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/choose-keep.png" alt="Real-map Keep picker over the 3D archipelago"><br><sub><b>Real-map Keep picker</b> — explore the live 3D archipelago — four large islands and a scatter of small islets — with WASD, drag and wheel zoom, then click the patch of land where your Keep should stand.</sub></td>
    <td><img src="docs/screenshots/landfall.png" alt="Landfall camera descent through clouds"><br><sub><b>Landfall</b> — the camera sweeps down through the clouds onto the site you chose.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/keep-construction.png" alt="Keep under construction with settlers"><br><sub><b>An unfinished Keep</b> — five settlers haul materials and raise it stage by stage, with hard hats, scaffolding, dust and material piles.</sub></td>
    <td><img src="docs/screenshots/hamlet.png" alt="Growing hamlet with finished Keep, fields and town square"><br><sub><b>A growing Quiet Hamlet</b> — finished Keep, hovels and cottages, chapel, bakery, charcoal kiln, woodcutter, forester, quarry, windmill, orchard, wheat fields and a Town Square.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/jobs.png" alt="Job Priority panel with crew controls"><br><sub><b>Job Priority</b> — reorder trades and tune each workplace's crew target with − / + or Auto-fill.</sub></td>
    <td><img src="docs/screenshots/build-tray.png" alt="Town build tray with costs and footprints"><br><sub><b>Building catalog</b> — 115 researched original entries plus 3 Tidehold extras across eight categories, with costs, footprints and staffing.</sub></td>
  </tr>
</table>

## Play on Windows

Double-click **Play Tidehold.cmd**. It opens the local Vite server at <http://127.0.0.1:5186/>. Keep the console open while playing. Manual start (Node 22.17+): `npm ci` once, then `npm run dev -- --host 127.0.0.1 --port 5186 --strictPort`. Use Chrome or Edge with WebGL 2 and hardware acceleration.

The page opens on the **main menu**. Choose **New Game**, name your kingdom, pick difficulty, land character and (optionally) a world seed, then **Explore the islands**: the camera opens on the real 3D archipelago — four large islands plus a bunch of small islets on a 128×128 tile world, complete with dense conifer and broadleaf woods, stone and ore. Pan with **WASD or left-drag**, zoom with the **wheel**, and **click a valid patch of land to place your Keep** directly (no flag or minimap) — a cyan-green footprint previews the 3×3 site and the bottom banner explains why a tile is rejected; **R** rotates the Keep and **Esc** returns to the setup form. Clicking a valid tile starts the **Landfall** camera descent through the clouds onto your chosen site, where the **Keep stands unfinished**. The five settlers, 15 wood and 35 bread you land with are all you start with, so the Keep, roads, Hovels, farms and everything else are yours to build. **Buildings never need a road nearby:** you may build anywhere on an island that holds your Keep or an Outpost. Roads are purely a transport upgrade — villagers can walk over open ground, but Roads roughly double walking speed, Stone Roads triple it, and pathfinding prefers them. Keep stock stays usable while the Keep is a building site; finishing its 24 builder-labour (up to 3 builders) completes it, and each finished Treasure Room, Large Treasure Room, Chamber of War or Great Hall adds a visible turret to the Keep. Difficulty names follow the original research:

- **Paxlon** — no scheduled raids.
- **Summon** — easier raids, the default.
- **Vintar** — larger, more frequent fleets.

Saves use one browser-local slot tied to the exact address, port and browser profile. Save from the menu before closing. Creating or loading a game replaces unsaved changes. Older saves are migrated: single-tile cottages become Hovels, old townhouses become Cottages, and taxes stay disabled until a Treasure Room is built.

## Controls

| Input | Action |
|---|---|
| Left drag / WASD | Pan camera |
| Right drag / Q, E | Rotate and tilt |
| Mouse wheel | Zoom |
| Left click | Place / inspect building, resident or tile |
| **R** | Rotate placement |
| Shift + click | Repeat placement |
| Right click / Esc | Cancel placement or close a panel; Esc opens the menu |
| **X** | Mark trees for felling |
| **J** | Job priorities: reorder trades, set workplace crew with − / +, Auto-fill |
| Home | Return to Keep |
| Space | Pause / resume |
| 1 / 2 / 3 | 1×, 2×, 4× simulation speed |

While choosing your landing site on a new map, **WASD** or left-drag pans the archipelago, the **wheel** zooms, **R** rotates the Keep, **click** places it on a valid tile, and **Esc** returns to setup. The picker needs no flag or minimap — you are looking at the real world you will play in.

## What is in the game

**Catalog — 115 original-entry buildings + 3 Tidehold extras.** The 115 follow the supplied research: 18 Castle, 10 Town, 18 Food, 12 Industry, 19 Advanced Town, 9 Maritime, 4 Dragon Taming, plus the player-built Merchant Ship and 24 Parks & Statues DLC entries. The extras are two convenience keys and a temporary order: Woodcutter, Storehouse and Fell tree. **Rock Removal** is a temporary work order. All entries are reachable from the eight category buttons in the HUD. DLC costs are not published; those entries use equivalent Garden/statue costs and are marked as estimates.

**Visuals rebuilt from the visual guide.** Every procedural building was rebuilt against the supplied *Kingdoms and Castles — Every Building Visual Guide* (115 in-game reference photos). The palette and silhouettes now follow those photos: pale grey blocky castle stone with violet roofs and blue crest shields for the Keep, towers, gates, Keep upgrades, Outpost, and Advanced Town landmarks; warm timber-and-plaster town houses with terracotta or golden thatch roofs, striped market awnings, white cobble roads and dark timber planks; lime-green crop rows, apple orchards, windmill with orange cap; white timber-framed granaries and waterworks with bright blue water; earth-mound charcoal kilns, timber mine portals and quarry cranes; white crenellated enclosures with red dragons; and dark-green hedged lawns with pale stone statues for the Parks & Statues DLC.

**Construction is visible.** Up to three block villagers are assigned to a site. They walk from stores carrying batches of wood, stone or other materials, wait at the site, then work with a swinging tool. The structure rises through staged geometry (foundation, scaffold frame, partial walls and floors, roof) while dust puffs and chips drift around the site. Hover the site to see queued deliveries and worker status. Each building has its own procedural silhouette, colour scheme and details; materials open/close as workers arrive.

**Kingdom panel in the bottom right.** The HUD follows the original game's kingdom status panel, styled in the same deep blue: a header with the crest, kingdom name, settlement tier and year; the population total with Idle and Beds; a Job Priority button; three 0–100 gauges for Happiness, Health and Building Integrity; a Tax Rate stepper (0–30%, unlocked by a Treasure Room); and the two-row resource grid — Wood, Stone, Charcoal, Food / Iron, Tools, Pigs, Gold — with a yellow ! warning when something needs attention. The circular minimap sits in the bottom-left corner above the clock, and the build dock stays bottom-centre. Marked trees show a little felling axe above their crown until a woodcutter fells them. The world is a **128×128 archipelago**: four large islands (the home island plus three neighbours) and a bunch of small islets, every settleable island stocked with stone, iron and trees.

**Housing, visitors and babies drive growth.** A house adds its beds the moment it is **finished** (Hovel 5, Cottage 12, Manor 25; upgrades double them) — while it is a building site it adds nothing. The five landing settlers arrive without homes. **Visitors** arrive in groups of 2–9 (more when the kingdom is happy) and look around for 14 seconds; they decide to stay only if they enjoyed their visit — 48%+ happiness — with a spare bed and stored food (two meals per resident are kept in reserve). **Babies** are born in finished houses that have two grown residents, a free bed, 55%+ happiness and food, one every 45 seconds per house; residents are spread evenly over houses so families have room, children stay with their family, do not work, and grow up into workers after four days. A villager with no bed shows a house marker over their head; a villager whose meal is overdue or who is hungry shows a utensils marker. Terrain reads fertility by colour: deeper greens are the most fertile soil, pale greens ordinary, tan the poorest, so greener tiles on any island are better farmland.

**Interconnected economy, matching the researched resources.** 13 goods: wood, stone, bread, meat, prepared fish, fish, fruit, grain, pigs, charcoal, iron, tools and gold. As in *Kingdoms and Castles*, the HUD tracks the main resources in two rows: **Wood** (cut trees with X — marked trees grow a little axe — or a Woodcutter/Forester), **Stone** (Quarry beside pale rock), **Charcoal** (Charcoal Maker: 1 wood → 2 charcoal), **Food** (meals across wheat/bread, fruit, fish and meat), **Iron** (Iron Mine beside rust-brown ore), **Tools** (Blacksmith: iron + charcoal; they speed up quarries, mines and foresters, equip recruits and help Butchers and Fishmongers), **Pigs** (Swineherd, for the Butcher) and **Gold** (Treasure Room taxes at 0–30%, Dock trade and Greyhaven deals). Production is worker-driven and may fail from missing inputs, storage limits, blocked routes, winter, drought or full inventories.

**Job Priority that actually changes staffing.** Open the Job Priority panel with **J**. The original game uses a ranked job list: jobs at the top get idle workers first, and when nobody is idle, workers leave lower-ranked jobs for higher ones. Tidehold keeps that ordering and adds direct control: every workplace row shows `staff / target`, with **− / +** buttons. **+** raises the target by one, or — if the workplace is already at its maximum but short-staffed — boosts that specific workplace and promotes its trade up the list until it pulls a worker from a lower-ranked trade. **−** lowers the target and frees a worker; setting a target to 0 closes the workplace without demolishing it. **Auto-fill all** clears custom targets. The panel also shows free workers, each trade's staff/target/max totals, and lets you move trades up or down. Pausing a building in its info panel sets its target to zero workers until resumed.

**Resource extractors must sit by their source.** Quarry and Iron Mine (and Large Quarry / Large Iron Mine) must touch a usable stone or ore deposit, including diagonally. Woodcutter and Forester must be beside a real grove with at least **3 trees within 2 tiles** of their footprint. The tile info panel tells you the remaining resource and what is required; invalid placement explains whether it needs an adjacent deposit or a grove.

- **Food:** Farm (wheat; soil quality and adjacent staffed Windmill add yield), Orchard (apples; never floods), Windmill (+3 to adjacent wheat only), Baker (1 wheat + 1 charcoal → 5 bread), Fishing Hut (boat catch), Fishmonger (1 fish + 1 tool → 4 prepared fish), Swineherd (wheat → pigs), Butcher (1 pig + 1 tool → 4 meat), Small Granary / Granary (protect grain), Produce Storage / Large Produce Storage (protect fruit), Small Market / Market.
- **Industry:** Quarry / Large Quarry and Iron Mine / Large Iron Mine (finite stone/ore deposits), Forester (replants trees), Charcoal Maker / Large Charcoal Maker (2 wood → 4 charcoal), Blacksmith (iron + charcoal → tools), Mason (repairs damage), Small Stockpile / Stockpile, Rock Removal.
- **Water:** Reservoir / Large Reservoir and Noria irrigate barren soil within radius; Aqueduct is a walkable channel segment. Fountains and Bath House require irrigation; Bath House boosts morale over a wide area.
- **Town and services:** Hovel/Cottage/Manor use 1/2/4 household heads and charcoal; Well, Garden, Chapel/Church/Cathedral, Library/Great Library (knowledge raises morale over time), Clinic/Hospital, Cemetery with Caretaker, Fire Brigade, Tavern/Large Tavern, Town Square festivals, Theatre, Jousting Arena, four statues.
- **Castle and coastline:** Keep, Wood Castle Block/Gate, Stone Castle Block/Gate, Castle Stairs, Archer Tower, Ballista Tower, Greek Fire Tower, Treasure Room/Large Treasure Room, Chamber of War, Great Hall, Hall of Diplomacy, Moat, Barracks, Archer School, Siege Workshop. Maritime: Outpost, Dock, Pier, Bridge, Stone Bridge, Drawbridge, Sea Gate, Transport Ship, Troop Transport Ship, Merchant Ship.
- **Dragon Taming:** Dragon Nest, Dragon Bath, Dragon Flight Training, Dragon Doctor (all marked as approximate because build costs were never published).
- **Parks & Statues DLC:** nine statues and fifteen parks, rendered with distinct procedural props and providing the shared garden-style +3 morale in a 4-tile radius.

**Population, happiness and progression.** Each resident is a person with a name, home, job, health, morale, meal timer, diet variety and cargo state. They commute and eat from real stores. Growth comes from visitors who enjoy their stay and from babies born in settled households (see above), so spare beds and food are the main limits. Taxes require a finished Treasure Room and are set from 0–30% in the bottom-right kingdom panel; services, homelessness, unemployment, smoking kilns, sickness and food variety affect morale. People can die, become sick, leave, bury in cemeteries, or be converted by Cathedral bells. Settlement titles follow the original game's rise: **Quiet Hamlet** (5), **Small Village** (25), **Burgeoning Town** (100), **Bustling City** (250), then Large City, Thriving Kingdom, Magnificent Kingdom and Kingdom of the Gods, each announced when first reached. As in the original, residents begin demanding a **Tavern** above 50 people and a **Church or Library** above 70 (−10 morale each until built). The objective trail follows a normal run: Keep → road → Hovel → Farm → Quarry → Forester → Well → Charcoal Maker → Granary → Small Village → Orchard → Windmill → Baker → Town Square → Tavern → Market → Treasure Room → Iron Mine → Blacksmith → Burgeoning Town → Chamber of War → Archer Tower → Chapel/Library → Clinic → Bustling City → Theatre → Hospital → Cathedral/Great Library. Charcoal Makers require a Forester (as in the original) and dragon taming buildings require a Great Library. A building can never be placed so that it walls a neighbour (or itself) in without an entrance.

**Military and threats, starting later in the game.** Build gates and walls, staff Archer/Ballista towers and mobile archer schools, fund Barracks guards, fight Viking landers, ogres and dragons. Raids, storm-sparked fires and fevers stay away during the peaceful opening: fleets only begin once the settlement has reached **100 residents** (peak) **and** you have raised real defences — a finished Archer Tower, Barracks, Archer School, Ballista or Greek Fire Tower — and you always get a **45-second warning** ("Scouts report a fleet") before the first raid lands. Storms only start fires and natural illness/marsh fever only begin after the 100-resident threshold. First waves are small (about four raiders on Summon) and grow by wave and population, so one staffed tower and a few guards can hold them off. **Fires are fought by villagers:** up to four people drop their work and carry buckets from a Well within 5 tiles of the burning building; if no well covers the fire they run to the nearest shore for sea water and back. Each bucket removes 10 fire, rain slowly drowns a fire, and a staffed Fire Brigade puts fires out in its radius at once. Dead bodies left unburied can spread disease. Greyhaven develops its own farm/housing base, trades, accepts gifts, allies at 70 trust and can declare war. A staffed Dock welcomes merchants with limited buy/sell orders.

## Code and checks

Simulation is rendered from serializable state at a fixed 250 ms tick; rendering, input and UI are separate. `src/catalog.js` is the single source of prices, sizes, jobs, production and requirements. `src/town.js` owns placement validity, stores, costs, building life cycle and helpers. `src/people.js`, `src/work.js`, `src/routes.js`, `src/council.js` and `src/combat.js` run the simulation. `src/models.js` builds every procedural model, staged construction scaffold, dust and block-person animation. `src/game.js` adds weather, diplomacy, ruins, corpses and persistence. `window.__tidehold` exposes the live state, UI state and `view` for local Playwright checks and model galleries.

- `npm test` — 34 Node simulation tests, including 115-building plot viability, crew +/− controls, source adjacency, founding, two-season growth, multi-builder delivery, winter storage, taxes, celebration, trade, water, fire, burial, save migration, deterministic save/load, settlement titles, Tavern/Church demands, progression prerequisites, threat gating (no raids, storm fires or illness before 100 residents; no fleets without defences; 45-second warning), finished houses adding beds, visitors staying only after an enjoyable visit, babies growing into workers, firefighting with well water and sea water, the large archipelago (3–5 big islands plus small islets, each with a Keep site and trees) and road-free building.
- `npm run test:browser` — Playwright Core + installed Chrome against the local server. Covers the main menu, New Game form, real-map Keep picker (WASD pan, wheel zoom, drag pan, Esc back), landfall on a chosen island, the Keep arriving unfinished, needs-home and hunger markers, a Hovel housing the settlers, eight categories, crew +/− controls and Auto-fill, a road beside the Keep (no road needed for buildings), quarry adjacency preview, construction timing, opening a building panel, upgrade, save/new-game/restore, job priorities, felling order, panels, settings and narrow layout.
- `npm run build` — Vite production bundle in `dist/` for static HTTP hosting.
- `npm run reference` — regenerates `REFERENCE.md` from the catalog, including approximation notes and sources.

## Scope and limitations

The models, names and gameplay are an original approximation, not a copy of Lion Shield's code or art. Worker counts, build times and production cycles are scaled for Tidehold's fast 60-second day. Many original price/cost values are reproduced from the research; unpublished values (most DLC, some large variants, Dragon Taming, Sea Gate, Siege Workshop, Hospital/Large Fountain, Rock Removal) are explicitly approximated in `REFERENCE.md`. Large Quarries/Mines must sit adjacent to a deposit but do not sit on top of one; emplacements can stand alone rather than requiring a stacked block; wall auto-joining and full tower stacking are visual approximations. Transport ships are dock-adjacent floating stores; Transport Cart, Exploration Ship and Catapult are not separate mobile units. The full original “every villager and resource” fidelity, large multi-island diplomacy and hundreds-of-troops battles are beyond this version. The original Armaments resource is folded into direct iron and tool costs, and island building rights follow your Keep and Outposts rather than expanding tile-by-tile along roads.

Three.js and Vite are MIT licensed. Interface icons include Lucide (ISC/MIT); fonts are Cinzel and Nunito Sans (SIL OFL). All game geometry is generated in code; no proprietary game assets or soundtrack are included.
