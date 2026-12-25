import * as T from 'three'

export type P = [number,number,number]
const tau=2*Math.PI
const unitBox=new T.BoxGeometry()
const unitGem=new T.IcosahedronGeometry(1,0)
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const yAxis=new T.Vector3(0,1,0)

export function joint(parent:T.Group,x=0,y=0,z=0){
  const node=new T.Group()
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

// A batch is a rigid part. Vertex colours keep all tubes, facets and
// engraved stripes on a moving part in a single draw.
export class Batch {
  private vertices:number[]=[]
  private rgb:number[]=[]
  private paint=new T.Color()
  private v=new T.Vector3()
  private m=new T.Matrix4()
  tri(a:P,b:P,c:P,color:number){
    this.vertices.push(...a,...b,...c)
    const {r,g,b:blue}=this.paint.setHex(color)
    this.rgb.push(r,g,blue,r,g,blue,r,g,blue)
  }
  quad(a:P,b:P,c:P,d:P,color:number){
    this.tri(a,b,c,color)
    this.tri(a,c,d,color)
  }
  private shape(geo:T.BufferGeometry,at:P,dims:P,c:number,rot:P|T.Quaternion){
    const m=this.m
    if(rot instanceof T.Quaternion)m.makeRotationFromQuaternion(rot)
    else m.makeRotationFromEuler(new T.Euler(...rot))
    m.scale(new T.Vector3(...dims)).setPosition(...at)
    const pos=geo.getAttribute('position'),idx=geo.index
    const {r,g,b}=this.paint.setHex(c)
    for(let i=0,n=idx?idx.count:pos.count;i<n;i++){
      const v=this.v.fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(m)
      this.vertices.push(v.x,v.y,v.z)
      this.rgb.push(r,g,b)
    }
  }
  box(at:P,dims:P,c:number,rot:P=[0,0,0]){
    this.shape(unitBox,at,dims,c,rot)
  }
  gem(at:P,dims:P,c:number,rot:P=[0,0,0]){
    this.shape(unitGem,at,dims,c,rot)
  }
  tube(a:P,b:P,r:number,c:number,rEnd=r,n=7){
    const vec=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const geo=new T.CylinderGeometry(rEnd,r,vec.length(),n)
    this.shape(geo,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],[1,1,1],c,
      new T.Quaternion().setFromUnitVectors(yAxis,vec.normalize()))
  }
  ring(at:P,r:number,w:number,c:number,sides=36,sections=6){
    this.shape(new T.TorusGeometry(r,w,sections,sides),at,[1,1,1],c,[0,Math.PI/2,0])
  }
  // Each cross-section is [height, half width, half depth, depth offset].
  loft(bands:[number,number,number,number?][],colors:number[],sides=12){
    const rows=bands.map(([y,rx,rz,d=0])=>Array.from({length:sides},(_,i):P=>{
      const a=(i+.5)*tau/sides
      return [rx*Math.sin(a),y,d+rz*Math.cos(a)]
    }))
    for(let j=1;j<rows.length;j++){
      const lo=rows[j-1],hi=rows[j]
      for(let i=0;i<sides;i++){
        const next=(i+1)%sides
        this.quad(lo[i],lo[next],hi[next],hi[i],colors[(j-1)%colors.length])
      }
    }
    const bottom=rows[0],top=rows.at(-1)!
    for(let i=2;i<top.length;i++){
      this.tri(bottom[0],bottom[i],bottom[i-1],colors[0])
      this.tri(top[0],top[i-1],top[i],colors.at(-1)!)
    }
  }
  bake(group:T.Group){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.vertices,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
}

export const black=0x111622,carbon=0x23303c,steel=0x8496a5,alloy=0xc5d1d2,rubber=0x171b23
export const teal=0x04546a,blue=0x168caa,orange=0xff5713,red=0xe92d10,white=0xfff7dd,gold=0xffae29

export function makeWheel(group:T.Group,rear:boolean){
  const b=new Batch()
  b.ring([0,0,0],.329,.033,rubber,48,9)
  b.ring([0,0,0],.303,.014,carbon,48)
  for(const s of [-1,1]){
    b.ring([s*.023,0,0],.318,.0029,steel,44,4)
    for(let i=0;i<16;i++){
      const a=tau*i/16+(s===1?.196:0)
      const h=a+(i%2?.55:-.55)
      b.tube([.037*s,.022*Math.cos(h),.022*Math.sin(h)],[.006*s,.298*Math.cos(a),.298*Math.sin(a)],.00225,0x45515c,.0017,3)
    }
    for(let j=0;j<3;j++){
      const a=j*tau/3
      for(let k=0;k<4;k++){
        const v=a+k*.056
        b.box([.032*s,.339*Math.cos(v),.339*Math.sin(v)],[.003,.012,.014],k<3?white:orange,[v,0,0])
      }
    }
  }
  for(let i=0;i<44;i++){
    const a=tau*i/44
    b.box([0,.36*Math.cos(a),.36*Math.sin(a)],[.058,.012,.017],0x242832,[a,(i%2?.15:-.15),0])
  }
  b.tube([-.053,0,0],[.053,0,0],.022,steel,.022,10)
  b.ring([-.044,0,0],.092,.008,alloy,28,4)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    b.tube([-.044,.017*Math.sin(a),.017*Math.cos(a)],[-.044,.088*Math.sin(a+.29),.088*Math.cos(a+.29)],.0075,steel,.005,4)
  }
  if(rear){
    for(let k=0;k<5;k++)b.tube([.029+.007*k,0,0],[.034+.007*k,0,0],.099-.014*k,k%2?steel:carbon,.099-.014*k,18)
  }
  b.bake(group)
}

