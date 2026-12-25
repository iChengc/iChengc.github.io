import * as T from 'three'

export type PropKind = 'fir'|'snowFir'|'larch'|'rock'|'snowRock'|'chalet'|'barn'|'chapel'|'fence'|'bush'|'flowers'|'log'|'hay'
type Point = [number, number, number]
type Ink = number | T.Color
const tau = Math.PI * 2
const {cos, sin} = Math

function tint(color:Ink, strength:number) {
  return new T.Color(color).multiplyScalar(strength)
}

class Model {
  private points:number[] = []
  private colors:number[] = []
  private pigment = new T.Color()
  private seed:number
  constructor(public variant:number) {
    this.seed = Math.imul(variant+311, 0x9e3779b1)
  }
  between(lo:number,hi:number) {
    this.seed = (Math.imul(this.seed,1664525)+1013904223)>>>0
    return lo+(hi-lo)*this.seed/4294967296
  }
  pick<T>(palette:T[]) { return palette[Math.floor(this.between(0,palette.length))] }
  tri(a:Point,b:Point,c:Point,color:Ink) {
    this.points.push(...a,...b,...c)
    const {r,g,b:blue} = this.pigment.set(color)
    this.colors.push(r,g,blue,r,g,blue,r,g,blue)
  }
  quad(a:Point,b:Point,c:Point,d:Point,color:Ink) {
    this.tri(a,b,d,color)
    this.tri(b,c,d,color)
  }
  fan(center:Point,ring:Point[],color:Ink) {
    ring.forEach((v,i)=>this.tri(center,v,ring[(i+1)%ring.length],color))
  }
  band(lower:Point[],upper:Point[],color:Ink) {
    lower.forEach((v,i)=>{
      const j=(i+1)%lower.length
      this.quad(v,lower[j],upper[j],upper[i],color)
    })
  }
  solid() {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
}
function rim(x:number,y:number,z:number,r:number,d:number,sides=8,phase=0):Point[] {
  return Array.from({length:sides},(_,i)=>[x+r*sin(i*tau/sides+phase),y,z+d*cos(i*tau/sides+phase)])
}

function pine(m:Model,snow:boolean,larch:boolean) {
  const height = 7.81+m.variant*.12
  const width = [1.82,1.56,1.93,1.68][m.variant]*(larch?.79:1)
  const lean = m.between(-.28,.28)
  const color = larch
    ? [0xb95d21,0xcf7824,0xe49b21,0xf1b52b,0xffc32a,0xffd864]
    : snow
      ? [0x103448,0x124052,0x125161,0x19606a,0x257373,0x338678]
      : [0x0e403c,0x135547,0x176052,0x20735b,0x33875d,0x51a467]
  const cast = [0x7599c2,0x80abcf,0x93b5db,0xa5c9e6,0xb8d8f0,0xc1ddf9]
  const trunk = rim(0,-.36,0,.245,.245,6)
  const top = rim(.58*lean,4.8,0,.087,.087,6)
  m.band(trunk,top,0x6e4432)
  for(let j=0;j<4;j++) {
    const a = j*Math.PI*.5+.54
    const x=sin(a), z=cos(a)
    m.tri([.2*x,.51,.2*z],[.55*x,-.08,.55*z],[-.16*z+.16*x,.025,.16*x+.16*z],0x4a3630)
    m.tri([.2*x,.51,.2*z],[.16*z+.16*x,.025,-.16*x+.16*z],[.55*x,-.08,.55*z],0x70452f)
  }
  // Serrated skirts, each with its own pitch, keep the outline irregular even at a distance.
  for (let layer=0;layer<6;layer++) {
    const k=layer/5, count=layer<2?12:layer<5?10:8
    const y=1.02+layer*1.003 + (larch?.16:0)
    const x=lean*k, r=width*(1-k*.677)*(layer===0?.95:1)
    const phase=m.between(0,tau)
    const peak:Point=[lean*(k+.08), layer===5? height : y+2.59-k*.34,0]
    const low:Point[]=[], high:Point[]=[]
    for (let i=0;i<count;i++) {
      const angle=i*tau/count+phase
      const needle=(i&1)===0
      const reach=r*(needle?m.between(.91,1.12):m.between(.49,.75))
      const floor=y+(needle?m.between(-.3,.1):m.between(.18,.52))*(1-.43*k)
      const cap=needle?reach*.99:reach*.89
      const lip=snow?m.between(.12,.36):m.between(.13,.23)
      low.push([x+reach*sin(angle),floor,reach*cos(angle)])
      high.push([x+cap*sin(angle),floor+lip,cap*cos(angle)])
    }
    const shade=tint(color[layer],m.between(.85,1.03))
    const lit=snow? [0xf1faff,0xffffff,0xe7f2ff,0xd9eeff][m.variant] : tint(color[layer],1.17)
    const belly:Point=[x,y+.18,0]
    for(let i=0;i<count;i++) {
      const j=(i+1)%count
      m.tri(belly,low[j],low[i],tint(shade,.65))
      m.tri(low[i],low[j],high[i],shade)
      m.tri(high[i],low[j],high[j],snow && i%3!==1 ? cast[layer] : shade)
      m.tri(peak,high[i],high[j],tint(lit,m.between(.89,1.04)))
    }
  }
}

function boulder(m:Model,snow:boolean) {
  const n=7, angle=m.between(0,1)
  const rings:Point[][]=[[],[],[],[]]
  const colors=[0x516478,0x6e7b88,0x465666,0x708195]
  const stone=colors[m.variant]
  for(let i=0;i<n;i++){
    const a=angle+i*tau/n
    const x=sin(a)*m.between(.87,1.12), z=cos(a)*m.between(.74,1)
    const line=.61+m.between(-.16,.19)+.17*x
    rings[0].push([x*.93,-.33,z*.97])
    rings[1].push([x,line,z])
    const lip=m.between(.69,.93)
    rings[2].push([x*lip+.08,line+.34+m.between(-.12,.12),z*lip])
    rings[3].push([x*.51+.15,1.23+.21*x+m.between(-.07,.05),z*.56])
  }
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    const [base,mid,edge,crown]=rings
    m.quad(base[i],base[j],mid[j],mid[i],tint(stone,m.between(.52,.9)))
    m.tri(mid[i],mid[j],edge[i],tint(stone,m.between(.68,1.07)))
    m.tri(mid[j],edge[j],edge[i],snow&&i%3===0?0xb3d4f1:tint(stone,m.between(.81,1.12)))
    m.quad(edge[i],edge[j],crown[j],crown[i],snow?0xdcefff:tint(stone,1.19))
    m.tri([.23,1.5,.024],crown[i],crown[j],snow?0xf8fdff:tint(stone,1.44))
  }
}

