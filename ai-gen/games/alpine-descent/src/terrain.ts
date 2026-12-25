import * as T from 'three'
import {clamp,config as C,lerp,random,region,smooth} from './config'
import {angle,ground,point,snow,width,verge} from './track'
import {prop,type PropKind} from './props'
const {sin,cos,abs}=Math
const color=(hex:number)=>new T.Color(hex)
const assets=new Map<string,T.BufferGeometry>()
const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
const noiseMap=()=>{
  const size=256, pixels=new Uint8Array(size*size*4),rand=random(89)
  for(let i=0;i<size*size;i++){
    const r=rand(),v=~~(246-rand()*27-(r>.994?85:0))
    pixels.set([v,v,v,255],i*4)
  }
  const map=new T.DataTexture(pixels,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipMapLinearFilter
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true
  return map
}
const soil=new T.MeshLambertMaterial({map:noiseMap(),vertexColors:true,side:T.DoubleSide})
const cube=new T.BoxGeometry(1,1,1).toNonIndexed()
const q=new T.Quaternion(),unit=new T.Vector3(1,1,1)
export class Batch {
  private poses=new Map<T.BufferGeometry,{transform:T.Matrix4,tint:T.Color}[]>()
  put(source:PropKind|T.BufferGeometry,pos:T.Vector3,yaw=0,scale=unit,variant=0,tint=0xffffff,tilt=0,roll=0){
    let geom:T.BufferGeometry
    if(typeof source==='string'){
      const key=source+variant
      if(!assets.has(key))assets.set(key,prop(source,variant))
      geom=assets.get(key)!
    }else geom=source
    if(!this.poses.has(geom))this.poses.set(geom,[])
    q.setFromEuler(new T.Euler(tilt,yaw,roll,'YXZ'))
    this.poses.get(geom)!.push({transform:new T.Matrix4().compose(pos,q,scale),tint:color(tint)})
  }
  box(pos:T.Vector3,w:number,h:number,d:number,yaw:number,tint:number,tilt=0,roll=0){
    this.put(cube,pos,yaw,new T.Vector3(w,h,d),0,tint,tilt,roll)
  }
  beam(a:T.Vector3,b:T.Vector3,w:number,h:number,hex:number){
    const axis=b.clone().sub(a)
    this.box(a.clone().lerp(b,.5),w,h,axis.length()+.02,Math.atan2(axis.x,axis.z),hex,-Math.atan2(axis.y,Math.hypot(axis.x,axis.z)))
  }
  build(group:T.Group){
    for(const [geo,poses] of this.poses){
      const obj=new T.InstancedMesh(geo,geo.hasAttribute('color')?mat:plain,poses.length)
      for(let i=0;i<poses.length;i++){
        obj.setMatrixAt(i,poses[i].transform);obj.setColorAt(i,poses[i].tint)
      }
      obj.castShadow=obj.receiveShadow=true
      obj.computeBoundingSphere()
      group.add(obj)
    }
  }
}
const plain=new T.MeshLambertMaterial({side:T.DoubleSide})
const fading=plain.clone()
fading.transparent=true
class Surface {
  private xyz:number[]=[]
  private rgb:number[]=[]
  private uv:number[]=[]
  tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,ink:T.Color){
    for(const p of [a,b,c]){
      this.xyz.push(p.x,p.y,p.z)
      this.rgb.push(ink.r,ink.g,ink.b)
      this.uv.push(p.x*.18,p.z*.18)
    }
  }
  quad(a:T.Vector3,b:T.Vector3,c:T.Vector3,d:T.Vector3,ink:T.Color,variation=1){
    this.tri(a,b,c,ink);this.tri(c,d,a,ink.clone().multiplyScalar(variation))
  }
  mesh(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    geo.computeVertexNormals()
    const obj=new T.Mesh(geo,soil)
    obj.receiveShadow=true
    return obj
  }
}
const gravel=color(0xd39f70), powder=color(0xf0f8ff), lawn=color(0x8bb14e)
function pavement(i:number){
  const rand=random(i*3131),g=new Surface()
  const strip=(s:number,e:number,u:number,v:number,h:number,c:T.Color)=>{
    g.quad(point(s,u,h),point(s,v,h),point(e,v,h),point(e,u,h),c)
  }
  const from=i*C.chunk
  for(let j=0;j<C.chunk;j+=1.5){
    const s=from+j,e=s+1.5,w=width(s),m=width(e)
    const ice=snow(s),road=s>=C.regions[2].s-7&&s<C.regions[3].s-7,village=s>=C.regions[3].s-7
    const tint=road?color(0x545e6a):village?color(0xc9b592):gravel.clone().lerp(powder,ice)
    const vergeColor=lawn.clone().lerp(powder,ice)
    const edge=(a:number,side:number,k:number)=>ground(a,side*(width(a)+k))
    for(const side of [-1,1]){
      const dist=[0,.3,1,2.2,4.3,6.4,8,11,16,24,32,38,65,108,168]
      for(let f=0;f<dist.length-1;f++){
        const k=dist[f],l=dist[f+1]
        const fade=.86+rand()*.16
        const c=vergeColor.clone()
        if(f<2)c.lerp(tint,f?.34:.7)
        if(f>=4 && !village && (verge(s,(k+w)*side)>k*.45))c.lerp(color(0x647180),clamp(.6-ice*.37,.1,.8))
        if(f>=6)c.lerp(color(village?0x78a054:0x327568),.45*(1-ice))
        g.quad(edge(s,side,k),edge(e,side,k),edge(e,side,l),edge(s,side,l),c.multiplyScalar(fade),.94+rand()*.12)
      }
      const shimmer=(r:number)=>.085*sin(r*.36)+.045*sin(r*.88)
      const spans=(r:number,h:number)=>[0,h*.28+shimmer(r),h*.48+shimmer(r),h-.27,h]
      const a=spans(s,w),b=spans(e,m)
      for(let k=0;k<4;k++){
        const c=tint.clone()
        if(!road&&!village)c.multiplyScalar(k===1?.84:k===3?.9:1)
        if(!road)c.multiplyScalar(.95+.08*rand())
        g.quad(point(s,side*a[k]),point(e,side*b[k]),point(e,side*b[k+1]),point(s,side*a[k+1]),c,road?1:.97+rand()*.05)
      }
      if(road)strip(s,e,side*4.09,side*4.21,.025,color(0xfff6dd))
      if(village){
        const p=w*side
        strip(s,s+1.445,p,p-side*.32,.021,color(rand()<.5?0xaaa294:0x9c9587))
      }
    }
    if(road&&Math.floor(s/4.5)%2===0)strip(s,e,-.066,.066,.028,color(0xffcf59))
    if(village){
      for(let row=0;row<3;row++){
        const z=s+.5*row
        let u=-w+.38
        while(u<w-.7){
          const next=Math.min(w-.38,u+.48+rand()*.55)
          const c=color(rand()>.5?0xd8c3a3:0xc2af96).multiplyScalar(.93+rand()*.13)
          strip(z+.016,z+.477,u,next-.024,.013,c)
          u=next
        }
      }
    }else if(!road){
      for(let n=0;n<28;n++){
        const d=s+rand()*1.45,u=(rand()-.5)*w*2.1
        const l=.025+rand()**3*.19
        const c=tint.clone().multiplyScalar(rand()<.5?.67:1.13)
        g.tri(point(d,u,.014),point(d+l,u+l*.24,.015),point(d+l*.18,u+l*.81,.015),c)
      }
    }
    if(ice<.8&&s<4800){
      for(let n=0;n<23;n++){
        const u=(rand()<.5?-1:1)*(w+.63+rand()*3)
        const a=ground(s+1.45*rand(),u,-.06),h=.18+rand()*.35
        g.tri(a,a.clone().add(new T.Vector3(.11,.03,.1)),a.clone().add(new T.Vector3(.15,h,0)),color(n%2?0xc5d859:0x649347))
      }
    }
  }
  return g.mesh()
}

