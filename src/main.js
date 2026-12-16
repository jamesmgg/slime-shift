import './style.css'
import { Game, rooms, blasters, STEP, DASH_TIME } from './simulation.js'
import { View } from './view.js'
import { icon } from './icons.js'
import { audioOn, unlock, sound } from './sound.js'

const $ = (s) => document.querySelector(s)
const ui = { menu: $('#menu'), canvas: $('#world'), hud: $('#hud'), dialog: $('#dialog') }
const get = (key) => {
  try {
    return localStorage.getItem('shift.' + key)
  } catch {
    return null
  }
}
const put = (key, value) => {
  try {
    localStorage.setItem('shift.' + key, value)
  } catch {
    /* Session-only play */
  }
}
let best = Number(get('best')) || 0,
  muted = get('muted') === '1',
  room = Number(get('room')) || 0
let game,
  view,
  noticeTimer,
  animation,
  last = 0,
  acc = 0,
  dash = false,
  paused = false
let touch = matchMedia('(pointer:coarse)').matches
let mouse = null
const keys = new Set(),
  sticks = new Map()
const format = (n) => n.toLocaleString('en-US')

document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = icon(el.dataset.icon)))
for (let i = 0; i < 34; i++) {
  const dot = document.createElement('i')
  const w = 1 + Math.random() * 3
  dot.style.cssText =
    'left:' +
    Math.random() * 96 +
    '%;top:' +
    Math.random() * 118 +
    '%;width:' +
    w +
    'px;height:' +
    w +
    'px;animation-delay:-' +
    Math.random() * 9 +
    's'
  $('.dust').append(dot)
}
function write(el, value) {
  if (el.textContent !== value) el.textContent = value
}
function renderSound() {
  audioOn(!muted)
  $('#sound').innerHTML = icon(muted ? 'mute' : 'sound')
  $('#sound').setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound')
}
function selectRoom(i) {
  room = (i + rooms.length) % rooms.length
  put('room', room)
  write($('#room'), rooms[room].name)
  $('#arena').style.setProperty('--accent', rooms[room].color)
}
selectRoom(room)
renderSound()
write($('#best'), format(best))
$('#sound').onclick = () => {
  muted = !muted
  put('muted', muted ? '1' : '0')
  renderSound()
  unlock()
}
$('#prev').onclick = () => selectRoom(room - 1)
$('#next').onclick = () => selectRoom(room + 1)
$('#arena').onclick = () => {
  const descriptions = [
    'Four bumpers with open lanes',
    'Slippery floor and six bumpers',
    'Eight bumpers in tight passages',
  ]
  modal(
    'Choose arena',
    rooms
      .map(
        (a, i) =>
          '<button class="item glass ' +
          (i === room ? 'chosen' : '') +
          '" data-room="' +
          i +
          '"><span style="color:' +
          a.color +
          '">' +
          icon('map') +
          '</span><span><b>' +
          a.name +
          '</b>' +
          descriptions[i] +
          '</span></button>',
      )
      .join(''),
  )
  ui.dialog.querySelectorAll('[data-room]').forEach(
    (btn) =>
      (btn.onclick = () => {
        selectRoom(Number(btn.dataset.room))
        ui.dialog.close()
      }),
  )
}
document.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'touch') touch = true
    unlock()
  },
  { capture: true },
)
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button')) sound('click')
  },
  true,
)
document.addEventListener('contextmenu', (e) => e.preventDefault())
$('#expand').hidden = !document.fullscreenEnabled
$('#expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('#expand').hidden = true
  }
}
document.addEventListener('fullscreenchange', () => {
  const active = !!document.fullscreenElement
  $('#expand').innerHTML = icon(active ? 'shrink' : 'expand')
  $('#expand').setAttribute('aria-label', active ? 'Exit fullscreen' : 'Enter fullscreen')
})
function modal(title, body, close = true) {
  ui.dialog.innerHTML =
    (close ? '<button class="close" aria-label="Close">' + icon('close') + '</button>' : '') +
    '<h2 id="headline">' +
    title +
    '</h2>' +
    body
  if (!ui.dialog.open) ui.dialog.showModal()
  if (close) $('.close').onclick = () => ui.dialog.close()
}
ui.dialog.oncancel = (e) => {
  e.preventDefault()
  if (paused) resume()
  else if (!game) ui.dialog.close()
}
$('#help').onclick = () => {
  const row = (pic, title, text) =>
    '<div class="row">' + icon(pic) + '<p><b>' + title + '</b>' + text + '</p></div>'
  modal(
    'How to play',
    '<p>Clear each wave and choose an upgrade. Hit a bumper three times to unleash a shockwave.</p>' +
      row(
        'move',
        'Move',
        touch
          ? 'Drag on the left side. Your robot fires at nearby slimes automatically.'
          : 'Use WASD to move. Hold Space for auto-aim and automatic fire.',
      ) +
      row(
        'pulse',
        'Aim and fire',
        touch
          ? 'Drag on the right to aim. Tap a blaster below to switch.'
          : 'Hold the mouse button or arrow keys to fire. Switch blasters with 1, 2 and 3.',
      ) +
      row(
        'dash',
        'Dash',
        (touch ? 'Tap the double arrow' : 'Press Shift or right-click') +
          ' to burst through slimes. Smash them into walls for extra damage.',
      ) +
      '<button id="ok" class="action">Got it</button>',
  )
  $('#ok').onclick = () => ui.dialog.close()
}
function forgetInput() {
  keys.clear()
  mouse = null
  dash = false
  for (const { pad } of sticks.values()) pad.style.transform = ''
  sticks.clear()
}
function playing() {
  return game && !paused && game.phase === 'playing'
}
function pause() {
  if (!playing()) return
  paused = true
  forgetInput()
  modal(
    'Paused',
    '<p>' +
      rooms[room].name +
      ' · Wave ' +
      game.wave +
      '</p><button id="resume" class="action">' +
      icon('play') +
      ' Resume</button><button class="secondary" id="restart">' +
      icon('retry') +
      ' Restart</button><button class="secondary home">Main menu</button>',
    false,
  )
  $('#resume').onclick = resume
  $('#restart').onclick = start
  $('.home').onclick = home
}
function resume() {
  paused = false
  ui.dialog.close()
  run()
}
$('#pause').onclick = pause
function home() {
  ui.dialog.close()
  paused = false
  forgetInput()
  game = null
  cancelAnimationFrame(animation)
  $('#pause').hidden = ui.hud.hidden = ui.canvas.hidden = true
  $('#labels').replaceChildren()
  $('#expand').hidden = !document.fullscreenEnabled
  ui.menu.hidden = false
  write($('#best'), format(best))
}
function announce(text) {
  clearTimeout(noticeTimer)
  write($('#notice'), text)
  $('#notice').classList.add('show')
  noticeTimer = setTimeout(() => $('#notice').classList.remove('show'), 1350)
}
function fx(name, a) {
  if (name === 'wave') return
  view.fx(name, a)
  sound(name)
  if (name === 'hurt') {
    $('#impact').classList.add('hurt')
    setTimeout(() => $('#impact').classList.remove('hurt'), 152)
  }
  if (name === 'pop' && game.score > best) {
    best = game.score
    put('best', best)
  }
}
function equip(index) {
  if (!game || index < 0 || index >= game.available) return
  game.weapon = index
  $('#tools').innerHTML = blasters
    .slice(0, game.available)
    .map(
      (b, i) =>
        '<button aria-label="' +
        b.name +
        '" aria-pressed="' +
        (index === i) +
        '" style="--weapon:' +
        b.color +
        '" class="glass ' +
        (i === index ? 'active' : '') +
        '"><kbd>' +
        (i + 1) +
        '</kbd>' +
        icon(b.name.toLowerCase()) +
        '<span>' +
        b.name +
        '</span></button>',
    )
    .join('')
  document.querySelectorAll('#tools button').forEach((btn, i) => (btn.onclick = () => equip(i)))
}
function endWave() {
  forgetInput()
  if (game.phase === 'upgrade') {
    const intro =
      game.wave % 5 === 4
        ? '<strong>Boss wave next!</strong> '
        : game.wave < 3
          ? '<strong>' + blasters[game.wave].name + ' unlocked!</strong> '
          : ''
    modal(
      'Wave ' + game.wave + ' clear',
      '<p>' +
        intro +
        'Choose an upgrade</p>' +
        game.choices
          .map(
            (p, i) =>
              '<button class="item glass" data-boost="' +
              i +
              '">' +
              icon(p.icon) +
              '<span><b>' +
              p.name +
              '</b>' +
              p.desc +
              '</span></button>',
          )
          .join(''),
      false,
    )
    ui.dialog.querySelectorAll('[data-boost]').forEach(
      (btn) =>
        (btn.onclick = () => {
          ui.dialog.close()
          game.choose(Number(btn.dataset.boost))
          equip(game.wave <= 3 ? game.wave - 1 : game.weapon)
          run()
          announce((game.wave % 5 === 0 ? 'Boss wave ' : 'Wave ') + game.wave)
        }),
    )
  } else {
    modal(
      'Shift over',
      '<span class="big">' +
        format(game.score) +
        '</span><p>Wave ' +
        game.wave +
        ' · ' +
        game.pops +
        ' popped</p><p>Best score <strong>' +
        format(best) +
        '</strong></p><button class="action" id="retry">' +
        icon('retry') +
        'Retry</button><button class="secondary home">Main menu</button>',
      false,
    )
    $('#retry').onclick = start
    $('.home').onclick = home
  }
}
let health = ''
function renderHud() {
  const h = game.hero,
    id = h.hp + '-' + game.stats.maxHp
  $('#hint').hidden = touch || game.wave !== 1 || game.time > 6 || game.pops > 0
  if (id !== health) {
    health = id
    $('#hearts').innerHTML = Array.from(
      { length: game.stats.maxHp },
      (_, i) => '<span class="' + (i < h.hp ? '' : 'lost') + '">' + icon('heart') + '</span>',
    ).join('')
    $('#hearts').setAttribute('aria-label', h.hp + ' lives left')
  }
  write($('#wave b'), 'Wave ' + game.wave)
  write($('#wave small'), game.remaining + game.mobs.length + ' left')
  write($('#score'), format(game.score))
  write($('#combo'), game.combo > 1 ? '×' + game.combo : '')
  $('#dash').style.setProperty('--ready', 1 - h.cool / DASH_TIME)
}
function start() {
  ui.dialog.close()
  forgetInput()
  paused = false
  try {
    view ??= new View(ui.canvas, $('#labels'), $('#playfield'))
  } catch {
    modal(
      'WebGL unavailable',
      '<p>Enable hardware acceleration or open this game in a browser with WebGL 2 support.</p>',
    )
    return
  }
  ui.menu.hidden = $('#expand').hidden = true
  ui.hud.hidden = ui.canvas.hidden = $('#pause').hidden = false
  ui.hud.classList.toggle('touch', touch)
  game = new Game(room, ui.canvas.clientHeight > ui.canvas.clientWidth, fx)
  view.reset(game)
  equip(0)
  health = ''
  renderHud()
  announce('Wave 1')
  run()
}
$('#play').onclick = start
$('#dash').onpointerdown = (e) => {
  e.preventDefault()
  dash = true
}
$('#dash').onclick = (e) => {
  if (!e.detail) dash = true
}

