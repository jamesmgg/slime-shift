import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rooms } from './simulation.js'

const PI = Math.PI
const sphere = new T.SphereGeometry(1, 24, 16)
const cube = new T.BoxGeometry()
const barrel = new T.CylinderGeometry(1, 1, 1, 32)
const materials = new Map()
const ink = '#081b34',
  orange = '#ff6814',
  white = '#fff7e4',
  cyan = '!#5efeff'
export function mat(key) {
  if (!materials.has(key)) {
    const m = key.startsWith('!')
      ? new T.MeshBasicMaterial({ color: key.slice(1) })
      : new T.MeshPhongMaterial({ color: key, specular: 0x575a66, shininess: 48 })
    materials.set(key, m)
  }
  return materials.get(key)
}
function put(parent, g, color, x, y, z, w, h, d) {
  const o = new T.Mesh(g, mat(color))
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  parent.add(o)
  return o
}
const box = (p, c, ...args) => put(p, cube, c, ...args)
const orb = (p, c, ...args) => put(p, sphere, c, ...args)
const drum = (p, c, x, y, z, r, h) => put(p, barrel, c, x, y, z, r, h, r)
function rounded(p, c, x, y, z, w, h, d, r) {
  return put(p, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z, 1, 1, 1)
}

// Bake fixed assemblies once. Moving parts keep their own local transforms.
function bake(parent) {
  const groups = new Map()
  parent.updateMatrixWorld(true)
  const inverse = parent.matrixWorld.clone().invert()
  parent.traverse((o) => {
    if (!o.isMesh) return
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld))
    if (!groups.has(o.material)) groups.set(o.material, [])
    groups.get(o.material).push(g)
  })
  parent.clear()
  for (const [m, list] of groups) {
    const mesh = new T.Mesh(mergeGeometries(list), m)
    mesh.userData.baked = true
    parent.add(mesh)
  }
  return parent
}

export function robot() {
  const base = new T.Group(),
    body = new T.Group(),
    gun = new T.Group()
  rounded(body, orange, 0, 0.78, 0, 0.82, 0.84, 0.68, 0.22)
  rounded(body, ink, 0, 0.68, -0.38, 0.86, 0.7, 0.37, 0.12)
  for (const sign of [-1, 1]) {
    drum(body, white, 0.36 * sign, 0.93, -0.45, 0.135, 0.76)
    drum(body, cyan, 0.36 * sign, 0.93, -0.45, 0.145, 0.46)
    orb(body, orange, 0.36 * sign, 1.31, -0.45, 0.14, 0.13, 0.14)
    orb(body, orange, 0.46 * sign, 0.94, 0.1, 0.25, 0.26, 0.24)
    orb(body, ink, 0.4 * sign, 0.87, 0.37, 0.2, 0.2, 0.25)
  }
  const head = new T.Group()
  body.add(head)
  head.position.y = 1.49
  head.rotation.x = -0.29
  orb(head, white, 0, 0, 0, 0.69, 0.61, 0.64)
  orb(head, orange, 0, 0, -0.035, 0.325, 0.653, 0.671)
  for (const s of [-1, 1]) {
    drum(head, ink, 0.637 * s, 0, -0.04, 0.277, 0.14).rotation.z = PI / 2
    drum(head, orange, 0.695 * s, 0, -0.04, 0.237, 0.18).rotation.z = PI / 2
    drum(head, white, 0.79 * s, 0, -0.04, 0.146, 0.03).rotation.z = PI / 2
  }
  rounded(head, ink, 0, -0.02, 0.4, 1.19, 0.76, 0.54, 0.26)
  orb(head, '#041028', 0, 0, 0.56, 0.562, 0.33, 0.149)
  for (const s of [-1, 1]) {
    rounded(head, cyan, s * 0.22, 0.014, 0.701, 0.095, 0.253, 0.045, 0.043).rotation.z = -s * 0.18
  }
  drum(head, '#475474', 0.38, 0.58, -0.25, 0.035, 0.49).rotation.z = -0.2
  orb(head, orange, 0.43, 0.82, -0.25, 0.113, 0.115, 0.113)
  bake(body)
  const feet = [-1, 1].map((s) => {
    const foot = new T.Group()
    rounded(foot, ink, 0, 0.16, 0, 0.41, 0.31, 0.57, 0.113)
    rounded(foot, white, 0, 0.232, 0.05, 0.41, 0.28, 0.52, 0.106)
    rounded(foot, orange, 0, 0.241, 0.25, 0.417, 0.227, 0.2, 0.08)
    foot.position.x = 0.255 * s
    return bake(foot)
  })
  for (const [z, r, h, c] of [
    [0.54, 0.26, 0.32, ink],
    [0.74, 0.277, 0.39, white],
    [0.95, 0.249, 0.1, cyan],
    [1.09, 0.32, 0.23, orange],
    [1.24, 0.264, 0.07, ink],
    [1.29, 0.203, 0.06, cyan],
    [1.32, 0.14, 0.05, '!#ffffff'],
  ]) {
    drum(gun, c, 0, 0, z, r, h).rotation.x = PI / 2
  }
  bake(gun)
  base.add(body, ...feet, gun)
  return { base, body, gun, feet }
}

