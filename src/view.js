import * as T from 'three'
import { robot, slime, laboratory, texture } from './models.js'
import { blasters, clamp, rooms } from './simulation.js'

const pitch = 0.925,
  sin = Math.sin(pitch),
  cos = Math.cos(pitch)
const dummy = new T.Object3D(),
  color = new T.Color()
const rand = (lo, hi) => lo + Math.random() * (hi - lo)

class Batch {
  constructor(scene, geometry, material, max) {
    const mesh = (this.mesh = new T.InstancedMesh(geometry, material, max))
    mesh.count = 0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  place(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    const m = this.mesh
    if (m.count >= m.instanceMatrix.count) return
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz)
    dummy.updateMatrix()
    m.setMatrixAt(m.count, dummy.matrix)
    m.setColorAt(m.count++, color.set(c))
  }
  finish() {
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}

export class View {
  constructor(canvas, labels, playfield) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    this.labels = labels
    this.playfield = playfield
    this.scene = new T.Scene()
    this.camera = new T.OrthographicCamera(-16, 16, 10, -10, 0.1, 110)
    this.scene.background = new T.Color('#081229')
    this.scene.add(new T.HemisphereLight(0xcfecff, 0x5167eb, 1.31))
    const sun = new T.DirectionalLight(0xffedd9, 2.14)
    sun.position.set(-4, 10, 4)
    const rim = new T.DirectionalLight(0x5edaff, 2.68)
    rim.position.set(4, 4, -6)
    this.scene.add(sun, rim)
    this.robot = robot()
    this.scene.add(this.robot.base)
    this.batches = []
    this.jellies = new Map()
    const ball = new T.SphereGeometry(1, 10, 8)
    const solid = new T.MeshBasicMaterial()
    const flat = { transparent: true, depthWrite: false }
    const radial = texture(96, (ctx, n) => {
      const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
      g.addColorStop(0, '#ffffff')
      g.addColorStop(0.4, '#ffffff82')
      g.addColorStop(1, '#ffffff00')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, n, n)
    })
    this.dots = this.batch(ball, solid)
    this.goo = this.batch(ball, new T.MeshPhongMaterial({ shininess: 40, specular: 0x969696 }))
    this.rings = this.batch(new T.RingGeometry(0.89, 1, 48), solid)
    this.chargeArc = this.batch(new T.RingGeometry(0.63, 0.8, 18, 1, 0, 1.86), solid)
    this.shadows = this.batch(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({ ...flat, map: radial, opacity: 0.91 }),
    )
    this.shadows.mesh.renderOrder = 1
    this.halos = this.batch(
      new T.PlaneGeometry(2, 2),
      new T.MeshBasicMaterial({ ...flat, map: radial, blending: T.AdditiveBlending, opacity: 0.55 }),
    )
    this.halos.mesh.renderOrder = 2
    this.stains = this.batch(
      new T.CircleGeometry(1, 14),
      new T.MeshBasicMaterial({ ...flat, opacity: 0.39 }),
    )
    this.cubes = this.batch(new T.BoxGeometry(), solid)
    this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.particles = []
    this.texts = []
  }
  batch(g, m, max = 640) {
    const b = new Batch(this.scene, g, m, max)
    this.batches.push(b)
    return b
  }
  reset(game) {
    if (this.lab) {
      this.scene.remove(this.lab)
      this.lab.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose()
          if (o.material.map) {
            o.material.map.dispose()
            o.material.dispose()
          }
        }
      })
    }
    this.game = game
    this.lab = laboratory(game)
    this.scene.add(this.lab)
    this.texts = []
    this.labels.replaceChildren()
    this.shake = this.elapsed = 0
    this.particles = []
    this.streaks = []
    this.cx = this.cz = 0
    this.resize()
  }
  resize() {
    const canvas = this.renderer.domElement
    const w = (this.width = canvas.clientWidth),
      h = (this.height = canvas.clientHeight)
    if (!w || !h) return
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2450000 / (w * h))))
    this.renderer.setSize(w, h, false)
    const g = this.game
    const fieldX = 2 * g.w + 2.5,
      fieldZ = (2 * g.h + 3.6) * sin
    const area = this.playfield.getBoundingClientRect()
    const mobile = area.width > 0 && area.height > 0
    const reserve = w > h ? 1.16 : 1.25
    // Touch layouts keep both ends of the room visible, including during a dash.
    const scale = (this.scale = mobile
      ? Math.min(area.width / fieldX, area.height / fieldZ)
      : Math.max(Math.min(w / fieldX, h / (fieldZ * reserve)), Math.min(w / 18, h / 17.4)))
    const cam = this.camera
    cam.left = -(cam.right = w / (2 * scale))
    cam.bottom = -(cam.top = h / (2 * scale))
    cam.updateProjectionMatrix()
    this.limitX = mobile ? 0 : Math.max(0, g.w + 1.25 - cam.right)
    this.limitZ = mobile ? 0 : Math.max(0, g.h + 1.8 - cam.top / (sin * reserve))
    this.centerX = mobile ? (w - area.left - area.right) / (2 * scale) : 0
    // Leave slightly more headroom at the far wall for the robot and jumping slimes.
    this.offset = mobile ? (h - area.top - area.bottom) / (2 * scale * sin) - 0.25 : w > h ? -0.65 : 0.98
    if (mobile) {
      this.cx = this.centerX
      this.cz = this.offset
    }
  }
  screen(x, z, y = 0) {
    return [
      this.width / 2 + (x - this.cx) * this.scale,
      this.height / 2 + ((z - this.cz) * sin - y * cos) * this.scale,
    ]
  }
  aim(x, y) {
    const h = this.game.hero
    const [u, v] = this.screen(h.x, h.z, 0.72)
    return [x - u, (y - v) / sin]
  }
  fx(name, a) {
    const { x, z } = a
    const hit = name === 'hit',
      pop = name === 'pop',
      dash = name === 'dash',
      heal = name === 'heal'
    const c =
      name === 'shock'
        ? '#ffea38'
        : heal
          ? '#ff4776'
          : name === 'hurt'
            ? '#ff4b50'
            : a.color || '#46faff'
    if (pop || heal) {
      const label = document.createElement('span')
      label.textContent = heal ? '+1 ♥' : '+' + a.points
      label.style.color = heal ? '#ff799d' : this.game.combo >= 4 ? '#ffeb59' : 'white'
      this.labels.append(label)
      this.texts.push({ label, x, z, age: 0 })
    }
    if (['hurt', 'pop', 'dash', 'rush', 'shock'].includes(name) && !this.reduce)
      this.shake = Math.max(this.shake, name === 'hurt' ? 0.24 : pop ? 0.063 : 0.14)
    if (dash || pop || name === 'rush' || name === 'shock') {
      this.streaks.push({
        x,
        z,
        c,
        age: 0,
        r: name === 'shock' ? a.r + 4.5 : dash ? 3.6 * this.game.stats.shock : a.r * 1.75,
      })
    }
    if (!['hit', 'pop', 'bank', 'heal', 'hurt', 'dash', 'fire', 'shock'].includes(name)) return
    const count = pop ? 19 : dash || name === 'shock' ? 22 : hit ? 6 : name === 'fire' ? 2 : 7
    for (let i = 0; i < count; i++) {
      const t = Math.random() * Math.PI * 2,
        v = name === 'shock' ? rand(10, 18) : rand(1, pop ? 8 : 5)
      const launch = name === 'fire'
      this.particles.push({
        x: launch ? x + a.ax * 1.24 : x,
        y: (name === 'shock' ? 1.54 : 0.76) + (a.y || 0),
        z: launch ? z + a.az * 1.24 : z,
        vx: Math.cos(t) * v + (a.vx || 0) * 0.24,
        vz: Math.sin(t) * v + (a.vz || 0) * 0.24,
        vy: rand(1, pop ? 9 : 4),
        r: pop ? rand(0.065, 0.225) * a.r : rand(0.028, 0.093),
        c: launch ? blasters[this.game.weapon].color : i % 4 === 0 ? '#ffffff' : c,
        life: pop ? rand(0.52, 1) : rand(0.13, 0.34),
        splat: pop && i % 3 === 1,
      })
    }
    if (this.particles.length > 460) this.particles.splice(0, this.particles.length - 460)
    if (pop) {
      for (let i = 0; i < 8; i++) {
        const r = rand(0.21, 0.73) * a.r
        this.particles.push({
          x: x + rand(-1, 1) * a.r,
          y: 0,
          z: z + rand(-1, 1) * a.r,
          r,
          c,
          life: 4,
          stain: true,
        })
      }
    }
  }
  effects(dt) {
    for (const p of this.particles) {
      p.life -= dt
      if (p.life <= 0) continue
      if (p.stain) {
        const r = p.r * Math.min(1, p.life)
        this.stains.place(p.x, 0.013, p.z, r, r * 0.9, 1, p.c, -Math.PI / 2)
        continue
      }
      p.vy -= 24 * dt
      p.y += p.vy * dt
      p.x += p.vx * dt
      p.z += p.vz * dt
      if (p.y < p.r && p.vy < 0) {
        if (p.splat) {
          p.stain = true
          p.life = 2
          p.r *= 1.6
          continue
        }
        p.y = p.r
        p.vy *= -0.51
        p.vx *= 0.7
        p.vz *= 0.7
      }
      const r = p.r * Math.min(1, p.life * 6)
      this.goo.place(p.x, p.y, p.z, r, r * (1 + Math.abs(p.vy) * 0.06), r, p.c)
    }
    this.particles = this.particles.filter((p) => p.life > 0)
    for (const p of this.streaks) {
      p.age += dt
      const r = p.r * (1 - (1 - p.age / 0.27) ** 3)
      if (p.age < 0.27) this.rings.place(p.x, 0.08, p.z, r, r, 1, p.c, -Math.PI / 2)
    }
    this.streaks = this.streaks.filter((p) => p.age < 0.27)
    for (const p of this.texts) {
      p.age += dt
      if (p.age > 0.78) {
        p.label.remove()
        continue
      }
      const [x, y] = this.screen(p.x, p.z, 1.8 + p.age * 2)
      p.label.style.transform =
        'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + Math.min(1, p.age * 14) + ')'
      p.label.style.opacity = clamp(3 - p.age * 4, 0, 1)
    }
    this.texts = this.texts.filter((p) => p.age <= 0.78)
  }
  shadow(a) {
    const r = a.r * (1.83 - 0.32 * a.y)
    this.shadows.place(a.x + 0.09, 0.027, a.z + 0.15, r, r * 0.94, 1, '#010516', -Math.PI / 2)
  }
  mob(a) {
    const { x, z, r, color: c } = a
    const born = clamp(1 - a.spawn / 0.62, 0, 1)
    if (a.spawn) {
      const radius = r * (1.65 - 0.53 * born)
      this.rings.place(x, 0.063, z, radius, radius, 1, c, -Math.PI / 2)
      this.halos.place(x, 0.062, z, r * 2, r * 2, 1, c, -Math.PI / 2)
    }
    this.shadow(a)
    if (!this.jellies.has(c)) {
      const parts = slime(c, a.kind === 'king').children
      this.jellies.set(
        c,
        parts.map((o) => this.batch(o.geometry, o.material, 64)),
      )
    }
    const size = r * (0.01 + 0.99 * born)
    const squish = a.squash - clamp(a.vy * 0.022, -0.12, 0.13)
    const width = size * (1 + squish * 0.59)
    for (const b of this.jellies.get(c)) {
      b.place(
        x,
        a.y + 0.02,
        z,
        width,
        size * (1 - squish),
        width,
        '#ffffff',
        clamp(a.vz * 0.014, -0.19, 0.19),
        Math.sin(a.angle) * 0.52,
        -clamp(a.vx * 0.022, -0.32, 0.32),
      )
      if (a.flash) b.mesh.setColorAt(b.mesh.count - 1, color.setRGB(3, 3, 3))
    }
    if (a.kind === 'king' || (a.max > 2 && a.hp < a.max)) {
      const z1 = z - 1.12 * r
      this.cubes.place(x, 1.8 * r, z1, r * 1.7, 0.04, 0.18, '#160d2f')
      this.cubes.place(
        x - 0.8 * r * (1 - a.hp / a.max),
        1.85 * r,
        z1,
        (1.6 * r * a.hp) / a.max,
        0.04,
        0.105,
        c,
      )
    }
  }
  hero(h) {
    const { base, body, feet, gun } = this.robot
    const walk = Math.min(1, Math.hypot(h.vx, h.vz) * 0.15)
    base.position.set(h.x, h.y + 0.02, h.z)
    base.rotation.y = Math.atan2(h.ax, h.az)
    body.rotation.x = walk * 0.095 - h.kick * 0.082
    body.position.y = 0.056 * Math.sin(h.stride * 2) * walk + Math.sin(this.elapsed * 4) * 0.032
    body.scale.y = 1 - h.squash * 0.4
    gun.position.set(0.08, 0.97, h.kick * -0.174)
    feet.forEach((o, i) => {
      const t = h.stride + i * Math.PI
      o.position.z = Math.cos(t) * 0.276 * walk
      o.position.y = Math.max(0, Math.sin(t)) * 0.224 * walk
      o.rotation.x = Math.sin(t) * walk * 0.36
    })
    this.shadow({ ...h, r: 0.77 })
    const c = blasters[this.game.weapon].color
    const r = h.shield ? 1.12 + 0.08 * Math.sin(this.elapsed * 21) : 0.92
    this.rings.place(h.x, 0.046, h.z, r, r, 1, h.shield ? '#ff6e73' : '#62fcff', -Math.PI / 2)
    if (h.shield) this.halos.place(h.x, 0.051, h.z, 1.6, 1.6, 1, '#ff4c62', -Math.PI / 2)
    for (let i = 0; i < 4; i++) {
      const d = 1.66 + i * 0.39
      const x = h.x + d * h.ax,
        z = h.z + d * h.az
      if (Math.abs(x) > this.game.w || Math.abs(z) > this.game.h) break
      this.dots.place(x, 0.79, z, 0.055, 0.055, 0.055, c)
    }
    const glow = 0.22 + h.kick * 0.77
    this.halos.place(h.x + 1.4 * h.ax, 0.98 + h.y, h.z + 1.4 * h.az, glow, glow, 1, c, -pitch)
    if (h.dash)
      for (let i = 1; i < 7; i++) {
        this.halos.place(
          h.x - i * h.vx * 0.019,
          0.56,
          h.z - i * h.vz * 0.019,
          1.27 - i * 0.11,
          1,
          1,
          c,
          -pitch,
        )
      }
  }
  draw(dt) {
    const g = this.game
    this.elapsed += dt
    for (const b of this.batches) b.mesh.count = 0
    for (const post of g.posts) {
      for (let i = 0; i < 3; i++) {
        this.chargeArc.place(
          post.x,
          1.423,
          post.z,
          post.r,
          post.r,
          1,
          i < post.charge ? '#fff339' : '#143149',
          -Math.PI / 2,
          0,
          (i * Math.PI * 2) / 3 + 0.13,
        )
      }
      const size = post.r * 1.21 + Math.sin(this.elapsed * 3) * 0.09
      this.halos.place(
        post.x,
        1.406,
        post.z,
        size,
        size,
        1,
        post.charge === 2 ? '#ffe557' : rooms[g.room].trim,
        -Math.PI / 2,
      )
    }
    this.shake *= Math.exp(-dt * 14)
    const smooth = 1 - Math.exp(-dt * 9)
    const track = (v, limit, extent) => clamp((v * limit) / (extent * 0.66), -limit, limit)
    this.cx += (track(g.hero.x, this.limitX, g.w) + this.centerX - this.cx) * smooth
    this.cz += (track(g.hero.z, this.limitZ, g.h) + this.offset - this.cz) * smooth
    this.camera.position.set(
      this.cx + rand(-1, 1) * this.shake,
      42 * sin,
      this.cz + 42 * cos + rand(-1, 1) * this.shake,
    )
    this.camera.rotation.x = -pitch
    this.hero(g.hero)
    for (const a of g.mobs) this.mob(a)
    for (const a of g.shots) {
      const { x, z, r, color: c } = a
      this.dots.place(x, 0.77, z, r * 0.76, r * 0.76, r * 0.76, '#ffffff')
      this.halos.place(x, 0.77, z, r * 3.8, r * 3.8, 1, c, -pitch)
      this.halos.place(x, 0.071, z, r * 3.8, r * 3.8, 1, c, -Math.PI / 2)
      for (let i = 1; i < 6; i++) {
        const s = (1 - i * 0.15) * r
        this.dots.place(x - a.vx * i * 0.006, 0.77, z - a.vz * i * 0.006, s, s, s, c)
      }
    }
    for (const { x, z, life } of g.drops) {
      if (life < 3 && life % 0.35 < 0.11) continue
      const y = 0.68 + 0.11 * Math.sin(this.elapsed * 6)
      this.halos.place(x, y, z, 1.34, 1.34, 1, '#fb3068', -pitch)
      this.dots.place(x, y, z, 0.53, 0.53, 0.53, '#ff2859')
      for (const k of [0, 1])
        this.cubes.place(
          x,
          y + 0.42 * sin,
          z + 0.42 * cos,
          0.23,
          0.76,
          0.21,
          'white',
          -pitch,
          0,
          (k * Math.PI) / 2,
        )
    }
    this.effects(dt)
    for (const b of this.batches) b.finish()
    this.renderer.render(this.scene, this.camera)
  }
}
