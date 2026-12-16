export const rooms = [
  {
    name: 'Reactor Lab',
    color: '#45f5ff',
    floor: '#174760',
    trim: '#28ecd5',
    posts: [
      [-7, -4, 1.16],
      [7, 4, 1.16],
      [-7, 4, 1.16],
      [7, -4, 1.16],
    ],
  },
  {
    name: 'Polar Vault',
    color: '#9cbcff',
    floor: '#345589',
    trim: '#a78dff',
    posts: [
      [-9, 0, 1.5],
      [9, 0, 1.5],
      [0, -5.3, 1.2],
      [0, 5.3, 1.2],
      [-4.4, 2.2, 0.86],
      [4.4, -2.2, 0.86],
    ],
  },
  {
    name: 'Magma Works',
    color: '#ffb143',
    floor: '#653751',
    trim: '#ff6739',
    posts: [
      [-10, 5, 0.95],
      [10, -5, 0.95],
      [-5.2, 0, 1.5],
      [5.2, 0, 1.5],
      [-3, -5, 0.9],
      [3, 5, 0.9],
      [-10, -4, 1],
      [10, 4, 1],
    ],
  },
]

export const blasters = [
  {
    name: 'Pulse',
    cooldown: 0.16,
    power: 1,
    speed: 26,
    radius: 0.2,
    count: 1,
    bounce: 1,
    color: '#45faff',
  },
  {
    name: 'Spray',
    cooldown: 0.47,
    power: 1.12,
    speed: 22,
    radius: 0.17,
    count: 5,
    bounce: 0,
    color: '#ffbd35',
  },
  {
    name: 'Orbit',
    cooldown: 0.64,
    power: 2.3,
    speed: 19,
    radius: 0.42,
    count: 1,
    bounce: 4,
    color: '#ff81eb',
  },
]
const types = {
  lime: { r: 0.79, hp: 2, speed: 2.55, color: '#99f600', reward: 100 },
  berry: { r: 0.57, hp: 1, speed: 4.8, color: '#ff5288', reward: 125 },
  grape: { r: 1, hp: 5, speed: 1.7, color: '#b765ff', reward: 220 },
  king: { r: 1.57, hp: 24, speed: 1.35, color: '#ff8b0c', reward: 1000 },
}
export const powers = [
  { name: 'Overclock', icon: 'speed', desc: 'Fire 24% faster', key: 'rate', amount: 0.24, limit: 2.6 },
  {
    name: 'Heavy bubbles',
    icon: 'power',
    desc: 'Deal 35% more damage',
    key: 'damage',
    amount: 0.35,
    limit: 4.5,
  },
  {
    name: 'Pinball',
    icon: 'bounce',
    desc: 'Add one extra wall bounce',
    key: 'bounce',
    amount: 1,
    limit: 5,
  },
  {
    name: 'Slipstream',
    icon: 'dash',
    desc: 'Recharge dash 20% faster',
    key: 'charge',
    amount: 0.2,
    limit: 2.4,
  },
  {
    name: 'Spare parts',
    icon: 'heart',
    desc: 'Add a heart and fully repair',
    key: 'maxHp',
    amount: 1,
    limit: 8,
  },
  {
    name: 'Split stream',
    icon: 'spray',
    desc: 'Fire one extra bubble per shot',
    key: 'extra',
    amount: 1,
    limit: 3,
  },
  {
    name: 'Shockwave',
    icon: 'pulse',
    desc: 'Boost dash range and impact',
    key: 'shock',
    amount: 0.3,
    limit: 2.5,
  },
]
export const STEP = 1 / 120
export const DASH_TIME = 2.4
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const len = Math.hypot
const near = (a, b) => len(a.x - b.x, a.z - b.z) < a.r + b.r
const body = (x, z, r) => ({ x, z, r, vx: 0, vz: 0, y: 0, vy: 0, squash: 0, spring: 0, flash: 0 })
const norm = (x, z) => {
  const n = len(x, z) || 1
  return [x / n, z / n]
}

// Return the contact normal pointing into the playable area and the penetration.
function contact(a, world) {
  const dx = Math.abs(a.x) + a.r - world.w,
    dz = Math.abs(a.z) + a.r - world.h
  if (dx > 0) return [-Math.sign(a.x), 0, dx]
  if (dz > 0) return [0, -Math.sign(a.z), dz]
  for (const b of world.posts) {
    const x = a.x - b.x,
      z = a.z - b.z,
      d = len(x, z)
    if (d < a.r + b.r) return d ? [x / d, z / d, a.r + b.r - d, b] : [1, 0, a.r + b.r, b]
  }
}

