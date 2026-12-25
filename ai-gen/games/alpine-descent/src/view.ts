import {Trails} from './trails'
import {course} from './course'
import * as T from 'three'
import {Rider} from './rider'
import {Lift} from './lift'
import {Alpine} from './alpine'
import {Terrain} from './terrain'
import {point,angle,grade} from './track'
import {config as C,clamp,lerp} from './config'
import {Finish} from './finish'
import type {Ride} from './ride'
export class View{
  scene=new T.Scene()
  cam=new T.PerspectiveCamera(C.fov,1,.08,1800)
  rider=new Rider()
  trails=new Trails(this.scene)
  light=new T.DirectionalLight(0xffead3,2.2)
  terrain=new Terrain(this.scene,course)
  lift=new Lift(this.scene)
  sky=new Alpine(this.scene)
  private post=new Finish()
  renderer:T.WebGLRenderer
  private aim=new T.Vector3()
  private focus=new T.Vector3()
  private offset=0
  private distance=C.cameraDistance
  private bump=0
  shake=0
  dpr=Math.min(C.maxDpr,devicePixelRatio)
  constructor(canvas:HTMLCanvasElement){
    this.renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false})
    this.renderer.info.autoReset=false
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.scene.fog=new T.Fog(0xb7d7ef,31,205)
    const key=this.light
    key.castShadow=true
    key.shadow.mapSize.set(1536,1536)
    Object.assign(key.shadow.camera,{left:-19,right:19,top:19,bottom:-19,near:1,far:129})
    key.shadow.camera.updateProjectionMatrix()
    key.shadow.normalBias=.014;key.shadow.bias=-.00018
    this.rider.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true})
    this.scene.add(this.rider.root,new T.HemisphereLight(0xe3f1ff,0xb1bfd2,1.76),key,key.target)
    this.resize();window.addEventListener('resize',()=>this.resize())
  }
  reset(){
    this.offset=this.bump=this.shake=0
    this.distance=C.cameraDistance
    this.cam.fov=C.fov
  }
  resize(){
    this.cam.aspect=innerWidth/innerHeight
    this.cam.updateProjectionMatrix()
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(innerWidth,innerHeight,false)
  }
  private chase(dt:number,r:Ride,t:number){
    const cam=this.cam
    this.offset=lerp(this.offset,r.u,1-Math.exp(-dt*7.5))
    this.distance=lerp(this.distance,(r.camera?3.12:C.cameraDistance)+r.v*.018,1-Math.exp(-dt*7))
    this.bump=lerp(this.bump,r.elevation,1-Math.exp(-dt*8))
    point(r.s-this.distance,this.offset*.87,(r.camera?1.28:1.81)+.52*this.bump,cam.position)
    point(r.s+4.5,r.u*.73,1.83+this.bump*.31,this.aim)
    this.shake*=Math.exp(-dt*10)
    cam.position.y+=.085*Math.sin(t*53)*this.shake
    cam.fov=lerp(cam.fov,C.fov+r.v*.43+(r.boost>0?5:0),1-Math.exp(-dt*5))
    cam.lookAt(this.aim)
    cam.rotateZ(.069*r.lean+Math.sin(t*62)*.018*this.shake)
  }
  private title(t:number,r:Ride){
    const c=this.cam
    const narrow=clamp((1.33-c.aspect)/.76,0,1)
    c.fov=51+11*narrow
    point(r.s-2.84,-2.13+.065*Math.sin(.24*t),.88,c.position)
    c.rotation.set(-.124+.087*narrow,-angle(r.s)-.327-.344*narrow+.009*Math.sin(t*.18),0,'YXZ')
  }
  render(r:Ride,dt:number,t:number){
    const {scene,cam,light,rider,renderer}=this
    this.terrain.update(r.s)
    this.trails.update(dt,t,r)
    if(r.mode==='menu')this.title(t,r)
    else if(r.mode!=='paused')this.chase(dt,r,t)
    cam.updateProjectionMatrix()
    this.sky.update(cam,t,r.s)
    this.lift.update(t,r.s)
    point(r.s+6,0,0,this.focus)
    light.position.set(-35,56,24).add(this.focus)
    light.target.position.copy(this.focus)
    point(r.s,r.u,r.elevation+.021,rider.root.position)
    const rampTilt=r.ramp>0?Math.atan(C.rampHeight/C.rampLength)*Math.min(1,r.ramp*4):0
    const pitch=-Math.atan(grade(r.s))+rampTilt+r.lift*(.04+.035*r.vy)
    rider.root.rotation.set(pitch,-angle(r.s)-r.drift,0,'YXZ')
    rider.update(r.mode==="win"||r.mode==="lost"?0:dt,t,r.v,r.steer,r.lean,r.pedal,r.brake,r.lift,r.squash)
    renderer.info.reset()
    this.post.render(renderer,scene,cam)
  }
}
