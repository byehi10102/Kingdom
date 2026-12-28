import * as T from 'three'
import { N, X, Z, index, mid } from './world.js'

export const cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(0.72, 1, 7),
  stone = new T.DodecahedronGeometry(0.54),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const material = new T.MeshLambertMaterial({ flatShading: true })
const dummy = new T.Object3D(),
  color = new T.Color()
export function batch() {
  const parts = new Map()
  function add(g, c, x, y, z, w, h, d = w, ry = 0, rz = 0, rx = 0) {
    if (!parts.has(g)) parts.set(g, [])
    parts.get(g).push([c, x, y, z, w, h, d, ry, rz, rx])
  }
  function finish() {
    const group = new T.Group()
    for (const [g, list] of parts) {
      const mesh = new T.InstancedMesh(g, material, list.length)
      mesh.castShadow = mesh.receiveShadow = true
      list.forEach(([c, x, y, z, w, h, d, ry, rz, rx], i) => {
        dummy.position.set(x, y, z)
        dummy.rotation.set(rx, ry, rz, 'YXZ')
        dummy.scale.set(w, h, d)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
        mesh.setColorAt(i, color.set(c))
      })
      group.add(mesh)
    }
    return group
  }
  return { add, finish }
}
export function terrain(s, vis = null) {
  const { add, finish } = batch()
  let n = 42
  const r = () => (n = Math.imul(n, 16807) >>> 0) / 4294967296
  s.tiles.forEach(({ kind, h, left }, i) => {
    const x = X(i),
      z = Z(i),
      v = r(),
      u = r(),
      q = r()
    if (vis && !vis[i]) {
      // Unexplored fog of war: a dark cloud tile hides terrain, trees and sea here.
      add(cube, v < 0.5 ? 0x132b37 : 0x173340, x, 0.36, z, 1.03, 0.72, 1.03)
      if (q < 0.24) add(stone, 0x1c3d4c, x + (u - 0.5) * 0.4, 0.82, z + (v - 0.5) * 0.4, 0.74, 0.22, 0.7, q * 5)
      return
    }
    if (!h) {
      const near =
        (Z(i) > 0 && s.tiles[i - N]?.h) ||
        (Z(i) < N - 1 && s.tiles[i + N]?.h) ||
        (X(i) > 0 && s.tiles[i - 1]?.h) ||
        (X(i) < N - 1 && s.tiles[i + 1]?.h)
      if (near) add(cube, 0x6cd9ce, x, -0.004, z, 1.005, 0.013, 1.005)
      if (v < 0.23 || near) add(cube, 0xb3eee0, x, 0.012, z, 0.14 + u * 0.58, 0.012, 0.03)
      if (kind === 'shoal' && left > 0) {
        // Fishing shoal: a little school of fish circling at the surface.
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + q * 5,
            fx = x + Math.cos(a) * (0.14 + u * 0.32),
            fz = z + Math.sin(a) * (0.14 + v * 0.32),
            col = [0x2f7f93, 0xe9a23c, 0xbfe8f2, 0x2d6b86][k % 4]
          add(stone, col, fx, 0.03, fz, 0.2, 0.06, 0.09, -a)
          add(cone, col, fx - Math.cos(a) * 0.11, 0.03, fz - Math.sin(a) * 0.11, 0.06, 0.1, 0.05, -a, 1.35)
        }
      } else if (near && q < 0.14) {
        // A few fish in every shallow coastal stretch.
        add(stone, q < 0.05 ? 0xe9a23c : 0x2f7f93, x + (v - 0.5) * 0.7, 0.03, z + (u - 0.5) * 0.7, 0.17, 0.055, 0.08, u * 6)
      }
      return
    }
    const grass = [0x8ab552, 0x98c25a, 0x8eb955, 0x9ac35e, 0x84b050]
    const soil = s.tiles[i].soil ?? 1
    const col =
      h < 0.3
        ? 0xf6da93
        : h > 0.4
          ? 0x999988
          : s.season % 4 === 3
            ? 0xe6eff1
            : soil === 0
              ? 0xd9be72
              : soil === 2
                ? v > 0.5 ? 0x63a943 : 0x70b44a
                : grass[Math.floor(v * grass.length)]
    add(cube, h > 0.4 ? 0x817969 : 0xd6ad72, x, h / 2 - 0.15, z, 1, h + 0.16, 1)
    add(cube, col, x, h - 0.045, z, 1.002, 0.09, 1.002)
    if (kind === 'tree' || kind === 'rock' || kind === 'ore') {
      if (!left) return
      if (kind === 'tree') {
        const H = 1.15 + v * 1.15
        add(round, 0x67402a, x, h + 0.34, z, 0.15, 0.68)
        add(round, 0x7d5134, x + 0.04, h + 0.6, z - 0.03, 0.1, 0.34)
        if (u > 0.2) {
          // Layered conifer with five irregular tiers; some tiles carry a young sapling for denser woods.
          const c = q < 0.3 ? 0x1f5540 : q < 0.55 ? 0x2e6a44 : q < 0.8 ? 0x3d7847 : 0x4b8339
          for (let k = 0; k < 5; k++)
            add(
              cone,
              c + 0x0c0a03 * k,
              x + (u - 0.5) * 0.1,
              h + H * (0.32 + 0.155 * k),
              z + (v - 0.5) * 0.1,
              (0.82 - k * 0.135) * (0.86 + v * 0.36),
              H * 0.4,
            )
          if (q < 0.5)
            for (let k = 0; k < 3; k++)
              add(
                cone,
                c + 0x0c0a03 * k,
                x + 0.3,
                h + H * (0.24 + 0.16 * k) * 0.74,
                z + 0.28,
                (0.5 - k * 0.11) * (0.8 + v * 0.3),
                H * 0.34,
              )
        } else {
          // Broadleaf: overlapping leaf clumps, darkest underneath and sunlit on top.
          add(stone, 0x3f7531, x, h + H * 0.48, z, 1.05, H * 0.7, 1.1, q)
          add(stone, 0x659a35, x - 0.24, h + H * 0.64, z + 0.1, 0.8, 0.76, 0.78, v)
          add(stone, 0x88b93b, x + 0.2, h + H * 0.8, z - 0.14, 0.62, 0.62, 0.66, u)
          add(stone, 0x9fc744, x - 0.06, h + H * 0.95, z + 0.02, 0.4, 0.42, 0.42, q)
        }
      } else {
        add(stone, 0x80877e, x, h + 0.22, z, 1, 0.87, 0.96, q)
        add(stone, kind === 'rock' ? 0xc3c0ab : 0xb05e39, x + 0.22, h + 0.31, z + 0.21, 0.64, 0.65, 0.63, v)
      }
    } else if (kind === 'grass' && q < 0.43) {
      add(cube, 0x719b3e, x + u - 0.5, h + 0.05, z + v - 0.5, 0.055, 0.1, 0.05, 0, 0.24)
      if (v < 0.42)
        add(cube, v < 0.15 ? 0xffce3a : 0xfff6ce, x + u - 0.5, h + 0.12, z + v - 0.5, 0.075, 0.058)
    }
  })
  return finish()
}
export function view(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180)
  scene.background = new T.Color(0x58bfce)
  const sky = new T.HemisphereLight(0xfff9ee, 0xffd6ba, 1.65),
    sun = new T.DirectionalLight(0xfff2d3, 2.25)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.022
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 100 })
  scene.add(sun, sky, sun.target)
  const sea = new T.Mesh(
    new T.PlaneGeometry(N * 4, N * 4),
    new T.MeshStandardMaterial({ color: 0x3bb5c2, roughness: 0.65 }),
  )
  sea.rotation.x = -Math.PI / 2
  sea.position.set(mid, 0, mid)
  sea.receiveShadow = true
  scene.add(sea)
  const grid = new T.GridHelper(N, N, 0x434626, 0x384c27)
  grid.position.set(mid, 0.335, mid)
  grid.material.transparent = true
  grid.material.opacity = 0.34
  scene.add(grid)
  const mark = new T.Mesh(
    cube,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.47, depthWrite: false }),
  )
  const face = new T.Mesh(cube, new T.MeshBasicMaterial({ color: 0xffedb0 }))
  scene.add(mark, face)
  const focus = new T.Vector3(mid, 0, mid),
    ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -0.32)
  let angle = 0.56,
    zoom = 13.7,
    tilt = 0.69
  function update() {
    const h = zoom * Math.max(1, (0.92 * innerHeight) / innerWidth),
      w = (h * innerWidth) / innerHeight
    Object.assign(cam, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 })
    cam.position.set(Math.sin(angle) * 65, 65 * Math.tan(tilt), Math.cos(angle) * 65).add(focus)
    cam.lookAt(focus)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    sun.position.copy(focus).add(new T.Vector3(-18, 31, 10))
    sun.target.position.copy(focus)
  }
  function resize() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
    renderer.setSize(innerWidth, innerHeight)
    update()
  }
  resize()
  window.addEventListener('resize', resize)
  function move(dx, dz, turn = 0, scale = 1, pitch = 0) {
    angle += turn
    tilt = T.MathUtils.clamp(tilt + pitch, 0.38, 1.24)
    zoom = T.MathUtils.clamp(zoom * scale, 6, 165)
    const k = zoom / innerHeight,
      c = Math.cos(angle),
      b = Math.sin(angle)
    focus.x += k * (dx * c + (dz * b) / Math.sin(tilt))
    focus.z += k * (-dx * b + (dz * c) / Math.sin(tilt))
    focus.clampScalar(0, N - 1)
    update()
  }
  function pick(x, y, height = 0.32) {
    plane.constant = -height
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, cam)
    const p = ray.ray.intersectPlane(plane, new T.Vector3())
    return index(Math.round(p.x), Math.round(p.z))
  }
  function setPose({ x = focus.x, z = focus.z, zoom: zl = zoom, tilt: tt = tilt, angle: an = angle } = {}) {
    focus.set(x, 0, z)
    zoom = T.MathUtils.clamp(zl, 4, 190)
    tilt = T.MathUtils.clamp(tt, 0.2, 1.48)
    angle = an
    update()
  }
  function pose() {
    return { x: focus.x, z: focus.z, zoom, tilt, angle }
  }
  function project(x, y, z) {
    const p = new T.Vector3(x, y, z).project(cam)
    return [(p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2]
  }
  const ring = new T.Mesh(
    new T.RingGeometry(0.988, 1, 96),
    new T.MeshBasicMaterial({ color: 0xfff3ad, transparent: true, opacity: 0.92, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)
  function preview(i, w, d, ok, h, rot = 0, inspect = false, radius = 0) {
    ring.visible = i >= 0 && !!radius
    if (ring.visible) {
      ring.position.set(X(i), 0.49, Z(i))
      ring.scale.setScalar(radius)
    }
    mark.visible = i >= 0
    grid.visible = !inspect
    face.visible = mark.visible && !inspect
    if (i < 0) return
    mark.position.set(X(i) + (w - 1) / 2, h + 0.05, Z(i) + (d - 1) / 2)
    mark.scale.set(w, 0.09, d)
    mark.material.color.set(inspect ? 0xffd064 : ok ? 0x47ffac : 0xff4235)
    const a = (rot * Math.PI) / 2
    face.position.set(
      mark.position.x + Math.sin(a) * w * 0.48,
      h + 0.14,
      mark.position.z + Math.cos(a) * d * 0.48,
    )
    face.rotation.y = a
    face.scale.set(0.43, 0.11, 0.09)
  }
  function replace(old, next) {
    if (old) {
      scene.remove(old)
      old.traverse((m) => {
        if (m.isInstancedMesh) m.dispose()
      })
    }
    scene.add(next)
    return next
  }
  return {
    scene,
    cam,
    focus,
    move,
    pick,
    project,
    setPose,
    pose,
    preview,
    replace,
    update,
    render: () => renderer.render(scene, cam),
    sun,
    sky,
    sea,
    renderer,
    get angle() {
      return angle
    },
  }
}
