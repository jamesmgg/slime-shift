import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, collide, rooms, STEP, DASH_TIME } from '../src/simulation.js'

function rng(seed = 42) {
  return () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
}
function advance(g, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) g.step(STEP, input)
}
const almost = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' ≠ ' + b)
const idleGame = () => {
  const game = new Game(0, false, () => {}, rng())
  game.spawnIn = 100
  return game
}

test('an off-center collision conserves linear momentum and loses energy', () => {
  const a = { x: 0, z: 0, r: 0.7, vx: 12, vz: 1 }
  const b = { x: 1, z: 0.18, r: 1, vx: -0.4, vz: 0 }
  const total = (f) => a.r ** 2 * f(a) + b.r ** 2 * f(b)
  const momentum = () => [total((o) => o.vx), total((o) => o.vz)]
  const energy = () => total((o) => o.vx ** 2 + o.vz ** 2) / 2
  const before = momentum(),
    e0 = energy()
  assert.ok(collide(a, b) > 10)
  almost(momentum()[0], before[0])
  almost(momentum()[1], before[1])
  almost(Math.hypot(a.x - b.x, a.z - b.z), a.r + b.r)
  assert.ok(energy() < e0)
  assert.ok(b.vz > 0)
})

test('a pulse banks once and disappears on the next wall', () => {
  const g = idleGame()
  g.step(STEP, { fire: true, ax: 1 })
  advance(g, 0.56)
  assert.equal(g.shots.length, 1)
  assert.ok(g.shots[0].vx < 0)
  assert.equal(g.shots[0].bounces, 0)
  advance(g, 1.2)
  assert.equal(g.shots.length, 0)
})

test('round bumpers deflect oblique shots', () => {
  const g = idleGame()
  g.hero.z = -3.3
  g.step(STEP, { fire: true, ax: 1 })
  advance(g, 0.26)
  assert.ok(g.shots[0].vz > 15)
  assert.equal(g.shots[0].bounces, 0)
})

test('the third bank releases a radial impulse, then resets the bumper', () => {
  const g = idleGame()
  const post = g.posts[3]
  const mob = g.spawn('grape', post.x + 2.1, post.z)
  mob.spawn = 0
  mob.stun = 4
  for (let i = 1; i <= 3; i++) {
    g.hero.x = post.x - 3
    g.hero.z = post.z
    g.hero.ax = 1
    g.hero.az = 0
    g.fire()
    advance(g, 0.09)
    assert.equal(post.charge, i % 3)
  }
  assert.equal(mob.hp, 3)
  assert.ok(mob.vx > 10)
})

test('a dash launches slimes, shields the player and respects recharge', () => {
  const g = idleGame()
  const m = g.spawn('lime', 2.9, 0)
  m.spawn = 0
  g.step(STEP, { dash: true, x: 1 })
  assert.ok(m.vx > 10)
  assert.ok(g.hero.shield > 0)
  advance(g, 0.4)
  assert.equal(g.hero.dash, 0)
  g.step(STEP, { dash: true, x: 1 })
  assert.equal(g.hero.dash, 0)
  advance(g, DASH_TIME)
  assert.equal(g.hero.cool, 0)
  assert.equal(g.hero.hp, 5)
})

test('high-speed impacts propagate through a crowd and score both pops', () => {
  const g = idleGame()
  const a = g.spawn('berry', 3, 1),
    b = g.spawn('berry', 4, 1)
  a.spawn = b.spawn = 0
  a.vx = 16
  a.stun = 0.1
  g.step(STEP)
  assert.equal(g.pops, 2)
  assert.equal(g.score, 125 * 3)
  assert.equal(g.combo, 2)
  advance(g, 2.2)
  assert.equal(g.combo, 0)
})

test('splitting and the wave choice only happen once per clear', () => {
  const g = idleGame()
  g.remaining = 0
  const m = g.spawn('grape', 3, 2)
  g.hurt(m, 10)
  g.hurt(m, 10)
  g.step(STEP)
  assert.equal(g.mobs.length, 2)
  assert.ok(g.mobs.every((o) => o.kind === 'berry'))
  for (const o of g.mobs) g.hurt(o, 10)
  advance(g, 1)
  assert.equal(g.phase, 'upgrade')
  assert.equal(g.choices.length, 3)
  const frozen = g.time
  advance(g, 2)
  assert.equal(g.time, frozen)
  const boost = g.choices[0],
    start = g.stats[boost.key]
  g.choose(0)
  g.choose(0)
  assert.equal(g.stats[boost.key], start + boost.amount)
  assert.equal(g.wave, 2)
  assert.equal(g.available, 2)
})

test('the boss spawns on wave five', () => {
  const g = idleGame()
  for (let i = 0; i < 4; i++) g.nextWave()
  g.sendMob()
  assert.equal(g.mobs[0].kind, 'king')
})

test('rotating mid-dash preserves positions, momentum, scores and the live wave', () => {
  const g = idleGame()
  g.spawn('berry', -3, 1)
  g.step(STEP, { ax: 1, fire: true })
  g.step(STEP, { z: 1, dash: true })
  const snapshot = JSON.stringify(g)
  assert.equal(g.orient(true), true)
  assert.equal(g.orient(true), false)
  assert.equal(g.w, 9)
  assert.equal(g.h, 14)
  assert.equal(g.shots[0].vz, 26)
  g.orient(false)
  assert.equal(JSON.stringify(g), snapshot)
})

test('left idle, the player loses and the world stops', () => {
  const g = new Game(0, false, () => {}, rng())
  advance(g, 30)
  assert.equal(g.phase, 'over')
  const t = g.time
  advance(g, 3, { fire: true })
  assert.equal(g.time, t)
})

test('mobile auto-aim clears a first wave on every map', () => {
  for (let i = 0; i < rooms.length; i++) {
    const g = new Game(i, true, () => {}, rng())
    advance(g, 25, { auto: true })
    assert.equal(g.phase, 'upgrade')
    assert.ok(g.score >= 900)
  }
})

test('long runs across rooms keep all active bodies finite', () => {
  for (let r = 0; r < rooms.length; r++) {
    const random = rng(r)
    const g = new Game(r, false, () => {}, random)
    for (let i = 0; i < 10000; i++) {
      if (i % 1200 === 0) g.orient(g.h < g.w)
      if (g.phase === 'upgrade') {
        g.choose(0)
        g.weapon = g.available - 1
      }
      g.step(STEP, { x: Math.sin(i * 0.021), z: Math.cos(i * 0.017), auto: true, dash: i % 291 === 0 })
      for (const m of [g.hero, ...g.shots, ...g.mobs]) {
        assert.ok(Number.isFinite(m.x + m.y + m.z + m.vx + m.vz))
      }
      assert.ok(Math.abs(g.hero.x) + g.hero.r <= g.w + 1e-5)
      assert.ok(Math.abs(g.hero.z) + g.hero.r <= g.h + 1e-5)
      if (g.phase === 'over') break
    }
    assert.ok(g.wave >= 2)
  }
})
