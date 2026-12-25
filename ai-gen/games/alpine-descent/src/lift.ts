import * as T from 'three'
import {altitude, ground, point} from './track'

type XYZ = [number, number, number]
const iron=0x354b5a, graphite=0x162533, silver=0xa9c4cf, red=0xfa3821, white=0xfff8ea
const shade=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const up=new T.Vector3(0,1,0)
const unitBox=new T.BoxGeometry().toNonIndexed()
const shaftShape=new T.CylinderGeometry(1,1,1,8).toNonIndexed()

// Each complete span is one static mesh. All the cabins share a second,
// instanced mesh, with the origin at the grip rather than at the cabin.
class Batch {
  private verts:number[]=[]
  private rgb:number[]=[]
  private pos=new T.Vector3()
  private col=new T.Color()
  private vertex(x:number,y:number,z:number,paint:number){
    this.verts.push(x,y,z)
    const {r,g,b}=this.col.set(paint)
    this.rgb.push(r,g,b)
  }
  private solid(g:T.BufferGeometry,m:T.Matrix4,color:number){
    const p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const v=this.pos.fromBufferAttribute(p,i).applyMatrix4(m)
      this.vertex(v.x,v.y,v.z,color)
    }
  }
  box(p:XYZ,w:number,h:number,d:number,color:number,bank=0){
    const m=new T.Matrix4().makeRotationZ(bank)
    m.scale(new T.Vector3(w,h,d)).setPosition(...p)
    this.solid(unitBox,m,color)
  }
  rod(a:XYZ,b:XYZ,r:number,color:number){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a))
    const midpoint=new T.Vector3(...a).addScaledVector(axis,.5)
    const scale=new T.Vector3(r,axis.length(),r)
    const q=new T.Quaternion().setFromUnitVectors(up,axis.normalize())
    this.solid(shaftShape,new T.Matrix4().compose(midpoint,q,scale),color)
  }
  // Horizontal chamfered strips of the passenger car.
  band(lo:number,hi:number,a:number,b:number,color:number){
    const outline=[[.91,1.04],[1.27,.67],[1.27,-.67],[.91,-1.04],[-.91,-1.04],[-1.27,-.67],[-1.27,.67],[-.91,1.04]]
    for(let i=0;i<8;i++){
      const [x,z]=outline[i], [u,v]=outline[(i+1)%8]
      for(const [px,y,pz] of [[a*x,lo,a*z],[b*x,hi,b*z],[b*u,hi,b*v],[a*x,lo,a*z],[b*u,hi,b*v],[a*u,lo,a*v]])this.vertex(px,y,pz,color)
    }
  }
  mesh(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.verts,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.computeVertexNormals()
    return g
  }
}

function gondola(){
  const m=new Batch()
  // Bogie, gooseneck and roof.
  m.box([0,0,0],1.05,.19,.33,iron)
  for(const side of [-1,1]){
    const x=side*.36
    m.rod([x,.045,-.2],[x,.045,.2],.15,graphite)
    m.rod([x,-.1,-.06],[x*.72,-1.62,-.06],.066,iron)
    m.rod([x*.72,-1.1,-.06],[x*2.35,-1.65,-.06],.052,iron)
  }
  m.box([0,-1.66,0],2.08,.2,1.64,graphite)
  m.band(-1.95,-1.73,1.02,.87,red)
  m.band(-2.06,-1.95,1.02,1.02,white)
  // Angled glazing with blue skylight reflected in the top panes.
  m.band(-2.71,-2.06,1.04,.995,0x266486)
  m.band(-3.31,-2.71,1,1.04,0x132d45)
  m.band(-3.40,-3.31,1.02,1.02,white)
  m.band(-4.11,-3.40,.96,1.02,red)
  m.band(-4.27,-4.11,.86,.96,0xb42119)
  m.band(-4.30,-4.27,0,.86,graphite)
  for(const side of [-1,1]){
    const z=side*1.057
    for(const x of [-.91,0,.91])m.box([x,-2.69,z],.075,1.29,.088,graphite)
    m.box([side*1.307,-2.69,0],.082,1.28,.076,graphite)
    m.box([side*.94,-3.8,z*.97],.09,.66,.088,0xb42119)
    // White mountain insignia on both flanks.
    for(const dx of [-1,1])m.box([dx*.169,-3.76,z*1.016],.48,.103,.025,white,-dx*.84)
    m.box([0,-4.32,side*.61],1.92,.09,.11,iron)
  }
  return m.mesh()
}