function rebound(a, world, elasticity, onPost) {
  let speed = 0
  for (let i = 0; i < 2; i++) {
    const c = contact(a, world)
    if (!c) break
    const [x, z, depth, post] = c
    a.x += x * depth
    a.z += z * depth
    const v = Math.min(0, a.vx * x + a.vz * z)
    a.vx -= (1 + elasticity) * v * x
    a.vz -= (1 + elasticity) * v * z
    if (post && v < 0) onPost?.(post)
    speed = Math.max(speed, -v)
  }
  return speed
}

// Resolve overlap by inverse mass, then exchange only the closing normal velocity.
export function collide(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = len(dx, dz)
  if (d >= a.r + b.r) return 0
  const x = d ? dx / d : 1,
    z = d ? dz / d : 0
  const ma = 1 / (a.r * a.r),
    mb = 1 / (b.r * b.r)
  const correction = (a.r + b.r - d) / (ma + mb)
  a.x -= x * correction * ma
  a.z -= z * correction * ma
  b.x += x * correction * mb
  b.z += z * correction * mb
  const v = Math.max(0, (a.vx - b.vx) * x + (a.vz - b.vz) * z)
  const impulse = (1.82 * v) / (ma + mb)
  a.vx -= x * impulse * ma
  a.vz -= z * impulse * ma
  b.vx += x * impulse * mb
  b.vz += z * impulse * mb
  return v
}

function bounce(a, dt) {
  a.flash = Math.max(0, a.flash - dt)
  a.vy -= 32 * dt
  a.y += a.vy * dt
  if (a.y < 0) {
    if (a.vy < -2) a.spring += Math.min(6, -a.vy * 0.78)
    a.y = 0
    a.vy = a.vy < -6 ? -a.vy * 0.23 : 0
  }
  a.spring += (-210 * a.squash - 13 * a.spring) * dt
  a.squash = clamp(a.squash + a.spring * dt, -0.32, 0.44)
}

export class Game {
  constructor(room = 0, portrait = false, effect = () => {}, random = Math.random) {
    this.random = random
    this.effect = effect
    this.room = room
    this.w = portrait ? 9 : 14
    this.h = portrait ? 14 : 9
    this.posts = rooms[room].posts.map(([x, z, r]) =>
      portrait ? { x: z, z: x, r, charge: 0 } : { x, z, r, charge: 0 },
    )
    this.hero = {
      ...body(0, 0, 0.55),
      ax: 0,
      az: 1,
      hp: 5,
      shield: 0,
      kick: 0,
      dash: 0,
      cool: 0,
      reload: 0,
      stride: 0,
    }
    this.stats = { rate: 1, damage: 1, bounce: 0, charge: 1, maxHp: 5, extra: 0, shock: 1 }
    this.mobs = []
    this.shots = []
    this.drops = []
    this.wave = this.score = this.pops = this.time = this.combo = this.chain = this.weapon = 0
    this.nextWave()
  }

  orient(portrait) {
    if (portrait === this.h > this.w) return false
    ;[this.h, this.w] = [this.w, this.h]
    for (const b of [this.hero, ...this.mobs, ...this.drops, ...this.shots, ...this.posts]) {
      ;[b.x, b.z] = [b.z, b.x]
      if ('vx' in b) [b.vx, b.vz] = [b.vz, b.vx]
    }
    ;[this.hero.ax, this.hero.az] = [this.hero.az, this.hero.ax]
    return true
  }

  nextWave() {
    this.wave++
    this.phase = 'playing'
    this.remaining = 6 + this.wave * 3
    this.spawnIn = 0.24
    this.clearTime = 0
    this.hero.cool = 0
    this.shots.length = 0
    this.available = Math.min(3, this.wave)
    this.effect('wave', this.hero)
  }

  choose(index) {
    if (this.phase !== 'upgrade' || !this.choices[index]) return
    const item = this.choices[index]
    this.stats[item.key] += item.amount
    if (item.key === 'maxHp') this.hero.hp = this.stats.maxHp
    this.nextWave()
  }

