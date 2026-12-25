import {after, test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

// Use the game's real TypeScript simulation and route. No DOM, GPU, network or
// wall-clock timers are needed, and Vite does not open a WebSocket listener.
const vite = await createServer({
  configFile: false,
  server: {middlewareMode:true, ws:false, hmr:false, watch:null},
  optimizeDeps: {noDiscovery:true}
})
after(() => vite.close())
const {Ride} = await vite.ssrLoadModule('/src/ride.ts')
const {config:C} = await vite.ssrLoadModule('/src/config.ts')
const {altitude, curve, items, gates, width} = await vite.ssrLoadModule('/src/track.ts')

function start(at=0) {
  const cues=[]
  const ride=new Ride(id=>cues.push(id))
  ride.start(at)
  return {ride,cues}
}

function stepFor(r,seconds) {
  for(let tick=0;tick<Math.round(seconds/C.step);tick++) r.step(C.step)
}
function key(r,code,down) {
  if(down && !r.keys.has(code)) r.press(code)
  if(!down) r.keys.delete(code)
}
function tap(r,code) {
  key(r,code,true)
  key(r,code,false)
}

test('course spans 9.6 km and descends 1420 m through four contiguous regions',()=>{
  assert.equal(C.length,9600)
  assert.ok(Math.abs(altitude(0)-altitude(C.length)-1420)<.01)
  assert.equal(C.regions.length,4)
  for(const [i,e] of items.entries()){
    assert.ok(e.s>0 && e.s<C.length)
    if(i>0) assert.ok(items[i-1].s<e.s)
    assert.ok(Math.abs(e.u)<width(e.s))
  }
})

test('pedalling increases speed, brake overrides pedals and prevents reversing',()=>{
  const {ride:r}=start()
  const {ride:coast}=start()
  r.press('KeyW')
  stepFor(r,1.8)
  stepFor(coast,1.8)
  assert.ok(r.v>coast.v+2)
  assert.ok(r.s>coast.s)
  r.press('KeyS')
  stepFor(r,2.5)
  assert.equal(r.v,0)
  const atRest=r.s
  stepFor(r,.5)
  assert.equal(r.s,atRest)
  r.keys.delete('KeyS')
  stepFor(r,.5)
  assert.ok(r.v>0)
})

test('steering is symmetric on the starting straight and shifts the bike progressively',()=>{
  const {ride:a}=start(),{ride:b}=start()
  a.press('KeyA')
  b.press('ArrowRight')
  stepFor(a,.35)
  stepFor(b,.35)
  assert.ok(a.u<0 && b.u>0 && b.lean>0 && a.lean<0)
  assert.ok(Math.abs(a.u+b.u)<.01)
  assert.ok(Math.abs(b.steer)<1)
})

test('pause freezes the simulation and clears held and buffered inputs',()=>{
  const {ride:r}=start()
  r.press('ArrowUp')
  stepFor(r,1.4)
  tap(r,'Space')
  r.pause()
  const frozen=[r.s,r.u,r.v,r.height,r.time,r.remaining]
  r.press('KeyD')
  stepFor(r,4)
  assert.deepEqual([r.s,r.u,r.v,r.height,r.time,r.remaining],frozen)
  assert.equal(r.mode,'paused')
  assert.equal(r.keys.size,0)
  assert.equal(r.buffer,0)
})

test('airborne inputs cannot double jump but a late tap is buffered for landing',()=>{
  const {ride:r,cues}=start()
  const flight=2*C.jump/C.gravity
  tap(r,'Space')
  stepFor(r,flight*.32)
  assert.ok(r.height>0)
  tap(r,'Space')
  stepFor(r,flight*.68-C.buffer*.52)
  assert.deepEqual(cues,['jump'])
  assert.ok(r.height>0 && r.vy<0)
  tap(r,'Space')
  stepFor(r,C.buffer)
  assert.deepEqual(cues,['jump','land','jump'])
  assert.ok(r.vy>0)
})

test('edge impact costs time and speed, recovers safely, restart resets the run',()=>{
  const {ride:r,cues}=start()
  r.press('KeyW')
  r.press('KeyD')
  let ticks=0,before=0
  while (!r.hits && ticks<5/C.step) {
    before=r.v
    r.step(C.step)
    ticks++
  }
  assert.equal(r.hits,1)
  assert.equal(cues.filter(id=>id==='hit').length,1)
  assert.ok(r.v<before*.4 && r.immunity>r.stunned && r.stunned>0)
  assert.ok(Math.abs(r.time-ticks*C.step-C.crashPenalty)<.00001)
  r.keys.delete('KeyD')
  stepFor(r,1)
  assert.equal(r.hits,1)
  assert.ok(!r.edge && !r.stunned)
  r.start()
  assert.equal(r.time,0)
  assert.equal(r.hits,0)
  assert.equal(r.s,0)
  assert.equal(r.keys.size,0)
})

test('braking to a stop consumes the full deadline and emits exactly one loss',()=>{
  const {ride:r,cues}=start()
  r.press('KeyS')
  stepFor(r,C.duration+2)
  assert.equal(r.remaining,0)
  assert.equal(r.mode,'lost')
  assert.ok(r.s<5)
  assert.deepEqual(cues,['lost'])
})

// Steering decisions are limited to one per 120 ms; the 120 Hz physics
// integrator consumes held keys in between. After start() all changes to the
// bike, score and clock are made exclusively by the simulation.
function rideCourse(at=0) {
  const {ride:r,cues}=start(at)
  let nextDecision=0, ticks=0
  const decisionPeriod=.12
  const visited=new Set()
  const splits=[]
  while(r.mode==='riding' && ticks<(C.duration+1)/C.step) {
    const elapsed=ticks*C.step
    if(elapsed>=nextDecision){
      nextDecision+=decisionPeriod
      if(!visited.has(r.zone)){
        visited.add(r.zone)
        splits.push(Math.round(elapsed))
      }
      const e=r.target
      const ahead=e ? e.s-r.s : Infinity
      const eta=ahead/Math.max(1,r.v)
      const bend=Math.abs(curve(r.s+10))
      const cruising=[16.4,14.2,18.3,14.8][r.zone]
      const desired=bend>.023?cruising-2.5:cruising
      key(r,'KeyW',r.v<desired+.35)
      key(r,'KeyS',r.v>desired+1.45)

      // Aim through flags and ramps. Take the outside of the traffic cones.
      // Time a lift over other obstacles rather than bypassing the challenge.
      let line=0
      if(e && ahead<26){
        line=e.kind==='cone'?-Math.sign(e.u)*.54:e.u
        if(['rock','log','hay'].includes(e.kind) && !r.height && eta<.43)tap(r,'Space')
      }
      const miss=line-r.u-r.du*.24
      key(r,'KeyD',miss>.31)
      key(r,'KeyA',miss<-.31)
    }
    r.step(C.step)
    ticks++
  }
  const remainingGates=gates.filter(e=>e.s>=at).length
  console.log(JSON.stringify({
    distance:C.length-at, elapsed:+(ticks*C.step).toFixed(2), scoredTime:+r.time.toFixed(2), deadline:r.limit,
    splits, gates:r.gates, available:remainingGates, jumps:cues.filter(id=>id==='jump').length,
    clean:r.clean, crashes:r.hits, peakKmh:+(r.peak*3.6).toFixed(1)
  }))
  assert.equal(r.mode,'win')
  assert.equal(r.s,C.length)
  assert.ok(r.time<=r.limit)
  assert.equal(cues.at(-1),'win')
  assert.equal(cues.filter(id=>id==='zone').length,visited.size-1)
  assert.equal(cues.filter(id=>id==='gate'||id==='boost').length,r.gates)
  assert.equal(cues.filter(id=>id==='miss').length+r.gates,remainingGates)
  assert.ok(r.gates>=remainingGates*.9)
  assert.equal(cues.filter(id=>id==='clear').length,r.clean)
  assert.equal(cues.filter(id=>id==='hit').length,r.hits)
  assert.ok(Math.abs(r.time-ticks*C.step-C.crashPenalty*r.hits)<.0001)
  return {r,cues,visited}
}

test('full descent from snow to village, using only keyboard inputs every 120 ms',()=>{
  const {r,cues,visited}=rideCourse()
  assert.deepEqual([...visited],[0,1,2,3])
  assert.ok(cues.includes('boost'))
  assert.ok(r.clean>30)
  assert.ok(r.time>=600,'the controlled descent should last at least ten simulated minutes')
})

test('each alternate start gets its own correctly scaled deadline and first target',()=>{
  for(let i=1;i<C.regions.length;i++){
    const at=C.regions[i].s
    const {ride:r}=start(at)
    assert.equal(r.zone,i)
    assert.equal(r.s,at)
    assert.equal(r.remaining,Math.ceil(C.duration*(C.length-at)/C.length/5)*5)
    assert.equal(r.target.s,items.find(e=>e.s>=at).s)
    assert.equal(r.gates,0)
  }
  const {r,visited}=rideCourse(C.regions.at(-1).s)
  assert.deepEqual([...visited],[3])
  assert.ok(r.clean>0)
})

test('a passive full-power run loses to the clock',()=>{
  const {ride:r}=start()
  r.press('KeyW')
  stepFor(r,C.duration)
  console.log('unsteered',r.mode,r.hits,r.s.toFixed(0)+'m')
  assert.equal(r.mode,'lost')
  assert.ok(r.hits>0)
})

test('the bike climbs the wooden ramp continuously before takeoff',()=>{
  const e=items.find(i=>i.kind==='ramp')
  const {ride:r}=start(e.s-6)
  r.u=e.u
  r.v=14
  let previous=0
  for(let i=0;i<120&&!r.height;i++){
    r.step(C.step)
    assert.ok(r.elevation-previous<.1)
    previous=r.elevation
  }
  assert.ok(r.vy>0&&r.height>=C.rampHeight)
})
