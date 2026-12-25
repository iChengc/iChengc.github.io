import * as T from 'three'
import {Titan} from './actors'
import {titanPosition} from './route'
import {flat} from './motion'
import {random} from './sky'
import {halo} from './view'
import type {Session} from './session'
import {createIsland} from './island'

const moon=new T.MeshBasicMaterial({color:0xffffe2})
const brass=new T.MeshLambertMaterial({color:0xffca58})
const stone=new T.MeshLambertMaterial({color:0x394f5a})
function crystal(){
  const group=new T.Group()
  const diamond=new T.Mesh(new T.OctahedronGeometry(.37),new T.MeshBasicMaterial({color:0x71ffee}))
  diamond.scale.y=1.69
  const orbit=new T.Mesh(new T.TorusGeometry(.64,.032,6,24),brass)
  orbit.rotation.z=.79
  orbit.scale.x=.66
  group.add(diamond,orbit,halo(0x36ffe5,3.8,.83))
  const orbit2=orbit.clone()
  orbit2.rotation.z=-.79
  group.add(orbit2)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    const sparkle=new T.Mesh(new T.OctahedronGeometry(.06),moon)
    sparkle.position.set(Math.sin(a)*.74,.5*Math.sin(a*2),Math.cos(a)*.74)
    sparkle.scale.y=1.8
    group.add(sparkle)
  }
  return group
}
function shrine(){
  const group=new T.Group()
  const light=new T.MeshBasicMaterial({color:0xffc863})
  const pillar=new T.Mesh(new T.CylinderGeometry(.12,.5,44,10,1,true),new T.MeshBasicMaterial({color:0xffeb91,transparent:true,depthWrite:false,opacity:.32,blending:T.AdditiveBlending}))
  pillar.position.y=22
  const bloom=halo(0xffc244,8,.6)
  bloom.position.y=2.8
  group.add(pillar,bloom)
  for(const side of [-1,1]){
    const tower=new T.Group()
    const body=new T.Mesh(new T.CylinderGeometry(.44,.6,3.1,6),stone)
    body.position.y=1.6
    const crown=new T.Mesh(new T.OctahedronGeometry(.65),brass)
    crown.scale.y=1.8;crown.position.y=3.53
    tower.add(body,crown)
    for(let i=0;i<3;i++){
      const disk=new T.Mesh(new T.CylinderGeometry(.64,.64,.14,6),i===1?light:brass)
      disk.position.y=2.66+i*.26
      tower.add(disk)
    }
    tower.position.x=side*2.8
    group.add(tower)
  }
  const rune=new T.Mesh(new T.TorusGeometry(2.37,.043,6,32),light)
  rune.rotation.x=-Math.PI/2;rune.position.y=.11
  group.add(rune)
  const icon=new T.Mesh(new T.OctahedronGeometry(.64),light)
  icon.scale.y=1.75
  group.add(icon)
  return {group,icon,bloom,light,pillar}
}
function plume(){
  const group=new T.Group()
  const quill=new T.Mesh(new T.CylinderGeometry(.017,.038,2.25,6),moon)
  group.add(quill,halo(0xffb222,4.2,.55))
  const gold=new T.MeshBasicMaterial({color:0xffbf36})
  for(let i=0;i<8;i++){
    for(const side of [-1,1]){
      const barb=new T.Mesh(new T.OctahedronGeometry(1),i%3===1?moon:gold)
      const width=.22*Math.sin(Math.PI*(i+2)/10)
      barb.scale.set(.112,.16+width,.066)
      barb.rotation.z=-side*.82
      barb.position.set(side*width,-.56+.192*i,0)
      group.add(barb)
    }
  }
  group.rotation.z=-.48
  return group
}