  openUpgrades() {
    const pool = powers.filter((u) => this.stats[u.key] < u.limit)
    this.choices = []
    while (this.choices.length < 3) {
      const pick = pool.splice(Math.floor(this.random() * pool.length), 1)[0]
      this.choices.push(pick ?? powers[1])
      if (!pool.length) pool.push(powers[0], powers[1], powers[4])
    }
    this.phase = 'upgrade'
    this.hero.hp = Math.min(this.stats.maxHp, this.hero.hp + 1)
    this.effect('clear', this.hero)
  }

  spawn(kind, x, z, child = false) {
    const spec = types[kind]
    const hp = spec.hp + Math.floor((this.wave - 1) / 4) * (kind === 'king' ? 8 : 1)
    const a = {
      ...body(x, z, spec.r),
      ...spec,
      hp,
      max: hp,
      kind,
      hop: this.random() * 0.5,
      stun: 0,
      bank: 0,
      spawn: child ? 0 : 0.62,
      rush: 2.5,
      angle: 0,
      turn: this.random() < 0.5 ? -1 : 1,
    }
    if (child) {
      const angle = this.random() * Math.PI * 2
      a.vx = Math.cos(angle) * 7
      a.vz = Math.sin(angle) * 7
      a.vy = 6
      a.stun = 0.28
    }
    this.mobs.push(a)
    return a
  }

  sendMob() {
    const n = this.remaining
    const kind =
      this.wave % 5 === 0 && n === 6 + this.wave * 3
        ? 'king'
        : this.wave >= 3 && n % 5 === 0
          ? 'grape'
          : this.wave >= 2 && n % 3 === 0
            ? 'berry'
            : 'lime'
    const r = types[kind].r + 0.18
    let x, z
    for (let j = 0; j < 20; j++) {
      const a = this.random() * 2 - 1,
        b = this.random() < 0.5 ? -1 : 1
      const side = this.random() < 0.5
      x = (this.w - r) * (side ? a : b)
      z = (this.h - r) * (side ? b : a)
      if (
        !contact({ x, z, r }, this) &&
        len(x - this.hero.x, z - this.hero.z) > 7 &&
        !this.mobs.some((m) => len(x - m.x, z - m.z) < r + m.r)
      )
        break
    }
    this.spawn(kind, x, z)
    this.remaining--
    const group = Math.min(6, 3 + Math.floor(this.wave / 3))
    this.spawnIn =
      (6 + this.wave * 3 - this.remaining) % group === 0 ? Math.max(0.55, 2.15 - this.wave * 0.21) : 0.11
  }

  hurt(a, damage, force = 0, dx = 0, dz = 0) {
    if (a.hp <= 0) return
    a.hp -= damage
    a.flash = 0.105
    a.spring += 5
    if (force > 0) {
      const speed = force / (a.r + 0.32)
      a.vx += dx * speed
      a.vz += dz * speed
      a.vy = Math.min(7, speed * 0.48)
      a.stun = 0.18
    }
    if (a.hp > 0) {
      this.effect('hit', a)
      return
    }
    this.pops++
    this.combo = Math.min(10, this.combo + 1)
    this.chain = 2.15
    a.points = a.reward * this.combo
    this.score += a.points
    this.effect('pop', a)
    if (a.kind === 'grape' || a.kind === 'king') {
      for (let i = 0; i < (a.kind === 'king' ? 5 : 2); i++)
        this.spawn(a.kind === 'king' ? 'lime' : 'berry', a.x, a.z, true)
    }
    if (this.pops % 11 === 0 || a.kind === 'king') this.drops.push({ ...body(a.x, a.z, 0.42), life: 12 })
  }

  dash(dx, dz) {
    const a = this.hero
    if (a.cool > 0) return
    a.cool = DASH_TIME
    a.dash = 0.155
    a.shield = Math.max(a.shield, 0.3)
    a.vx = dx * 26
    a.vz = dz * 26
    a.vy = 4.5
    a.spring = -4
    this.effect('dash', a)
    const range = 3.6 * this.stats.shock
    for (const m of this.mobs.slice()) {
      const d = len(m.x - a.x, m.z - a.z)
      if (d < range && !m.spawn) {
        const [x, z] = norm(m.x - a.x, m.z - a.z)
        this.hurt(m, 1.4 * this.stats.shock, 22 - d * 2, x, z)
      }
    }
  }

