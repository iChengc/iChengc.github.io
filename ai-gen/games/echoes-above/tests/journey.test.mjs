import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Run the actual TS simulation without a renderer or synthetic browser frames.
const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }
})
after(() => vite.close())
const { Session } = await vite.ssrLoadModule('/src/session.ts')
const { Input } = await vite.ssrLoadModule('/src/input.ts')
const { game } = await vite.ssrLoadModule('/src/config.ts')

function start() {
  const cues = []
  const session = new Session(new Input(), event => cues.push(event))
  session.start()
  return { session, input: session.input, p: session.player, cues }
}

function advance(s, seconds) {
  for (let i = 0; i < Math.round(seconds / game.step); i++) s.step(game.step)
}

test('leaving a ledge retains a short jump window', () => {
  const { session: s, input, p } = start()
  input.keys.add('KeyW')
  for (let i = 0; i < 300 && p.grounded; i++) s.step(game.step)
  assert.equal(p.grounded, false)
  advance(s, game.coyote * .55)
  s.press('Space')
  s.step(game.step)
  assert.ok(p.vel.y > 0)
})

test('a buffered jump fires on landing, but cannot double-jump in midair', () => {
  const { session: s, cues } = start()
  s.press('Space')
  advance(s, .36)
  s.press('Space')
  advance(s, .43)
  assert.equal(cues.join(','), 'jump')
  s.press('Space')
  advance(s, .18)
  assert.equal(cues.join(','), 'jump,land,jump')
})

test('checkpoint recovery, penalty, pause, deadline and restart', () => {
  const { session: s, input } = start()
  input.keys.add('KeyW')
  advance(s, 3)
  assert.equal(s.falls, 1)
  assert.ok(Math.abs(s.time - (game.seconds - 3 - game.fallPenalty)) < .001)
  const time = s.time
  s.mode = 'paused'
  advance(s, 2)
  assert.equal(s.time, time)
  s.mode = 'play'
  advance(s, game.seconds)
  assert.equal(s.mode, 'lost')
  s.start()
  assert.equal(s.time, game.seconds)
  assert.equal(s.falls, 0)
  assert.equal(s.stop, 0)
})

// Only send movement and action inputs. No warps or edits to position, clock,
// inventory or story state. The simulated clock runs faster than wall time.
for (const run of ['tap', 'hold', 'release', 'explore']) {
  test('all five seals · ' + run, () => {
    const { session:s, input, p } = start()
    const explore = run === 'explore'
    const hold = { tap:.11, hold:2.6, release:.55, explore:1.8 }[run]
    let last, since = 0, launch = -1
    for (let frame = 0; frame < game.seconds / game.step && s.mode === 'play'; frame++) {
      const t = frame * game.step
      if (s.current !== last) { last = s.current; since = t }
      const elapsed = t - since
      const d = Math.hypot(p.pos.x-last.center.x, p.pos.z-last.center.z)
      assert.ok(elapsed < 24, 'stalled near main stop ' + s.stop + ', branch ' + s.side)
      if (s.tuning) {
        if (s.aligned) s.press('KeyF')
      } else if (explore && !s.needSeed && s.branch.origin === last && !s.feathers.has(s.chapter)) {
        input.clear()
        if (s.optional) s.press('KeyF')
      } else if (s.needSeed || s.needSeal || s.needFeather) {
        input.keys.delete('KeyE')
        if (d > 1.6) input.keys.add('KeyW')
        else if (s.needSeal) { input.keys.delete('KeyW'); s.press('KeyF') }
        else if (p.grounded) { input.keys.delete('KeyW'); s.press('Space') }
      } else if (s.cooldown > 0) {
        input.clear()
      } else if (s.link) {
        const walk = explore && d < last.r * .52
        if (!p.hook && !p.flying && elapsed > .45) {
          if (walk || !s.canHook) {
            if (elapsed > .5) input.keys.add('KeyW')
          } else if (!s.heldBack) {
            launch = t
            input.keys.add('KeyE')
            s.press('KeyE')
          }
        }
        if (p.hook || p.flying) input.keys.delete('KeyW')
        if (t-launch > (s.next.chain ? 6 : hold) || (s.heldBack && p.grounded)) input.keys.delete('KeyE')
      } else {
        input.keys.delete('KeyE')
        if (elapsed > .82) input.keys.add('KeyW')
        const span = Math.hypot(last.center.x-s.next.center.x, last.center.z-s.next.center.z)
        if (p.grounded && input.keys.has('KeyW') && s.distance < span-last.r+1.35) s.press('Space')
      }
      s.step(game.step)
    }
    assert.equal(s.mode, 'awakening')
    assert.equal(s.seeds, 15)
    assert.equal(s.seals, 5)
    assert.equal(s.falls, 0)
    if (explore) assert.equal(s.feathers.size, 5)
    if (run === 'release') assert.ok(s.perfect > 0)
    advance(s, 7)
    assert.equal(s.mode, 'win')
    console.log(run, Math.round(game.seconds - s.time), 'simulation seconds')
  })
}
