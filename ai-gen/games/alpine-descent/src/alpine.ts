import * as T from 'three'

const {sin, cos, PI, max, min} = Math
const deg = PI/180
const sat = (x:number)=>min(1,max(0,x))
const smooth = T.MathUtils.smoothstep
const fog = new T.Color(0xb7d7ef)
const highSun = new T.Vector3(-.92,.56,.35).normalize()
type Profile = [number,number,number][]

function dice(seed:number){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// A seamless noise field for the wisps of cirrus above the ridgelines.
function airMap(){
  const size=256, rand=dice(4507)
  const field=new Float32Array(size*size)
  for(let n=4;n<=size;n*=2){
    const values=Float32Array.from({length:n*n},()=>rand()-.5)
    const wt=.64*Math.pow(4/n,.55)
    for(let j=0;j<size;j++){
      const y=j*n/size, iy=Math.floor(y), v=smooth(y-iy,0,1)
      const a=iy*n, b=((iy+1)%n)*n
      for(let i=0;i<size;i++){
        const x=i*n/size, ix=Math.floor(x), u=smooth(x-ix,0,1), k=(ix+1)%n
        const c=values[a+ix]*(1-u)+values[a+k]*u
        const d=values[b+ix]*(1-u)+values[b+k]*u
        field[j*size+i]+=wt*(c+(d-c)*v)
      }
    }
  }
  const tex=new T.DataTexture(Uint8Array.from(field,v=>255*sat(v+.5)),size,size,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
function firmament(clock:{value:number}){
  const mat=new T.ShaderMaterial({
    uniforms:{wind:clock,cloud:{value:airMap()}},
    depthWrite:false,side:T.BackSide,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float wind;
      uniform sampler2D cloud;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec3 sun=normalize(vec3(-.70,.40,-1.));
        float r=length(d-sun);
        float h=max(.0,d.y);
        vec3 sky=mix(vec3(.68,.84,1.),vec3(.094,.445,.852),smoothstep(-.04,.31,h));
        sky=mix(sky,vec3(.012,.102,.373),smoothstep(.19,.85,h));
        vec2 q=d.xz/(h+.07);
        vec2 u=q*vec2(.067,.198)+vec2(wind*.0012,0.);
        float n=texture2D(cloud,u).r;
        n+=.25*(texture2D(cloud,u*vec2(2.9,2.5)+n*.12).r-.5);
        float cirrus=smoothstep(.56,.91,n)*smoothstep(.025,.14,h);
        float streak=texture2D(cloud,q*vec2(.098,.337)-wind*.00043).r;
        vec3 white=mix(vec3(.85,.944,1.),vec3(1.,.96,.84),exp(-r*3.));
        sky=mix(sky,white,.74*cirrus+.28*smoothstep(.63,.9,streak));
        sky+=vec3(1.,.806,.48)*(.048/(r+.043)+.79*exp(-r*12.));
        sky=mix(sky,vec3(1.7,1.42,1.14),1.-smoothstep(.043,.046,r));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  })
  const dome=new T.Mesh(new T.SphereGeometry(1570,32,18),mat)
  dome.renderOrder=40
  return dome
}

// Each tuple describes the azimuth, elevation and protrusion of a crest.
// The large split peak just east of due north frames the start straight.
const skyline:Profile=[
  [-180,13,.97],[-157,8,1],[-142,16,.99],[-127,9,1],[-118,12,.95],
  [-101,11,1.02],[-92,17,.98],[-83,10,1.03],[-74,13,.98],[-66,9,1],
  [-56,16,.97],[-52,12,1],[-47,13,.96],[-39,8,1],[-35,10,.97],
  [-29,13,1],[-26,12,1.01],[-22,15,.98],[-17,10.3,1.02],[-13,9,.97],
  [-10,10,1],[-7,8.6,.99],[-4,11,1.04],[.5,13.5,.99],[2,13.15,1.01],
  [5,15.6,.985],[8.8,19.45,.97],[10,18.8,.98],[13,13.8,1.03],[15,12.85,.96],
  [17,13.4,1],[20,9.4,1.02],[22,8.1,1.03],[25,9.4,.99],[28,8.6,1.01],
  [32,12,1],[34,11,.97],[36.2,14.6,.986],[40,17.4,1.02],[43,14.9,.97],
  [45,15.5,.99],[50,10,1],[58,8,1],[65,14,1.05],[69,11,.95],[74,15,1.03],
  [80,12,1.02],[88,10,.99],[96,14.8,1],[108,7.4,1],[126,12,.99],
  [144,17,1.03],[156,10,1],[168,16,.94]
]

const palettes=[
  {light:0xf3fbff,shadow:0x89acce,rock:0x5e7897,cliff:0xadc3d1,forest:0x648aa0,haze:.48},
  {light:0xfffcf2,shadow:0x6795c9,rock:0x243e62,cliff:0x8294a0,forest:0x315775,haze:.079},
  {light:0xe8f6ff,shadow:0x94b7cf,rock:0x234766,cliff:0x65a0a4,forest:0x174162,haze:.27},
  {light:0xcbebff,shadow:0x82a6c2,rock:0x1a4d6c,cliff:0x4d868b,forest:0x184466,haze:.14},
  {light:0xbadaef,shadow:0x7da7ba,rock:0x234769,cliff:0x467976,forest:0x0c3a56,haze:.062}
].map(p=>({...p, light:new T.Color(p.light),shadow:new T.Color(p.shadow),
  rock:new T.Color(p.rock),cliff:new T.Color(p.cliff),forest:new T.Color(p.forest)}))

function mountains(layer:number){
  const rand=dice(2453+layer)
  const positions:number[]=[], colors:number[]=[]
  const color=new T.Color(),u=new T.Vector3(),v=new T.Vector3(),normal=new T.Vector3()
  const {light,shadow,rock,cliff,forest,haze}=palettes[layer]
  const radius=[1110,728,438,337,252][layer]
  const tree=layer>=2
  const distant=layer===0
  const list:Profile=layer===1?skyline:[]
  if(distant){
    for(let th=-180;th<179;th+=1.5+rand()*4.5){
      const altitude=10+rand()*5+sin(th*.32)*1.85
      list.push([th,altitude,.97+rand()*.07])
    }
  } else if(tree) {
    for(let th=-180;th<179;th+=4.6+rand()*6){
      const altitude=layer===2
        ? .13+3.6*sin(th*.089-1.49)+1.8*sin(th*.167)
        : layer===3
        ? -6.2+4.1*cos(th*.074+.43)+1.4*sin(th*.176)
        : -13+5.1*sin(th*.077-1.7)+1.8*sin(th*.127)
      list.push([th,altitude+rand()*2.12,.988+rand()*.024])
    }
  }
  function point(angle:number,r:number,h:number){
    return new T.Vector3(sin(angle*deg)*r,h,-cos(angle*deg)*r)
  }

  function push(a:T.Vector3,b:T.Vector3,c:T.Vector3,tint:T.Color){
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    const {r,g,b:blue}=tint
    colors.push(r,g,blue,r,g,blue,r,g,blue)
  }

  // Height fog is interpolated at every vertex. By making the windward
  // crests darker and letting hollows pick up the colour of the sky, each
  // spur reads in silhouette against the previous valley.
  const mist=new T.Color(0xc4e3f6)
  const tint=new T.Color()
  function veil(a:T.Vector3,b:T.Vector3,c:T.Vector3){
    const r=layer===2?.035:layer===3?-.068:-.20
    for(const p of [a,b,c]){
      const angle=p.y/Math.hypot(p.x,p.z)
      const band=.019*sin(.034*p.x+.028*p.z)
      const strength=1-smooth(angle+band,r-(layer===4?.46:.217),r)
      tint.copy(color).lerp(mist,haze+strength*(1-haze)*.84)
      positions.push(p.x,p.y,p.z)
      colors.push(tint.r,tint.g,tint.b)
    }
  }

  // Deterministic edge displacement keeps shared edges welded without an
  // expensive index map. Long sloping edges fan out into lateral spurs.
  function midpoint(a:T.Vector3,b:T.Vector3){
    const p=new T.Vector3().addVectors(a,b).multiplyScalar(.5)
    const length=min(85,a.distanceTo(b))
    const noise=sin(p.x*355.1+p.y*146.7+p.z*537.2)*214.57
    const t=(noise-Math.floor(noise)-.5)
    const r=Math.hypot(p.x,p.z)
    const q=1+(length/r)*t*(tree?.18:.38)
    p.x*=q;p.z*=q
    p.y+=length*(tree?.13:.25)*t
    return p
  }
  function face(a:T.Vector3,b:T.Vector3,c:T.Vector3,depth:number){
    if(depth>0){
      const d=midpoint(a,b),e=midpoint(b,c),f=midpoint(c,a)
      face(a,d,f,depth-1)
      face(d,b,e,depth-1)
      face(f,e,c,depth-1)
      face(f,d,e,depth-1)
      return
    }
    normal.crossVectors(u.subVectors(b,a),v.subVectors(c,a)).normalize()
    if(normal.x*a.x+normal.z*a.z>0)normal.negate()
    const h=(a.y+b.y+c.y)/(radius*3)
    const dye=(rand()-.5)*.12
    const sun=normal.dot(highSun)
    const brightness=smooth(sun+dye,-.08,.68)
    if(tree){
      const wash=sat(.07+brightness*.69+dye*2)
      color.copy(forest).lerp(cliff,wash)
      const cap=smooth(h,-.14,.12)*smooth(normal.y+dye,.41,.91)
      color.lerp(brightness>.62?light:shadow,.87*cap)
      color.multiplyScalar(1+dye)
      veil(a,b,c)
      return
    }else{
      const chance=smooth(h,.015,.29)
      const mantle=sat((normal.y-.68+chance*.71+dye)*5)
      const snow=uColor.copy(shadow).lerp(light,brightness)
      color.copy(rock).lerp(cliff,brightness).lerp(snow,mantle)
      if(!distant)color.lerp(forest,.33*(1-smooth(h,-.025,.08)))
    }
    color.multiplyScalar(1+dye)
    const air=.67*(1-smooth(h,-.10,.165))
    color.lerp(fog,min(1,haze+air*(1-haze)))
    push(a,b,c,color)
  }
  const uColor=new T.Color()
  function divide(a:T.Vector3,b:T.Vector3,n:number):T.Vector3[]{
    if(!n)return [a]
    const m=midpoint(a,b)
    return [...divide(a,m,n-1),...divide(m,b,n-1)]
  }
  function pines(a:T.Vector3,b:T.Vector3,depth:number){
    const nodes=divide(a,b,depth)
    nodes.push(b)
    for(let j=0;j<nodes.length-1;j++){
      const left=nodes[j],right=nodes[j+1], len=left.distanceTo(right)
      const count=Math.floor(len/(layer===2?2.55:2.05))
      for(let i=0;i<count;i++){
        const low=new T.Vector3().lerpVectors(left,right,(i+rand())/count)
        const sz=rand()*4.4+2.1
        const side=new T.Vector3(-low.z,0,low.x).normalize().multiplyScalar(sz*.245)
        low.y-=.8
        const top=low.clone()
        top.y+=sz
        color.copy(forest).lerp(cliff,rand()*.47)
        veil(low.clone().add(side),top,low.clone().sub(side))
      }
    }
  }
  const rows=list.map(([angle,alt,offset],i)=>{
    const r=radius*offset
    const h=r*Math.tan(alt*deg)
    const crest=point(angle,r,h)
    const nose=i%2===0?1:-1
    const inset=(tree?18:distant?55:72)+nose*(tree?9:38)
    const lean=sin(angle*.08)*1.9
    const shoulder=tree ? point(angle+lean,r-inset*.67,h-radius*.065) : point(angle+lean,r-inset,h*.71-radius*.031)
    const ridge=tree ? point(angle+lean*1.65,r-inset*1.45,h-radius*(layer===4?.34:.17)) : point(angle+lean*1.65,r-inset*1.7-51,h*.32-radius*.071)
    const bottom=point(angle+lean*1.65,tree?radius*.83:radius*.81,-radius*.87)
    return [crest,shoulder,ridge,bottom]
  })
  for(let i=0;i<rows.length;i++){
    const l=rows[i],r=rows[(i+1)%rows.length]
    const level=distant||tree ? 2 : 3
    if(tree){
      pines(l[0],r[0],level)
      if(layer>2 || i%3===1)pines(l[1],r[1],level)
    }
    for(let j=0;j<2;j++){
      face(l[j],r[j],l[j+1],level)
      face(l[j+1],r[j],r[j+1],level)
    }
    // Match the final ridge subdivision before dropping into valley haze.
    // The valley needs only one primitive per top-edge segment.
    const edge=divide(l[2],r[2],level)
    edge.push(r[2])
    for(let j=0;j<edge.length-1;j++)face(edge[j],edge[j+1],l[3],0)
    face(l[3],r[2],r[3],0)
  }
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false})
  const mesh=new T.Mesh(geom,mat)
  mesh.renderOrder=32-layer
  return mesh
}

export class Alpine {
  private group=new T.Group()
  private clock={value:0}
  private ranges=[0,1,2,3,4].map(mountains)
  constructor(scene:T.Scene){
    this.group.add(firmament(this.clock),...this.ranges)
    scene.add(this.group)
  }
  update(camera:T.PerspectiveCamera,time:number,distance:number){
    this.group.position.copy(camera.position)
    this.clock.value=time
    const descent=distance/9600
    for(let i=0;i<this.ranges.length;i++){
      const range=this.ranges[i]
      range.rotation.y=descent*(.21+.22*i)+.022*i*sin(distance*.00143)
      range.position.y=descent*[36,18,19,24,29][i]+sin(distance*.002)*i*1.5
    }
  }
}