const jelly = new T.SphereGeometry(1, 24, 16)
const pos = jelly.getAttribute('position')
for (let i = 0; i < pos.count; i++) {
  const y = pos.getY(i),
    k = 1 - 0.24 * y
  pos.setXYZ(i, pos.getX(i) * k, 0.85 * Math.max(-0.87, y), pos.getZ(i) * k)
}
jelly.computeVertexNormals()

// The facial features face the camera enough to stay legible from overhead.
export function slime(color, king) {
  const group = new T.Group()
  put(group, jelly, color, 0, 0.765, 0, 1, 1, 1)
  const face = new T.Group()
  face.position.y = 0.81
  face.rotation.x = -0.66
  group.add(face)
  for (const s of [-1, 1]) {
    orb(group, color, s * 0.895, 0.3, 0.091, 0.25, 0.224, 0.269)
    orb(face, '#0d0826', 0.355 * s, 0.087, 0.829, 0.171, 0.221, 0.096).rotation.z = -s * 0.63
    orb(face, '!#ffffff', 0.37 * s, 0.144, 0.926, 0.044, 0.055, 0.035)
    orb(face, '!#ffffff', 0.211 * s, -0.22, 1.009, 0.059, 0.098, 0.053)
    orb(face, '#ee6662', 0.572 * s, -0.143, 0.824, 0.106, 0.055, 0.055)
  }
  orb(face, '#2e082f', 0, -0.31, 0.944, 0.36, 0.193, 0.086)
  orb(face, '#ff4784', 0, -0.409, 1.013, 0.182, 0.071, 0.042)
  orb(face, '!#edffdd', -0.37, 0.436, 0.587, 0.167, 0.085, 0.046).rotation.z = 0.45
  orb(face, '!#ffffff', -0.57, 0.313, 0.518, 0.05, 0.044, 0.033)
  if (king) {
    drum(group, orange, 0, 1.58, -0.13, 0.5, 0.17)
    for (let i = 0; i < 7; i++) {
      const t = (i * PI * 2) / 7
      put(
        group,
        new T.ConeGeometry(0.23, 0.58, 5),
        '#ffd833',
        0.4 * Math.sin(t),
        1.86,
        0.4 * Math.cos(t) - 0.13,
        1,
        1,
        1,
      )
    }
    orb(group, '#ff1667', 0, 1.65, 0.351, 0.113, 0.14, 0.09)
  }
  return bake(group)
}