  chargePost(post) {
    post.charge++
    if (post.charge < 3) return
    post.charge = 0
    this.effect('shock', post)
    for (const m of this.mobs.slice()) {
      if (m.hp <= 0 || m.spawn) continue
      const dx = m.x - post.x,
        dz = m.z - post.z,
        d = len(dx, dz)
      if (d > post.r + 4.5) continue
      const [x, z] = norm(dx, dz)
      this.hurt(m, 2, 23 - d * 2, x, z)
    }
  }

  fire() {
    const h = this.hero,
      b = blasters[this.weapon]
    h.kick = 1
    h.reload = b.cooldown / this.stats.rate
    const count = b.count + this.stats.extra
    const angle = Math.atan2(h.az, h.ax)
    for (let i = 0; i < count; i++) {
      const theta = angle + (i - (count - 1) / 2) * 0.17
      const dx = Math.cos(theta),
        dz = Math.sin(theta)
      const ball = {
        ...body(h.x, h.z, b.radius),
        vx: b.speed * dx,
        vz: b.speed * dz,
        life: 2.8,
        color: b.color,
        bounces: b.bounce + this.stats.bounce,
        damage: b.power * this.stats.damage,
        heavy: this.weapon === 2,
      }
      this.shots.push(ball)
    }
    const recoil = this.weapon === 0 ? 0.76 : 2.5
    h.vx -= h.ax * recoil
    h.vz -= h.az * recoil
    this.effect('fire', h)
  }

  moveHero(dt, input) {
    const h = this.hero
    bounce(h, dt)
    h.shield = Math.max(0, h.shield - dt)
    h.cool = Math.max(0, h.cool - dt * this.stats.charge)
    h.dash = Math.max(0, h.dash - dt)
    h.reload -= dt
    h.kick *= Math.exp(-19 * dt)
    const x = input.x || 0,
      z = input.z || 0
    const [mx, mz] = norm(x, z),
      speed = 7.7 * Math.min(1, len(x, z))
    let ax = input.ax || 0,
      az = input.az || 0
    let shooting = input.fire
    if (input.auto && !shooting) {
      let best = Infinity
      for (const m of this.mobs) {
        if (m.spawn || m.hp <= 0) continue
        const dx = m.x - h.x,
          dz = m.z - h.z,
          d = len(dx, dz)
        const blocked = this.posts.some((p) => {
          const t = clamp(((p.x - h.x) * dx + (p.z - h.z) * dz) / (d * d || 1), 0, 1)
          return len(p.x - h.x - t * dx, p.z - h.z - t * dz) < p.r + 0.14
        })
        if (d + (blocked ? 25 : 0) < best) {
          best = d + (blocked ? 25 : 0)
          ax = dx
          az = dz
          shooting = true
        }
      }
    }
    if (len(ax, az) > 0.01) [h.ax, h.az] = norm(ax, az)
    else if (speed > 0) [h.ax, h.az] = [mx, mz]
    if (input.dash) this.dash(speed ? mx : h.ax, speed ? mz : h.az)
    if (!h.dash) {
      const grip = 1 - Math.exp(-dt * (this.room === 1 ? 9 : 18))
      h.vx += (mx * speed - h.vx) * grip
      h.vz += (mz * speed - h.vz) * grip
      if (shooting && h.reload <= 0) this.fire()
    }
    h.stride += speed * dt * 2.1
    h.x += h.vx * dt
    h.z += h.vz * dt
    if (rebound(h, this, h.dash ? 0.82 : 0.1) > 12) this.effect('bank', h)
  }