const cabinGeometry=gondola()
const run=480, spacing=60, count=run/spacing
const separation=2.45
class Span {
  readonly root=new T.Group()
  private cars=new T.InstancedMesh(cabinGeometry,shade,count*2)
  private pivot=new T.Object3D()
  private incline:number
  private gradient:number
  private lift:number
  private phase:number
  constructor(public station:number, elevation:number, phase:number){
    this.phase=phase
    const m=new Batch()
    const center=point(station)
    const left=ground(station,-32),right=ground(station,32)
    this.gradient=(right.z-left.z)/(right.x-left.x)
    this.incline=(right.y<left.y?-1:1)*.28
    this.lift=altitude(station)+elevation-center.y
    this.root.position.copy(center)
    for(const foot of [left,right]){
      const x=foot.x-center.x, z=x*this.gradient, top=this.height(x)
      const h=foot.y-center.y
      m.box([x,h+.54,z],1.87,3.8,2.2,0x9aa8b0)
      m.rod([x,h+.7,z],[x,top-3,z],.52,0x637a87)
      m.rod([x,top-4,z],[x,top-.55,z],.45,silver)
      m.box([x,top-.9,z],1.08,.64,separation*2+1.44,iron)
      m.box([x,top-.58,z],1.16,.15,separation*2+1.51,0xe3eff5)
      m.rod([x,h+2.6,z],[x,h+3.33,z],.557,red)
      for(const side of [-1,1]){
        const track=z+side*separation
        m.rod([x,top-3.15,z],[x,top-.91,track],.14,iron)
        m.rod([x-.76,top-.6,track],[x+.76,top-.6,track],.17,iron)
        for(const w of [-.63,-.21,.21,.63]){
          const y=this.height(x+w)-.19
          m.rod([x+w,y,track-.28],[x+w,y,track+.28],.2,graphite)
        }
      }
    }
    for(const side of [-1,1]){
      const anchor=(x:number):XYZ=>[x,this.height(x),x*this.gradient+side*separation]
      for(let j=-run/2;j<run/2;j+=8)m.rod(anchor(j),anchor(j+8),.06,graphite)
    }
    this.cars.frustumCulled=false
    this.cars.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.root.add(new T.Mesh(m.mesh(),shade),this.cars)
  }
  private height(x:number){
    const sag=Math.max(0,1-x*x/1024)
    return this.lift+x*this.incline-.91*sag
  }
  update(time:number,distance:number){
    this.root.visible=this.station-distance<275 && this.station-distance>-65
    if(!this.root.visible)return
    for(let i=0;i<count*2;i++){
      const dir=i<count?1:-1
      const shift=dir===1?this.phase:this.phase+spacing*.5
      const x=((i*spacing+shift+time*1.85*dir)%run+run)%run-run*.5
      this.pivot.position.set(x,this.height(x),x*this.gradient+dir*separation)
      this.pivot.rotation.set(.008*Math.sin(time*.93+i),-Math.atan(this.gradient),.028*Math.sin(time*1.3+i*2.74),'YXZ')
      this.pivot.updateMatrix()
      this.cars.setMatrixAt(i,this.pivot.matrix)
    }
    this.cars.instanceMatrix.needsUpdate=true
  }
}

export class Lift {
  private spans=[new Span(48,29.6,10.4),new Span(660,22,-9),new Span(1230,25,17)]
  constructor(scene:T.Scene){
    for(const span of this.spans)scene.add(span.root)
  }
  update(t:number,distance:number){
    for(const span of this.spans)span.update(t,distance)
  }
}
