import {angle,curve} from './track'
import {config as C} from './config'
import type {Ride} from './ride'

interface Bend {s:number;direction:number;speed:number}
// Locate the apex of each sustained bend. Small wiggles don't need a warning.
const bends:Bend[]=[]
for(let s=20;s<C.length-20;s++){
  const k=curve(s),turn=Math.abs(k)
  if(turn<C.bendThreshold || Math.abs(curve(s-1))>=turn || Math.abs(curve(s+1))>turn)continue
  if(Math.abs(angle(s+12)-angle(s-12))<.43)continue
  const prev=bends.at(-1)
  if(prev&&s-prev.s<38){
    if(Math.abs(curve(prev.s))>turn)continue
    bends.pop()
  }
  bends.push({s,direction:Math.sign(k),speed:Math.sqrt(7.7/turn)})
}

export class Navigator {
  private index=0
  private distance=-1
  update(r:Ride){
    if(r.s<this.distance)this.index=0
    this.distance=r.s
    while(this.index<bends.length&&bends[this.index].s<r.s+3)this.index++
    const next=bends[this.index]
    if(!next||r.v<10||next.s-r.s>r.v*2.25)return
    return next
  }
}