// Oriented solids for timber construction. Local width follows the eaves.
function block(m:Model,x:number,y:number,z:number,w:number,h:number,d:number,c:Ink,roll=0) {
  const u=.5*w*cos(roll), v=.5*w*sin(roll), a=.5*h*sin(roll), b=.5*h*cos(roll)
  const ring=(depth:number):Point[]=>[
    [x-u+a,y-v-b,depth],[x+u+a,y+v-b,depth],[x+u-a,y+v+b,depth],[x-u-a,y-v+b,depth]
  ]
  const front=ring(z+d*.5), back=ring(z-d*.5)
  m.quad(front[0],front[1],front[2],front[3],c)
  m.quad(back[3],back[2],back[1],back[0],c)
  m.band(back,front,c)
}

function fence(m:Model) {
  const wood = [0x9a603e,0xab7447,0x8b573b,0xb58051][m.variant]
  for(const x of [-1.44,1.44]) {
    const h=m.between(1.17,1.29)
    block(m,x,(h-.24)*.5,0,.14,h+.24,.16,wood)
    const foot:Point[]=[[x-.07,h,.08],[x+.07,h,.08],[x+.07,h,-.08],[x-.07,h,-.08]]
    m.fan([x,h+.11,0],foot,0xdba075)
  }
  for(const y of [.39,.91]){
    block(m,0,y,.092,3,.167,.084,0xcd9260)
    for (const x of [-1.44,1.44]) block(m,x,y,.141,.037,.039,.015,0x49332b)
  }
}

