import * as T from 'three'
import {Finish} from './finish'
import {Hero} from './actors'
import {createIsland,islandTime} from './island'
import {sky} from './sky'
import {type Isle, type Link, Motion, forward} from './motion'
import {game as G} from './config'
import type {Input} from './input'

export function halo(color:number,size:number,opacity=1){
  const s=new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  s.scale.setScalar(size)
  return s
}
const glow=(()=>{
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96
  const c=canvas.getContext('2d')!, g=c.createRadialGradient(48,48,0,48,48,48)
  for(const [n,a] of [[0,1],[.18,.56],[.45,.18],[.75,.046],[1,0]])g.addColorStop(n,'rgba(255,255,255,'+a+')')
  c.fillStyle=g;c.fillRect(0,0,96,96)
  return new T.CanvasTexture(canvas)
})()
function makeHook(){
  const root=new T.Group()
  const gold=new T.MeshBasicMaterial({color:0xffbf37}),core=new T.MeshBasicMaterial({color:0xffffdc})
  root.add(new T.Mesh(new T.TorusGeometry(.89,.087,8,40),gold),new T.Mesh(new T.TorusGeometry(.88,.041,8,40),core))
  const ring=new T.Mesh(new T.TorusGeometry(1.14,.016,6,40),core)
  const jewel=new T.Mesh(new T.OctahedronGeometry(.33),core)
  jewel.scale.y=1.45
  root.add(halo(0xffba35,5.7,.8),ring,jewel)
  for(let i=0;i<4;i++){
    const wing=new T.Mesh(new T.OctahedronGeometry(.16),gold)
    const a=i*Math.PI*.5
    wing.scale.y=2.2;wing.rotation.z=a;wing.position.set(-Math.sin(a)*1.13,Math.cos(a)*1.13,0)
    root.add(wing)
  }
  return root
}
export class View {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(G.fov,1,.1,850)
  private finish=new Finish()
  renderer:T.WebGLRenderer
  hero=new Hero()
  ring=makeHook()
  cord=new T.Mesh(new T.CylinderGeometry(.029,.029,1,6),new T.MeshBasicMaterial({color:0xffee9f}))
  shadow=new T.Mesh(new T.PlaneGeometry(2.6,1.65),new T.MeshBasicMaterial({map:glow,color:0x271823,opacity:.94,transparent:true,depthWrite:false}))
  private up=new T.Vector3(0,1,0)
  private start=new T.Vector3()
  private axis=new T.Vector3()
  private focus=new T.Vector3()
  private cloudUpdate=sky(this.scene)
  private world=new Map<Isle,T.Group>()
  shake=0
  fov=G.fov
  dpr=Math.min(devicePixelRatio,G.maxDpr)
  constructor(canvas:HTMLCanvasElement,islands:Isle[]){
    const scene=this.scene
    scene.fog=new T.Fog(0xc5dfe2,G.fogNear,G.fogFar)
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
    this.renderer.info.autoReset=false
    this.resize();window.addEventListener('resize',()=>this.resize())
    const key=new T.DirectionalLight(0xffe2af,2.18)
    key.position.set(-45,63,14)
    scene.add(key,new T.HemisphereLight(0xfffaff,0x9cbada,1.73))
    scene.add(this.hero.root,this.ring,this.cord,this.shadow)
    this.shadow.rotation.x=-Math.PI/2
    for(const [i,isle] of islands.entries()){
      const group=createIsland(isle.r,i,isle.kind,isle.chapter)
      group.position.copy(isle.center);group.rotation.y=-isle.yaw;scene.add(group)
      this.world.set(isle,group)
    }
  }
  resize(){
    this.camera.aspect=innerWidth/innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(innerWidth,innerHeight,false)
  }
  follow(dt:number,p:Motion,input:Input,snap=false){
    const cam=this.camera
    const shift=forward(input.yaw)
    const air=p.hook||p.flying
    const f=1-Math.exp(-dt*6)
    this.fov+=((G.fov+(air?8:Math.min(3,p.speed*.35)))-this.fov)*f
    cam.fov=this.fov
    cam.updateProjectionMatrix()
    this.focus.x=p.pos.x;this.focus.z=p.pos.z
    this.focus.y+=(p.pos.y+1.58-this.focus.y)*(snap?1:1-Math.exp(-dt*11))
    const distance=G.chase+(this.fov-G.fov)*.13
    cam.position.copy(this.focus).addScaledVector(shift,-Math.cos(input.pitch)*distance)
    const shoulder=G.shoulder*T.MathUtils.clamp(cam.aspect-.7,0,1)
    cam.position.x+=Math.cos(input.yaw)*shoulder
    cam.position.z+=Math.sin(input.yaw)*shoulder
    cam.position.y+=Math.sin(input.pitch)*distance
    cam.position.y=Math.max(p.floor.center.y+.42,cam.position.y)
    this.axis.copy(this.focus).addScaledVector(shift,1.1)
    this.axis.y+=.36
    this.axis.x+=Math.cos(input.yaw)*shoulder*.85
    this.axis.z+=Math.sin(input.yaw)*shoulder*.85
    cam.lookAt(this.axis)
    this.shake*=Math.exp(-dt*11)
    cam.rotateZ(this.shake*.013*Math.sin(performance.now()*.041))
    cam.position.y+=this.shake*.058*Math.cos(performance.now()*.052)
  }
  title(t:number){
    const c=this.camera
    const ratio=Math.min(1,c.aspect/1.66)
    c.fov=58
    c.position.set(-1.13+Math.sin(t*.18)*.145,2.94+Math.sin(t*.27)*.035,7.7)
    c.rotation.order='YXZ'
    c.rotation.set(-.015,-(.049+.22*(1-ratio))+.017*Math.sin(t*.18),0)
    c.updateProjectionMatrix()
  }
  finale(t:number){
    const c=this.camera
    const k=T.MathUtils.smootherstep(t,0,6.8)
    c.fov=61-k*9
    c.position.set(53+23*k,12+k*15,-15+k*14)
    c.lookAt(65,13+11*k,-104)
    c.updateProjectionMatrix()
  }
  draw(dt:number,t:number,p:Motion,link?:Link){
    const {camera:cam, hero, ring, cord, shadow}=this
    islandTime.value=t
    this.cloudUpdate(cam,t)
    for(const [isle,mesh] of this.world)mesh.visible=isle.center.distanceTo(cam.position)<G.fogFar+isle.r
    hero.root.position.copy(p.pos)
    hero.root.rotation.y=-p.facing
    hero.update(dt,t,p.speed,p.vel.y,p.grounded,!!p.hook)
    shadow.position.copy(p.pos)
    shadow.visible=false
    for(const [isle] of this.world){
      const h=p.pos.y-isle.center.y
      if(h>=0 && h<11 && Math.hypot(isle.center.x-p.pos.x,isle.center.z-p.pos.z)<isle.r){
        shadow.position.y=isle.center.y+.07
        shadow.scale.setScalar(1+h*.05)
        shadow.material.opacity=.94-h*.08
        shadow.visible=true;break
      }
    }
    ring.visible=!!link
    if(link){
      ring.position.copy(link.pivot)
      ring.quaternion.copy(cam.quaternion)
      ring.rotateZ(Math.sin(t*1.36)*.15)
      ring.scale.setScalar(p.ready?1.25:1+Math.sin(t*3)*.044)
      this.cord.material.color.set(p.ready?0x62ffdf:0xffea89)
    }
    cord.visible=!!p.hook
    if(p.hook){
      hero.grip(this.start)
      cord.position.lerpVectors(this.start,p.hook.pivot,.5)
      this.axis.subVectors(p.hook.pivot,this.start)
      cord.scale.y=this.axis.length()
      cord.quaternion.setFromUnitVectors(this.up,this.axis.normalize())
    }
    this.renderer.info.reset()
    this.finish.render(this.renderer,this.scene,cam)
  }
}
