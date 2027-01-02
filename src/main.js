import '@fontsource/cinzel/latin-700.css'
import '@fontsource-variable/nunito-sans/wght.css'
import './style.css'
import * as T from 'three'
import { view, tileY } from './view.js'
import { scenery, preview } from './models.js'
import { game, step, restore, diplomacy, found, merchant, witchAct, fleetAct, WITCH_SPELLS } from './game.js'
import { book, rules, amounts, kingdomName, DEFAULT_KINGDOM } from './catalog.js'
import { invalid, size, place, remove, improve, discard, hasTreasury, soilName, reach, all, ready, passable } from './town.js'
import { assign, recruit, adjustSector, adjustCrew, autofillJobs, freeStuck, blockedReport } from './people.js'
import { celebrate, council } from './council.js'
import { doResearch, feast } from './kingdom.js'
import { index, X, Z, N, mid, distance } from './world.js'
import { setup, renderUI, slot, renderMarkers, setThumbnailer, townIssue } from './ui.js'
const $ = (id) => document.getElementById(id),
  canvas = $('world'),
  v = view(canvas),
  draw = scenery(v)
setup()
// Renders each procedural building once into a small transparent thumbnail for the build menu cards.
function makeThumbnails() {
  const cache = new Map()
  let renderer
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(132, 132, false)
    renderer.setClearColor(0x000000, 0)
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.outputColorSpace = T.SRGBColorSpace
  } catch {
    return () => ''
  }
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 200),
    sun = new T.DirectionalLight(0xffe3b3, 2.6),
    sky = new T.HemisphereLight(0xbdd3e6, 0x8a7a5c, 0.7),
    box = new T.Box3(),
    mid = new T.Vector3(),
    span = new T.Vector3()
  sun.position.set(8, 14, 10)
  scene.add(sun, sky)
  return (type) => {
    if (cache.has(type)) return cache.get(type)
    let url = ''
    try {
      const group = preview(type)
      scene.add(group)
      box.setFromObject(group)
      box.getCenter(mid)
      box.getSize(span)
      const fit = Math.max(span.x, span.y, span.z, 0.5)
      cam.left = -fit * 0.58
      cam.right = fit * 0.58
      cam.top = fit * 0.58
      cam.bottom = -fit * 0.58
      cam.position.set(mid.x + fit * 1.2, mid.y + fit * 1.05, mid.z + fit * 1.2)
      cam.lookAt(mid)
      cam.updateProjectionMatrix()
      renderer.render(scene, cam)
      url = renderer.domElement.toDataURL('image/png')
      scene.remove(group)
      group.traverse((m) => {
        if (m.isInstancedMesh) {
          m.dispose()
          if (m.userData.own) m.geometry.dispose()
        }
      })
    } catch (e) {
      console.warn('thumbnail failed', type, e)
    }
    cache.set(type, url)
    return url
  }
}
setThumbnailer(makeThumbnails())
const u = {
  speed: 0,
  prior: 1,
  modal: 'mainmenu',
  back: 'mainmenu',
  choosing: false,
  newGame: null,
  landing: null,
  panel: '',
  group: '',
  type: '',
  rot: 0,
  reason: '',
  cycle: true,
  shadows: true,
  sound: true,
}
let s = game(),
  dirty = true,
  accum = 0,
  last = performance.now(),
  hudTime = 0,
  pointer,
  drag,
  timer,
  audio
