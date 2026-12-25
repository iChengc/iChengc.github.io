import {Vector3} from 'three'
import {config as C,lerp,clamp,smooth,region,random} from './config'
const {sin,cos,abs}=Math
const pad=420
const x:number[]=[],z:number[]=[],alt:number[]=[],yaw:number[]=[]
function direction(s:number){
  const a=sin(.024*s+.132*sin(s*.015))
  const b=sin(.043*s-.7+.48*cos(.0113*s))
  const c=sin(s*.0089+.033)+.15*cos(s*.052)
  let y=.38*a+.28*b+.22*c
  y=lerp(y,.35*a+.34*b+.14*c+.133*sin(s*.084),smooth(2080,2300,s))
  y=lerp(y,.91*sin(.027*s+.72*sin(s*.009))+.17*c,smooth(4700,4970,s))
  y=lerp(y,.23*a+.225*b+.16*c,smooth(7300,7540,s))
  return lerp(.31*sin(s*.044),y,smooth(35,115,s))*smooth(4,30,s)*(1-smooth(C.length-145,C.length-32,s))
}
for(let s=-pad;s<=C.length+pad;s++){
  const j=s+pad,a=direction(s)
  yaw[j]=a
  x[j]=(x[j-1]??0)+sin(a)
  z[j]=(z[j-1]??0)-cos(a)
  const grade=C.regions[region(s)].slope
  const bumps=(.047*sin(s*.037)+.026*cos(s*.092)+.018*sin(s*.157))*(region(s)===2?.48:1)*smooth(8,40,s)
  alt[j]=(alt[j-1]??0)-grade-bumps
}
const ox=x[pad],oz=z[pad],oy=alt[pad],factor=C.drop/(oy-alt[C.length+pad])
for(let j=0;j<x.length;j++){
  x[j]-=ox;z[j]-=oz
  alt[j]=C.startAltitude+(alt[j]-oy)*factor
}
function sample(values:number[],s:number){
  const i=clamp(s+pad,0,values.length-1.01),k=Math.floor(i)
  return lerp(values[k],values[k+1],i-k)
}
export const altitude=(s:number)=>sample(alt,s)
export const angle=(s:number)=>sample(yaw,s)
export const curve=(s:number)=>(angle(s+2)-angle(s-2))*.25
export const grade=(s:number)=>(altitude(s-1)-altitude(s+1))*.5
export const snow=(s:number)=>1-smooth(1720,2440,s)
export function width(s:number){
  const a=lerp(C.regions[0].width,C.regions[1].width,smooth(2120,2300,s))
  const b=lerp(a,C.regions[2].width,smooth(4730,4920,s))
  return lerp(b,C.regions[3].width,smooth(7340,7570,s))+.18*sin(s*.059)*Number(region(s)!==2)
}
export function verge(s:number,u:number,w=width(s)){
  const d=abs(u)-w
  if(d<=0)return 0
  const town=smooth(7270,7660,s)
  const ramp=smooth(1,5,d)
  const cliffs=smooth(35,220,s)
  const side=sin(.005*s-1.4)*cliffs-.63*(1-cliffs)
  const slope=clamp(side*1.8,-1,1)*Math.sign(u)
  const rolling=sin(.084*s+d*.41)+.65*cos(s*.15-d*.3)+.6*sin(u*.9+s*.025)
  const bank=d*lerp(.13+slope*.7,.018,town)
  const hill=ramp*(bank+rolling*lerp(.65,.28,town))+.085*Math.min(1,d)*sin(.55*s+u)
  if(s<7450)return hill
  const village=.07*rolling+.02*bank+smooth(14,47,abs(u))*hill
  const a=u>0?7720:8750,b=u>0?7940:8940
  const ditch=smooth(a,a+15,s)*(1-smooth(b-15,b,s))*smooth(7.5,9.5,abs(u))*(1-smooth(35,40,abs(u)))
  return lerp(hill,village,smooth(7450,7470,s)*ramp)-1.8*ditch
}
export function point(s:number,u=0,h=0,out=new Vector3()){
  const a=angle(s)
  // Preserve the exact normal on the track and relax it farther up the hillside.
  const cross=clamp(u,-11,11)
  return out.set(sample(x,s)+u+(cos(a)-1)*cross,altitude(s)+h,sample(z,s)+sin(a)*cross)
}
export function ground(s:number,u:number,h=0){
  return point(s,u,verge(s,u)+h)
}

export type ItemKind='gate'|'rock'|'log'|'hay'|'ramp'|'cone'
export interface Item {s:number; u:number;kind:ItemKind; radius:number; height:number}
export function makeItems(){
  const items:Item[]=[]
  const rand=random(861)
  const add=(s:number,u:number,kind:ItemKind,radius:number,height=0)=>items.push({s,u,kind,radius,height})
  for(let [i,a] of C.regions.entries()){
    const end=C.regions[i+1]?.s??C.length
    let n=0
    for(let s=a.s+(i===0?36:42);s<end-42;s+=Math.floor(65+rand()*28)){
      const w=width(s), side=rand()<.5?1:-1
      const offset=i===0&&n===0?0:side*(.38+rand()*(w-1.96))
      add(s,offset,'gate',C.gateSpan)
      const d=s+30+Math.floor(rand()*10)
      if(d>end-27)break
      const lateral=(rand()<.5?-1:1)*width(d)*(.16+rand()*.42)
      if(i===0 && n===0)add(d,1.63,'rock',.74,.87)
      else if(i===0 && n===1)add(d,0,'log',1.22,.46)
      else if(i===2){
        const sign=Math.sign(lateral)
        for(let j=0;j<3;j++)add(d+j*3,sign*(3.31-j*.92),'cone',.46,.65)
      }else if((n+2*i)%4===0)add(d,lateral*.6,'ramp',1.24,C.rampHeight)
      else if(i===3)add(d,lateral,'hay',.87,.85)
      else if(n%3===0 || (i===1&&n%2===0))add(d,rand()-.5,'log',1.23,.46)
      else add(d,lateral,'rock',.83,.94)
      n++
    }
  }
  return items.sort((a,b)=>a.s-b.s)
}
export const items=makeItems()
export const gates=items.filter(i=>i.kind==='gate')
