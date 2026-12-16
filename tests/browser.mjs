import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import { resolve, sep } from 'node:path'
import { existsSync } from 'node:fs'

const url = process.argv[2] || 'http://localhost/'
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || (existsSync(chromium.executablePath()) ? undefined : 'chrome'),
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const errors = []
async function open(width, height, touch = false) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.setDefaultTimeout(12000)
  if (!process.argv[2]) {
    // Serve only the production bundle, with no local network dependency.
    await p.route('http://localhost/**', (r) => {
      const path = resolve('dist', new URL(r.request().url()).pathname.slice(1) || 'index.html')
      if (!path.startsWith(resolve('dist') + sep)) return r.abort()
      return r.fulfill({ path })
    })
  }
  await p.goto(url, { waitUntil: 'networkidle' })
  assert.ok(await p.locator('h1 img').evaluate((i) => i.complete && i.naturalWidth > 0))
  return p
}

async function desktop() {
  const p = await open(1152, 720)
  await p.click('#help')
  await p.click('#ok')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound', 'aria-label'), 'Enable sound')
  await p.click('#next')
  assert.equal(await p.textContent('#room'), 'Polar Vault')
  await p.click('#arena')
  await p.click('[data-room="2"]')
  await p.click('#play')
  await p.waitForSelector('#world')
  await p.keyboard.down('KeyD')
  await p.keyboard.press('Shift')
  await p.waitForFunction(
    () => Number(document.querySelector('#dash').style.getPropertyValue('--ready')) < 1,
  )
  await p.keyboard.up('KeyD')
  await p.mouse.move(280, 300)
  await p.mouse.down()
  await p.waitForTimeout(350)
  await p.mouse.up()
  await p.keyboard.press('Escape')
  assert.equal(await p.textContent('#headline'), 'Paused')
  await p.click('#resume')
  await p.click('#pause')
  await p.click('#restart')
  await p.waitForSelector('#retry', { timeout: 60000 })
  await p.click('#retry')
  await p.waitForSelector('#world')
  await p.keyboard.down('Space')
  await p.waitForFunction(
    () => Number(document.querySelector('#score').textContent.replaceAll(',', '')) > 0,
    null,
    { timeout: 30000 },
  )
  await p.keyboard.up('Space')
  await p.click('#pause')
  await p.click('.home')
  await p.reload({ waitUntil: 'networkidle' })
  assert.equal(await p.textContent('#room'), 'Magma Works')
  assert.notEqual(await p.textContent('#best'), '0')
  await p.close()
  console.log(
    'Desktop passed: arena choice, sound, movement, dash, firing, pause, resume, loss, retry and saved best.',
  )
}

async function phone() {
  const p = await open(390, 844, true)
  await p.tap('#play')
  await p.waitForSelector('.touch #leftPad')
  const session = await p.context().newCDPSession(p)
  const drag = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
  await drag('touchStart', [
    { x: 61, y: 767, id: 0 },
    { x: 327, y: 767, id: 1 },
  ])
  await drag('touchMove', [
    { x: 89, y: 767, id: 0 },
    { x: 320, y: 735, id: 1 },
  ])
  await p.waitForTimeout(180)
  for (const pad of ['#leftPad', '#rightPad']) {
    assert.match(await p.locator(pad + ' span').evaluate((e) => e.style.transform), /translate/)
  }
  await drag('touchEnd', [])
  await p.tap('#dash')
  await p.waitForFunction(
    () => Number(document.querySelector('#dash').style.getPropertyValue('--ready')) < 1,
  )
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForSelector('[data-boost]', { timeout: 65000 })
  await p.tap('[data-boost="0"]')
  await p.waitForSelector('#tools button[aria-label="Spray"]')
  await p.tap('#tools button[aria-label="Pulse"]')
  assert.equal(await p.textContent('#wave b'), 'Wave 2')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.tap('#pause')
  await p.tap('.home')
  await p.close()
  console.log(
    'Phone passed: twin touch, dash, both orientations, auto-aim, upgrade, blaster selection and main menu.',
  )
}

try {
  await desktop()
  await phone()
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
