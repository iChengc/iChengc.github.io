import * as T from 'three'
import { config as C, random } from './config'
import { angle, ground, point, width } from './track'
import type { Batch } from './terrain'

const pi=Math.PI
const oak=0x75503a, iron=0x314454, brass=0xd4973f
const festival=[0xf14c29,0xffbc21,0x0c9f99,0xffffdf,0xd83638,0x41a4ca]
const strands=[7467,7508,7548,7643,8034,8081,8127,8237,8452,8605,8698,9059,9167,9206,9272,9412,9461,9505,9530]
const rivers=[{start:7720,end:7940,side:1},{start:8750,end:8940,side:-1}]
const size=(k:number)=>new T.Vector3(k,k,k)
const edge=(s:number,gap:number,side:number,h=0)=>ground(s,side*(width(s)+gap),h)

// Keep props on the ground despite changes to the pitch and road width.
function fence(b:Batch,s:number,e:number,side:number,gap:number,count:number){
  const picket=(t:number)=>edge(t,gap,side,-.045)
  let a=picket(s)
  for(let n=1;n<=count;n++){
    const z=picket(s+(e-s)*n/count)
    const d=z.clone().sub(a), len=d.length()
    const yaw=Math.atan2(-d.z,d.x), roll=Math.asin(d.y/len)
    b.put('fence',a.lerp(z,.5),yaw,new T.Vector3(len/2.9,.765,.9),0,0xffffff,0,roll)
    a=z
  }
}

function lamp(b:Batch,s:number,side:number){
  const yaw=-angle(s),post=edge(s,1.47,side)
  const at=(h:number,arm=0)=>post.clone().add(new T.Vector3(-side*arm*Math.cos(yaw),h,side*arm*Math.sin(yaw)))
  b.box(at(1.57),.099,3.36,.099,yaw,iron)
  b.box(at(.22),.215,.72,.215,yaw,iron)
  b.box(at(.57),.22,.072,.22,yaw,brass)
  b.beam(at(2.72),at(3.19,.54),.051,.053,iron)
  b.box(at(3.24,.31),1,.1,.11,yaw,iron)
  b.box(at(3.39),.12,.21,.12,yaw,brass)
  b.box(at(3.11,.61),.12,.25,.12,yaw,iron)
  b.box(at(2.99,.61),.445,.088,.445,yaw,iron)
  b.box(at(2.76,.61),.296,.398,.296,yaw,0xffde81)
  b.box(at(2.534,.61),.35,.073,.35,yaw,iron)
}