export function trees(i:number,b:Batch){
  const start=i*C.chunk,rand=random(37531+i*37)
  for(let k=0;k<108;k++){
    const s=start+rand()*C.chunk,zone=region(s),side=rand()<.5?-1:1
    const d=rand()**1.45*48+2.3
    if(zone===3&&d<16||zone===2&&d<3.4)continue
    if(d<39 && (s>7720&&s<7940&&side===1 || s>8750&&s<8940&&side===-1))continue
    if(s<30&&d<5.5||s<110&&side===1&&d<19&&k%4!==0)continue
    if(s<75&&side===-1&&d<9&&k%2===0)continue
    if(zone===2&&side<0&&k%3===0)continue
    if(zone===3&&k%3!==0)continue
    const ice=snow(s)>rand()
    const size=.54+rand()*.91
    const scale=new T.Vector3(size,size*(.8+rand()*.5),size)
    const pos=ground(s,(width(s)+d)*side,-.44)
    const v=k%2
    b.put(ice?'snowFir':rand()<(zone===1?.16:.29)?'larch':'fir',pos,rand()*6.28,scale,v)
  }
  for(let k=0;k<64;k++){
    const s=start+rand()*C.chunk,side=rand()<.5?1:-1,zone=region(s)
    const d=rand()**1.7*10+.52
    if(zone===3||zone===2&&d<2.7)continue
    const at=ground(s,side*(width(s)+d),-.17)
    const size=Math.min(d*.65,.34+rand()**2*2.8)
    if(s<8&&d<2.3)continue
    if(zone>0&&rand()<.56)b.put('bush',at,rand()*6,new T.Vector3(size*.64,size*.71,size*.75),k%2)
    else b.put(rand()<snow(s)?'snowRock':'rock',at,rand()*6,new T.Vector3(size,size*1.22,size),k%2)
  }
}
export class Terrain {
  private tiles=new Map<number,T.Group>()
  constructor(private scene:T.Scene,private dress?:(i:number,b:Batch,g:T.Group)=>void){}
  update(s:number){
    const lo=Math.floor((s-C.renderBehind)/C.chunk),hi=Math.floor((s+C.renderAhead)/C.chunk)
    for(const [id,tile] of this.tiles)if(id<lo||id>hi){
      this.scene.remove(tile)
      tile.traverse(node=>{
        if(node instanceof T.InstancedMesh)node.dispose()
        else if(node instanceof T.Mesh && node.userData.tile)node.geometry.dispose()
      })
      this.tiles.delete(id)
    }
    for(let i=lo;i<=hi;i++)if(!this.tiles.has(i)){
      const group=new T.Group(),b=new Batch()
      const groundMesh=pavement(i)
      groundMesh.userData.tile=true
      group.add(groundMesh)
      trees(i,b)
      this.dress?.(i,b,group)
      b.build(group)
      this.scene.add(group)
      this.tiles.set(i,group)
    }
    // Gate spacing is much greater than the chase distance, so at most one
    // gate needs the transparent material at a time.
    for(const tile of this.tiles.values())for(const group of tile.children){
      if(group.userData.gate===undefined)continue
      const past=s-group.userData.gate
      group.visible=past<1.6
      if(!group.visible)continue
      if(past>0)fading.opacity=(1-past/1.6)**2
      for(const mesh of group.children)if(mesh instanceof T.InstancedMesh)mesh.material=past>0?fading:plain
    }
  }
}