export function texture(size, paint, height = size) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = height
  paint(c.getContext('2d'), size, height)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function deck(world, room) {
  const { w, h } = world
  const map = texture(
    w * 128,
    (ctx, width, height) => {
      ctx.scale(64, 64)
      const fill = (c, x, z, w, h) => {
        ctx.fillStyle = c
        ctx.fillRect(x, z, w, h)
      }
      const disk = (c, x, z, r) => {
        ctx.beginPath()
        ctx.arc(x, z, r, 0, PI * 2)
        ctx.fillStyle = c
        ctx.fill()
      }
      function glow(x, z, r, c) {
        const g = ctx.createRadialGradient(x, z, 0, x, z, r)
        g.addColorStop(0, c)
        g.addColorStop(1, c.slice(0, 7) + '00')
        disk(g, x, z, r)
      }
      fill('#09172d', 0, 0, w * 2, h * 2)
      for (let z = 0; z < 2 * h; z += 2)
        for (let x = 0; x < 2 * w; x += 2) {
          ctx.beginPath()
          ctx.roundRect(x + 0.013, z + 0.013, 1.974, 1.974, 0.069)
          ctx.fillStyle = room.floor
          ctx.fill()
          fill(
            'rgba(0,12,32,' + (((x * 7 + z * 37) % 5) * 0.019 + 0.05) + ')',
            x + 0.02,
            z + 0.02,
            1.96,
            1.96,
          )
          fill('#ffffff1d', x + 0.08, z + 0.023, 1.84, 0.022)
          fill('#0309203d', x + 0.027, z + 1.95, 1.93, 0.036)
          if ((x + z) % 4 === 0)
            for (const a of [0.13, 1.87])
              for (const b of [0.13, 1.87]) disk('#13253e9f', x + a, z + b, 0.038)
          if ((x * 13 + z * 5) % 22 === 0) {
            for (let i = 0; i < 7; i++) {
              fill('#09172d88', x + 0.47, z + 0.54 + i * 0.14, 1.06, 0.076)
              fill('#badeff30', x + 0.47, z + 0.62 + i * 0.14, 1.06, 0.023)
            }
          }
        }
      glow(w, h, Math.max(w, h), '#3caed04d')
      glow(w * 1.72, h * 1.68, 7, '#844efa48')
      glow(w * 0.28, h * 0.32, 7, '#2368d83d')
      ctx.lineWidth = 0.045
      ctx.strokeStyle = '#b5efff55'
      for (const r of [2.9, 3.06]) {
        ctx.beginPath()
        ctx.arc(w, h, r, 0, PI * 2)
        ctx.stroke()
      }
      ctx.font = '900 2.5px Arial'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#c1f6ff26'
      ctx.fillText('0' + (world.room + 1), w, h + 0.9)
      for (const p of world.posts) {
        const x = p.x + w,
          z = p.z + h
        glow(x, z, p.r + 2.6, room.trim + '6b')
        glow(x + 0.29, z + 0.49, p.r * 2.1, '#030920f5')
        disk('#08142888', x + 0.19, z + 0.24, p.r + 0.19)
        ctx.setLineDash([0.32, 0.16])
        ctx.lineWidth = 0.12
        ctx.strokeStyle = room.trim + 'ba'
        ctx.beginPath()
        ctx.arc(x, z, p.r + 0.32, 0, PI * 2)
        ctx.stroke()
      }
      ctx.setLineDash([])
      const grad = ctx.createLinearGradient(0, 0, 0, 2 * h)
      for (const [t, c] of [
        [0, '#04081d99'],
        [0.2, '#07092500'],
        [0.8, '#07092500'],
        [1, '#04081d99'],
      ])
        grad.addColorStop(t, c)
      fill(grad, 0, 0, w * 2, h * 2)
      for (let side = 0; side < 4; side++) {
        ctx.save()
        ctx.translate(w, h)
        ctx.rotate((side * PI) / 2)
        const len = side % 2 ? h : w
        ctx.translate(-len, side % 2 ? -w : -h)
        fill('#081529', 0, 0, len * 2, 0.39)
        fill(room.trim + 'a6', 0, 0.42, len * 2, 0.038)
        for (let x = 0; x < len * 2; x += 4) {
          glow(x + 2, 0, 3, room.trim + '66')
          for (let i = 0; i < 6; i++) {
            ctx.save()
            ctx.translate(x + 1.12 + i * 0.32, 0.22)
            ctx.transform(1, 0, -0.53, 1, 0, 0)
            fill('#ffcb4b', 0, -0.14, 0.16, 0.28)
            ctx.restore()
          }
        }
        ctx.restore()
      }
    },
    h * 128,
  )
  const mesh = new T.Mesh(new T.PlaneGeometry(2 * w, 2 * h), new T.MeshBasicMaterial({ map }))
  mesh.rotation.x = -PI / 2
  return mesh
}

