import * as T from 'three'
import {angle,point,snow,verge} from './track'
import {random,clamp,smooth} from './config'
import type {Cue,Ride} from './ride'

const {sin,cos,abs,max,min}=Math
const white=0xfffffd,powder=0xe9f4ff,soil=0xb48959
const autumn=[0xf19c23,0xd25321,0xd1ac33,0xadb83d]
const ribbons=[0xff5918,0x19d9cd,0xffd545,white,0x0f8ddf,0xff365a]
const sparks=[0xff931c,0xffdb3f,white,0x6ffffa]
const enum Form {Flake,Cloud,Leaf,Stone,Flash,Paper}
const capacity=192,field=246,length=50

// The moving weather volume is wrapped in world space so that the rider
// travels through stationary flakes without dragging the snowfall along.
class Particles {
  private batch=new T.InstancedBufferGeometry()
  private origin=new T.InstancedBufferAttribute(new Float32Array((field+capacity)*4),4)
  private color=new T.InstancedBufferAttribute(new Float32Array((field+capacity)*4),4)
  private shape=new T.InstancedBufferAttribute(new Float32Array((field+capacity)*3),3)
  private tint=new T.Color()
  private count=0
  constructor(scene:T.Scene){
    const g=this.batch
    g.setIndex([0,1,2,2,3,0])
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setAttribute('origin',this.origin.setUsage(T.DynamicDrawUsage))
    g.setAttribute('tint',this.color.setUsage(T.DynamicDrawUsage))
    g.setAttribute('shape',this.shape.setUsage(T.DynamicDrawUsage))
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`
        attribute vec4 origin, tint;
        attribute vec3 shape;
        varying vec4 paint;
        varying vec2 coords;
        varying float kind;
        void main(){
          vec4 p=viewMatrix*vec4(origin.xyz,1.);
          float a=cos(shape.y), b=sin(shape.y);
          coords=position.xy;
          kind=shape.x;
          paint=tint;
          paint.a*=smoothstep(.8,2.4,-p.z);
          p.xy+=mat2(a,b,-b,a)*(coords*vec2(shape.z,1.)*origin.w);
          gl_Position=projectionMatrix*p;
        }
      `,
      fragmentShader:`
        varying vec4 paint;
        varying vec2 coords;
        varying float kind;
        void main(){
          vec2 q=abs(coords);
          float rr=dot(q,q);
          vec4 ink=paint;
          if(kind<.5)ink.a*=1.-smoothstep(.22,1.,rr);
          else if(kind<1.5)ink.a*=pow(max(0.,1.-rr),2.);
          else if(kind<2.5){
            if(q.x+.68*q.y*q.y>.72)discard;
            if(coords.x<0.)ink.rgb*=.61;
          }else if(kind<3.5){
            if(q.x+.69*q.y>1.05)discard;
            if(coords.y<.22*coords.x)ink.rgb*=.68;
          }else if(kind<4.5){
            float line=clamp(1.-min(q.x,q.y)*9.,0.,1.);
            ink.a*=max(line,1.-smoothstep(.0,.32,rr))*(1.-rr*.82);
          }
          if(ink.a<.012)discard;
          gl_FragColor=ink;
          #include <colorspace_fragment>
        }
      `
    })
    const mesh=new T.Mesh(g,m)
    mesh.frustumCulled=false
    mesh.renderOrder=5
    scene.add(mesh)
  }
  add(x:number,y:number,z:number,r:number,c:number,alpha:number,kind:Form,spin:number,ratio:number){
    const i=this.count++,t=this.tint.setHex(c)
    this.origin.setXYZW(i,x,y,z,r)
    this.color.setXYZW(i,t.r,t.g,t.b,alpha)
    this.shape.setXYZ(i,kind,spin,ratio)
  }
  finish(){
    this.batch.instanceCount=this.count
    this.count=0
    this.origin.needsUpdate=this.color.needsUpdate=this.shape.needsUpdate=true
  }
}