  moveMob(a, dt) {
    if (a.spawn) {
      a.spawn = Math.max(0, a.spawn - dt)
      if (!a.spawn) {
        a.vy = 5
        a.spring = -6
      }
      return
    }
    const h = this.hero,
      king = a.kind === 'king'
    bounce(a, dt)
    a.stun = Math.max(0, a.stun - dt)
    a.bank = Math.max(0, a.bank - dt)
    a.hop -= dt
    a.rush -= dt
    let [x, z] = norm(h.x - a.x, h.z - a.z)
    a.angle = Math.atan2(x, z)
    if (!a.stun) {
      // Steer along a tangent when a bumper blocks the line to the player.
      for (const p of this.posts) {
        const dx = p.x - a.x,
          dz = p.z - a.z,
          along = dx * x + dz * z,
          side = dx * z - dz * x
        const clearance = p.r + a.r + 0.12
        if (
          along > 0 &&
          along < clearance + 1 &&
          Math.abs(side) < clearance &&
          along < len(h.x - a.x, h.z - a.z)
        ) {
          const turn = Math.abs(side) < 0.03 ? a.turn : Math.sign(side)
          const d = len(dx, dz) || 1
          ;[x, z] = norm((-dz * turn + 0.1 * dx) / d, (dx * turn + 0.1 * dz) / d)
          break
        }
      }
      const speed = a.speed * (1 + Math.min(1.25, (this.wave - 1) * 0.072)) * (a.y > 0 ? 1.18 : 0.9)
      const grip = 1 - Math.exp(-dt * 6)
      a.vx += (x * speed - a.vx) * grip
      a.vz += (z * speed - a.vz) * grip
      if (a.hop < 0 && !a.y) {
        a.vy = 3.2 + this.random() * 1.8
        a.hop = 0.34 + this.random() * 0.4
        a.spring = -3
      }
      if (king && a.rush <= 0) {
        a.rush = 3
        a.stun = 0.54
        a.vx = 17 * x
        a.vz = 17 * z
        a.vy = 6
        this.effect('rush', a)
      }
    } else {
      a.vx *= 0.996
      a.vz *= 0.996
    }
    a.x += a.vx * dt
    a.z += a.vz * dt
    if (rebound(a, this, 0.8) > 7 && !a.bank) {
      a.bank = 0.16
      this.hurt(a, 1)
      this.effect('bank', a)
    }
    if (a.hp > 0 && near(h, a)) {
      const [nx, nz] = norm(a.x - h.x, a.z - h.z)
      if (h.dash) {
        if (!a.bank) {
          a.bank = 0.2
          this.hurt(a, 3, 20, nx, nz)
        }
      } else if (!h.shield) {
        h.hp--
        h.shield = 1.25
        h.vx = -nx * 12
        h.vz = -nz * 12
        h.vy = 5
        a.vx = nx * 10
        a.vz = nz * 10
        a.stun = 0.36
        this.effect('hurt', h)
      }
    }
  }

  step(dt, input = {}) {
    if (this.phase !== 'playing') return
    this.time += dt
    this.chain = Math.max(0, this.chain - dt)
    if (!this.chain) this.combo = 0
    this.spawnIn -= dt
    if (this.remaining > 0 && this.spawnIn <= 0 && this.mobs.length < 42) this.sendMob()
    this.moveHero(dt, input)
    for (const a of this.mobs) if (a.hp > 0) this.moveMob(a, dt)
    for (let i = 0; i < this.mobs.length; i++) {
      const a = this.mobs[i]
      if (a.spawn || a.hp <= 0) continue
      for (let j = 0; j < i; j++) {
        const b = this.mobs[j]
        if (b.spawn || b.hp <= 0) continue
        const speed = collide(a, b)
        if (speed > 4) {
          a.spring += 2
          b.spring += 2
        }
        if (speed > 9 && !(a.bank || b.bank)) {
          a.bank = b.bank = 0.15
          a.stun = b.stun = 0.16
          this.hurt(b, 1)
          this.hurt(a, 1)
          if (a.hp <= 0) break
        }
      }
    }
    for (const a of this.shots) {
      a.life -= dt
      a.x += a.vx * dt
      a.z += a.vz * dt
      if (rebound(a, this, 1, (p) => this.chargePost(p))) {
        if (a.bounces-- <= 0) {
          a.life = 0
          continue
        }
        this.effect('bank', a)
      }
      for (const m of this.mobs) {
        if (m.hp <= 0 || m.spawn || !near(m, a)) continue
        const [dx, dz] = norm(a.vx, a.vz)
        this.hurt(m, a.damage, a.heavy ? 16 : 7, dx, dz)
        a.life = 0
        break
      }
    }
    for (const a of this.drops) {
      a.life -= dt
      if (near(a, this.hero) && this.hero.hp < this.stats.maxHp) {
        this.hero.hp++
        a.life = 0
        this.effect('heal', a)
      }
    }
    this.mobs = this.mobs.filter((a) => a.hp > 0)
    this.shots = this.shots.filter((a) => a.life > 0)
    this.drops = this.drops.filter((a) => a.life > 0)
    if (this.hero.hp <= 0) {
      this.phase = 'over'
      this.effect('over', this.hero)
    } else if (!this.remaining && !this.mobs.length) {
      this.clearTime += dt
      if (this.clearTime > 0.85) this.openUpgrades()
    }
  }
}
