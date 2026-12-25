import {village} from './village'
import * as T from 'three'
import {config as C,region,random} from './config'
import {point,angle,width,grade,curve,ground,items,type Item} from './track'
import {Batch} from './terrain'

const white=0xf9fbff,black=0x152432,orange=0xff4e10,gold=0xffc936
const cone=new T.CylinderGeometry(.045,.27,.68,10).toNonIndexed()
const upright=new T.Vector3(1,1,1)
function gate(e:Item,b:Batch){
  const y=-angle(e.s),c=region(e.s)===0?orange:0xff620e
  for(const side of [-1,1]){
    const x=e.u+side*C.gateSpan
    b.box(point(e.s,x,1.34),.075,2.75,.075,y,black)
    b.box(point(e.s,x,1.81),.098,1.95,.098,y,c)
    b.box(point(e.s,x,2.2),.112,.13,.112,y,white)
    b.box(point(e.s,x,.78),.22,1.32,.23,y,c)
    b.box(point(e.s,x,.65),.224,.18,.237,y,white)
    b.box(point(e.s,x+.29*side,2.27),.6,1.03,.055,y,c)
    for(const sign of [-1,1]){
      b.box(point(e.s-.04,x+side*.29,2.27+sign*.119),.394,.091,.052,y,white,0,side*sign*.73)
    }
  }
  const pitch=-Math.atan(grade(e.s))
  for(let j=0;j<9;j++)b.box(point(e.s,e.u+(j-4)*.31,.035),.238,.022,.14,y,orange,pitch)
}
function thing(e:Item,b:Batch){
  const {kind,s,u}=e,y=-angle(s),tilt=-Math.atan(grade(s))
  switch(kind){
    case 'ramp':
      for(let j=0;j<13;j++){
        const d=s-C.rampLength*(12.5-j)/13,h=C.rampHeight*(j+1)/13
        b.box(point(d,u,h*.5),2.5,h,C.rampLength/13-.008,-angle(d),j%3?0xa5653a:0xcc8e50)
      }
      for(const side of [-1,1])b.beam(point(s-C.rampLength,u+1.18*side,.08),point(s+.06,u+1.18*side,C.rampHeight+.09),.12,.08,orange)
      break
    case 'cone':
      b.put(cone,point(s,u,.35),y,upright,0,orange,tilt)
      b.box(point(s,u,.044),.55,.087,.55,y,black,tilt)
      b.box(point(s,u,.44),.255,.117,.255,y,white,tilt)
      break
    case 'log':case 'hay': b.put(kind,point(s,u),y,upright,0,white,tilt);break
    case 'rock':
      b.put('rock',point(s,u),y,new T.Vector3(.85,.68,.78))
      b.box(point(s,u,.84),.55,.16,.52,y,orange,tilt)
      break
  }
}
function boards(b:Batch,s:number,side:number){
  const turn=curve(s+4)
  if(Math.sign(turn)!==-side||Math.abs(turn)<.013)return
  const wall=region(s)===2 && side*Math.sin(.005*s-1.4)>=.5
  const u=side*(width(s)+(wall?.96:.55)),y=-angle(s),h=wall?3.53:1.69
  b.box(ground(s,u,h*.5),.09,h+.2,.09,y,0x44545c)
  b.box(ground(s,u,h),1.01,.93,.12,y,gold)
  for(const v of [-1,1])b.box(ground(s-.08,u,h+.19*v),.62,.212,.08,y,black,0,v*side*.71)
}
function highway(b:Batch,start:number){
  for(let s=start;s<start+C.chunk;s+=3){
    if(s<4850||s>=7450)continue
    for(const side of [-1,1]){
      const u=side*4.84
      const openSide=side*Math.sin(.005*s-1.4)<.58
      if(openSide){
        b.box(point(s,u,.37),.115,.87,.135,-angle(s),0x657785)
        b.beam(point(s,u,.58),point(s+3,u,.58),.15,.27,0xb6c6c7)
        b.beam(point(s,u,.74),point(s+3,u,.74),.163,.06,0xd9e3e6)
        if(s%6===0)b.box(point(s,u,.92),.12,.23,.14,-angle(s),orange)
      }else{
        b.box(ground(s,side*5.67,1.15),1.75,3.12,3.34,-angle(s),s%6===0?0x857f72:0x9b9383,-Math.atan(grade(s)))
        if(s%6===0)b.box(point(s,side*4.8,.76),.18,.32,.18,-angle(s),white)
      }
      if(s%18===0)boards(b,s,side)
    }
  }
}
function finishArch(b:Batch){
  const s=C.length,y=-angle(s)
  for(const side of [-1,1]){
    const x=side*3.67
    b.box(point(s,x,2.42),.62,4.96,.74,y,black)
    b.box(point(s,x,1.14),.76,2.5,.86,y,orange)
    for(let i=0;i<3;i++)b.box(point(s,x,2.83+.36*i),.67,.16,.78,y,white)
  }
  b.box(point(s,0,4.83),7.96,1.13,.76,y,orange)
  for(let i=0;i<16;i++)for(let j=0;j<2;j++){
    const tint=(i+j)%2?black:white
    b.box(point(s,(i-7.5)*.4,4.63+j*.4),.4,.4,.8,y,tint)
    b.box(point(s+j*.4,(i-7.5)*.4,.044),.4,.045,.4,y,tint,-Math.atan(grade(s)))
  }
}
export function course(i:number,b:Batch,tile:T.Group){
  village(i,b)
  const start=i*C.chunk,end=start+C.chunk,rand=random(i*45+790)
  for(const e of items){
    if(e.s<start||e.s>=end)continue
    if(e.kind==='gate'){
      // Gates need a separate draw so the two posts can fade out after crossing.
      const flags=new Batch(),group=new T.Group()
      gate(e,flags)
      flags.build(group)
      group.userData.gate=e.s
      tile.add(group)
    }else thing(e,b)
  }
  if(start<C.length&&end>=C.length)finishArch(b)
  if(start<7450&&end>=4850)highway(b,start)
  for(let s=start;s<end;s+=12){
    if(s<0||s>4850||s===0)continue
    for(const side of [-1,1]){
      if(s>100&&rand()<.37)continue
      const u=(width(s)+.37)*side,rot=-angle(s)
      b.box(ground(s,u,.63),.087,1.44,.087,rot,black)
      b.box(ground(s,u,1.06),.104,.81,.104,rot,orange)
      b.box(ground(s,u,1.23),.11,.19,.11,rot,white)
      if(s%48===0&&s>160)boards(b,s,side)
    }
  }
}