// Rear tire contact samples. Break the strip at a jump instead of drawing a
// line between takeoff and landing. The same mesh handles asphalt skid marks.
class Track {
  private samples=Array.from({length},()=>({x:0,y:0,z:0,dx:0,dz:0,age:10,alpha:0}))
  private geo=new T.BufferGeometry()
  private xyz=new T.BufferAttribute(new Float32Array(length*18),3).setUsage(T.DynamicDrawUsage)
  private rgba=new T.BufferAttribute(new Float32Array(length*24),4).setUsage(T.DynamicDrawUsage)
  private cursor=0
  private last=-1e4
  constructor(scene:T.Scene){
    this.geo.setAttribute('position',this.xyz)
    this.geo.setAttribute('color',this.rgba)
    const track=new T.Mesh(this.geo,new T.MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
    }))
    track.material.forceSinglePass=true
    track.frustumCulled=false
    track.renderOrder=1
    scene.add(track)
  }
  reset(){
    this.last=-1e4
    for(const p of this.samples)p.age=10
  }
  update(dt:number,r:Ride,at:T.Vector3,yaw:number,ice:number){
    let alpha=0
    if(r.mode==='riding'&&r.elevation<.035&&r.v>1){
      alpha=r.zone===2?.68*smooth(.3,.8,r.brake):r.zone===3?0:.25+ice*.17+r.brake*.12
    }
    if(r.s-this.last>.14 || (alpha<=0&&this.samples[this.cursor].alpha>0)){
      this.cursor=(this.cursor+1)%length
      const p=this.samples[this.cursor],w=.052+.02*r.brake
      p.x=at.x;p.y=at.y+.019;p.z=at.z
      p.dx=cos(yaw)*w;p.dz=sin(yaw)*w
      p.age=0;p.alpha=alpha
      this.last=r.s
    }
    let k=0
    for(const p of this.samples)p.age+=dt
    const vert=(p:typeof this.samples[number],sign:number)=>{
      this.xyz.setXYZ(k,p.x+sign*p.dx,p.y,p.z+sign*p.dz)
      this.rgba.setXYZW(k++,.047,.068,.093,p.alpha*(1-smooth(.34,1.32,p.age)))
    }
    for(let j=0;j<length-1;j++){
      const i=(this.cursor+length-j)%length
      const p=this.samples[i],q=this.samples[(i+length-1)%length]
      if(p.age>=1.32||q.age>=1.32||!p.alpha||!q.alpha)continue
      vert(p,-1);vert(p,1);vert(q,-1)
      vert(q,-1);vert(p,1);vert(q,1)
    }
    this.xyz.needsUpdate=this.rgba.needsUpdate=true
    this.geo.setDrawRange(0,k)
  }
}