const down = (key) => Number(keys.has(key))
function readInput() {
  const input = {
    x: down('KeyD') - down('KeyA'),
    z: down('KeyS') - down('KeyW'),
    ax: down('ArrowRight') - down('ArrowLeft'),
    az: down('ArrowDown') - down('ArrowUp'),
    auto: touch || keys.has('Space'),
    dash,
  }
  input.fire = !!(input.ax || input.az)
  if (mouse && !input.fire) {
    ;[input.ax, input.az] = view.aim(mouse.x, mouse.y)
    input.fire = mouse.held
  }
  for (const stick of sticks.values()) {
    if (stick.left) {
      input.x = stick.dx
      input.z = stick.dy
    } else if (Math.hypot(stick.dx, stick.dy) > 0.12) {
      input.ax = stick.dx
      input.az = stick.dy
      input.fire = true
    }
  }
  return input
}
function run() {
  cancelAnimationFrame(animation)
  last = performance.now()
  acc = 0
  animation = requestAnimationFrame(frame)
}
function frame(t) {
  if (!playing()) return
  const dt = Math.max(0, Math.min(0.1, (t - last) / 1000))
  last = t
  acc += dt
  const input = readInput()
  while (acc >= STEP) {
    game.step(STEP, input)
    dash = input.dash = false
    acc -= STEP
  }
  view.draw(dt)
  renderHud()
  if (!playing()) endWave()
  else animation = requestAnimationFrame(frame)
}
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  if (!e.repeat) unlock()
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (e.repeat) {
      e.preventDefault()
      return
    }
    if (paused) {
      e.preventDefault()
      resume()
    } else if (playing()) {
      e.preventDefault()
      pause()
    }
    return
  }
  if (!game && !ui.dialog.open && e.code === 'Enter' && !e.target.closest('button')) {
    start()
    return
  }
  if (!playing()) return
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault()
  keys.add(e.code)
  if (e.repeat) return
  if (e.code.startsWith('Shift')) dash = true
  if (/^Digit[1-3]$/.test(e.code)) equip(Number(e.code.at(-1)) - 1)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
