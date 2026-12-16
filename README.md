# Slime Shift

[Play Slime Shift](https://slime-shift.jaimemguajardo.workers.dev/)

A Three.js survival game for desktop and mobile. Pilot a cleanup robot in Reactor Lab, Polar Vault or Magma Works. Pop the swarm, choose an upgrade after each wave and face a crowned slime every fifth wave.

![Slime Shift title artwork](public/lab.webp)

## Controls

| Action            | Desktop                                      | Touch                   |
| ----------------- | -------------------------------------------- | ----------------------- |
| Move              | WASD                                         | Drag on the left        |
| Aim and fire      | Hold the left mouse button or use arrow keys | Drag on the right       |
| Auto-aim and fire | Hold Space                                   | Release the right stick |
| Dash              | Shift or right-click                         | Double arrow button     |
| Change blaster    | 1, 2, 3 or click the blaster                 | Tap the blaster         |
| Pause             | Esc, P or pause button                       | Pause button            |

Bank shots around corners. A bumper releases a shockwave on its third hit. Dash through a group to fling slimes into one another. Chain pops within 2.15 seconds to build a multiplier up to 10×. The Spray and Orbit blasters unlock after waves one and two.

## Development

Use Node.js 24 and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

## Local checks and release

```sh
npm test
npm run build
npm run test:browser
npm run preview
```

The browser test uses Playwright Chromium or an installed Chrome. Run `npx playwright install chromium` if neither is available. It serves the built files in the test browser and exercises desktop and emulated phone controls. Pass a deployed URL as `npm run test:browser -- https://example.com/` to test that deployment.

Publish only the contents of `dist/` as Cloudflare Workers Static Assets. The live site uses the `slime-shift` Worker with its public workers.dev address. Build, test and publish from a local checkout.

## Implementation

- `src/simulation.js` advances the world at 120 Hz. Circular contacts exchange momentum according to mass, with separate spring motion for squash and stretch.
- `src/models.js` and `src/view.js` build the arenas and actors from geometry, batch repeated meshes and render impact effects.
- `src/main.js` handles input, menus and the game loop. High scores, arena preference and mute state stay in browser storage.
- `src/sound.js` synthesizes short effects with Web Audio after a user gesture.

The menu illustration and title are AI-generated artwork for this game. Three.js uses the MIT license. Lilita One and Nunito use the SIL Open Font License. Their license files are in `public/`.
