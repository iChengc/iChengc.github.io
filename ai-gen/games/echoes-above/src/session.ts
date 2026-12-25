import {Vector3 as V} from 'three'
import {game as G} from './config'
import {type Action, Motion, flat, heading, turn} from './motion'
import {journey, type Stop} from './route'
import {memories,trails} from './trails'
import type {Input} from './input'

export type Mode='menu'|'play'|'paused'|'lost'|'awakening'|'win'
export type Cue=Action|'seed'|'seal'|'win'|'lose'|'click'
export class Session {
  mode:Mode='menu'
  path=journey()
  branches=trails(this.path)
  islands=[...this.path.filter(p=>!p.chain),...this.branches.flatMap(b=>b.route)]
  player=new Motion(this.islands,a=>this.action(a))
  time=G.seconds
  stop=0
  side=-1
  feathers=new Set<number>()
  seeds=0
  seals=0
  falls=0
  perfect=0
  outro=0
  flash=0
  cooldown=0
  toast=''
  ttl=0
  heldBack=false
  tuning=false
  angle=0
  sector=0
  progress=0
  misses=0
  private axis=new V()
  constructor(public input:Input,public cue:(a:Cue,at:V)=>void){}
  get branch(){return this.branches[this.chapter]}
  get current(){return this.side<0?this.path[this.stop]:this.side===0?this.branch.entry:this.branch.route[this.side-1]}
  get next(){return this.side<0?this.path[this.stop+1]:this.branch.route[this.side]??this.branch.origin}
  get needSeed(){return this.seeds===this.current.seedNo?this.current.seed:undefined}
  get needSeal(){return this.current.shrine && this.seals===this.current.chapter}
  get needFeather(){return this.side===this.branch.route.length && !this.feathers.has(this.chapter)}
  get optional(){return this.current===this.branch.origin && !this.needSeed && !this.feathers.has(this.chapter) && this.player.grounded}
  get busy(){return this.cooldown>0 || this.needSeal || !!this.needSeed || this.needFeather}
  get link(){return this.busy?undefined:this.current.link}
  get target(){return this.needSeed??(this.needFeather?this.branch.feather:this.needSeal?this.current.center:this.next?.center??this.current.center)}
  get distance(){return flat(this.target,this.player.pos)}
  get canHook(){return !!this.link && this.link.pivot.distanceTo(this.player.pos)<=G.hookRange}
  get chapter(){return Math.min(4,this.seals)}
  get rounds(){return G.sealRounds[this.chapter]}
  get tolerance(){return G.dialTolerance[this.chapter]+Math.min(.68,this.misses*.12)}
  get aligned(){return Math.abs(turn(this.angle-this.sector))<=this.tolerance}
  get jumpNow(){return !!this.next && this.distance<=this.next.r+5.6 && this.distance>=this.next.r+1 && this.player.grounded}
  start(){
    this.time=G.seconds
    this.outro=this.seeds=this.seals=this.falls=this.stop=this.ttl=this.cooldown=this.perfect=0
    this.progress=this.misses=0
    this.side=-1
    this.feathers.clear()
    this.heldBack=this.tuning=false
    this.warp(this.current)
    this.mode='play'
    this.input.active=true
    this.flash=.45
    this.note('点亮五座风印，唤醒守望巨像',4.2)
  }
  warp(stop:Stop){
    this.player.warp(stop)
    this.input.yaw=stop.yaw
    this.input.pitch=stop.link ? .015 : .32
    this.input.lastLook=0
    this.input.clear()
  }
  note(message:string,seconds=2){
    this.toast=message;this.ttl=seconds
  }
  action(a:Action){
    const p=this.player
    this.cue(a,p.pos)
    if(a==='hook')this.heldBack=true
    if(a==='release' && p.perfect){
      this.perfect++
      this.note('精准松手　× '+this.perfect,.82)
      this.cue('seed',p.pos)
    }
    if(a==='land'){
      const floor=p.floor as Stop
      if(this.side>=0 && floor===this.next){
        this.side=floor===this.branch.origin?-1:this.side+1
      }else if(this.side<0 && (floor.i===this.stop+1 || (this.next?.chain && floor.i===this.stop+2))){
        this.stop=floor.i
      }
      this.input.lastLook=Math.min(.12,this.input.lastLook)
    }
    if(a==='fall'){
      this.falls++
      this.time=Math.max(0,this.time-G.fallPenalty)
      this.warp(this.current)
      this.flash=.74
      this.note('风送你回到岛上　−'+G.fallPenalty+' 秒',1.6)
    }
  }
  private tune(){
    if(!this.tuning){
      this.angle=this.progress=this.misses=0
      this.sector=2.35
      this.tuning=true
      this.ttl=0
      this.input.clear()
      this.cue('click',this.player.pos)
      return
    }
    if(!this.aligned){
      this.misses++
      this.cue('click',this.player.pos)
      this.note('等金针进入青色区域',.85)
      return
    }
    this.progress++
    this.flash=.22
    this.misses=0
    this.ttl=0
    if(this.progress<this.rounds){
      this.sector=this.angle+2.6+(this.progress%2)*1.15
      this.cue('seed',this.player.pos)
      return
    }
    this.tuning=false
    this.seals++
    this.cue('seal',this.current.center)
    this.flash=.68
    this.cooldown=1.45
    if(this.seals===G.chapters.length){
      this.mode='awakening'
      this.input.active=false
      this.input.clear()
      this.cue('win',this.current.center)
    }else this.note(G.chapters[this.seals-1]+' · 风印已点亮',2.3)
  }
  press(code:string){
    if(this.mode!=='play')return
    const p=this.player
    if(code==='KeyF' && this.needSeal && this.distance<3.8 && p.grounded){this.tune();return}
    if(this.tuning||this.cooldown>0)return
    if(code==='Space')p.jump()
    if(code==='KeyE' && !this.heldBack)p.grab()
    if(code==='KeyF' && p.grounded && (this.optional||this.side>=0)){
      this.side=this.side<0?0:-1
      if(this.side<0){this.warp(this.current);this.flash=.36;this.note('已返回主路')}
      else {this.note('循风支路 · 找到记忆之羽');this.input.lastLook=0}
      this.cue('click',p.pos)
    }
    if(code==='KeyQ'){
      this.input.lastLook=0
      this.input.yaw=heading(this.axis.subVectors(this.target,p.pos))
    }
  }
  step(dt:number){
    const input=this.input,p=this.player
    this.flash=Math.max(0,this.flash-dt*1.55)
    if(this.mode==='awakening'){
      this.outro+=dt
      if(this.outro>6.8)this.mode='win'
      return
    }
    if(this.mode!=='play')return
    this.time=Math.max(0,this.time-dt)
    if(!this.time){
      this.mode='lost'
      input.active=false;input.clear()
      this.cue('lose',p.pos)
      return
    }
    this.cooldown-=dt;this.ttl-=dt
    if(this.tuning){
      this.angle+=G.dialSpeed[this.chapter]*dt
      return
    }
    if(!input.holding)this.heldBack=false
    const chain=this.next?.chain && p.flying
    let targetYaw=this.current.yaw
    if(this.busy && this.distance>1.4 && this.cooldown<=0)targetYaw=heading(this.axis.subVectors(this.target,p.pos))
    const inFlight=p.hook||p.flying
    if(inFlight && flat(inFlight.to.center,p.pos)>1)targetYaw=heading(this.axis.subVectors(inFlight.to.center,p.pos))
    else if(!this.busy && !this.link && this.next && this.distance>2)targetYaw=heading(this.axis.subVectors(this.target,p.pos))
    const wish=input.move(dt,targetYaw)
    if(input.lastLook<0){
      const pivot=this.link?.pivot
      const aim=pivot ? Math.atan2(pivot.y-p.pos.y-1.8,flat(pivot,p.pos)+6) : 0
      const base=p.hook ? -.05 : p.flying ? .32 : !pivot ? .42 : Math.max(-.29,.31-aim)
      input.pitch+=(base-input.pitch)*(1-Math.exp(-dt*5))
    }
    if(chain && this.next.link && this.distance<5.2 && input.holding && !p.hook){
      p.attach(this.next.link)
      input.lastLook=0
    }
    if(input.holding&&!this.heldBack&&p.grounded&&this.canHook)p.grab()
    if(this.cooldown>0)wish.setScalar(0)
    p.step(dt,wish,input.holding,this.link,this.current.wind)
    const seed=this.needSeed
    if(seed && this.distance<1.96 && Math.abs(p.pos.y+1.15-seed.y)<1.5){
      this.cue('seed',seed)
      this.seeds++
      this.note('光种入手　'+((this.seeds-1)%3+1)+' / 3',1.45)
      this.flash=.27
    }
    if(this.needFeather && this.distance<2.1){
      this.cue('seed',this.branch.feather)
      this.feathers.add(this.chapter)
      this.note(memories[this.chapter],3.5)
      this.flash=.38
    }
    if(Math.abs(input.yaw)>Math.PI*4)input.yaw=turn(input.yaw)
  }
}