function takeoff(){
  const root=new T.Group()
  const chevron=new T.BufferGeometry()
  const points=[-.9,0,.4,0,0,-.26,.9,0,.4,.89,0,.66,0,0,.04,-.89,0,.66]
  chevron.setAttribute('position',new T.Float32BufferAttribute(points,3))
  chevron.setIndex([0,1,4,0,4,5,1,2,3,1,3,4])
  const line=new T.MeshBasicMaterial({color:0xffc638,side:T.DoubleSide})
  for(let i=0;i<2;i++){
    const arrow=new T.Mesh(chevron,line)
    arrow.position.z=i*.52
    root.add(arrow)
  }
  for(let i=0;i<6;i++){
    const spark=new T.Mesh(new T.OctahedronGeometry(.116),moon)
    spark.position.set(0,.65+2.45*Math.sin(i*.49),-1-i*1.07)
    root.add(spark)
  }
  return root
}
export class Relics {
  private giant=new Titan()
  private feathers:T.Group[]=[]
  private arrows=takeoff()
  private seeds:ReturnType<typeof crystal>[]=[]
  private altars:ReturnType<typeof shrine>[]=[]
  private birds=new T.Group()
  private gust=new T.Group()
  private fragments:T.Group[]=[]
  private core=halo(0x42ffe9,22,.42)
  constructor(scene:T.Scene,s:Session){
    this.giant.root.position.copy(titanPosition)
    this.giant.root.scale.setScalar(.87)
    this.giant.root.rotation.y=-.42
    this.core.position.set(0,33,22)
    this.giant.root.add(this.core)
    scene.add(this.giant.root,this.gust,this.birds)
    scene.add(this.arrows)
    for(const b of s.branches){
      const mark=plume()
      mark.position.copy(b.feather)
      this.feathers.push(mark)
      scene.add(mark)
    }
    for(const stop of s.path){
      if(stop.seed){
        const c=crystal()
        c.position.copy(stop.seed)
        c.userData.y=stop.seed.y
        scene.add(c)
        this.seeds.push(c)
      }
      if(stop.shrine){
        const altar=shrine()
        altar.group.position.copy(stop.center)
        altar.group.rotation.y=-s.path[stop.i-1].yaw
        scene.add(altar.group)
        this.altars.push(altar)
      }
    }
    const rand=random(57)
    for(let i=0;i<24;i++){
      const wingGeometry=new T.BufferGeometry()
      wingGeometry.setAttribute('position',new T.Float32BufferAttribute([-1,.35,.1,-.35,.1,.14,-.12,0,-.07,-.7,.24,-.17,0,.02,.34,1,.35,.1,.35,.1,.14,.12,0,-.07,.7,.24,-.17],3))
      wingGeometry.setIndex([0,1,3,1,2,3,1,4,2,2,4,7,5,6,8,6,7,8,6,4,7])
      const bird=new T.Mesh(wingGeometry,new T.MeshBasicMaterial({color:i%4?0x345667:0xffffee,side:T.DoubleSide}))
      bird.scale.setScalar(.37+rand()*.57)
      this.birds.add(bird)
    }
    for(let i=0;i<28;i++){
      const wisp=new T.Mesh(new T.CylinderGeometry(.006,.033,1+rand()*3,4),moon)
      wisp.rotation.z=Math.PI/2;wisp.position.set(rand()*26-13,rand()*6-3,rand()*13-6)
      this.gust.add(wisp)
    }
    // Unreachable silhouettes sit well outside the playable corridor.
    for(let i=0;i<164;i++){
      const x=(rand()-.5)*830,z=(rand()-.5)*850
      const at=new T.Vector3(x,-8+rand()*56,z)
      const r=rand()*8+2
      if(flat(at,titanPosition)<74||s.path.some(p=>flat(p.center,at)<r+46))continue
      const group=createIsland(4.5,i+187,i%3?'small':'ruin',2)
      group.position.copy(at)
      group.rotation.y=rand()*6
      group.scale.set(r/4.5,r/3.8,r/4.5)
      scene.add(group)
      this.fragments.push(group)
    }
  }
  update(t:number,s:Session,cam:T.Camera){
    const awake=Math.min(1,s.outro/4.8)
    const launch=s.mode==='play' && !s.busy && !s.link && !!s.next
    this.arrows.visible=launch
    if(launch){
      const a=s.current.yaw
      this.arrows.rotation.y=-a
      this.arrows.position.copy(s.current.center)
      this.arrows.position.y+=.085
      this.arrows.position.x+=(s.current.r-1)*Math.sin(a)
      this.arrows.position.z-=(s.current.r-1)*Math.cos(a)
      const arrow=this.arrows.children[0] as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
      arrow.material.color.set(s.jumpNow?0x29ffdb:0xffab16)
      for(let i=2;i<8;i++)this.arrows.children[i].scale.setScalar(1+.4*Math.sin(t*6-i))
    }
    for(const [i,f] of this.feathers.entries()){
      f.visible=!s.feathers.has(i)&&f.position.distanceTo(cam.position)<62
      f.rotation.y=t*1.28
      f.position.y=s.branches[i].feather.y+.15*Math.sin(t*2.5)
    }
    this.giant.update(t,awake)
    this.giant.root.rotation.y=-.42+awake*.47
    this.core.material.opacity=.48+Math.sin(t*1.7)*.07+awake*.44
    const eye=cam.position
    this.giant.root.visible=eye.distanceTo(titanPosition)<230
    for(const g of this.fragments)g.visible=eye.distanceTo(g.position)<196
    for(const [i,c] of this.seeds.entries()){
      c.visible=i>=s.seeds && c.position.distanceTo(eye)<88
      c.position.y=c.userData.y+.13*Math.sin(t*2.75+i)
      c.rotation.y=t*1.64
    }
    for(const [i,a] of this.altars.entries()){
      a.group.visible=a.group.position.distanceTo(eye)<145
      a.pillar.visible=!s.outro
      if(!a.group.visible)continue
      a.icon.position.y=2.9+.17*Math.sin(t*2)
      a.icon.rotation.y=t
      const color=i<s.seals?0x42ffda:0xffc444
      a.light.color.set(color)
      a.bloom.material.color.set(color)
      a.pillar.material.color.set(color)
    }
    const w=s.current.wind
    this.gust.visible=!!w && !!s.link
    if(this.gust.visible){
      this.gust.position.copy(s.link!.pivot)
      this.gust.position.y-=7
      for(const [i,p] of this.gust.children.entries())p.position.x=((t*Math.abs(w)*1.45+i*3.74)%27-13)*Math.sign(w)
    }
    for(const [i,b] of this.birds.children.entries()){
      const phase=t*.069+.093*i+(i>8?2.8:0)
      b.position.set(4+Math.sin(phase)*53,14+Math.sin(i*7.7)*2+Math.cos(phase*7)*3,-88+Math.cos(phase)*11+i*.77)
      b.rotation.y=phase*.64
      b.rotation.z=.17*Math.sin(phase*6+i)
      b.scale.y=b.scale.x*(.18+Math.cos(t*5+i*6.7)*1.07)
    }
  }
}