export function makeFrame(group:T.Group,swingarm:T.Group){
  const b=new Batch()
  // Long-travel enduro frame, low top tube and dropper saddle.
  b.tube([0,.35,.14],[0,.707,-.44],.047,orange,.042,8)
  b.tube([0,.657,.185],[0,.81,-.4],.035,red,.029,8)
  b.tube([0,.35,.14],[0,.749,.206],.033,orange,.026,8)
  b.tube([0,.741,.205],[0,.86,.229],.019,carbon,.019,8)
  b.tube([0,.754,.208],[0,.785,.214],.026,black)
  b.box([0,.861,.21],[.088,.024,.16],steel)
  b.gem([0,.893,.238],[.095,.041,.155],black,[.055,0,0])
  b.gem([0,.89,.122],[.039,.032,.116],carbon,[.04,0,0])
  b.tube([0,.697,-.451],[0,.848,-.38],.044,red,.041,9)
  b.tube([0,.71,-.451],[0,.723,-.445],.046,white)
  b.tube([0,.815,-.398],[0,.84,-.385],.043,teal)
  b.tube([0,.373,.102],[0,.448,-.021],.048,black,.046,8)
  for(let i=0;i<3;i++){
    const p=.57+i*.064
    b.tube([0,.35+p*.357,.14-p*.58],[0,.35+(p+.035)*.357,.14-(p+.035)*.58],.046,i===0?teal:white,.046,8)
  }
  // Coil shock with piggyback reservoir and link plates.
  b.tube([0,.529,.11],[0,.676,-.15],.022,black)
  b.tube([0,.637,-.10],[0,.678,-.15],.029,steel)
  for(let i=0;i<8;i++){
    const a=i*.083+.06
    b.tube([0,.529+.147*a,.11-.26*a],[0,.529+.147*(a+.041),.11-.26*(a+.041)],.036,gold,.036,9)
  }
  for(const s of [-1,1]){
    b.tube([s*.035,.521,.106],[s*.038,.604,.235],.029,carbon,.022)
    b.tube([s*.034,.52,.11],[s*.041,.468,.184],.029,carbon,.017)
    b.tube([s*.037,.519,.106],[s*.052,.519,.106],.015,alloy)
  }
  b.tube([-.077,.34,.139],[.077,.34,.139],.035,steel)
  b.ring([.066,.34,.139],.08,.009,black,28)
  b.bake(group)
  const stay=new Batch()
  // Rear stays meet the wheel axle.
  for(const s of [-1,1]){
    stay.tube([s*.029,.352,.15],[s*.081,.379,.326],.023,teal,.019)
    stay.tube([s*.081,.379,.326],[s*.079,.376,.601],.019,teal,.012)
    stay.tube([s*.034,.59,.214],[s*.075,.536,.337],.017,red,.015)
    stay.tube([s*.075,.536,.337],[s*.079,.376,.601],.015,carbon,.012)
    stay.tube([s*.08,.376,.601],[s*.044,.376,.601],.019,black)
  }
  stay.tube([.066,.421,.139],[.063,.412,.6],.0055,steel)
  stay.tube([.066,.26,.139],[.065,.238,.545],.0055,carbon)
  stay.tube([.065,.238,.545],[.063,.37,.636],.0055,steel)
  stay.tube([.072,.368,.618],[.072,.24,.545],.012,carbon)
  stay.ring([.071,.248,.55],.018,.008,black,12)
  stay.gem([-.074,.423,.555],[.027,.047,.04],red)
  // A separate rear triangle rotates about the bottom bracket on landing.
  stay.bake(swingarm).position.copy(swingarm.position).negate()
}

