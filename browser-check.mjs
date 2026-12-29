import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  page.setDefaultTimeout(45000)
  const click = (act) => page.locator(`[data-act="${act}"]`).first().click()
  const expectText = async (sel, text) => page.locator(sel).filter({ hasText: text }).first().waitFor()
  const clickWhen = async (text) => {
    for (let y = 170; y < 720; y += 28) for (let x = 290; x < 1120; x += 28) {
      if (await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, { x, y }) !== 'world') continue
      await page.mouse.move(x, y)
      await page.waitForTimeout(16)
      const hint = await page.locator('#hint p').textContent().catch(() => '')
      if (hint?.includes(text)) { await page.mouse.click(x, y); return { x, y } }
    }
    throw Error('No clickable point for ' + text)
  }
  // Place the Keep by clicking a tile in the live 3D archipelago; the camera then descends to it.
  // `pick` selects one of the non-home large islands (0 = largest) from the rolled map.
  const chooseKeep = async (pick = 0) => {
    await page.waitForFunction(() => window.__tidehold.ui.choosing === true, null, { timeout: 10000 })
    const site = await page.evaluate(async (pick) => {
      const { invalid } = await import('/src/town.js')
      const { X, Z } = await import('/src/world.js')
      const s = window.__tidehold.state
      const big = s.isles.map((c, k) => ({ ...c, k })).filter((c) => c.r >= 18 && c.k !== 0).sort((a, b) => b.r - a.r)
      const c = big[pick % big.length]
      let best = -1, bd = 1e9
      for (let i = 0; i < s.tiles.length; i++) {
        if (invalid(s, 'keep', i)) continue
        const d = Math.hypot(X(i) - c.cx, Z(i) - c.cz)
        if (d < bd) { bd = d; best = i }
      }
      const x = X(best), z = Z(best)
      window.__tidehold.view.setPose({ x, z, zoom: 13, tilt: 0.8, angle: 0.56 })
      return { i: best, x, z, island: c }
    }, pick)
    await page.waitForTimeout(200)
    const pos = await page.evaluate((site) => window.__tidehold.view.project(site.x, 0.32, site.z), site)
    await page.mouse.move(pos[0], pos[1])
    await page.waitForTimeout(200)
    assert.equal(await page.evaluate(() => window.__tidehold.ui.reason), '', 'Keep placement preview should be valid here')
    await page.mouse.click(pos[0], pos[1])
    await page.waitForFunction(() => !window.__tidehold.ui.choosing, null, { timeout: 8000 })
    await page.waitForSelector('#landing.active')
    await page.waitForFunction(() => !window.__tidehold.ui.landing, null, { timeout: 15000 })
    await page.waitForTimeout(300)
    return site
  }

  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5186', { waitUntil: 'commit' })
  // Main menu -> New Game form -> real 3D archipelago picker -> landfall on the chosen island.
  await page.waitForSelector('.main-menu')
  assert.equal(await page.locator('.main-menu [data-act="newgame"]').count(), 1)
  await click('newgame')
  await page.waitForSelector('#kingdom')
  await page.fill('#kingdom', 'Alderwatch')
  await page.selectOption('#mode', 'Paxlon')
  await page.fill('#worldseed', '128')
  await click('startworld')
  await page.waitForFunction(() => window.__tidehold.ui.choosing === true)
  await page.waitForSelector('#placeui', { state: 'visible' })
  assert.equal(await page.locator('#title').isVisible(), false, 'normal HUD is hidden while choosing a site')
  assert.equal(await page.locator('#placeui .place-banner').textContent(), 'Build your Keep near fertile land, trees, and stone.')
  await expectText('#place-name', 'Alderwatch')
  assert.equal(await page.evaluate(() => window.__tidehold.ui.type), 'keep')
  // Camera controls work on the live archipelago: WASD pan, wheel zoom and drag pan.
  const p0 = await page.evaluate(() => window.__tidehold.view.pose())
  await page.keyboard.down('KeyD'); await page.waitForTimeout(420); await page.keyboard.up('KeyD')
  const p1 = await page.evaluate(() => window.__tidehold.view.pose())
  assert(p1.x > p0.x + 2, 'D should pan the map')
  await page.mouse.move(640, 400); await page.mouse.wheel(0, 380); await page.waitForTimeout(140)
  const p2 = await page.evaluate(() => window.__tidehold.view.pose())
  assert(p2.zoom > p1.zoom + 4, 'wheel should zoom out')
  await page.mouse.move(700, 420); await page.mouse.down(); await page.mouse.move(560, 420, { steps: 6 }); await page.mouse.up()
  await page.waitForTimeout(100)
  const p3 = await page.evaluate(() => window.__tidehold.view.pose())
  assert(Math.abs(p3.x - p2.x) > 1.5, 'drag should pan the map')
  // Esc backs out to the setup form with the chosen settings kept.
  await page.keyboard.press('Escape')
  await page.waitForSelector('#kingdom')
  assert.equal(await page.evaluate(() => window.__tidehold.ui.choosing), false)
  assert.equal(await page.inputValue('#kingdom'), 'Alderwatch')
  await click('startworld')
  // Settle on a rolled large island, not the home island, to prove every island is playable.
  const first = await chooseKeep(0)
  const founded = await page.evaluate(() => {
    const s = window.__tidehold.state, keep = Object.values(s.buildings).find((b) => b.type === 'keep')
    return { kingdom: s.kingdom, mode: s.mode, keepWork: keep?.work, keep: keep && { x: keep.i % 192, z: Math.floor(keep.i / 192) }, people: s.people.length, housed: s.people.filter((p) => p.home).length, speed: window.__tidehold.ui.speed, buildings: Object.keys(s.buildings).length, reason: window.__tidehold.ui.reason }
  })
  assert.equal(founded.kingdom, 'Alderwatch')
  assert.equal(founded.mode, 'Paxlon')
  assert(Math.hypot(founded.keep.x - first.island.cx, founded.keep.z - first.island.cz) <= first.island.r * 1.4 + 5, 'Keep should sit on the chosen large island')
  assert(founded.keepWork > 0, 'Keep must still be under construction at landfall')
  assert.equal(founded.people, 5)
  assert.equal(founded.housed, 0, 'settlers arrive without homes')
  assert.equal(founded.buildings, 1, 'only the unfinished Keep exists at landfall')
  assert.equal(founded.speed, 1)
  assert.equal(founded.reason, '')
  await expectText('#title', 'Alderwatch')
  await expectText('.quest', 'Finish your Keep')
  await page.waitForFunction(() => document.querySelectorAll('.person-alert.home').length === 5, null, { timeout: 5000 })
  await click('speed:0')
  // All five settlers start homeless; their markers track them between tiles and stay beneath the HUD panels.
  const markerLayers = await page.evaluate(() => {
    const s = window.__tidehold.state
    const p = s.people.find((v) => !v.home)
    p.path = [p.i + 1]
    p.step = 0.1
    const z = (id) => +getComputedStyle(document.getElementById(id)).zIndex
    return { marker: z('markers'), status: z('status'), dock: z('dock'), map: z('map'), clock: z('clock') }
  })
  assert(
    markerLayers.marker < markerLayers.status && markerLayers.marker < markerLayers.dock && markerLayers.marker < markerLayers.map && markerLayers.marker < markerLayers.clock,
    'need markers must sit under the HUD panels',
  )
  await page.waitForTimeout(80)
  const markerA = await page.locator('.person-alert.home').first().boundingBox()
  await page.evaluate(() => { window.__tidehold.state.people.find((v) => !v.home).step = 0.9 })
  await page.waitForTimeout(80)
  const markerB = await page.locator('.person-alert.home').first().boundingBox()
  assert(Math.hypot(markerB.x - markerA.x, markerB.y - markerA.y) > 2, 'homeless marker should follow the villager between tiles')
  await page.evaluate(() => { const p = window.__tidehold.state.people.find((v) => !v.home); p.path = []; p.step = 0 })

  // Job priority is a simple field list only: People / Workers / Working / Idle, field − / + rows, no workplace list.
  await page.keyboard.press('j'); await expectText('#side', 'Fields')
  const jobText = await page.locator('#side').textContent()
  assert(!/Workplaces/.test(jobText), 'Job priority should list fields only')
  for (const word of ['People', 'Workers', 'Working', 'Idle', 'Construction']) assert(jobText.includes(word), 'Job priority should show ' + word)
  // Construction has no crew cap: all five settlers build, − takes the field to 4 and + puts it back to 5.
  assert.equal(await page.evaluate(() => window.__tidehold.state.people.filter((p) => p.job).length), 5)
  await click('sector:-:Construction'); await page.waitForTimeout(120)
  assert.equal(await page.evaluate(() => window.__tidehold.state.people.filter((p) => p.job).length), 4)
  await click('sector:+:Construction'); await page.waitForTimeout(120)
  assert.equal(await page.evaluate(() => window.__tidehold.state.people.filter((p) => p.job).length), 5)
  await click('autofill'); await page.waitForTimeout(100)
  assert.deepEqual(await page.evaluate(() => window.__tidehold.state.quotas), {})
  await click('close')

  // A road can be placed on any open land next to the Keep; roads only make walking faster.
  await click('group:Town'); await click('build:road')
  await page.waitForFunction(() => document.getElementById('tray').childElementCount === 0, null, { timeout: 3000 })
  const roadTile = await page.evaluate(async () => {
    const { invalid, passable } = await import('/src/town.js'), { entrances, route } = await import('/src/routes.js'), { neighbors } = await import('/src/world.js'), s = window.__tidehold.state
    const keep = Object.values(s.buildings).find((b) => b.type === 'keep')
    // A road tile beside the Keep that the builders at the Keep doors can actually walk to.
    const doors = entrances(s, keep)
    const spots = [...new Set(doors.flatMap((j) => neighbors(j)))].filter((k) => !keep.area.includes(k) && passable(s, k) && !invalid(s, 'road', k))
    let best = -1, score = -1
    for (const k of spots) {
      const n = doors.filter((j) => route(s, j, [k])).length
      if (n > score) { score = n; best = k }
    }
    return best
  })
  assert(roadTile >= 0)
  await page.evaluate((i) => window.__tidehold.center(i), roadTile)
  await page.waitForTimeout(120)
  const roadPos = await page.evaluate((i) => { const v = window.__tidehold.view, q = v.cam.position.clone().set((i % 192) + 0.5, 0.34, Math.floor(i / 192) + 0.5).project(v.cam); return [(q.x + 1) * innerWidth / 2, (1 - q.y) * innerHeight / 2] }, roadTile)
  await page.mouse.move(roadPos[0], roadPos[1]); await page.waitForTimeout(100)
  await expectText('#hint', 'Click to place')
  await page.mouse.click(roadPos[0], roadPos[1])
  const road = await page.evaluate(() => {
    const b = Object.values(window.__tidehold.state.buildings).find((v) => v.type === 'road')
    return b ? { id: b.id, work: b.work } : null
  })
  assert(road)
  await click('speed:4')
  await page.waitForFunction((id) => window.__tidehold.state.buildings[id]?.work === 0, road.id, { timeout: 30000 })
  await click('speed:0')
  // The economy is covered by Node tests; top up wood so the quarry preview can afford its 15 wood cost.
  await page.evaluate(() => { const s = window.__tidehold.state, keep = Object.values(s.buildings).find((b) => b.type === 'keep'); keep.stock.wood = (keep.stock.wood || 0) + 10 })
  // Resource-source placement rules are visible through the real hover preview.
  const probe = await page.evaluate(async () => {
    const { invalid } = await import('/src/town.js'), s = window.__tidehold.state
    return {
      bad: s.tiles.findIndex((t, i) => t.kind === 'grass' && !t.b && invalid(s, 'quarry', i).startsWith('Needs an adjacent')),
      good: s.tiles.findIndex((_, i) => !invalid(s, 'quarry', i)),
    }
  })
  assert(probe.bad >= 0 && probe.good >= 0)
  await click('group:Industry'); await click('build:quarry')
  const hoverTile = async (i) => {
    await page.evaluate((i) => window.__tidehold.center(i), i); await page.waitForTimeout(90)
    const pos = await page.evaluate((i) => { const v = window.__tidehold.view, p = v.cam.position.clone().set(i % 192 + 0.5, 0.34, Math.floor(i / 192) + 0.5).project(v.cam); return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2] }, i)
    await page.mouse.move(pos[0], pos[1]); await page.waitForTimeout(90)
  }
  await hoverTile(probe.bad); await expectText('#hint', 'adjacent stone')
  await hoverTile(probe.good); await expectText('#hint', 'Click to place')
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.__tidehold.center(window.__tidehold.state.capital))
  await page.waitForTimeout(120)

  // A finished hovel houses the five settlers and clears their "needs a home" markers.
  await click('group:Town')
  await click('build:hovel')
  // Pick open ground beside a Keep door that every builder can reach on foot (no road needed).
  const hovelTile = await page.evaluate(async () => {
    const { invalid, passable } = await import('/src/town.js'), { entrances, route } = await import('/src/routes.js'), { neighbors } = await import('/src/world.js'), s = window.__tidehold.state
    const keep = Object.values(s.buildings).find((b) => b.type === 'keep')
    const doors = entrances(s, keep)
    const spots = [...new Set(doors.flatMap((j) => neighbors(j)))].filter((k) => !keep.area.includes(k) && passable(s, k) && !invalid(s, 'hovel', k))
    return spots.find((k) => doors.filter((j) => route(s, j, [k])).length >= 3) ?? spots[0] ?? -1
  })
  assert(hovelTile >= 0)
  await page.evaluate((i) => window.__tidehold.center(i), hovelTile)
  await page.waitForTimeout(120)
  const hovelPos = await page.evaluate((i) => { const v = window.__tidehold.view, q = v.cam.position.clone().set((i % 192) + 0.5, 0.34, Math.floor(i / 192) + 0.5).project(v.cam); return [(q.x + 1) * innerWidth / 2, (1 - q.y) * innerHeight / 2] }, hovelTile)
  await page.mouse.move(hovelPos[0], hovelPos[1]); await page.waitForTimeout(100)
  await expectText('#hint', 'Click to place')
  await page.mouse.click(hovelPos[0], hovelPos[1])
  const site = await page.evaluate(() => {
    const s = window.__tidehold.state, b = Object.values(s.buildings).find((v) => v.type === 'hovel')
    return b ? { id: b.id, work: b.work, i: b.i, w: b.w, h: b.h } : null
  })
  assert(site && site.work > 0)
  await click('speed:4')
  await page.waitForFunction((id) => window.__tidehold.state.buildings[id]?.work === 0, site.id, { timeout: 90000 })
  await page.waitForFunction(() => window.__tidehold.state.people.every((p) => p.home), null, { timeout: 15000 })
  await page.waitForFunction(() => document.querySelectorAll('.person-alert.home').length === 0, null, { timeout: 5000 })
  await page.waitForTimeout(150)
  // Click the finished model through the normal world picking path.
  const pos = await page.evaluate(({ i, w, h }) => {
    const v = window.__tidehold.view, p = v.cam.position.clone().set((i % 192) + (w - 1) / 2 + 0.5, 1.1, Math.floor(i / 192) + (h - 1) / 2 + 0.5).project(v.cam)
    return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2]
  }, site)
  await page.mouse.click(pos[0], pos[1])
  await expectText('#side', 'Hovel')
  await click('speed:0')
  await page.evaluate(() => { const s = window.__tidehold.state, keep = Object.values(s.buildings).find((b) => b.type === 'keep'); keep.stock.stone = (keep.stock.stone || 0) + 10 })
  await click('upgrade')
  await expectText('#side', 'Level II')
  // The new hovel has no Well in range yet, so its residents show blue water-drop bubbles.
  await page.waitForFunction(() => document.querySelectorAll('.person-alert.water').length >= 1, null, { timeout: 5000 })
  // Build a Well within its 5-tile range: the water bubbles clear, then an overdue meal shows the food marker.
  const wellSpot = await page.evaluate(async () => {
    const { place, invalid, all } = await import('/src/town.js')
    const { X, Z } = await import('/src/world.js')
    const s = window.__tidehold.state
    const home = all(s).find((b) => b.type === 'hovel')
    let best = -1, bd = 1e9
    for (let i = 0; i < s.tiles.length; i++) {
      if (invalid(s, 'well', i)) continue
      const d = Math.hypot(X(i) - X(home.i), Z(i) - Z(home.i))
      if (d <= 4.5 && d < bd) { bd = d; best = i }
    }
    if (best >= 0) { place(s, 'well', best, 0, true); s.revision++ }
    return best
  })
  assert(wellSpot >= 0, 'a Well fits within range of the hovel')
  await page.waitForFunction(() => document.querySelectorAll('.person-alert.water').length === 0, null, { timeout: 5000 })
  await page.evaluate(() => { const s = window.__tidehold.state; s.people[0].meal = s.time - 20 })
  await page.waitForFunction(() => document.querySelectorAll('.person-alert.food').length >= 1, null, { timeout: 5000 })
  await click('menu'); await click('save')
  await expectText('#toast', 'Kingdom saved')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tidehold:1')))
  assert(Object.values(saved.buildings).some((b) => b.type === 'hovel' && b.level === 2))

  // Second kingdom from the in-game menu (placed on a different island), then restore the first save.
  await click('menu'); await click('new')
  await page.waitForSelector('#kingdom')
  await page.fill('#kingdom', 'Misthold')
  await page.selectOption('#mode', 'Summon')
  await page.fill('#worldseed', '512')
  await click('startworld')
  const second = await chooseKeep(1)
  await expectText('#goods', 'Job Priority')
  await expectText('#title', 'Misthold')
  assert.equal(await page.locator('#goods .kc-total b').textContent(), '5')
  const secondKeep = await page.evaluate(() => { const k = Object.values(window.__tidehold.state.buildings).find((b) => b.type === 'keep'); return { x: k.i % 192, z: Math.floor(k.i / 192) } })
  assert(Math.hypot(secondKeep.x - second.island.cx, secondKeep.z - second.island.cz) <= second.island.r * 1.4 + 5, 'second Keep should sit on another rolled large island')
  await page.keyboard.press('j'); await expectText('#side', 'Fields'); await click('sector:-:Construction'); await click('sector:+:Construction'); await click('close')
  await page.keyboard.press('x'); await expectText('#hint', 'Fell tree'); await page.keyboard.press('Escape')
  await click('menu'); await click('load'); await click('restore')
  await expectText('#clock', 'Paxlon')
  await expectText('#title', 'Alderwatch')
  for (const name of ['ledger', 'council', 'log', 'help', 'military', 'diplomacy']) { await click(name); await page.waitForSelector('#side h2') }
  await click('menu'); await click('settings'); await click('shadows'); await click('sound'); await click('cycle')
  await page.locator('#modal [data-act="menu"]').click(); await click('resume')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('group:Industry'); await expectText('#tray', 'Quarry')
  assert.deepEqual(errors, [])
  console.log('Chrome passed: main menu, new game form, real-map Keep picker (WASD/wheel/drag/Esc), landfall on chosen island, unfinished Keep, needs-home/food markers, hovel housing, field −/+ controls, quarry adjacency preview, construction, upgrade, save/new/restore, job priorities, felling order, panels, settings, narrow layout.')
} finally { await browser.close() }
