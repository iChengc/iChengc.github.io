import {Vector3 as V, MathUtils as M} from 'three'
import {game as G, type Kind} from './config'

export type Isle = {center:V, r:number, kind:Kind, yaw:number, chapter:number}
export type Link = {from:Isle,to:Isle,pivot:V}
export type Action = 'jump'|'fall'|'land'|'hook'|'release'
export const flat = (a:V,b:V)=>Math.hypot(a.x-b.x,a.z-b.z)
export const forward = (yaw:number)=>new V(Math.sin(yaw),0,-Math.cos(yaw))
export const heading = (v:V)=>Math.atan2(v.x,-v.z)
export const turn = (d:number)=>Math.atan2(Math.sin(d),Math.cos(d))

export class Motion {
  pos = new V()
  vel = new V()
  facing = 0
  floor!:Isle
  grounded = true
  hook?:Link
  flying?:Link
  perfect=false
  private wasHeld=false
  private rope = 0
  private since = 0
  private jumpBuffer = 0
  private hookBuffer = 0
  private grace = 0
  private airtime = 0
  private redirect = 0
  private toward = new V()
  private radial = new V()
  constructor(public islands:Isle[], public event:(a:Action)=>void) {
    this.warp(islands[0])
  }
  warp(island:Isle) {
    this.pos.copy(island.center)
    this.floor = island
    this.facing = island.yaw
    this.vel.setScalar(0)
    this.grounded = true
    this.grace = G.coyote
    this.hook = this.flying = undefined
    this.hookBuffer = this.jumpBuffer = this.airtime = this.redirect = 0
  }
  jump(){this.jumpBuffer = G.buffer}
  grab(){this.hookBuffer = .23}
  get speed(){return Math.hypot(this.vel.x,this.vel.z)}
  get ready(){return !!this.hook && this.since>.12 && this.toward.dot(this.radial)>G.releaseStart}
  attach(link:Link){
    this.hook = link
    this.perfect=this.wasHeld=false
    this.grounded = false
    this.flying = undefined
    this.grace = this.hookBuffer = this.since = this.jumpBuffer = 0
    this.rope = this.pos.distanceTo(link.pivot)
    this.toward.subVectors(link.to.center,link.from.center).setY(0).normalize()
    const boost = M.clamp(this.speed+5,10,17)
    this.vel.multiplyScalar(.3).addScaledVector(this.toward,boost*.8)
    this.vel.y = Math.max(5.2,this.vel.y)
    this.event('hook')
  }
  private release() {
    const link = this.hook!
    this.hook = undefined
    const dest = link.to.center
    this.radial.subVectors(dest,this.pos).setY(0)
    const dist = this.radial.length()
    // On a steep descent the arc must last at least as long as the fall.
    const drop = this.pos.y-dest.y
    const minTime = (4+Math.sqrt(16+2*G.gravity*Math.max(0,drop)))/G.gravity
    const delay = Math.max(minTime, M.clamp(dist/(this.perfect?23:19),.75,1.22))
    const lift = (dest.y-this.pos.y)/delay+G.gravity*delay*.5
    const strength = M.clamp(this.since/.3,.5,1)
    this.vel.lerp(this.radial.multiplyScalar(1/delay),.88)
    this.vel.y = M.clamp(lift,4,22)
    this.vel.multiplyScalar(strength)
    this.flying = link
    this.redirect = delay
    this.event('release')
  }
  step(dt:number,wish:V,held:boolean,available?:Link,wind=0){
    const v=this.vel,p=this.pos
    if(this.hookBuffer>0 && available && !this.hook && !this.flying && available.pivot.distanceTo(p)<G.hookRange) this.attach(available)
    if(this.jumpBuffer>0 && this.grace>0 && !this.hook){
      v.y=G.jump
      this.jumpBuffer=this.grace=0
      this.grounded=false
      this.event('jump')
    }
    this.jumpBuffer-=dt
    this.grace-=dt
    this.hookBuffer-=dt
    if(this.hook){
      this.since+=dt
      const dir=this.toward, pivot=this.hook.pivot
      const rad=this.radial.subVectors(p,pivot)
      const phase=dir.dot(rad)
      const motor=M.clamp((G.swingSpeed-v.dot(dir))*4,-5,29)
      v.addScaledVector(dir,dt*motor).addScaledVector(wish,dt*6)
      v.y-=G.gravity*dt
      this.rope=Math.max(pivot.y-Math.max(this.hook.from.center.y,this.hook.to.center.y)-1.8,this.rope-G.reelSpeed*dt)
      p.addScaledVector(v,dt)
      rad.subVectors(p,pivot)
      const excess=rad.length()-this.rope
      if(excess>0){
        rad.normalize()
        p.addScaledVector(rad,-excess)
        v.addScaledVector(rad,-Math.max(0,v.dot(rad)))
      }
      this.radial.subVectors(p,pivot)
      if(this.since>.09 && ((!held && (phase>G.releaseStart || this.since>.42)) || phase>G.releaseEnd || this.since>1.65)) {
        this.perfect=!held && this.wasHeld && phase>G.releaseStart && phase<G.releaseEnd
        this.release()
      }
      this.wasHeld=held
    } else {
      if(this.flying){
        this.redirect-=dt
        const delta=this.radial.subVectors(this.flying.to.center,p).setY(0)
        if(this.redirect>.12) {
          const r=1/this.redirect
          const assist=1-Math.exp(-dt*3.5)
          v.x+=(delta.x*r-v.x)*assist
          v.z+=(delta.z*r-v.z)*assist
        }
        v.addScaledVector(wish,dt*5.5)
        v.x+=wind*dt
      } else {
        const accel=this.grounded ? (wish.lengthSq() ? G.groundAccel : G.brake) : G.airAccel
        const delta = this.radial.copy(wish).multiplyScalar(G.speed).sub(v).setY(0)
        if(!this.grounded && !wish.lengthSq()) delta.multiplyScalar(1-Math.exp(-.72*dt))
        v.add(delta.clampLength(0,accel*dt))
      }
      v.y-=G.gravity*dt
      const old=p.y
      p.addScaledVector(v,dt)
      let landed:Isle|undefined
      if(v.y<=0){
        for(const island of this.islands){
          const {center,r}=island
          if(old>=center.y-.001 && p.y<=center.y && flat(center,p)<r+.05){ landed=island; break }
        }
      }
      if(landed){
        p.y=landed.center.y
        this.floor=landed
        this.grace=G.coyote
        if(!this.grounded && this.airtime>.09){
          if(this.flying) {v.x*=.39;v.z*=.39}
          this.event('land')
        }
        this.grounded=true
        this.flying=undefined
        this.airtime=0
        v.y=0
      } else this.grounded=false
    }
    if(!this.grounded) this.airtime+=dt
    if(this.speed>.3) this.facing+=turn(heading(v)-this.facing)*(1-Math.exp(-dt*14))
    if(p.y<this.floor.center.y-G.drop) this.event('fall')
  }
}