// Fork and bars use front axle space; handle coordinates are shared with IK.
export const grip=(s:number):P=>[s*.356,.607,.221]
export function makeFork(group:T.Group){
  const b=new Batch()
  for(const s of [-1,1]){
    const x=.059*s
    b.tube([x,0,0],[x,.222,.105],.024,black,.026)
    b.tube([x,.08,.038],[x,.143,.068],.026,orange)
    b.tube([x,.105,.049],[x,.122,.058],.0268,white)
    b.tube([x,.218,.103],[x,.341,.161],.018,gold)
    b.tube([x,.338,.16],[x,.322,.151],.028,carbon)
    b.tube([x,.323,.151],[0,.34,.158],.022,black)
    b.tube([x,0,0],[0,0,0],.014,steel)
    b.tube([x,.21,.102],[x,.353,.058],.012,carbon)
    b.tube([x,.353,.058],[0,.376,.048],.013,carbon)
    b.tube([0,.567,.167],[s*.089,.567,.169],.017,carbon)
    b.tube([s*.089,.567,.169],[s*.18,.596,.194],.014,carbon)
    b.tube([s*.18,.596,.194],[s*.407,.61,.229],.012,black)
    b.tube([s*.29,.604,.211],[s*.41,.611,.23],.019,carbon)
    b.tube([s*.404,.611,.229],[s*.414,.611,.231],.021,orange)
    b.tube([s*.272,.6,.206],[s*.28,.602,.21],.027,alloy)
    b.tube([s*.274,.6,.21],[s*.306,.563,.175],.011,black)
    b.tube([s*.306,.563,.175],[s*.379,.552,.169],.0075,steel)
    const cable=new T.CatmullRomCurve3([
      new T.Vector3(s*.276,.591,.199),new T.Vector3(s*.18,.505,.074),
      new T.Vector3(s*.024,.395,.021),new T.Vector3(-s*.08,.326,.161),
      new T.Vector3(-s*.058,.22,.101)
    ])
    let from=cable.getPoint(0)
    for(let i=1;i<=14;i++){
      const point=cable.getPoint(i/14)
      b.tube(from.toArray(),point.toArray(),.0047,black,.0047,4)
      from=point
    }
  }
  b.tube([0,.34,.159],[0,.568,.268],.022,black)
  b.tube([0,.562,.266],[0,.568,.164],.026,carbon)
  b.tube([0,.563,.268],[0,.58,.277],.023,orange)
  b.gem([-.061,.055,.029],[.025,.041,.044],red)
  b.bake(group)
}
