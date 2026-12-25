import {Vector3,MathUtils} from 'three'
import {game as G} from './config'
import {turn} from './motion'
export class Input {
  keys=new Set<string>()
  yaw=0
  pitch=.24
  lastLook=0
  mouse=false
  active=false
  wish=new Vector3()
  bind(canvas:HTMLCanvasElement, onPress:(code:string)=>void){
    window.addEventListener('keydown', e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return
      if(this.active && ['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault()
      this.keys.add(e.code)
      if(!e.repeat)onPress(e.code)
    })
    window.addEventListener('keyup', e=>this.keys.delete(e.code))
    canvas.addEventListener('mousedown',e=>{
      if(!this.active)return
      if(e.button===0){this.mouse=true;onPress('KeyE')}
      if(e.button===2)this.mouseLook=true
    })
    canvas.oncontextmenu=e=>e.preventDefault()
    window.addEventListener('mouseup',e=>{if(e.button===0)this.mouse=false;if(e.button===2)this.mouseLook=false})
    window.addEventListener('mousemove',e=>{
      if(this.active&&(document.pointerLockElement===canvas||this.mouseLook)){
        this.look(e.movementX*G.turn,e.movementY*G.turn)
      }
    })
  }
  mouseLook=false
  get holding(){return this.mouse||this.keys.has('KeyE')}
  clear(){this.keys.clear();this.mouse=this.mouseLook=false}
  look(x:number,y:number){
    this.yaw+=x;this.pitch=MathUtils.clamp(this.pitch+y,G.minView,G.maxView)
    this.lastLook=1.35
  }
  move(dt:number,auto?:number){
    const key=(k:string)=>Number(this.keys.has(k))
    this.lastLook-=dt
    const horizontal=key('ArrowRight')-key('ArrowLeft'),vertical=key('ArrowDown')-key('ArrowUp')
    if(horizontal||vertical)this.look(horizontal*dt*2.25,vertical*dt*1.45)
    if(auto!==undefined && this.lastLook<0){
      this.yaw+=turn(auto-this.yaw)*(1-Math.exp(-dt*3))
    }
    const x=key('KeyD')-key('KeyA'),z=key('KeyW')-key('KeyS'),s=Math.sin(this.yaw),c=Math.cos(this.yaw)
    return this.wish.set(x*c+z*s,0,x*s-z*c).normalize()
  }
}
