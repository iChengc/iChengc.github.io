import {Vector3 as V} from 'three'
import {game as G} from './config'
import {type Isle,type Link,flat,heading} from './motion'

export interface Stop extends Isle {
  seed?:V
  seedNo?:number
  shrine?:boolean
  chain?:boolean
  link?:Link
  wind:number
  i:number
}
export const titanPosition=new V(65,-35,-104)
// Each entry ends at a light seed, except the last in each region, which ends at its shrine.
// [x,z,elevation, number of short jumps, curvature, optional mid-air transfer]
const route:[number,number,number,number,number,number?][][]=[
  [[0,-34,1,0,0],[-97,-94,4,1,13],[-216,-47,2,2,-12],[-266,-106,6,0,-9]],
  [[-268,-241,11,2,17],[-153,-291,9,1,-18],[-52,-213,6,2,9],[-13,-272,3,0,5,1]],
  [[118,-318,16,2,-16,1],[249,-267,25,2,18],[187,-159,18,1,16,1],[273,-135,23,1,-4]],
  [[312,-7,12,2,-17,1],[264,117,5,2,-17],[148,159,11,1,12,2],[95,239,9,1,-9]],
  [[-60,255,17,2,23,2],[-150,168,24,3,-14],[-82,53,12,2,14,1],[62,-37,5,0,54,2]]
]

export function journey(){
  const path:Stop[]=[{center:new V(),i:0,r:10,yaw:0,chapter:0,kind:'start',wind:0}]
  for(const [chapter,spans] of route.entries()){
    for(const [index,[x,z,y,jumps,bend,chain]] of spans.entries()){
      const start=path.at(-1)!.center, end=new V(x,y,z), distance=flat(start,end)
      const lateral=new V(start.z-z,0,x-start.x).normalize()
      const arc=(u:number)=>new V().lerpVectors(start,end,u).addScaledVector(lateral,bend*Math.sin(Math.PI*u))
      const samples=[0]
      for(let i=1;i<=100;i++) samples.push(samples[i-1]+flat(arc(i*.01),arc((i-1)*.01)))
      const length=samples[100]
      const isShrine=index===3
      const radii=jumps===0?[]:[5.3,...Array<number>(jumps-1).fill(3.65),isShrine?9:6]
      const gaps=radii.slice(1).map((r,i)=>radii[i]+r+2.3+chapter*.25)
      const left=length-gaps.reduce((n,g)=>n+g,0)
      const hooks=Math.max(1,Math.round(left/(chapter?36:33)))
      let travel=0
      for(let n=1;n<=hooks+jumps;n++){
        const final=n===hooks+jumps
        const transfer=!!chain && n===chain && n<hooks
        const i=path.length
        const jump=n>hooks
        travel+=jump?gaps[n-hooks-1]:left/hooks
        const step=Math.max(1,samples.findIndex(d=>d>=travel))
        const u=final?1:(step-1+(travel-samples[step-1])/(samples[step]-samples[step-1]))/100
        const center=arc(u)
        center.y=start.y+(y-start.y)*Math.min(1,n/hooks)
        if(!final && !jump && n<hooks)center.y+=Math.sin(i*3.7)*(chapter?2.8:1.3)
        if(jump && !final)center.y+=.3
        const r=final?(isShrine?9:6):transfer?0:(n>=hooks&&jumps)?radii[n-hooks]:5.2+Math.sin(i)*.85
        const stop:Stop={center,r,chapter,i,yaw:0,wind:0,chain:transfer,
          kind:final?(isShrine?'shrine':'garden'):r<5?'small':i%2?'ruin':'garden'}
        if(final){
          if(isShrine)stop.shrine=true
          else {stop.seedNo=chapter*3+index;stop.seed=center.clone().add(new V(0,chapter>0 && index===1 ? 3.28:1.23,0))}
        }
        const prev=path.at(-1)!
        prev.yaw=heading(center.clone().sub(prev.center))
        if(!jump){
          const pivot=prev.center.clone().lerp(center,.55)
          pivot.y=Math.max(prev.center.y,center.y)+G.hookHeight
          prev.link={from:prev,to:stop,pivot}
          if(chapter>=1 && !transfer && !prev.chain && i%3===1)prev.wind=(i%2?1:-1)*(5+chapter*1.8)
        }
        path.push(stop)
      }
      if(distance<1)throw Error('Two route markers overlap')
    }
  }
  path.at(-1)!.yaw=heading(titanPosition.clone().sub(path.at(-1)!.center))
  return path
}