function move(e) {
  if (!playing()) return
  const stick = sticks.get(e.pointerId)
  if (stick) {
    const x = e.clientX - stick.x,
      y = e.clientY - stick.y
    const norm = Math.max(stick.radius, Math.hypot(x, y), 1)
    stick.dx = x / norm
    stick.dy = y / norm
    stick.pad.style.transform =
      'translate(' + stick.dx * stick.radius + 'px,' + stick.dy * stick.radius + 'px)'
  } else if (e.pointerType === 'mouse') {
    mouse = { x: e.clientX, y: e.clientY, held: !!(e.buttons & 1) }
  }
}
ui.canvas.onpointerdown = (e) => {
  if (!playing()) return
  e.preventDefault()
  ui.canvas.setPointerCapture(e.pointerId)
  if (e.pointerType !== 'mouse') {
    touch = true
    ui.hud.classList.add('touch')
    const left = e.clientX < innerWidth / 2
    const pad = $(left ? '#leftPad' : '#rightPad')
    const rect = pad.getBoundingClientRect()
    const inPad =
      e.clientX > rect.left && e.clientX < rect.right && e.clientY > rect.top && e.clientY < rect.bottom
    sticks.set(e.pointerId, {
      left,
      pad: pad.querySelector('span'),
      radius: rect.width * 0.34,
      x: inPad ? rect.left + rect.width / 2 : e.clientX,
      y: inPad ? rect.top + rect.height / 2 : e.clientY,
    })
  } else if (e.button === 2) dash = true
  move(e)
}
ui.canvas.onpointermove = move
function release(e) {
  if (e.pointerType === 'mouse' && mouse) mouse.held = false
  const s = sticks.get(e.pointerId)
  if (s) s.pad.style.transform = ''
  sticks.delete(e.pointerId)
}
ui.canvas.onpointercancel = ui.canvas.onpointerup = ui.canvas.onlostpointercapture = release
window.addEventListener('blur', () => {
  forgetInput()
  pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
function fitGame() {
  const { clientWidth: width, clientHeight: height } = ui.canvas
  if (!game || !width || !height) return
  if (game.orient(height > width)) {
    forgetInput()
    view.reset(game)
  } else view.resize()
  if (!playing()) view.draw(0)
}
// Browser bars and safe-area changes can resize the layout without a rotation.
const layoutObserver = new ResizeObserver(fitGame)
layoutObserver.observe(ui.canvas)
layoutObserver.observe($('#playfield'))