function log(m:Model) {
  const n=10
  const ring=(x:number,r:number):Point[]=>Array.from({length:n},(_,i)=>[x,.214+sin(i*tau/n)*r,-cos(i*tau/n)*r])
  const knots=Array.from({length:n},()=>m.between(.196,.227))
  const cut=(x:number):Point[]=>ring(x,1).map(([,y,z],i)=>[x,.214+(y-.214)*knots[i],z*knots[i]])
  const a=cut(-1.1), b=cut(1.1)
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    m.quad(a[i],a[j],b[j],b[i],m.pick([0x552f20,0x7c4a31,0x9c613e,0x75432b]))
  }
  for(const side of [-1,1]){
    const x=1.1*side
    m.fan([x,.214,0],side>0?b:[...a].reverse(),0x5f3b28)
    for(const [offset,r,color] of [[.002,.18,0xf5c482],[.003,.131,0x9e6334],[.004,.111,0xe7a95c],[.005,.034,0xb37438]]){
      const px=x+side*offset
      const ends=ring(px,r)
      m.fan([px,.214,0],side>0?ends:ends.reverse(),color)
    }
    block(m,side*.76,.213,0,.09,.44,.42,0xee692b)
    block(m,side*.692,.213,0,.048,.44,.42,0xffefbc)
  }
  const k=m.between(-.52,.52)
  block(m,k,.401,0,.11,.14,.105,0x855537,.37)
}

function bale(m:Model) {
  const straw=m.pick([0xe9a431,0xf6bc51,0xe8b657,0xf5b949])
  block(m,0,.422,0,1.3,.838,.86,straw)
  for(let i=0;i<24;i++){
    const y=m.between(.029,.805), x=m.between(-.55,.55)
    const l=m.between(.032,.094), z=i%2?.433:-.433
    m.tri([x-l,y,z],[x+l,y+.038,z],[x+l*.54,y+.009,z],tint(straw,m.between(.37,.81)))
  }
  for(const x of [-.36,.36]) {
    block(m,x,.423,0,.061,.854,.872,0x8e512d)
    block(m,x-.014,.423,0,.017,.856,.874,0xe6d79c)
  }
}

function foliage(m:Model,center:Point,r:number,c:Ink) {
  const [x,y,z]=center, phase=m.between(0,1)
  const lower=rim(x,y-.2*r,z,r*.95,r*.7,6,phase)
  const upper=rim(x+.03*r,y+.37*r,z,r*.8,.68*r,6,phase+.42)
  m.band(lower,upper,c)
  m.fan([x,y+.88*r,z],upper,tint(c,1.28))
  m.fan([x,y-.73*r,z],lower.reverse(),tint(c,.8))
}

function bush(m:Model) {
  const leaf=m.pick([0x589339,0x729c29,0x3f844c,0x708434])
  foliage(m,[0,.407,0],.68,leaf)
  foliage(m,[-.47,.25,.14],.47,tint(leaf,.85))
  foliage(m,[.5,.23,.07],.44,tint(leaf,1.09))
  for(let i=0;i<11;i++) {
    const a=i*tau/11,r=m.between(.36,.67)
    const x=sin(a)*r,z=cos(a)*r,y=m.between(.33,.72)
    m.tri([x-.13,y-.31,z],[x+.13,y-.39,z],[x*1.11,y+.09,z*1.18],0xa2bf4b)
  }
}

function flowerPatch(m:Model) {
  const tint=m.pick([0xffdd49,0xff663f,0xf7efff,0xa5a1f2])
  for(let i=0;i<7;i++) {
    const x=m.between(-.39,.39),z=m.between(-.36,.36),h=m.between(.19,.49)
    m.tri([x-.014,0,z],[x+.014,0,z],[x+.048,h,z],0x469343)
    for(let j=0;j<3;j++){
      const a=j*tau/3
      m.tri([x-.05,0,z],[x+.03,0,z],[x+.14*sin(a),h*m.between(.34,.91),z+.14*cos(a)],m.pick([0x57873a,0x91bc47,0xabc64e]))
    }
    const petals=rim(x+.048,h,z,.088,.085,6)
    petals.forEach((point,j)=>point[1]+=(j%2?.019:.052)+sin(j)*.03)
    m.fan([x+.048,h-.016,z],petals,i%3?tint:0xffffdc)
    m.tri([x+.01,h+.024,z+.017],[x+.092,h+.024,z+.018],[x+.04,h+.024,z-.046],0xffb512)
  }
}

const timber=0x583629, beams=0x71402b, ivory=0xffedc8, glass=0x36586b, gold=0xffc952