export function laboratory(world) {
  const room = rooms[world.room],
    light = '!' + room.trim
  const g = new T.Group(),
    { w, h } = world
  const steel = '#284764',
    metal = '#496681'
  box(g, '#071127', 0, -1.55, 0, 140, 0.1, 140)
  for (let side = 0; side < 4; side++) {
    const rail = new T.Group()
    g.add(rail)
    rail.rotation.y = (side * PI) / 2
    const n = side % 2 ? h : w
    const b = side % 2 ? w : h
    const height = side === 2 ? 0.32 : 0.65
    box(rail, ink, 0, -0.45, -b - 0.37, n * 2 + 1, 0.95, 0.81)
    box(rail, steel, 0, height / 2, -b - 0.37, n * 2 + 0.4, height, 0.68)
    box(rail, light, 0, height + 0.01, -b - 0.17, n * 2 + 0.45, 0.045, 0.082)
    for (let x = -n; x <= n; x += 2) {
      box(rail, ink, x, height * 0.54, -b - 0.37, 0.24, height + 0.16, 0.78)
      if (x < n) {
        box(rail, metal, x + 1, height, -b - 0.46, 1.68, 0.08, 0.23)
        box(rail, ink, x + 1, height * 0.42, -b - 0.019, 1.52, 0.19, 0.1)
        box(rail, light, x + 1, height * 0.42, -b + 0.04, 1.13, 0.069, 0.03)
      }
    }
    for (let j = 0; j < 3; j++) {
      const z = -b - 1.12 - j * 0.61
      drum(rail, j === 1 ? '#172b49' : steel, 0, -0.44, z, 0.29, n * 2 + 3).rotation.z = PI / 2
      for (let x = -n; x < n; x += 3) drum(rail, ink, x, -0.44, z, 0.34, 0.18).rotation.z = PI / 2
    }
    for (let x = -n + 1; x < n; x += 4) {
      box(rail, ink, x, -0.46, -b - 3.1, 3.66, 0.98, 1.52)
      box(rail, steel, x, 0.03, -b - 3.1, 3.24, 0.09, 1.36)
      for (let j = 0; j < 12; j++)
        box(rail, '#0b1833', x - 1.36 + j * 0.243, 0.096, -b - 3.1, 0.134, 0.05, 1.12)
    }
  }
  for (const { x, z, r } of world.posts) {
    for (const [rad, y, thick, c] of [
      [1, 0.14, 0.28, ink],
      [0.91, 0.31, 0.13, metal],
      [0.87, 0.42, 0.16, light],
      [0.85, 0.73, 0.48, steel],
      [0.9, 1, 0.12, ink],
      [0.89, 1.12, 0.12, light],
      [0.94, 1.21, 0.15, metal],
      [0.77, 1.285, 0.09, ink],
      [0.64, 1.338, 0.05, room.trim],
      [0.51, 1.367, 0.025, light],
    ]) {
      drum(g, c, x, y, z, r * rad, thick)
    }
    for (let i = 0; i < 8; i++) {
      const t = (i * PI) / 4
      box(
        g,
        ink,
        x + Math.sin(t) * r * 0.846,
        0.68,
        z + Math.cos(t) * r * 0.846,
        0.163,
        0.57,
        0.117,
      ).rotation.y = t
    }
    for (let i = -1; i <= 1; i++)
      box(g, steel, x + i * r * 0.217, 1.397, z, r * 0.11, 0.035, r * 0.49).rotation.y = -0.32
  }
  bake(g)
  g.add(deck(world, room))
  return g
}
