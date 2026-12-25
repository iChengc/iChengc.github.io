import {config as C,clamp,lerp,region} from './config'
import {curve,grade,width,items,type Item} from './track'

export type Cue='jump'|'land'|'gate'|'boost'|'hit'|'zone'|'win'|'lost'|'clear'|'miss'|'click'
export type Mode='menu'|'riding'|'paused'|'win'|'lost'
export class Ride {
  mode:Mode='menu'
  keys=new Set<string>()
  s=0
  startAt=0
  u=0
  du=0
  v=0
  peak=0
  height=0
  ramp=0
  vy=0
  lean=0
  steer=0
  brake=0
  pedal=0
  lift=0
  squash=0
  time=0
  next=0
  hits=0
  gates=0
  streak=0
  clean=0
  boost=0
  stunned=0
  immunity=0
  drift=0
  buffer=0
  camera=0
  constructor(public cue:(id:Cue)=>void){}
  get zone(){return region(this.s)}
  get limit(){return Math.ceil((1-this.startAt/C.length)*C.duration/5)*5}
  get remaining(){return Math.max(0,this.limit-this.time)}
  get elevation(){return this.height+this.ramp}
  get edge(){return Math.abs(this.u)>width(this.s)-.15}
  get target(){return items[this.next] as Item|undefined}
  start(at=0){
    Object.assign(this,new Ride(this.cue))
    this.s=this.startAt=at
    this.v=3.6
    this.mode='riding'
    this.next=items.findIndex(e=>e.s>=at)
    if(this.next<0)this.next=items.length
  }
  pause(){
    if(this.mode==='riding'){
      this.mode='paused'
      this.keys.clear()
      this.buffer=0
    }
  }
  press(code:string){
    if(this.mode!=='riding')return
    this.keys.add(code)
    if(code==='Space')this.buffer=C.buffer
    if(code==='KeyC')this.camera=1-this.camera
  }
  private jump(force:number){
    this.buffer=0;this.vy=force
    this.height=.025+this.ramp
    this.ramp=0
    this.cue('jump')
  }
  private hit(){
    if(this.immunity>0)return
    this.hits++
    this.streak=this.boost=this.du=0
    this.v*=.23
    this.stunned=.76
    this.immunity=2.1
    this.time+=C.crashPenalty
    this.cue('hit')
  }
  private touch(e:Item){
    const inLine=Math.abs(this.u-e.u)<=e.radius
    if(e.kind==='gate'){
      if(!inLine){this.streak=0;this.cue('miss');return}
      this.gates++
      this.streak++
      if(this.streak%3===0){this.boost=C.boostDuration;this.cue('boost')}
      else this.cue('gate')
    }else if(inLine){
      if(e.kind==='ramp'){
        if(this.height===0){
          this.ramp=e.height
          this.jump(5+this.v*.14)
        }
      }else if(this.height<e.height-.08)this.hit()
      else {this.clean++;this.cue('clear')}
    }
  }
  step(dt:number){
    if(this.mode!=='riding')return
    this.time+=dt
    this.stunned=Math.max(0,this.stunned-dt)
    this.immunity=Math.max(0,this.immunity-dt)
    this.boost=Math.max(0,this.boost-dt)
    const oldZone=this.zone,m=C.regions[oldZone],off=this.edge
    const has=(code:string)=>Number(this.keys.has(code))
    const braking=has('KeyS')||has('ArrowDown')
    const power=(has('KeyW')||has('ArrowUp'))&&!braking
    const steering=(has('KeyD')||has('ArrowRight'))-(has('KeyA')||has('ArrowLeft'))
    const k=curve(this.s+3), grip=m.grip
    const air=this.height>0
    this.steer=lerp(this.steer,this.stunned?0:steering,1-Math.exp(-dt*12))
    this.brake=lerp(this.brake,braking,1-Math.exp(-dt*12))
    this.pedal=lerp(this.pedal,power&&!this.stunned&&!air?1:0,1-Math.exp(-dt*9))
    const wheelForce=9.81*grade(this.s)-.29+C.pedalForce*this.pedal-this.brake*C.brake
    const acceleration=(air?.32:wheelForce)+(this.boost?3.9:0)-m.drag*this.v*this.v-(off&&!air?4:0)
    this.v=clamp(this.v+dt*acceleration,0,25)
    this.peak=Math.max(this.v,this.peak)
    if(this.buffer>0&&!air&&!this.stunned)this.jump(C.jump)
    this.buffer-=dt
    const w=width(this.s)
    const corner=this.v*this.v*k
    // Track-relative steering. Grip and steering assistance resist outward drift.
    const lateral=this.steer*C.steer*clamp(this.v/8,0,1)-corner*(1-C.assist)*.56/grip
    const response=air?2.6:6.6*grip
    this.du=lerp(this.du,lateral,1-Math.exp(-response*dt))
    if(!steering && !air)this.du-=this.u*dt*(this.v>2?1.35:0)
    if(this.stunned){this.du=0;this.u*=Math.exp(-dt*5)}
    this.u+=this.du*dt
    const limit=w+C.shoulder
    if(Math.abs(this.u)>limit){
      this.u=clamp(this.u,-limit,limit)
      this.du=0
      if(this.v>6.8)this.hit()
    }
    const targetLean=clamp(.55*Math.atan(corner/9.8)+this.steer*.34,-.71,.71)*clamp(this.v/5,0,1)
    this.lean=lerp(this.lean,targetLean,1-Math.exp(-dt*6.5))
    this.drift=lerp(this.drift,clamp(Math.atan2(this.du,Math.max(8,this.v)),-.4,.4),1-Math.exp(-dt*9))
    this.s+=this.v*dt/Math.max(.75,1-this.u*k)
    const ramp=this.target
    if(ramp?.kind==='ramp'&&this.height===0&&ramp.s-this.s<C.rampLength&&Math.abs(this.u-ramp.u)<ramp.radius){
      this.ramp=ramp.height*clamp(1-(ramp.s-this.s)/C.rampLength,0,1)
    }else if(this.ramp>0){
      this.height=this.ramp
      this.ramp=0
    }
    this.squash*=Math.exp(-dt*7)
    if(this.height>0){
      this.vy-=C.gravity*dt
      this.height+=this.vy*dt
      if(this.height<=0){
        this.height=this.vy=0
        this.squash=1
        this.cue('land')
      }
    }
    this.lift=lerp(this.lift,clamp(this.height*2.4,0,1),1-Math.exp(-dt*12))
    while(this.target && this.target.s<=this.s){
      this.touch(this.target)
      this.next++
    }
    if(oldZone!==this.zone)this.cue('zone')
    if(this.time>=this.limit || this.s>=C.length){
      this.time=Math.min(this.time,this.limit)
      this.s=Math.min(this.s,C.length)
      this.mode=this.time>=this.limit?'lost':'win'
      this.keys.clear()
      this.cue(this.mode)
    }
  }
}