/** Swiss gabled roof. Projecting rafters break up the eave silhouette. */
function roof(m:Model,wall:number,pitch:number,tile:number,plaster:number) {
  const peak=wall+4*pitch, half=4.62
  const angle=Math.atan(pitch)
  const length=half*Math.hypot(1,pitch)
  for(const side of [-1,1]){
    const z=3.5*side
    m.tri([-4*side,wall,z],[4*side,wall,z],[0,peak,z],plaster)
    const x=side*half*.5,y=peak-half*pitch*.5
    block(m,x,y,0,length,.18,8.28,tile,-side*angle)
    block(m,x,y-.16,0,length,.18,8.38,timber,-side*angle)
    block(m,side*(half-.08),peak-half*pitch-.13,0,.18,.21,8.48,0x754229)
    for(let j=1;j<=7;j++) {
      const u=j*half/8
      block(m,side*u,peak-u*pitch+.107,0,.041,.031,8.23,tint(tile,.71),-side*angle)
    }
    for (let j=0;j<7;j++) {
      block(m,side*4.17,wall-.43,-3.37+j*1.125,.71,.17,.19,beams,-side*angle)
    }
    for (const sign of [-1,1]){
      block(m,x,y-.112,sign*4.207,length+.12,.226,.092,0x854c31,-side*angle)
      block(m,x,y-.046,sign*4.259,length,.033,.031,0xe7ad71,-side*angle)
    }
  }
  block(m,0,peak+.04,0,.241,.19,8.59,tint(tile,.68))
}