const keys = new Set()
function ping(value = 520) {
  if (!u.sound || !window.AudioContext) return
  audio ??= new AudioContext()
  const tone = audio.createOscillator(),
    volume = audio.createGain(),
    now = audio.currentTime
  tone.frequency.value = value
  tone.frequency.exponentialRampToValueAtTime(value * 0.55, now + 0.06)
  volume.gain.setValueAtTime(0.035, now)
  volume.gain.exponentialRampToValueAtTime(0.0001, now + 0.105)
  tone.connect(volume).connect(audio.destination)
  tone.start()
  tone.stop(now + 0.11)
}
function notice(msg) {
  $('toast').textContent = msg
  $('toast').classList.add('visible')
  clearTimeout(timer)
  timer = setTimeout(() => $('toast').classList.remove('visible'), 3400)
}
function close() {
  Object.assign(u, {
    group: '',
    panel: '',
    type: s.founding ? 'keep' : '',
    reason: '',
    detail: '',
    id: 0,
    rot: 0,
  })
  dirty = true
}
function show(panel, id) {
  close()
  u.panel = panel
  u.id = id
}
// Clicking the town-issue alarm tries to help: start placing the cure (clinic/hospital, tavern, chapel…)
// or clear a blocked path by removing nearby walls / cancelling an unreachable site for free.
function fixTownIssue() {
  if (s.enemies.some((e) => e.kind !== 'wolf')) {
    show('military')
    return
  }
  const issue = townIssue(s)
  if (!issue) {
    show('council')
    return
  }
  const startPlacing = (type, why) => {
    u.group = book[type].group
    u.type = type
    u.rot = 0
    center()
    dirty = true
    notice(`Placing a ${book[type].name} — ${why}. It needs ${amounts(book[type].cost) || 'no materials'}.`)
  }
  if (issue === 'Illness in town') {
    const hasClinic = all(s).some((b) => b.type === 'clinic' && ready(b))
    const type = hasClinic ? 'hospital' : 'clinic'
    if (book[type]) startPlacing(type, 'clean water and treatment help the sick')
    return
  }
  if (issue === 'Peasants want a Tavern') {
    startPlacing('tavern', 'a Tavern lifts morale')
    return
  }
  if (issue === 'Build a Church or Library') {
    const type = all(s).some((b) => b.type === 'throne' && ready(b)) ? 'chapel' : 'library'
    startPlacing(type, 'faith and learning lift morale')
    return
  }
  if (issue === 'Food running low') {
    show('food')
    notice('Food is running low — see the reasons and what to do.')
    return
  }
  if (issue === 'Check storage access') {
    show('ledger')
    notice('Stores are full — build a Storehouse, Granary or Stockpile.')
    return
  }
  if (issue === 'Blocked path') {
    // Show the full report first: who is stuck, what they try to reach, why the way is closed and what to do.
    // Its "Clear the way for me" button runs unblock().
    if (blockedReport(s).length) show('blocked')
    else notice('No blocked workers right now — the way is clear.')
    dirty = true
    return
  }
  show('council')
}
// "Clear the way for me": the one-click fix in the Blocked path report. First frees anyone standing on a tile
// that cannot be walked on (a plot change or a removed pier), then clears walls near the blocked target, or
// cancels the unreachable site for free and reassigns its workers.
function unblock() {
  const freed = freeStuck(s)
  const stuck = s.people.find((p) => p.status === 'No path')
  if (!stuck) {
    if (freed) {
      s.revision++
      dirty = true
      notice(`Moved ${freed} stuck resident${freed === 1 ? '' : 's'} out to open ground.`)
    } else notice('No blocked workers right now — the way is clear.')
    return
  }
  const target = s.buildings[stuck.job] || s.buildings[stuck.home]
  let removed = 0
  if (target)
    for (const b of [...all(s)])
      if (['wall', 'woodwall', 'moat', 'gate', 'woodgate'].includes(b.type) && distance(b.i, target.i) <= 3) {
        remove(s, b)
        removed++
      }
  if (!removed) {
    const site = s.buildings[stuck.job]
    if (site && site.work) remove(s, site)
    stuck.job = 0
    stuck.dest = null
    stuck.rev = -1
    assign(s)
  }
  s.revision++
  center(stuck.i)
  dirty = true
  const why = stuck.status === 'No path' && target?.work ? ' (no walking path from the Keep — build a bridge to that island next time)' : ''
  notice(
    removed
      ? `Cleared ${removed} blocking wall${removed === 1 ? '' : 's'} around the ${book[target?.type]?.name || 'site'}.`
      : `Cancelled the unreachable site and freed the stuck worker${why}.`,
  )
}
function center(i = s.capital) {
  v.focus.set(X(i), 0, Z(i))
  v.update()
  dirty = true
}
function stopChoosing() {
  u.choosing = false
  $('ui').classList.remove('choosing')
}
function swap(state) {
  s = state
  clearTimeout(timer)
  $('toast').classList.remove('visible')
  pointer = null
  close()
  stopChoosing()
  u.modal = ''
  u.landing = null
  u.speed = s.founding ? 0 : 1
  u.hideGoal = false
  accum = 0
  center()
}
const CHOOSE_POSE = { zoom: 50, tilt: 0.82, angle: 0.56 }
function startChoosing() {
  u.choosing = true
  u.modal = ''
  u.speed = 0
  u.type = 'keep'
  u.rot = 0
  u.reason = ''
  u.detail = ''
  // The picker shows the whole map without fog; the world is larger than the screen, so pan to explore islands.
  s.fogOff = true
  v.setPose({ x: s.home.x, z: s.home.z, ...CHOOSE_POSE })
  $('ui').classList.add('choosing')
  dirty = true
}
function startLanding(name, site) {
  // Descend from wherever the player was looking on the map to the Keep site, through the clouds.
  u.landing = { start: performance.now(), center: site, name, from: v.pose() }
  const el = $('landing')
  $('landing-name').textContent = name
  el.classList.remove('active')
  void el.offsetWidth
  el.style.opacity = '1'
  el.classList.add('active')
  u.speed = 0
}
// Open the New Game form. A fresh start rolls a random kingdom name that the player can edit;
// coming back from the island picker keeps what was typed.
function openNewGame(fresh = true) {
  const prev = u.newGame
  u.newGame = fresh
    ? { mode: prev?.mode || 'Summon', woods: prev?.woods || 1, seed: '', name: kingdomName() }
    : { mode: prev?.mode || 'Summon', woods: prev?.woods || 1, seed: prev?.seed || '', name: prev?.name || kingdomName() }
  u.modal = 'new'
}
function action(cmd) {
  const parts = cmd.split(':'),
    a = parts[0],
    val = parts[1],
    extra = parts[2],
    b = s.buildings[u.id]
  dirty = true
  switch (a) {
    case 'help':
    case 'military':
    case 'ledger':
    case 'council':
    case 'food':
    case 'log':
    case 'diplomacy':
    case 'blocked':
    case 'advisors':
    case 'achievements':
      show(u.panel === a ? '' : a)
      break
    case 'research':
      notice(doResearch(s, val) ? 'Research started. Its bonus applies when the study ends.' : 'Needs a staffed Great Library, enough gold and no other study in progress.')
      break
    case 'feast':
      notice(
        feast(s, b)
          ? 'Great Feast! Homes near the Great Hall gain +20 happiness for two days.'
          : 'A feast needs grain, fruit, a finished Great Hall and no feast already running.',
      )
      break
    case 'jobs':
      // Re-run staffing before opening, so a newcomer who has just arrived is already listed and can be put to work.
      if (u.panel !== 'jobs') assign(s)
      show(u.panel === 'jobs' ? '' : 'jobs')
      break
    case 'guide':
      u.modal = ''
      show('help')
      break
    case 'mainguide':
      u.modal = ''
      show('help')
      break
    case 'mainmenu':
      stopChoosing()
      u.modal = 'mainmenu'
      u.back = 'mainmenu'
      break
    case 'newgame':
      stopChoosing()
      u.back = 'mainmenu'
      openNewGame()
      break
    case 'menu':
      stopChoosing()
      u.back = 'menu'
      u.modal = 'menu'
      break
    case 'backsetup':
      stopChoosing()
      openNewGame(false)
      break
    case 'new':
      // Esc in the island picker goes back to setup with the typed name; "New kingdom" from the menu rolls a random name.
      if (u.choosing) {
        stopChoosing()
        openNewGame(false)
      } else {
        stopChoosing()
        if (u.modal === 'menu') u.back = 'menu'
        openNewGame()
      }
      break
    case 'settings':
      if (u.modal === 'menu') u.back = 'menu'
      u.modal = 'settings'
      break
    case 'mainsettings':
      u.back = 'mainmenu'
      u.modal = 'settings'
      break
    case 'mainload':
      try {
        if (localStorage.getItem(slot)) { u.back = 'mainmenu'; u.modal = 'load' }
        else notice('No save in this browser yet.')
      } catch { notice('Browser storage is unavailable.') }
      break
    case 'resume':
    case 'cancel':
      u.modal = ''
      break
    case 'save':
    case 'load':
    case 'write':
    case 'restore': {
      try {
        const old = localStorage.getItem(slot)
        if (a === 'load') {
          if (old) { u.back = 'menu'; u.modal = 'load' }
          else notice('No save in this browser yet.')
          break
        }
        if (a === 'save' && old) {
          u.back = 'menu'
          u.modal = 'overwrite'
          break
        }
        if (a === 'restore') {
          swap(restore(old))
          notice('Kingdom restored.')
          break
        }
        localStorage.setItem(slot, JSON.stringify(s))
        u.modal = ''
        notice('Kingdom saved in this browser.')
      } catch {
        notice('Save unavailable. Check your browser storage or save data.')
      }
      break
    }
    case 'sound':
    case 'cycle':
    case 'shadows':
      u[a] = !u[a]
      v.renderer.shadowMap.enabled = u.shadows
      break
    case 'startworld': {
      const name = ($('kingdom')?.value || '').trim().slice(0, 24) || kingdomName()
      const mode = $('mode')?.value || 'Summon', woods = +$('woods')?.value || 1
      const raw = Number($('worldseed')?.value || 0)
      if (raw && (!Number.isInteger(raw) || raw < 1 || raw > 999999)) { notice('World seed must be 1–999999, or leave it blank.'); break }
      u.newGame = { name, mode, woods, seed: raw || '' }
      const seed = raw || Math.ceil(Math.random() * 999999)
      const next = game(seed, mode, woods, true)
      next.kingdom = name
      swap(next)
      startChoosing()
      break
    }
    case 'rename': {
      // Open the rename dialog with the current name in an editable field (works in game and from the menu).
      u.back = u.modal === 'menu' ? 'menu' : ''
      u.modal = 'rename'
      setTimeout(() => {
        const el = $('rename-name')
        if (el) {
          el.focus()
          el.select()
        }
      }, 60)
      break
    }
    case 'namesave': {
      // Save the edited name; a blank field falls back to a freshly rolled random name.
      const typed = ($('rename-name')?.value || '').trim().slice(0, 24),
        clean = typed || kingdomName()
      s.kingdom = clean
      notice(`Your kingdom is now called ${clean}.`)
      u.modal = u.back || ''
      break
    }
    case 'namerandom':
    case 'newrandom': {
      const el = $(a === 'namerandom' ? 'rename-name' : 'kingdom'),
        fresh = kingdomName()
      if (el) {
        el.value = fresh
        el.focus()
      }
      if (a === 'newrandom' && u.newGame) u.newGame.name = fresh
      break
    }
    case 'hideGoal':
      u.hideGoal = true
      break
    case 'home':
      center()
      break
    case 'locate':
      center(+val)
      break
    case 'speed':
      if (u.speed) u.prior = u.speed
      u.speed = +val
      break
    case 'group': {
      const g = u.group
      close()
      if (g !== val) u.group = val
      break
    }
    case 'build':
      if (s.founding) return
      u.type = val
      u.rot = 0
      break
    case 'rotate':
      u.rot = (u.rot + 1) % 4
      break
    case 'close':
      close()
      break
    case 'person':
      show('person', +val)
      break
    case 'drop':
      discard(s, val)
      break
    case 'cut':
      if (place(s, 'cut', +val)) {
        assign(s)
        close()
        notice('Tree marked for cutting.')
      }
      break
    case 'tax':
      if (!hasTreasury(s)) notice('Build a Treasure Room before collecting taxes.')
      else {
        s.tax = Math.min(rules.taxMax, Math.max(0, s.tax + Number(val)))
        // Taxes lower happiness by the wiki table: recompute mood right away so the effect is visible.
        council(s)
      }
      break
    case 'festival':
      notice(
        celebrate(s, b)
          ? 'Festival started. Visitors arrive when it ends in one season (3 days).'
          : 'Needs 50 gold and an available square.',
      )
      break
    case 'fixtown':
      fixTownIssue()
      break
    case 'unblock':
      unblock()
      break
    case 'sector': {
      if (!adjustSector(s, extra, val === '+' ? 1 : -1))
        notice(val === '+' ? 'No more workers can be added to that job.' : 'No worker in that job to remove.')
      break
    }
    case 'crew': {
      const workplace = s.buildings[+extra]
      if (!workplace || !adjustCrew(s, workplace, val === '+' ? 1 : -1))
        notice(val === '+' ? 'That job is full — or nobody is free to move.' : 'That workplace has no worker to remove.')
      break
    }
    case 'autofill':
      autofillJobs(s)
      notice('Auto-staffed every job and cleared manual counts.')
      break
    case 'trade':
      notice(merchant(s, val) ? 'Trade complete.' : 'Check supplies, storage and dock staff.')
      break
    case 'witch': {
      const ok = witchAct(s, val, extra)
      if (val === 'knock') notice(ok ? "You knock on the witch's door. She wakes and sets her first request." : 'The witch is already awake.')
      else if (val === 'give') notice(ok ? 'The witch accepts the gift and warms to you.' : 'You cannot pay her request yet: check your stores.')
      else if (val === 'cast') {
        const sp = WITCH_SPELLS.find((x) => x.id === extra)
        notice(ok ? `${sp?.name || 'Spell'} cast!` : 'The spell is not ready: check her trust, the gold cost and the cooldown.')
      }
      break
    }
    case 'toggle':
      if (b) {
        b.paused = !b.paused
        assign(s)
      }
      break
    case 'recruit':
      if (!recruit(s, b)) notice('Needs a free worker, 2 gold, 1 armament and a vacant post.')
      break
    case 'dismiss': {
      const p = s.people.find((p) => p.id === +val)
      if (p) {
        p.guard = p.archer = 0
        p.ship = 0
        p.landed = false
      }
      assign(s)
      break
    }
    case 'fleet': {
      const [, id, act, arg] = cmd.split(':')
      if (fleetAct(s, +id, act, arg)) {
        assign(s)
        const last = s.log[0]
        if (last) notice(last.text)
      } else
        notice(
          act === 'embark'
            ? 'No guards or archers are free to board — recruit some at a Barracks or Archer School.'
            : act === 'disembark'
              ? 'No soldiers are aboard to disembark.'
              : `Needs an idle warship, ${act === 'capture' ? '3 soldiers aboard' : 'a soldier aboard'}, a discovered rival kingdom and a sea route.`,
        )
      break
    }
    case 'warnremove':
      if (b?.type === 'warship' && b.voyage) {
        notice('Bring the warship home before you demolish it.')
        break
      }
      u.modal = 'remove'
      break
    case 'remove': {
      const previous = s.log[0]
      if (b) remove(s, b)
      if (s.log[0] !== previous) notice(s.log[0].text)
      assign(s)
      u.modal = ''
      close()
      break
    }
    case 'warnwar':
      u.warWho = +(val || 0)
      u.modal = 'war'
      break
    case 'deal':
      u.modal = ''
      if (!diplomacy(s, val, +(extra || 0))) notice('Check gold, supplies and storage space.')
      break
    case 'upgrade':
    case 'repair':
      if (b && !improve(s, b, a === 'repair')) notice('Insufficient materials.')
      break
  }
}
$('ui').onclick = (e) => {
  const cmd = e.target.closest('[data-act]')?.dataset.act
  if (cmd) {
    action(cmd)
    ping()
  }
}
// Enter confirms the rename dialog and the New Game form, so names can be typed and saved by keyboard.
$('ui').onkeydown = (e) => {
  if (e.key !== 'Enter') return
  const id = e.target?.id
  if (id === 'rename-name') {
    e.preventDefault()
    action('namesave')
  } else if (id === 'kingdom' && u.modal === 'new') {
    e.preventDefault()
    action('startworld')
  }
}
$('mapbtn').onclick = (e) => {
  const r = $('mini').getBoundingClientRect(),
    i = index(
      Math.floor(((e.clientX - r.left) * N) / r.width),
      Math.floor(((e.clientY - r.top) * N) / r.height),
    )
  if (i >= 0) center(i)
}
function target(e) {
  return v.pick(e.clientX, e.clientY, u.type === 'bridge' ? 0 : 0.32)
}
function click(e) {
  if (u.landing) return
  const i = target(e)
  if (u.type) {
    const err = invalid(s, u.type, i, u.rot)
    if (err) {
      notice(err)
      return
    }
    if (s.founding) {
      if (found(s, i, u.rot)) {
        stopChoosing()
        close()
        dirty = true
        startLanding(s.kingdom || DEFAULT_KINGDOM, s.capital)
      }
      return
    }
    const b = place(s, u.type, i, u.rot)
    if (!b) return
    assign(s)
    ping(240)
    dirty = true
    if (!e.shiftKey && !['road', 'wall', 'bridge', 'cut'].includes(u.type)) close()
    return
  }
  if (i < 0) {
    close()
    return
  }
  const p = s.people.find((p) => p.i === i || p.i === v.pick(e.clientX, e.clientY, 0.62))
  const tile = s.tiles[i],
    b = s.buildings[tile.b]
  if (p && (!b || book[b.type].pass)) {
    show('person', p.id)
    return
  }
  if (b) {
    show('building', b.id)
    return
  }
  for (const y of [1, 1.65, 2.3]) {
    const hit = s.buildings[s.tiles[v.pick(e.clientX, e.clientY, y)]?.b]
    if (
      hit &&
      !book[hit.type].pass &&
      (y < 1.6 || ['keep', 'tower', 'church', 'mill', 'cathedral'].includes(hit.type))
    ) {
      show('building', hit.id)
      return
    }
  }
  if (tile.left || ['grass', 'shoal', 'water', 'cliff'].includes(tile.kind)) show('tile', i)
  else if (tile.kind === 'rival') show('diplomacy')
  else close()
}
// --- Drag placement: paint roads and 1x1 buildings, or box-select trees to fell ---
const stampable = (type) => {
  const d = book[type]
  return !!d && d.w === 1 && d.d === 1 && !['cut', 'remove', 'keep'].includes(type)
}
function tileLine(a, b, fn) {
  const x0 = X(a),
    z0 = Z(a),
    x1 = X(b),
    z1 = Z(b),
    n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0))
  for (let k = 0; k <= n; k++) {
    const f = n ? k / n : 0
    fn(index(Math.round(x0 + (x1 - x0) * f), Math.round(z0 + (z1 - z0) * f)))
  }
}
function stampAt(i) {
  if (i < 0 || !u.type || invalid(s, u.type, i, u.rot)) return false
  if (!place(s, u.type, i, u.rot)) return false
  assign(s)
  dirty = true
  return true
}
canvas.onpointerdown = (e) => {
  if (u.landing) return
  canvas.setPointerCapture(e.pointerId)
  drag = { x: e.clientX, y: e.clientY, b: e.button, moved: false }
  if (e.button === 0 && u.type && !s.founding) {
    if (u.type === 'cut') drag.box = { x: e.clientX, y: e.clientY, toX: e.clientX, toY: e.clientY }
    else if (stampable(u.type)) {
      drag.stamp = true
      drag.last = -1
      drag.count = 0
    }
  }
}
canvas.onpointermove = (e) => {
  pointer = e
  if (!drag) return
  if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4) drag.moved = true
  if (drag.box) {
    drag.box.toX = e.clientX
    drag.box.toY = e.clientY
    const box = $('dragbox')
    if (drag.moved) {
      box.style.display = 'block'
      box.style.left = Math.min(drag.box.x, drag.box.toX) + 'px'
      box.style.top = Math.min(drag.box.y, drag.box.toY) + 'px'
      box.style.width = Math.abs(drag.box.toX - drag.box.x) + 'px'
      box.style.height = Math.abs(drag.box.toY - drag.box.y) + 'px'
    }
    return
  }
  if (drag.stamp) {
    if (!drag.moved) return
    const i = target(e)
    if (i >= 0 && i !== drag.last) {
      const from = drag.last >= 0 ? drag.last : i
      tileLine(from, i, (j) => {
        if (stampAt(j)) drag.count++
      })
      drag.last = i
      if (drag.count && drag.count % 2 === 0) ping(240)
    }
    return
  }
  if (!drag.moved) return
  // Left-drag pans; hold Shift (or use the right/middle button) to orbit and tilt instead.
  if (drag.b === 2 || drag.b === 1 || e.shiftKey) v.move(0, 0, -e.movementX * 0.008, 1, e.movementY * 0.005)
  else v.move(-e.movementX, -e.movementY)
}
canvas.onpointerup = (e) => {
  if (drag && drag.box) {
    $('dragbox').style.display = 'none'
    if (drag.moved) {
      // Sample all four corners of the box so every tree the box visually covers is included.
      const pts = [
        v.pick(drag.box.x, drag.box.y, 0.32),
        v.pick(drag.box.toX, drag.box.y, 0.32),
        v.pick(drag.box.x, drag.box.toY, 0.32),
        v.pick(drag.box.toX, drag.box.toY, 0.32),
      ].filter((t) => t >= 0)
      if (pts.length) {
        const xs = pts.map(X),
          zs = pts.map(Z),
          x0 = Math.min(...xs),
          x1 = Math.max(...xs),
          z0 = Math.min(...zs),
          z1 = Math.max(...zs)
        let n = 0
        for (let z = z0; z <= z1; z++)
          for (let x = x0; x <= x1; x++) {
            const j = index(x, z)
            if (!invalid(s, 'cut', j) && place(s, 'cut', j)) n++
          }
        if (n) {
          assign(s)
          dirty = true
          ping(240)
          notice(`${n} tree${n === 1 ? '' : 's'} marked for felling.`)
        }
      }
      drag = null
      return
    }
  }
  if (drag && drag.stamp && drag.moved) {
    if (!drag.count) notice('No room to build there.')
    if (!['road', 'stoneroad', 'cut'].includes(u.type)) close()
    drag = null
    return
  }
  if (drag && !drag.moved) {
    if (drag.b === 2) close()
    else click(e)
  }
  drag = null
}
canvas.onpointercancel = () => {
  $('dragbox').style.display = 'none'
  drag = null
}
canvas.onpointerleave = () => {
  pointer = null
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onwheel = (e) => {
  if (u.landing) return
  e.preventDefault()
  v.move(0, 0, 0, Math.exp(e.deltaY * 0.001))
}
window.onkeydown = (e) => {
  if (u.landing) return
  if (e.key === 'Escape') {
    if (u.choosing) action('new')
    else if (u.modal) {
      if (u.modal === 'mainmenu') return
      if (u.modal === 'menu') action('resume')
      else if (['new', 'settings', 'load', 'overwrite'].includes(u.modal)) action(u.back || 'menu')
      else if (u.modal === 'rename') action(u.back === 'menu' ? 'menu' : 'cancel')
      else action('cancel')
    } else if (u.panel || u.group || (u.type && !s.founding)) close()
    else action('menu')
    return
  }
  if (u.modal || e.ctrlKey || e.metaKey || e.altKey) return
  keys.add(e.code)
  if (e.repeat) return
  // While choosing a landing site only camera keys (WASD) and R (rotate the Keep) apply.
  if (u.choosing) {
    if (e.code === 'KeyR') action('rotate')
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    action('speed:' + (u.speed ? 0 : u.prior))
  }
  if (e.code === 'KeyR') action('rotate')
  if (e.code === 'KeyJ' && !s.founding) action('jobs')
  if (e.code === 'KeyX' && !s.founding) {
    close()
    action('build:cut')
  }
  if (e.code === 'Home') center()
  if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) action('speed:' + 2 ** (Number(e.code.at(-1)) - 1))
}
window.onkeyup = (e) => keys.delete(e.code)
window.onblur = () => {
  keys.clear()
  drag = null
}
document.addEventListener('visibilitychange', () => {
  last = performance.now()
})
const LANDING_FROM = { zoom: 150, tilt: 1.39, angle: -0.55 }
const LANDING_TO = { zoom: 13.7, tilt: 0.69, angle: 0.56 }
function frame(now) {
  const dt = Math.max(0, Math.min(0.5, (now - last) / 1000))
  last = now
  if (u.landing) {
    // Sweep down from the map/clouds onto the Keep site where the player placed it.
    const t = Math.min(1, (now - u.landing.start) / 2600),
      e = t * t * (3 - 2 * t),
      x = X(u.landing.center),
      z = Z(u.landing.center),
      from = u.landing.from || { x, z, ...LANDING_FROM },
      pose = { x: from.x + (x - from.x) * e, z: from.z + (z - from.z) * e }
    for (const k of ['zoom', 'tilt', 'angle']) pose[k] = from[k] + (LANDING_TO[k] - from[k]) * e
    v.setPose(pose)
    $('landing').style.opacity = String(Math.max(0, 1 - Math.max(0, (t - 0.35) / 0.6)))
    if (t >= 1) {
      u.landing = null
      const el = $('landing')
      el.classList.remove('active')
      el.style.opacity = '0'
      u.speed = 1
      v.setPose({ x, z, ...LANDING_TO })
      dirty = true
      notice('Your Keep is under construction. Lay a road and build hovels for your people.')
    }
  }
  if (!u.modal && !u.landing) {
    const held = (k) => Number(keys.has('Key' + k)),
      pan = dt * 420
    if (keys.size)
      v.move((held('D') - held('A')) * pan, (held('S') - held('W')) * pan, (held('E') - held('Q')) * dt * 1.7)
    // 1×, 2× and 4× run 1, 2 and 4 simulation seconds per real second; nothing runs only on real time.
    if (!s.founding) accum = step(s, accum, u.speed, dt)
    const lastEvent = s.log[0]
    if (s.log[0] !== lastEvent) notice(s.log[0].text)
    if (s.lost) {
      u.modal = 'menu'
      dirty = true
    }
  }
  if (u.type) {
    const i = pointer ? target(pointer) : -1,
      [w, h] = size(book[u.type], u.rot),
      err = pointer ? invalid(s, u.type, i, u.rot) : ''
    const d = book[u.type],
      detail = i >= 0 && d.grass ? soilName(s, i) : ''
    v.preview(i, w, h, !err, i >= 0 && s.tiles[i]?.h ? tileY(s, i) : s.tiles[i]?.h, u.rot, false, d.range || d.radius)
    if (err !== u.reason || detail !== u.detail) {
      u.detail = detail
      u.reason = err
      dirty = true
    }
  } else {
    const b = u.panel === 'building' && s.buildings[u.id]
    v.preview(
      b ? b.i : -1,
      b?.w || 0,
      b?.h || 0,
      true,
      b && s.tiles[b.i]?.h ? tileY(s, b.i) : s.tiles[b?.i]?.h,
      b?.rot,
      true,
      b && (reach(b) || book[b.type].radius),
    )
  }
  if (dirty || now - hudTime > 450) {
    renderUI(s, u, v)
    hudTime = now
    dirty = false
  }
  // Markers follow the villagers every frame and stay behind the HUD panels.
  renderMarkers(u.modal || u.landing || u.choosing ? null : s, v, accum)
  draw(s, accum, u.cycle)
  v.render()
}
v.renderer.setAnimationLoop(frame)
// Read-only inspection hook used by the local browser checks and model gallery.
window.__tidehold = { get state() { return s }, get ui() { return u }, view: v, action, center }
