import * as T from 'three'
import type {Cue} from './session'
import type {Motion} from './motion'
import {random} from './sky'

const amber=new T.Color(0xffb22a), light=new T.Color(0xfff4a0), blue=new T.Color(0x43ffef)
const grit=new T.Color(0x9e7454), dust=new T.Color(0xffe6b6), orange=new T.Color(0xeb7522)
const tau=Math.PI*2
const enum Shape {Star,Leaf,Dust,Shard}
const capacity=224, breeze=84

// Every floating leaf, dust puff and spark is a quad in this one draw call.
class Billboards {
  private data=new T.InstancedBufferGeometry()
  private xyz=new T.InstancedBufferAttribute(new Float32Array(4*(capacity+breeze)),4)
  private rgb=new T.InstancedBufferAttribute(new Float32Array(4*(capacity+breeze)),4)
  private style=new T.InstancedBufferAttribute(new Float32Array(3*(capacity+breeze)),3)
  private n=0
  constructor(scene:T.Scene){
    this.data.setIndex([0,1,2,0,2,3])
    this.data.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    this.data.setAttribute('centre',this.xyz.setUsage(T.DynamicDrawUsage))
    this.data.setAttribute('tint',this.rgb.setUsage(T.DynamicDrawUsage))
    this.data.setAttribute('shape',this.style.setUsage(T.DynamicDrawUsage))
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec4 centre, tint;
        attribute vec3 shape;
        varying vec4 vTint;
        varying vec2 p;
        varying float kind;
        void main(){
          p=position.xy;
          kind=shape.x;
          vec4 eye=modelViewMatrix*vec4(centre.xyz,1.);
          vTint=vec4(tint.rgb,tint.a*smoothstep(1.35,3.,-eye.z));
          float a=shape.y;
          eye.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*(p*vec2(shape.z,1.)*centre.w);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying vec4 vTint;
        varying vec2 p;
        varying float kind;
        void main(){
          vec3 color=vTint.rgb;
          float opacity=vTint.a;
          float r=length(p);
          if(kind<.5){
            vec2 v=abs(p);
            float ray=v.x+v.y+v.x*v.y*10.;
            float core=1.-smoothstep(.6,1.,ray);
            color=mix(color,vec3(1.,1.,.88),core*.74);
            opacity*=min(1.,core+.81*pow(max(0.,1.-r),2.35));
          }else if(kind<1.5){
            float d=abs(p.x-.25*(1.-p.y*p.y))+.86*abs(p.y);
            color*=p.x>.18?.75:1.12;
            opacity*=1.-smoothstep(.72,.86,d);
          }else if(kind<2.5){
            opacity*=1.-smoothstep(.12,1.,r);
          }else{
            float d=abs(p.x)+abs(p.y);
            opacity*=1.-smoothstep(.79,1.,d);
          }
          gl_FragColor=vec4(color,opacity);
          #include <colorspace_fragment>
        }`
    })
    const mesh=new T.Mesh(this.data,material)
    mesh.frustumCulled=false
    mesh.renderOrder=6
    scene.add(mesh)
  }
  add(x:number,y:number,z:number,size:number,c:T.Color,alpha:number,shape:Shape,angle:number,width:number){
    this.xyz.setXYZW(this.n,x,y,z,size)
    this.rgb.setXYZW(this.n,c.r,c.g,c.b,alpha)
    this.style.setXYZ(this.n++,shape,angle,width)
  }
  finish(){
    this.data.instanceCount=this.n
    this.xyz.needsUpdate=this.rgb.needsUpdate=this.style.needsUpdate=true
    this.n=0
  }
}

// Two tapered strips follow the traveller's actual path for a quarter second.
// Keeping sample ages in seconds preserves their length at variable frame rates.
class Slipstream {
  private history=Array.from({length:30},()=>({centre:new T.Vector3(),angle:0,age:1}))
  private pos=new T.BufferAttribute(new Float32Array(this.history.length*12),3).setUsage(T.DynamicDrawUsage)
  private tint=new T.BufferAttribute(new Float32Array(this.history.length*16),4).setUsage(T.DynamicDrawUsage)
  private mesh:T.Mesh
  private head=0
  private last=new T.Vector3()
  constructor(scene:T.Scene){
    const g=new T.BufferGeometry(), index:number[]=[]
    g.setAttribute('position',this.pos)
    g.setAttribute('color',this.tint)
    for(let n=0;n<this.history.length-1;n++)for(let i=4*n;i<4*n+4;i+=2)index.push(i,i+1,i+4,i+1,i+5,i+4)
    g.setIndex(index)
    const m=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,vertexColors:true,depthWrite:false})
    m.forceSinglePass=true
    this.mesh=new T.Mesh(g,m)
    this.mesh.frustumCulled=false
    scene.add(this.mesh)
  }
  update(dt:number,player:Motion){
    const list=this.history, len=list.length
    const warp=this.last.distanceToSquared(player.pos)>30
    this.last.copy(player.pos)
    for(const s of list)s.age=warp?1:s.age+dt
    if(dt>0 && (player.hook||player.flying)){
      this.head=(this.head+1)%len
      const s=list[this.head]
      s.centre.copy(player.pos)
      s.centre.y+=1.035
      s.angle=player.facing
      s.age=0
    }
    let count=0
    for(let i=0;i<len;i++){
      const s=list[(this.head-i+len)%len], f=s.age/.23
      if(f>=1)break
      const x=Math.cos(s.angle), z=Math.sin(s.angle)
      for(let j=0;j<4;++j){
        const side=j<2?-1:1, edge=j%2?1:-1
        const extent=side*(.29+f*.57)+edge*.057*(1-f*f)
        const h=s.centre.y+.07*side-.15*f
        this.pos.setXYZ(i*4+j,s.centre.x+x*extent,h,s.centre.z+z*extent)
        this.tint.setXYZW(i*4+j,1,.8,.32+f*.4,(1-f)*.81)
      }
      count++
    }
    this.mesh.visible=count>1
    if(count>1){
      this.mesh.geometry.setDrawRange(0,(count-1)*12)
      this.pos.needsUpdate=this.tint.needsUpdate=true
    }
  }
}

export class Effects {
  private rand=random(4096)
  private motes=new Array(capacity).fill(null).map(()=>({
    p:new T.Vector3(),v:new T.Vector3(),age:1,life:0,size:0,shape:Shape.Star,
    c:light,spin:0,gravity:0,opacity:1
  }))
  private leaves=Array.from({length:breeze},()=>({
    x:this.rand()*32,y:this.rand()*14,z:this.rand()*32,phase:this.rand()*tau,
    rate:.7+this.rand(),scale:.066+.069*this.rand()
  }))
  private ripples:Array<{mesh:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>,r:number,duration:number,age:number}>
  private next=0
  private wave=0
  private stream:Slipstream
  private cards:Billboards
  private spray=0
  constructor(scene:T.Scene){
    this.cards=new Billboards(scene)
    this.stream=new Slipstream(scene)
    const disc=new T.RingGeometry(.963,1,64)
    this.ripples=Array.from({length:6},()=>{
      const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide})
      mat.forceSinglePass=true
      const mesh=new T.Mesh(disc,mat)
      mesh.rotation.x=-Math.PI/2
      mesh.visible=false
      scene.add(mesh)
      return {mesh,r:1,duration:1,age:1}
    })
  }
  private ring(at:T.Vector3,color:T.Color,r:number,duration:number,h:number,delay=0){
    const a=this.ripples[this.wave++%this.ripples.length]
    a.mesh.material.color.copy(color)
    a.mesh.position.copy(at)
    a.mesh.position.y+=h
    a.duration=duration
    a.r=r
    a.age=-delay
  }
  private emit(at:T.Vector3,shape:Shape,c:T.Color,r:number,dy:number,out:number,lift:number,gravity:number,size:number,life:number,opacity=1){
    const p=this.motes[this.next++%capacity], a=this.rand()*tau
    const x=Math.cos(a),z=Math.sin(a)
    p.p.set(at.x+x*r,at.y+dy,at.z+z*r)
    p.v.set(x*out,lift,z*out)
    p.c=c
    p.shape=shape
    p.spin=(this.rand()-.5)*10
    p.gravity=gravity
    p.size=size
    p.opacity=opacity
    p.age=0
    p.life=life
  }
  burst(id:Cue,at:T.Vector3){
    const rand=this.rand
    if(id==='jump'||id==='land'){
      const landing=id==='land'
      for(let i=0;i<(landing?15:9);i++){
        this.emit(at,Shape.Dust,dust,.14+rand()*.18,.057,1+rand()*2.5,.4+rand(),1,.21+.17*rand(),.26+.22*rand(),.54)
        if(i%2)this.emit(at,Shape.Shard,grit,.19,.1,1.7+rand(),1.7+rand()*1.9,15,.039+rand()*.025,.38,.8)
      }
    }else if(id==='hook'||id==='release'){
      const release=id==='release'
      for(let i=0;i<17;++i){
        this.emit(at,i%3?Shape.Shard:Shape.Star,i%4?light:amber,.21,release?1.11:1.56,
          1.4+rand()*3.6,rand()*5-2,3,.068+.105*rand(),.26+.18*rand())
      }
      this.ring(at,light,release?1.6:1.09,.31,release?.6:1.39)
    }else if(id==='seed'||id==='seal'||id==='win'){
      const seed=id==='seed', win=id==='win'
      const radius=seed?2.1:win?16:7
      this.ring(at,seed?light:blue,radius,seed?.56:1.31,.15)
      if(!seed)this.ring(at,light,radius*.87,1.42,.24,.17)
      for(let i=0;i<(seed?26:win?92:62);++i){
        const c=seed?(i%3?light:amber):(i%3?blue:light)
        const speed=seed?1.2+rand()*2.9:(1+rand()*5)*(win?1.7:1)
        const lift=seed?rand()*6-1.5:rand()*(win?22:11)
        this.emit(at,i%3?Shape.Star:Shape.Shard,c,seed?.1:rand()*1.7,seed?0:.25,speed,lift,seed?4:2.2,
          (.09+.14*rand())*(win?2:1),seed?.56+rand()*.42:1.25+rand()*(win?2.7:.84))
      }
    }else if(id==='fall'||id==='lose'){
      for(let i=0;i<20;i++)this.emit(at,Shape.Leaf,amber,.29,1,rand()*3,rand()*4,6,.115,.83)
    }
  }
  update(dt:number,t:number,player:Motion){
    const q=player.pos
    for(let i=0;i<this.leaves.length;++i){
      const b=this.leaves[i], u=t*b.rate+b.phase
      // Wrap in world space so the wind field doesn't follow the camera.
      const dx=T.MathUtils.euclideanModulo(b.x-t*b.rate-q.x,32)-16
      const dy=T.MathUtils.euclideanModulo(b.y-.29*t*b.rate-q.y,14)-4.2
      const dz=T.MathUtils.euclideanModulo(b.z+.24*t*b.rate-q.z,32)-16
      const fade=Math.min(1,(16-Math.abs(dx))*.6,(16-Math.abs(dz))*.6,(7-Math.abs(dy-2.8))*.8)
      const leaf=i%3===0
      this.cards.add(q.x+dx,q.y+dy+.23*Math.sin(u*2),q.z+dz+.58*Math.cos(u),
        b.scale,leaf?(i%2?amber:orange):light,fade*(leaf?.88:.52+.42*Math.sin(u*3)),
        leaf?Shape.Leaf:Shape.Star,leaf?.77*Math.sin(u)+1.15:u*.42,leaf?.21+.47*Math.abs(Math.sin(u*2.4)):.84)
    }
    this.stream.update(dt,player)
    if(player.hook||player.flying){
      this.spray+=dt*28
      while(this.spray>=1){
        this.spray--
        this.emit(q,Shape.Star,this.rand()<.5?light:amber,.43,.92+this.rand()*.49,1.4,.06,2,.058+this.rand()*.07,.37)
      }
    }
    for(const a of this.motes){
      a.age+=dt
      if(a.age>=a.life)continue
      const f=a.age/a.life
      a.v.y-=a.gravity*dt
      a.p.addScaledVector(a.v,dt)
      const size=a.size*(a.shape===Shape.Dust?1+f:.99-.44*f)
      const width=a.shape===Shape.Shard?.31:a.shape===Shape.Leaf?.53:.85
      this.cards.add(a.p.x,a.p.y,a.p.z,size,a.c,a.opacity*(1-f*f),a.shape,a.age*a.spin,width)
    }
    this.cards.finish()
    for(const a of this.ripples){
      a.age+=dt
      const f=a.age/a.duration
      a.mesh.visible=f>=0 && f<1
      if(!a.mesh.visible)continue
      a.mesh.scale.setScalar(a.r*(1-(1-f)*(.83-.46*f)))
      a.mesh.material.opacity=.86*(1-f)*(1-f)
    }
  }
}