function building(m:Model,kind:'chalet'|'barn'|'chapel'){
  const chapel=kind==='chapel', barn=kind==='barn'
  const v=m.variant
  const wall=barn?4.83:5.44
  const plaster=chapel?0xf9eed1:barn?[0xa23426,0x944036,0x934734,0xb64932][v]:[0xffefcf,0xf9e3b1,0xffebbd,0xfaf1dd][v]
  const siding=chapel?plaster:barn?plaster:[0xae5b33,0xb67842,0x925333,0x935434][v]
  const shutter=[0x22796a,0xb53126,0x48715a,0x2c6880][v]
  const tile=chapel?0x536878:barn?0xa73c26:[0xc44a27,0x853d2a,0xc56239,0xa74028][v]
  const pitch=chapel?.64:barn?.57:.5
  const top=wall+4*pitch
  block(m,0,-.37,0,8.09,1.42,7.07,0xa99880)
  if(chapel||barn)block(m,0,(wall+.29)/2,0,8,wall-.29,7,plaster)
  else {
    block(m,0,1.52,0,8,2.46,7,plaster)
    block(m,0,(wall+2.72)/2,0,8,wall-2.72,7,siding)
    block(m,0,2.715,0,8.19,.24,7.15,timber)
  }
  roof(m,wall,pitch,tile,siding)

  function pane(x:number,y:number,z:number,w:number,h:number,c:Ink,roll=0) {
    const a=w*.5*cos(roll),b=w*.5*sin(roll),d=h*.5*sin(roll),e=h*.5*cos(roll)
    m.quad([x-a+d,y-b-e,z],[x+a+d,y+b-e,z],[x+a-d,y+b+e,z],[x-a-d,y-b+e,z],c)
  }
  function sidePane(s:number,z:number,y:number,w:number,h:number,c:Ink,depth:number) {
    const x=s*(4+depth)
    m.quad([x,y-h*.5,z+w*.5*s],[x,y-h*.5,z-w*.5*s],[x,y+h*.5,z-w*.5*s],[x,y+h*.5,z+w*.5*s],c)
  }
  function window(x:number,y:number,shutters:boolean,planter=false){
    const paneTint=m.pick([0x335065,0x234458,0x3b5b69,0xffbd4f])
    pane(x,y,3.516,1.22,1.45,timber)
    pane(x,y,3.533,1.07,1.31,ivory)
    pane(x,y,3.542,.89,1.16,paneTint)
    pane(x,y+.36,3.553,.89,.44,tint(paneTint,1.52))
    pane(x,y,3.565,.056,1.23,ivory)
    pane(x,y+.11,3.566,.92,.064,ivory)
    block(m,x,y-.744,3.56,1.38,.1,.24,beams)
    if (shutters)for(const s of [-1,1]){
      const sx=x+s*.894
      pane(sx,y,3.521,.454,1.34,timber)
      pane(sx,y,3.535,.414,1.292,shutter)
      for (const dy of [-.47,0,.47])pane(sx,y+dy,3.553,.411,.066,tint(shutter,.61))
    }
    if (planter) {
      block(m,x,y-.74,3.774,1.16,.212,.28,0xb85b37)
      block(m,x,y-.61,3.792,1.24,.103,.32,0x4c7835)
      for(let i=0;i<8;i++){
        pane(x-.464+.131*i,y-.535+m.between(-.09,.056),3.965+i*.003,.128,.141,
          m.pick([0xf24826,0xffdc63,0xf53334,0xfff4d8]),.72)
      }
    }
  }
  function door(x:number,y:number,z:number,w:number,h:number,color:number) {
    pane(x,y+h*.5,z,w+.3,h+.18,timber)
    pane(x,y+h*.5,z+.014,w,h,color)
    for(let j=1;j<6;j++)pane(x-w*.5+j*w/6,y+h*.5,z+.023,.02,h,tint(color,.73))
    pane(x,y+h*.76,z+.036,w*.64,.51,timber)
    pane(x,y+h*.76,z+.045,w*.54,.41,glass)
    pane(x,y+h*.76,z+.059,.043,.41,ivory)
    block(m,x+w*.32,y+h*.42,z+.076,.074,.124,.129,gold)
    block(m,x,y-.07,z+.22,w+.46,.175,.54,0xae9d88)
    block(m,x,y-.216,z+.42,w+.66,.16,.75,0x978b7a)
  }
  for (const s of [-1,1]) {
    if(!chapel) {
      block(m,s*3.942,(wall+.31)/2,3.5,.167,wall-.31,.18,beams)
      block(m,s*3.942,(wall+.31)/2,-3.5,.167,wall-.31,.18,beams)
    }
    for(const z of [-2.04,0,2.04]){
      if(chapel) {
        sidePane(s,z,2.69,1.16,2.54,0xd8c5a2,.013)
        sidePane(s,z,2.75,.92,2.26,timber,.022)
        sidePane(s,z,2.73,.78,2.08,glass,.033)
        sidePane(s,z,2.73,.059,2.12,ivory,.044)
        sidePane(s,z,2.87,.78,.062,ivory,.044)
        sidePane(s,z,2.19,.78,.062,ivory,.044)
      } else {
        for(const y of barn?[3.43]:[1.53,4.02]){
          sidePane(s,z,y,1.16,1.24,timber,.013)
          sidePane(s,z,y,.92,1.06,glass,.025)
          sidePane(s,z,y,.073,1.13,ivory,.039)
          sidePane(s,z,y+.08,.96,.062,ivory,.039)
          for(const dir of [-1,1])sidePane(s,z+dir*.75,y,.27,1.14,barn?ivory:shutter,.025)
        }
      }
    }
  }
  if(chapel) {
    // Clock tower with an octagonal belfry and a brass weather vane.
    const z=2.69, tier=8.48
    block(m,0,tier*.5,z,2.58,tier,2.86,0xfff2cf)
    block(m,0,.24,z,2.79,.48,3.07,0xcab99e)
    block(m,0,5.28,z,2.78,.21,3.02,0xd6b68b)
    block(m,0,tier-.13,z,2.92,.24,3.16,0x8f7867)
    const nz=z+1.43
    door(0,.32,nz+.015,1.41,2.39,0x973629)
    for(const s of [-1,1]){
      block(m,s*.6,3.22,nz+.17,1.41,.15,.74,0x495b66,-s*.53)
      window(s*2.58,2.85,false)
      for (const h of [4.42,7.42]){
        pane(s*.47,h,nz+.024,.42,.98,timber)
        for(let i=0;i<5;i++)pane(s*.47,h+.33-i*.16,nz+.039,.43,.073,0x916847)
      }
    }
    for(const [r,d,c] of [[.84,.03,0x686053],[.73,.036,0xf8e7bd],[.66,.042,0x275164]]){
      const disk:Point[]=Array.from({length:20},(_,j)=>[r*cos(j*tau/20),6.18+r*sin(j*tau/20),nz+d])
      m.fan([0,6.18,nz+d],disk,c)
    }
    for(let j=0;j<12;j++)pane(.539*sin(j*tau/12),6.18+.539*cos(j*tau/12),nz+.053,.06,.11,gold,-j*tau/12)
    pane(.131,6.32,nz+.067,.063,.475,ivory,-.75)
    pane(-.127,6.19,nz+.067,.048,.34,gold,1.45)
    const footing=rim(0,8.48,z,2.18,2.18,8,Math.PI/8)
    const spire=rim(0,8.98,z,1.18,1.18,8,Math.PI/8)
    m.band(footing,spire,0x355367)
    m.fan([0,11.87,z],spire,0x3e6575)
    block(m,0,11.853,z,.08,.93,.08,0xebad4a)
    block(m,0,11.99,z,.65,.082,.082,0xfac657)
  } else if (barn) {
    for(let j=0;j<23;j++){
      const x=-3.8+j*.342
      pane(x,2.49,3.511,.03,4.25,tint(plaster,.67))
    }
    pane(0,1.8,3.531,4.14,3.64,timber)
    for(const s of [-1,1]){
      const x=s*.975
      pane(x,1.771,3.548,1.88,3.44,tint(plaster,.76))
      pane(x,1.747,3.561,.115,3.71,ivory,.501)
      pane(x,1.747,3.563,.115,3.71,ivory,-.501)
      for(const p of [-.91,.91])pane(x+p,1.775,3.57,.14,3.42,ivory)
      for(const y of [.165,3.393])pane(x,y,3.578,1.92,.145,ivory)
      window(s*2.91,2.5,false)
      pane(s*.89,5.3,3.552,.14,2.35,ivory,-s*.934)
    }
    pane(0,4.23,3.586,7.84,.152,ivory)
    block(m,0,3.83,3.71,4.85,.18,.6,timber)
  } else {
    for(let j=0;j<16;j++){
      const y=2.945+j*.248
      const width=Math.min(7.86,(top-y)*2/pitch)
      pane(0,y,3.508,width,.026,tint(siding,.53))
    }
    door(0,.26,3.523,1.16,2.06,shutter)
    for(const x of [-2.47,2.47]){
      window(x,1.633,true,true)
      window(x,4.096,true)
    }
    window(0,4.096,true)
    pane(0,5.96,3.523,1.22,.98,timber)
    pane(0,5.96,3.534,1.05,.86,glass)
    pane(0,5.96,3.545,.063,.87,ivory)
    pane(0,5.98,3.547,1.08,.061,ivory)
    // Balcony with pierced planks and flower boxes.
    block(m,0,2.758,4.079,7.51,.17,1.33,0x67402b)
    block(m,0,3.602,4.69,7.68,.117,.16,0xe4a36b)
    for(let j=0;j<26;j++){
      const x=-3.614+j*.29
      block(m,x,3.185,4.69,.151,.78,.077,0x875235)
      if(j%3===0)pane(x,3.22,4.74,.089,.105,ivory,.785)
    }
    for(const s of [-1,1]){
      block(m,s*3.621,3.604,4.121,.131,.117,1.22,0xcb8250)
      block(m,s*3.621,1.372,4.377,.18,2.745,.18,beams)
      block(m,s*3.254,2.35,4.377,.94,.118,.13,beams,-s*.735)
      block(m,s*1.832,3.293,4.839,1.76,.29,.29,0xb66232)
      block(m,s*1.832,3.463,4.913,1.82,.149,.278,0x4c7835)
      for(let i=0;i<13;i++) {
        const x=s*1.832-.792+.131*i
        pane(x,3.56+m.between(-.116,.052),5.062+i*.004,.142,.173,m.pick([0xdf312e,0xffb92b,0xf8eed9]),.64)
      }
    }
    block(m,2.17,top-.69,-.88,.68,2.94,.72,0xe9cea3)
    block(m,2.17,top+.755,-.88,.89,.195,.94,0x75584b)
  }
}

export function prop(kind:PropKind,variation:number):T.BufferGeometry {
  const m=new Model(variation&3)
  switch(kind){
    case 'fir': case 'snowFir': case 'larch': pine(m,kind==='snowFir',kind==='larch');break
    case 'rock': case 'snowRock': boulder(m,kind==='snowRock');break
    case 'bush': bush(m);break
    case 'flowers': flowerPatch(m);break
    case 'fence': fence(m);break
    case 'log': log(m);break
    case 'hay': bale(m);break
    case 'chalet': case 'barn': case 'chapel': building(m,kind);break
    default: throw Error('Unknown prop '+kind)
  }
  return m.solid()
}
