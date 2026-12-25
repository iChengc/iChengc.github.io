export const config = {
  length:9600, startAltitude:1640, drop:1420, duration:900,
  step:1/120, pedalForce:3.45, brake:9.4, gravity:15.5, jump:5.75, buffer:.19,
  steer: 5.9, assist:.68, shoulder:.29, crashPenalty:8,
  rampLength:3, rampHeight:.88, bendThreshold:.020, warningTime:1.7,
  boostDuration:1.75, gateSpan:1.43, chunk:72, renderAhead:248, renderBehind:40,
  maxDpr:1.5, minDpr:.7, fov:57, cameraDistance:4.9,
  regions:[
    {s:0,    name:'雪峰之巅', en:'SUMMIT',   width:3.72, slope:.194, grip:.71,drag:.0119, snow:1},
    {s:2200, name:'云杉林径', en:'FOREST',   width:2.84, slope:.165, grip:.87,drag:.0155, snow:0},
    {s:4850, name:'盘山公路', en:'PASS',     width:4.45, slope:.141, grip:1,  drag:.0082, snow:0},
    {s:7450, name:'山脚村道', en:'VILLAGE',  width:3.12, slope:.088, grip:.91,drag:.0143, snow:0},
  ]
}
export const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t
export function smooth(a:number,b:number,x:number){
  const t=clamp((x-a)/(b-a),0,1)
  return t*t*(3-2*t)
}
export function random(seed:number){
  let state=(seed^0x671f82)>>>0
  return ()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
}
export const region=(s:number)=>s<config.regions[1].s?0:s<config.regions[2].s?1:s<config.regions[3].s?2:3