export class Trails {
  private rand=random(341)
  private field=Array.from({length:field},()=>({
    x:this.rand()*26,y:this.rand()*11,z:this.rand()*26,seed:this.rand()*6.28,
    r:.013+.02*this.rand(),speed:.63+this.rand(),leaf:autumn[Math.floor(this.rand()*4)]
  }))
  private pool=Array.from({length:capacity},()=>({
    p:new T.Vector3(),v:new T.Vector3(),age:1,life:0,r:0,spin:0,omega:0,
    color:0,alpha:0,kind:Form.Flake as Form,gravity:0
  }))
  private cards:Particles
  private trace:Track
  private contact=new T.Vector3()
  private center=new T.Vector3()
  private cursor=0
  private carry=0
  private previous=0
  private lastTime=0
  constructor(scene:T.Scene){
    this.cards=new Particles(scene)
    this.trace=new Track(scene)
  }
  private launch(kind:Form,c:number,at:T.Vector3,yaw:number,side:number,y:number,front:number,lateral:number,lift:number,speed:number,g:number,size:number,life:number,opacity=1){
    const p=this.pool[this.cursor]
    this.cursor=(this.cursor+1)%capacity
    const a=sin(yaw),b=cos(yaw)
    p.p.set(at.x+b*side+a*front,at.y+y,at.z+a*side-b*front)
    p.v.set(b*lateral+a*speed,lift,a*lateral-b*speed)
    p.r=size;p.gravity=g;p.life=life;p.age=0;p.kind=kind;p.color=c;p.alpha=opacity
    p.spin=this.rand()*6.28;p.omega=(this.rand()-.5)*14
  }
  burst(id:Cue,r:Ride){
    const q=this.rand,yaw=angle(r.s)+r.drift
    const at=point(r.s,r.u,r.elevation+.04,this.center)
    if(id==='win'){
      for(let i=0;i<136;i++){
        const side=i%2?1:-1
        this.launch(Form.Paper,ribbons[i%6],at,yaw,side*(2+q()),q()*2,q()*8-1,
          -side*(.5+q()*3),4+q()*6,.7+q(),6.2,.045+q()*.059,1.75+q()*1.35)
      }
    }else if(id==='gate'||id==='boost'||id==='clear'){
      const total=id==='boost'?42:22
      for(let i=0;i<total;i++){
        const side=i%2?1:-1
        this.launch(i%3?Form.Stone:Form.Flash,sparks[i%4],at,yaw,side*(.43+.42*q()),.25+q()*.94,q()-.5,
          side*(.28+2.6*q()),1+q()*3.8,r.v*(.47+.48*q()),5.5,(i%3?.035:.102)*(.48+.89*q()),.31+q()*.36)
      }
    }else if(id==='hit'||id==='land'||id==='jump'){
      const crash=id==='hit',dust=snow(r.s)>.5?powder:r.zone===2?0xa4adb2:soil
      for(let i=0;i<(crash?41:id==='land'?26:12);i++){
        const side=i%2?1:-1,rock=crash||i%3!==0
        this.launch(rock?Form.Stone:Form.Cloud,crash?(i%3===0?0xff7526:0x635349):dust,at,yaw,
          side*q()*.24,.08+q()*(crash?.55:.1),q()*1.3-.65,side*(.55+q()*3),q()*(crash?5.4:2.2),
          r.v*(.15+q()*.45),rock?11:.6,(rock?.038:.18)*(.43+q()),.18+q()*.48,rock?.95:.38)
      }
    }
  }
  update(dt:number,t:number,r:Ride){
    const q=this.rand,ice=snow(r.s)
    if(r.time<this.lastTime || abs(r.s-this.previous)>5){
      this.trace.reset()
      for(const p of this.pool)p.life=0
      this.carry=0
    }
    this.previous=r.s
    this.lastTime=r.time
    const yaw=angle(r.s)+r.drift
    const rear=r.s-.59*cos(r.drift),u=r.u-.59*sin(r.drift)
    const at=point(rear,u,verge(rear,u)+.027,this.contact)
    this.trace.update(dt,r,at,yaw,ice)
    if(r.mode==='riding'&&r.elevation<.05&&r.v>1.2){
      const rate=r.zone===2?(r.brake>.3?23*r.brake:0):r.zone===3?.6:1.76+ice*1.8
      this.carry+=dt*(r.zone===2?rate:r.v*rate*(1+.7*r.brake))
      while(this.carry>=1){
        this.carry--
        const cold=q()<ice,smoke=r.zone===2,cloud=smoke||q()<.4
        const leaf=!cloud&&!cold&&r.zone===1&&q()<.36
        const c=cold?(cloud?powder:white):smoke?0xc7d5de:leaf?autumn[~~(q()*4)]:cloud?0xf7cfa2:soil
        const trail=smoke?.22:cloud?.136:.032
        this.launch(cloud?Form.Cloud:leaf?Form.Leaf:Form.Stone,c,at,yaw,(q()-.5)*.13,.054,-q()*.25,
          (q()-.5)*(1.4+abs(r.lean)*2)-r.du*.15,.33+q()*(cloud?.76:2.3),r.v*(q()*.15-.14),
          cloud?.6:9,trail*(.46+q()),.23+q()*.42,cloud?(smoke?.235:.39):.87)
      }
    }

    const center=point(r.s+3,r.u,1.72,this.center),wrap=T.MathUtils.euclideanModulo
    const count=r.zone===2?0:Math.floor(24+ice*(field-24))
    for(let i=0;i<count;i++){
      const f=this.field[i],a=f.seed+t*f.speed,leaf=i<18&&r.zone===1
      const x=wrap(f.x-center.x-.67*t,26)-13,z=wrap(f.z-center.z+.22*t,26)-13
      const y=wrap(f.y-center.y-t*f.speed,11)-5.5
      const edge=clamp(min(13-abs(x),13-abs(z),5.5-abs(y))*.68,0,1)
      const tint=leaf?f.leaf:ice>.38?white:0xffeba7
      const size=f.r*(leaf?2.65:1)
      this.cards.add(center.x+x+.2*sin(a),center.y+y,center.z+z+.11*cos(a),size,tint,
        edge*(leaf?.72:.37+.39*ice),leaf?Form.Leaf:Form.Flake,a,leaf?.54:.86)
    }
    for(const p of this.pool){
      if(p.age>=p.life)continue
      p.age+=dt
      const k=min(1,p.age/p.life)
      p.v.y-=dt*p.gravity
      p.p.addScaledVector(p.v,dt)
      p.spin+=p.omega*dt
      const paper=p.kind===Form.Paper
      if(paper)p.p.x+=dt*.6*cos(p.spin)
      const size=p.r*(p.kind===Form.Cloud?1+1.74*k:paper?1:1-.36*k)
      const aspect=paper?.12+.45*abs(cos(p.spin)):p.kind===Form.Leaf?.53:1
      this.cards.add(p.p.x,p.p.y,p.p.z,size,p.color,p.alpha*(1-k*k),p.kind,p.spin,aspect)
    }
    this.cards.finish()
  }
}