// A single shared mesh for the sagging line and all its pennants.
// Span is normalised to [-1,1], while the vertical measurements stay in metres.
function flags(){
  const pos:number[]=[],rgb:number[]=[]
  const vertex=(x:number,y:number,z:number,c:number)=>{
    pos.push(x,y,z)
    const tint=new T.Color(c)
    rgb.push(tint.r,tint.g,tint.b)
  }
  const y=(x:number)=>.616*(x*x-1)
  for(let j=0;j<18;j++){
    const x=j/9-1,u=x+1/9,v=x+.014,w=u-.014
    vertex(x,y(x),0,oak);vertex(u,y(u),0,oak);vertex(x,y(x)+.023,0,oak)
    vertex(u,y(u),0,oak);vertex(u,y(u)+.023,0,oak);vertex(x,y(x)+.023,0,oak)
    const color=festival[j%festival.length],tip=y((x+u)/2)-.5-.115*Math.sin(j*1.3)
    const mid=(w+v)*.5
    const z=.1+.09*Math.sin(j*1.9)
    vertex(v,y(v),.004,color);vertex(mid,y(mid),.05,color);vertex(mid+.021,tip,z,color)
    vertex(mid,y(mid),.05,color);vertex(w,y(w),.004,color);vertex(mid+.021,tip,z,color)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  geo.computeVertexNormals()
  return geo
}
const pennants=flags()
function garland(b:Batch,s:number) {
  const yaw=-angle(s), w=width(s)+.83
  for(const side of [-1,1]){
    b.box(point(s,w*side,2.81),.104,6.19,.104,yaw,oak)
    b.box(point(s,w*side,5.894),.175,.16,.175,yaw,brass)
    b.box(point(s,w*side,.477),.212,1.41,.215,yaw,0x8c6446)
  }
  b.put(pennants,point(s,0,5.63),yaw,new T.Vector3(w,1,1))
}

function planter(b:Batch,s:number,side:number,variation:number){
  const p=edge(s,.56,side,.095), yaw=pi*.5-angle(s)
  b.box(p,1.81,.54,.53,yaw,0xad6546)
  b.box(p.clone().add(new T.Vector3(0,.25,0)),1.96,.094,.61,yaw,0xe4b476)
  b.box(p.clone().add(new T.Vector3(0,.31,0)),1.84,.133,.5,yaw,0x5f8133)
  for(const shift of [-.61,0,.61]){
    const pos=p.clone().add(new T.Vector3(Math.cos(yaw)*shift,.29,-Math.sin(yaw)*shift))
    b.put('flowers',pos,yaw,new T.Vector3(.98,.87,.8),variation%2)
  }
}

function home(b:Batch,s:number,n:number,side:number,rand:()=>number){
  const fair=s<7555||s>9480
  const chapel=(n===1&&side===1)||(n===46&&side===-1)||(n===99&&side===1)||(n===132&&side===-1)
  const barn=!chapel && (n+(side>0?4:0))%5===3
  const kind=chapel?'chapel':barn?'barn':'chalet'
  const k=chapel?1.024:.863+rand()*.154
  const u=side*(width(s)+7.65+rand()*.26)
  const yaw=side*(-pi*.5+.076+rand()*.081)-angle(s)
  const base=ground(s,u,-.031)
  const variant=chapel?0:barn?0:(n+(side>0?1:0))%2
  b.put(kind,base,yaw,size(k),variant)

  // Split-level stone footings carry the downhill end of the balcony.
  const ledge=base.clone().add(new T.Vector3(.48*k*Math.sin(yaw),-.733,.48*k*Math.cos(yaw)))
  b.box(ledge,8.29*k,1.7,8.21*k,yaw,0x968675)
  const offset=Math.cos(yaw+angle(s))
  const walk=s-offset*4.21*k
  for(let l=0;l<3;l++){
    const center=edge(walk,1.31+l*.48,side)
    const edgeY=base.y+.159
    const dh=Math.max(0,edgeY-center.y)*l/3
    center.y+=dh-.16
    b.box(center,.451,.38,1.304,-angle(s),0xc7b491)
  }

  const wall=1.005+rand()*.117
  if(Math.abs(s-C.length)<8)return
  if(!barn || n%2===1){
    fence(b,walk-6.73,walk-1.5,side,wall,2)
    fence(b,walk+1.52,walk+6.69,side,wall,2)
  }
  if(fair||rand()<.42)planter(b,walk+(side>0?3:-3),side,n)
  for(const sign of [-1,1]){
    const at=walk+sign*(3.59+rand()*1.29)
    b.put('bush',edge(at,1.85,side,-.056),rand()*pi,size(.77+rand()*.52))
    if(fair||rand()<.53){
      b.put('flowers',edge(at,.39,side,-.067),rand()*pi,size(1.17),n%2)
    }
  }
  if(barn) {
    for(let j=0;j<3;j++){
      const pos=edge(s-4.76+(j===1?1.37:j===2?.66:0),2.43,side,j===2?.713:-.082)
      b.put('hay',pos,pi*.5-angle(s))
    }
  }
  if(n%2===0||fair)lamp(b,walk+5.69,side)
}

function orchard(b:Batch,s:number,n:number,side:number,rand:()=>number){
  if(n%2===0) fence(b,s-7.3,s+7.3,side,.937,5)
  for(let l=0;l<3;l++) {
    const station=s-5+5*l
    b.put(l===1?'larch':'fir',edge(station,5.24+rand()*6,side,-.26),rand()*pi,size(.57+rand()*.56))
    b.put('bush',edge(station,1.64+rand(),side,-.1),rand()*pi,size(.6+rand()*.6))
    for(let j=0;j<3;j++){
      b.put('flowers',edge(station+rand()*3,1.32+rand()*3,side,-.057),rand()*pi,size(1.27+rand()*.5),(n+l)%2)
    }
  }
  if(n%3===0)lamp(b,s+3,side)
}

// The riverbed is cut by verge(). Bend this strip with the track and vary
// the colours across the channel to show the shallow and deeper water.
const waters=new Map<number,T.BufferGeometry>()
type River=(typeof rivers)[number]
function stream(b:Batch,from:number,to:number,river:River){
  const a=Math.max(from,river.start),z=Math.min(to,river.end)
  if(z<=a)return
  const {side}=river
  let geo=waters.get(a)
  if(!geo){
    const pos:number[]=[],rgb:number[]=[]
    const colors=[0xa2ece0,0x4ac9bd,0x229fae,0x208caa,0x1f8caa,0x32bac8,0x77dbd9]
    const rand=random(a)
    function push(v:T.Vector3,col:T.Color){
      pos.push(v.x,v.y,v.z);rgb.push(col.r,col.g,col.b)
    }
    const cross=(s:number)=>[6,8.9,11+Math.sin(s*.32),16,23,28,37].map(u=>point(s,side*u,-.53))
    let row=cross(a)
    for(let s=a;s<z;s+=1){
      const next=cross(s+1)
      for(let u=0;u<row.length-1;u++){
        const light=.93+rand()*.112
        const near=new T.Color(colors[u]).multiplyScalar(light)
        const far=new T.Color(colors[u+1]).multiplyScalar(light)
        push(row[u],near);push(row[u+1],far);push(next[u],near)
        push(next[u],near);push(row[u+1],far);push(next[u+1],far)
      }
      row=next
    }
    geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geo.computeVertexNormals()
    waters.set(a,geo)
  }
  b.put(geo,new T.Vector3())
  for(let s=a;s<z;s++){
    if(s<river.start+12||s>river.end-12)continue
    const rand=random(94*s)
    if(s%3===0){
      const x=side*(7.33+rand()*2.17)
      const k=.34+rand()*.68
      b.put('rock',point(s,x,-.81),rand()*pi,new T.Vector3(k,k*.76,k))
    }
    const x=11+rand()*15
    b.box(point(s,side*x,-.487),.49+rand(),.018,.051,-angle(s),0xb5edee)
  }
}

function pier(b:Batch,s:number,side:number){
  const yaw=-angle(s)
  for(let i=0;i<16;i++)b.box(point(s,side*(6.1+i*.297),.161),.28,.132,2.18,yaw,i%3?0xac7750:0xd7a676)
  for(const x of [6.32,8.36,10.44]){
    for(const z of [-1,1]){
      const p=point(s,side*x,-.746)
      p.x+=z*Math.sin(yaw)
      p.z+=z*Math.cos(yaw)
      b.box(p,.146,2.92,.148,yaw,oak)
      p.y+=1.399
      b.box(p,.197,.138,.197,yaw,0xe2b97a)
    }
  }
}

function bank(b:Batch,s:number,n:number,side:number,rand:()=>number){
  const dock=n%5===0 && rivers.some(r=>r.side===side&&s>r.start+14&&s<r.end-14)
  if(dock) pier(b,s,side)
  else if(n%3!==0)fence(b,s-7.4,s+7.4,side,1.28,5)
  for(let j=0;j<6;j++) {
    const t=s+j*2.4-6
    const d=.58+rand()*3.29
    if(!dock||Math.abs(t-s)>1.61){
      b.put(j%2?'flowers':'bush',edge(t,d,side,-.055),rand()*pi,size(j%2?1.22:.72))
    }
  }
  if(n%3===0)b.put('larch',edge(s+5,3,side,-.26),.46,size(.82))
}

const start=7450, end=9740, interval=16, first=7466
/** Generate by station rather than by tile-local offsets so adjacent plots
 * leave the same clearances when neighbouring tiles are rebuilt. */
export function village(i:number,b:Batch):void{
  const a=i*C.chunk, z=a+C.chunk
  if(a>end||z<=start)return
  for(const s of strands)if(s>=a&&s<z)garland(b,s)
  for(const river of rivers)stream(b,a,z,river)
  const lo=Math.max(0,Math.floor((a-first-6)/interval))
  const hi=Math.ceil((z-first+3)/interval)
  for(let n=lo;n<=hi;n++)for(const side of [-1,1]){
    const rand=random(5724+n*3421+side*437)
    const s=first+interval*n+(side>0?4:n===0?3:0)+rand()*1.1-.55
    if(s<a||s>=z||s>end)continue
    const shore=rivers.some(r=>r.side===side&&s>=r.start-8&&s<=r.end+8)
    if(shore){bank(b,s,n,side,rand);continue}
    const market=s<7560||s>9460||n===46||n===99
    if(!market&&(rand()<.23||Math.sin(.022*s+side*.8)>.92)){
      orchard(b,s,n,side,rand)
      continue
    }
    home(b,s,n,side,rand)
    if(n%3===0||market){
      const k=.58+rand()*.42
      b.put(n%4===1?'larch':'fir',edge(s+7.5,3.86+rand()*1.3,side,-.267),rand()*pi,size(k))
    }
  }
}
