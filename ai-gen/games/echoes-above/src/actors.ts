import * as T from 'three'

type Point = [number, number, number]
const TWO_PI = Math.PI * 2
const matte = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const luminous = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const unitRock = new T.DodecahedronGeometry(1)

// Bake all rigid shapes on a bone into one vertex-coloured buffer.
class Carving {
  private xyz: number[] = []
  private rgb: number[] = []
  private color = new T.Color()

  triangle(a: Point, b: Point, c: Point, colour: number) {
    this.xyz.push(...a, ...b, ...c)
    const { r, g, b: blue } = this.color.setHex(colour)
    this.rgb.push(r, g, blue, r, g, blue, r, g, blue)
  }

  private add(geom: T.BufferGeometry, dims: Point, at: Point, colour: number, rotate: Point) {
    const v = new T.Vector3()
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotate))
    m.scale(new T.Vector3(...dims)).setPosition(...at)
    const p = geom.getAttribute('position')
    const { r, g, b } = this.color.setHex(colour)
    const idx = geom.index
    for (let i = 0, n = idx ? idx.count : p.count; i < n; ++i) {
      v.fromBufferAttribute(p, idx ? idx.getX(i) : i).applyMatrix4(m)
      this.xyz.push(v.x, v.y, v.z)
      this.rgb.push(r, g, b)
    }
  }

  gem(at: Point, radius: Point, c: number, rotate: Point = [0,0,0]) {
    this.add(unitRock, radius, at, c, rotate)
  }

  box(at: Point, dims: Point, c: number, rotate: Point = [0,0,0]) {
    this.add(new T.BoxGeometry(), dims, at, c, rotate)
  }

  tube(at: Point, top: number, bottom: number, height: number, c: number, n = 8, rotate: Point = [0,0,0]) {
    this.add(new T.CylinderGeometry(top, bottom, height, n), [1,1,1], at, c, rotate)
  }

  // Cross-sections from bottom to top. Each can be independently offset.
  shell(bands: [y: number, radiusX: number, radiusZ: number, z?: number, x?: number][], colours: number[], count = 10) {
    const rings = bands.map(([y,rx,rz,z=0,x=0]) => Array.from({length: count}, (_,i): Point => {
      const a = (i + .5) * TWO_PI / count
      return [x + rx * Math.sin(a), y, z + rz * Math.cos(a)]
    }))
    for (let r=1; r<bands.length; r++) {
      const lo = rings[r-1], hi = rings[r], color = colours[(r-1)%colours.length]
      for(let i=0; i<count; i++) {
        const j=(i+1)%count
        this.triangle(lo[i],lo[j],hi[i],color)
        this.triangle(lo[j],hi[j],hi[i],color)
      }
    }
    for(let i=2; i<count; i++) {
      const top = rings[rings.length-1]
      this.triangle(rings[0][0],rings[0][i],rings[0][i-1],colours[0])
      this.triangle(top[0],top[i-1],top[i],colours[(bands.length-2)%colours.length])
    }
  }

  bake(parent: T.Group, mat: T.Material = matte) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz,3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb,3))
    g.computeVertexNormals()
    const mesh = new T.Mesh(g,mat)
    mesh.castShadow = mat === matte
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}

function joint(parent: T.Group, x:number, y:number, z:number) {
  const node = new T.Group()
  node.position.set(x,y,z)
  parent.add(node)
  return node
}

const gold = 0xffc65a, bronze = 0x965633, blue = 0x194659, dark = 0x152139
const cream = 0xffefd0, red = 0xe93118, wine = 0x931630, turquoise = 0x74ffed

// Designed in cloth space, so the embroidery bends with the fabric.
function embroidery() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createLinearGradient(0,0,0,256)
  gradient.addColorStop(0,'#991935')
  gradient.addColorStop(.33,'#f73b1c')
  gradient.addColorStop(.79,'#db1f22')
  gradient.addColorStop(1,'#a70e29')
  ctx.fillStyle = gradient
  ctx.fillRect(0,0,256,256)
  ctx.strokeStyle = '#ffd769'
  ctx.fillStyle = '#ffcf5b'
  ctx.lineWidth = 4
  const motif = (pts: number[], solid = true) => {
    ctx.beginPath()
    for (let i=0;i<pts.length;i+=2) ctx.lineTo(pts[i],pts[i+1])
    if (solid) ctx.fill()
    else ctx.stroke()
  }
  for(let side=0;side<2;side++) {
    ctx.save()
    if (side) {
      ctx.translate(256,0)
      ctx.scale(-1,1)
    }
    motif([5,0,5,248,49,248,64,232,80,248,128,248],false)
    motif([15,213,15,232,35,232,56,209,31,221])
    motif([27,55,91,83,112,118,58,94])
    motif([60,107,97,123,111,147,80,126])
    motif([22,19,106,55,128,80],false)
    ctx.restore()
  }
  motif([128,54,149,93,128,132,107,93,128,54],false)
  motif([128,75,139,93,128,111,117,93])
  motif([128,139,136,155,128,180,120,155])
  motif([128,182,132,193,128,202,124,193])
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

class Mantle {
  private cape = new T.PlaneGeometry(1,1,12,12)
  private tails = [new T.PlaneGeometry(1,1,2,14), new T.PlaneGeometry(1,1,2,14)]
  constructor(chest:T.Group) {
    const cape = new T.Mesh(this.cape, new T.MeshLambertMaterial({ side:T.DoubleSide, map:embroidery() }))
    cape.frustumCulled = false
    cape.castShadow = true
    chest.add(cape)
    this.tails.forEach((g,k) => {
      const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
      for(let i=0;i<colors.count;i++) {
        const row = Math.floor(i/3)
        const c = new T.Color(row===12 || row===0 ? gold : k===0 ? 0xff3d16 : 0xc31625)
        colors.setXYZ(i,c.r,c.g,c.b)
      }
      g.setAttribute('color',colors)
      const mesh = new T.Mesh(g,matte)
      mesh.frustumCulled = false
      chest.add(mesh)
    })
  }

  update(t:number, run:number, fly:number, up:number) {
    const p = this.cape.attributes.position
    const lift = .58 * run + .96 * fly
    const wave = t * 3.2 + .38 * fly * Math.sin(4.5*t)
    for(let i=0; i<=12; i++) {
      const v = i / 12
      const gust = Math.sin(5*v-wave)
      const sweep = v*v * (.13 * gust - .2) * (1-.7*run)
      for(let j=0; j<=12; j++) {
        const u = (j-6)/6
        const fold = Math.cos(u*10 + .7*gust) * (.022+.042*v)
        const length = v * (.93 - .16*u*u - .09*Math.pow(1-Math.abs(u),5))
        const tilt = lift * (.6+.43*v) + .16*v + .11 * gust * v - up * fly * .23
        const x = u*(.244 + .24*v) + sweep
        const y = .604 - length*Math.cos(tilt) + fold*.5 + .033*u*gust
        const z = .166 + length*Math.sin(tilt) + fold + .075*v - .12*u*u*(1-.5*v)
        p.setXYZ(i*13+j,x,y,z)
      }
    }
    p.needsUpdate = true
    this.cape.computeVertexNormals()
    this.tails.forEach((g,k)=>{
      const positions = g.attributes.position
      for(let i=0; i<=14; i++) {
        const v=i/14
        const s=v*(k ? .91 : 1.32)
        const curl = Math.sin(7*v-4*t+k*.7)
        const backwards = .47+.85*run+.78*fly + .12*curl
        for(let j=0; j<3; j++) {
          const edge=j-1
          const width = (k ? .043 : .061)*(1-.47*v)
          const fork = v===1 && edge===0 ? .085 : 0
          positions.setXYZ(i*3+j,
            -.095 - (s-fork)*Math.cos(backwards) + .025*edge*v,
            .661 + width*edge + s*(.16*curl + .12*fly - .09 - .14*k) + .09*Math.sin(4*v),
            .149 + (s-fork)*Math.sin(backwards) + .021*edge*curl)
        }
      }
      positions.needsUpdate = true
      g.computeVertexNormals()
    })
  }
}

export class Hero {
  readonly root = new T.Group()
  private pelvis = joint(this.root,0,.8,0)
  private chest = joint(this.pelvis,0,0,0)
  private head = joint(this.chest,0,.66,0)
  private arms: T.Group[] = []
  private forearms: T.Group[] = []
  private thighs: T.Group[] = []
  private shins: T.Group[] = []
  private mantle = new Mantle(this.chest)
  private stride = 0
  private running = 0
  private flying = 0
  private reaching = 0
  private land = 0
  private lastV = 0

  constructor() {
    const torso = new Carving()
    torso.shell([[-.16,.238,.172],[-.12,.24,.17],[.05,.165,.148],[.12,.184,.155],[.34,.233,.15],[.47,.249,.17],[.57,.19,.134]],
      [gold,blue,bronze,0x207171,blue,cream])
    torso.box([0,.09,-.149],[.105,.106,.044],gold,[0,0,.78])
    torso.box([0,.09,-.18],[.065,.065,.028],blue,[0,0,.78])
    torso.box([0,.32,-.149],[.093,.543,.033],bronze,[0,0,-.73])
    torso.gem([-.206,.035,.004],[.107,.132,.114],0x63332a)
    torso.gem([-.225,.048,-.094],[.044,.045,.022],gold)
    torso.shell([[.495,.221,.2],[.554,.312,.238],[.61,.292,.245],[.653,.274,.247],[.714,.3,.27]], [wine,red,0xb31527,0xff4a20])
    torso.box([-.205,.594,-.18],[.085,.085,.045],gold,[0,.45,.785])
    torso.bake(this.chest)

    const hood = new Carving()
    hood.gem([0,.145,-.088],[.21,.216,.207],dark)
    hood.shell([[.01,.228,.202,.041],[.083,.268,.265,.017],[.212,.261,.277,.015],
      [.317,.225,.241,.022],[.402,.137,.16,.066],[.443,.065,.068,.115],[.459,.008,.008,.172]],
      [0xde9861,0xffe0aa,cream,0xfff6d8,cream,0xf9ce93])
    hood.gem([0,.143,-.211],[.211,.179,.106],0x171933)
    hood.box([0,.3,-.255],[.092,.092,.046],gold,[0,0,.785])
    hood.gem([0,.3,-.28],[.028,.034,.019],turquoise)
    for (const side of [-1,1]) {
      hood.gem([.081*side,.141,-.306],[.024,.039,.013],turquoise)
      hood.gem([.198*side,.145,-.196],[.045,.153,.074],0xffd790,[.02,.09*side,.26*side])
      hood.gem([.239*side,.094,.009],[.033,.066,.066],gold)
    }
    hood.box([0,.202,.285],[.066,.066,.014],bronze,[0,0,.785])
    hood.box([0,.202,.293],[.046,.046,.014],gold,[0,0,.785])
    hood.bake(this.head)

    for(const side of [-1,1]) {
      const thigh = joint(this.pelvis,side*.108,0,0)
      const shin = joint(thigh,0,-.361,0)
      this.thighs.push(thigh)
      this.shins.push(shin)
      const trousers = new Carving()
      trousers.tube([0,-.179,0],.112,.078,.378,dark)
      trousers.tube([0,-.271,0],.091,.09,.059,bronze)
      trousers.bake(thigh)
      const boot = new Carving()
      boot.tube([0,-.181,0],.086,.07,.356,0x432631)
      boot.tube([0,-.081,0],.098,.1,.131,0x75362b)
      boot.tube([0,-.114,0],.101,.1,.029,gold)
      boot.tube([0,-.294,0],.077,.089,.047,bronze)
      boot.gem([0,-.369,-.043],[.103,.096,.166],0x582c28)
      boot.box([0,-.416,-.051],[.148,.042,.232],dark)
      boot.bake(shin)

      const upper = joint(this.chest,.236*side,.452,0)
      const lower = joint(upper,0,-.293,0)
      this.arms.push(upper)
      this.forearms.push(lower)
      const sleeve = new Carving()
      sleeve.tube([0,-.16,0],.094,.073,.287,blue)
      sleeve.gem([0,-.041,0],[.127,.137,.144],side===1 ? gold : 0xffedbe)
      sleeve.tube([0,-.129,0],.108,.106,.04,bronze)
      sleeve.bake(upper)
      const glove = new Carving()
      glove.tube([0,-.113,0],.079,.071,.25,bronze)
      glove.tube([0,-.05,0],.09,.09,.039,gold)
      glove.tube([0,-.204,0],.083,.082,.049,gold)
      glove.gem([0,-.291,0],[.084,.109,.101],dark)
      if(side===1) {
        glove.box([.084,-.142,0],[.058,.253,.112],0x234352)
        glove.tube([.084,-.248,0],.079,.067,.07,gold)
        glove.gem([.115,-.166,0],[.034,.068,.043],turquoise)
        glove.tube([.091,-.316,0],.063,.001,.145,cream,5)
      }
      glove.bake(lower)
    }
    this.update(0,0,0,0,true,false)
  }

  // Use the animated gauntlet tip as the world-space start of the rope.
  grip(target: T.Vector3) {
    return this.forearms[1].localToWorld(target.set(.091,-.388,0))
  }

  update(dt:number,time:number,speed:number,vertical:number,grounded:boolean,hooked:boolean) {
    const blend = 1-Math.exp(-15*dt)
    if (grounded && this.lastV < -1) this.land = Math.min(-this.lastV*.006,.122)
    this.lastV=vertical
    this.land *= Math.exp(-11*dt)
    this.flying += ((grounded ? 0 : 1)-this.flying)*blend
    this.running += ((grounded ? Math.min(speed/6,1) : 0)-this.running)*blend
    this.reaching += (Number(hooked)-this.reaching)*blend
    this.stride += dt*(4+speed*1.43)
    const run = this.running, air = this.flying, reach = this.reaching
    const wave = Math.sin(this.stride), breathe = Math.sin(time*2.55)
    const up = T.MathUtils.clamp(vertical/12,-1,1)
    this.pelvis.position.y = .789 + (.052*Math.abs(wave)-.042)*run + .006*breathe - this.land
    this.pelvis.rotation.y = -.132 * wave * run
    this.chest.rotation.set(-.019-.267*run-.21*air+.27*reach-1.2*this.land, .33*wave*run+.11*reach, .039*wave*run-.104*reach)
    this.head.rotation.set(.043+.023*breathe+.209*run+.12*air+.21*reach,-.21*wave*run+.055*Math.sin(.7*time),.028*Math.sin(time))
    for(let i=0;i<2;i++) {
      const side = 2*i-1
      this.thighs[i].rotation.set(.12+this.land*3.9+run*(.26+side*.831*wave) + air*(i===1 ? .82+.29*up : -.126),
        0, side*(.091+.09*air))
      this.shins[i].rotation.x = -.256 - this.land*7.8 - run*(.25+.844*Math.max(0,side*Math.cos(this.stride))) - air*(i===1 ? .75 : .664)
      const pull = i===1 ? reach : 0
      this.arms[i].rotation.set(-.2-.83*wave*side*run + .085*air + 2.21*pull,0,
        side*(.178+.024*breathe+.77*air*(1-pull)+.115*run))
      this.forearms[i].rotation.x = .37+.77*run-.11*air+.148*pull
    }
    this.mantle.update(time,run,air,up)
  }
}

const ivory = 0xf0dbab, limestone = 0xc9ad86, granite = 0x425969, slate = 0x203547
const jade = 0x187373, ochre = 0xb77b3c, gilt = 0xffce60, moss = 0x418660, grass = 0x8fbf52

type XY = [number,number]
// Stone plates are drawn in elevation, with a dark bevel around each edge.
class Masonry extends Carving {
  plate(path: XY[], front: number, depth: number, surface: number, edge: number, side = 1) {
    const cx = path.reduce((a,p)=>a+p[0],0)/path.length
    const cy = path.reduce((a,p)=>a+p[1],0)/path.length
    const bevel = Math.min(.4,depth*.22)
    const rim = path.map(([x,y]): Point => [x*side,y,front-bevel])
    const face = path.map(([x,y]): Point => [(x+(cx-x)*.075)*side,y+(cy-y)*.075,front])
    const back = path.map(([x,y]): Point => [x*side,y,front-depth])
    const tris = T.ShapeUtils.triangulateShape(path.map(([x,y])=>new T.Vector2(x,y)),[])
    for(const [a,b,c] of tris) {
      this.triangle(face[a],face[b],face[c],surface)
      this.triangle(back[c],back[b],back[a],edge)
    }
    for(let i=0;i<rim.length;i++) {
      const j = (i+1)%rim.length
      this.triangle(rim[i],face[i],rim[j],edge)
      this.triangle(rim[j],face[i],face[j],edge)
      this.triangle(rim[i],rim[j],back[i],edge)
      this.triangle(back[i],rim[j],back[j],edge)
    }
  }

  stroke(points: XY[], z: number, width: number, color: number, side = 1) {
    for(let i=1;i<points.length;i++) {
      const [x,y]=points[i-1], [x2,y2]=points[i]
      this.box([(x+x2)*.5*side,(y+y2)*.5,z],[Math.hypot(x2-x,y2-y)+.1,width,.24],color,
        [0,0,Math.atan2(y2-y,(x2-x)*side)])
    }
  }

  // A segmented ring around the Z axis.
  arc(cx:number,cy:number,z:number,inner:number,outer:number,from:number,to:number,depth:number,c:number) {
    const count = Math.ceil((to-from)*15)
    for(let i=0;i<count;i++) {
      const a = from+(to-from)*i/count, b = from+(to-from)*(i+1)/count
      const at = (r:number, angle:number, d=0): Point => [cx+r*Math.sin(angle),cy+r*Math.cos(angle),z-d]
      const face = [at(inner,a),at(outer,a),at(outer,b),at(inner,b)]
      const back = [at(inner,a,depth),at(outer,a,depth),at(outer,b,depth),at(inner,b,depth)]
      this.triangle(face[0],face[1],face[2],c)
      this.triangle(face[2],face[3],face[0],c)
      this.triangle(back[1],back[0],back[2],c)
      this.triangle(back[3],back[2],back[0],c)
      for(let k=0;k<4;k++) {
        if((k===0 && i>0)||(k===2 && i<count-1)) continue
        const l=(k+1)%4
        this.triangle(face[k],back[k],face[l],c)
        this.triangle(face[l],back[k],back[l],c)
      }
    }
  }

  grove(x:number, y:number, z:number, size:number, autumn:boolean) {
    const bark = 0x584136
    const s = size
    this.tube([x,y+s*.24,z],s*.035,s*.074,s*.66,bark,5,[0,0,-.25])
    this.tube([x-.074*s,y+.47*s,z],s*.024,s*.04,s*.42,bark,5,[0,0,.91])
    this.tube([x+.18*s,y+.54*s,z],s*.034,s*.04,s*.42,bark,5,[0,0,-.6])
    this.gem([x-.24*s,y+.66*s,z],[s*.35,s*.23,s*.26],autumn?0xbc451b:0x336f52)
    this.gem([x+.28*s,y+.73*s,z],[s*.42,s*.24,s*.36],autumn?0xe35c1b:moss)
    this.gem([x+.12*s,y+.92*s,z],[s*.38,s*.25,s*.3],autumn?0xff8727:grass)
  }
}

export class Titan {
  readonly root = new T.Group()
  private body = joint(this.root,0,0,0)
  private head = joint(this.body,0,69,6)
  private sun = joint(this.body,0,70,-8)
  private dial = joint(this.body,0,33,18)
  private eyes = joint(this.head,0,-.7,0)
  private arms: T.Group[] = []
  private light = luminous.clone()
  private iris = luminous.clone()

  constructor() {
    this.solarCrown()
    this.face()
    this.cuirass()
    this.update(0,0)
  }

  private solarCrown() {
    const stone = new Masonry(), light = new Masonry()
    const step = TWO_PI/12
    for(let i=0;i<12;i++) {
      const t=i*step, a=t-step*.47, b=t+step*.47
      stone.arc(0,0,0,25.5,28.4,a,b,2.3,ivory)
      stone.arc(0,0,.3,26.1,27.6,a,b,.44,ochre)
      stone.arc(0,0,.55,26.35,27.35,a,b,.4,slate)
      light.arc(0,0,.73,26.66,27.04,a,b,.25,turquoise)
      stone.arc(0,0,-1,23.4,23.87,a,b,.65,gilt)
      const at = (d:number,z:number): Point => [Math.sin(t)*d,Math.cos(t)*d,z]
      const rot: Point = [0,0,-t+.785]
      stone.box(at(26.85,.77),[3.9,3.9,1.3],ochre,rot)
      stone.box(at(26.85,1.54),[3.36,3.36,.5],gilt,rot)
      stone.box(at(26.85,1.85),[2.15,2.15,.35],jade,rot)
      light.box(at(26.85,2.09),[1.29,1.29,.19],turquoise,rot)
      for(let n=-2;n<=2;n++) {
        if (n===0) continue
        const angle=t+n*.09
        stone.box([28.7*Math.sin(angle),28.7*Math.cos(angle),-.62],[.43,1.35,.76],gilt,[0,0,-angle])
      }
    }
    stone.bake(this.sun)
    light.bake(this.sun,this.light)
  }

  private face() {
    const stone = new Masonry(), runes = new Masonry(), eyes = new Masonry()
    stone.shell([[-15,6,7],[-11,10,9],[-4,13,12],[8,13,12],[14,11,10],[17,6,6]], [granite,slate,slate,limestone,ivory],12)
    // A narrow shadow beneath each brow keeps the eyes readable through distant haze.
    stone.plate([[-11,3],[0,1.8],[11,3],[11,-3],[5,-5],[0,-5.8],[-5,-5],[-11,-3]],12.45,5,0x101d31,slate)
    stone.plate([[-5,-4],[0,-6.3],[5,-4],[4.2,-11.1],[0,-15.8],[-4.2,-11.1]],12.55,5,limestone,ochre)
    stone.plate([[-1.3,-5],[0,-6],[1.3,-5],[.8,-11.5],[0,-13.6],[-.8,-11.5]],13,1,slate,gilt)
    runes.plate([[-.32,-6.3],[.32,-6.3],[.31,-10.4],[0,-11.5],[-.31,-10.4]],13.29,.4,turquoise,turquoise)
    for(const s of [-1,1]) {
      stone.plate([[.1,2.4],[3,11],[11.5,10],[13,4],[10,1.3],[3,.4]],13.75,6,ivory,limestone,s)
      stone.plate([[1.4,-4.1],[5,-3.1],[11,-2.1],[9.5,-8.3],[5,-13.3],[2.6,-12.9]],13.48,6,ivory,limestone,s)
      stone.stroke([[3.7,-4.4],[7.1,-3.8],[5.7,-8.2],[4.3,-9.9]],13.6,.68,ochre,s)
      stone.stroke([[8.55,-3.5],[7.8,-6.7]],13.59,.39,ochre,s)
      stone.plate([[2,1.46],[10,2.6],[10,.65],[3.43,-.38]],13.99,1,gilt,ochre,s)
      eyes.plate([[2,.72],[9.6,1.9],[7.4,-.49],[3.2,-1.22]],13.68,.92,turquoise,turquoise,s)
      // Swept diadem, stone side locks, and hanging temple ornaments.
      stone.plate([[3.85,9.2],[12.5,15.4],[16.7,23],[17.4,15],[14,6],[8.1,3.4]],12.88,8,ivory,ochre,s)
      stone.plate([[4.48,7.8],[12.63,13.95],[16.7,20],[15.3,12.5],[12.2,7.3],[7.1,5.3]],13.96,1.35,gilt,ochre,s)
      stone.plate([[7.6,8.1],[12.3,11.2],[14.75,15.7],[12.5,9],[9,6.7]],14.26,.65,jade,jade,s)
      stone.plate([[10.4,4.75],[13.9,6],[15.48,-6],[13.7,-14.5],[10.25,-17.45],[11.25,-7.8]],12.1,9,granite,slate,s)
      stone.stroke([[12,3.7],[13,-5],[12.2,-11.75]],12.35,.45,ochre,s)
      runes.stroke([[12.92,3.7],[13.85,-5],[13.2,-9]],12.37,.51,turquoise,s)
      stone.tube([13.8*s,.9,2],4.8,5.5,3,ochre,10,[0,0,Math.PI*.5*s])
      stone.tube([15.4*s,.9,2],3.8,3.8,1.6,ivory,10,[0,0,Math.PI*.5*s])
      stone.tube([16.26*s,.9,2],2.35,2.35,1.33,jade,10,[0,0,Math.PI*.5*s])
      stone.tube([15.6*s,-6.8,2],.43,.51,8.2,gilt)
      stone.tube([15.6*s,-11.7,2],.63,1.65,2.85,gilt,5)
      stone.tube([15.6*s,-15,2],1.65,.05,4.15,jade,5)
      stone.gem([10.1*s,13.4,.1],[5.9,2.7,6.3],moss)
    }
    // Faceted central crest, convex bridge of the mask.
    stone.plate([[-6.65,11.7],[0,22.5],[6.65,11.7],[0,1.12]],14.55,9,gilt,ochre)
    stone.plate([[-5.5,11.7],[0,20.1],[5.5,11.7],[0,2.6]],15.05,1.1,slate,jade)
    stone.plate([[-3.9,11.7],[0,18.2],[3.9,11.7],[0,5.1]],15.42,.8,jade,ochre)
    runes.plate([[-2.54,11.7],[0,16.2],[2.54,11.7],[0,7]],15.86,.9,turquoise,turquoise)
    stone.triangle([0,4,14.4],[0,-4.6,16.8],[-2.34,-2.3,12.52],limestone)
    stone.triangle([0,4,14.4],[0,-4.6,16.8],[2.34,-2.3,12.52],ivory)
    stone.triangle([-2.34,-2.3,12.52],[0,-4.6,16.8],[2.34,-2.3,12.52],ochre)
    stone.bake(this.head)
    runes.bake(this.head,this.light)
    eyes.bake(this.eyes,this.iris)
  }

  private cuirass() {
    const hull = new Masonry(), spiral = new Masonry(), veins = new Masonry()
    hull.shell([[-12,12,10],[-5,13,11],[10,16,12],[20,17,14],[36,25,16],
      [45,29,14],[49,23,12],[53,12,10],[60,10,9]], [slate,granite,slate,granite,slate,limestone,ochre,slate],12)
    hull.shell([[46,17,13],[47,20,14],[49,18,14],[51,14.8,11.6],[53,13,11]], [ochre,ivory,limestone,gilt],12)
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++) {
        const y=18-j*7.3, z=14.5-j*1.05
        hull.plate([[.43,y-2],[14.4,y+5],[15.6,y],[.43,y-8]],z,7,j===0?limestone:granite,slate,s)
        hull.stroke([[2,y-5.21],[14.1,y+.58]],z+.12,.64,ochre,s)
      }
      hull.plate([[.4,42],[17.6,48.3],[27.6,42.8],[22.4,30.1],[8.43,22],[.4,28.5]],16.95,9,ivory,limestone,s)
      hull.plate([[7.6,36.7],[22.3,42.5],[19.9,36.1],[9.3,30.9]],17.35,2.6,gilt,ochre,s)
      hull.stroke([[9.6,34.25],[20.3,38.73]],17.6,1.3,slate,s)
      veins.stroke([[9.6,34.25],[20.3,38.73]],17.74,.53,turquoise,s)
      hull.stroke([[10.1,27.4],[18.7,32.58]],17.11,.73,ochre,s)
      hull.stroke([[7.9,40.6],[17.2,44.8]],17.1,.55,ochre,s)
      hull.plate([[14,44.1],[22,52],[32,52],[25.8,37]],13.6,16,granite,slate,s)
      this.arm(s)
    }
    hull.tube([0,33,16.75],10.24,10.24,2.6,ochre,16,[Math.PI/2,0,0])
    hull.tube([0,33,18.11],9.47,9.47,1.18,slate,16,[Math.PI/2,0,0])
    hull.tube([0,33,18.7],5.5,5.5,1.22,jade,12,[Math.PI/2,0,0])
    for(let i=0; i<8; i++) {
      const a=i*TWO_PI/8, b=a+TWO_PI/8
      spiral.arc(0,0,1.6,6.1,8.7,a+.033,b-.033,1,gilt)
      spiral.arc(0,0,1.82,6.69,8.1,a+.076,b-.076,.3,ochre)
      spiral.arc(0,0,2,5.51,5.94,a+.047,b-.047,.33,turquoise)
    }
    hull.plate([[0,40.2],[5.1,33],[0,25.8],[-5.1,33]],20.4,1.8,slate,gilt)
    veins.plate([[0,38.9],[4,33],[0,27.1],[-4,33]],21.01,1.1,turquoise,turquoise)
    spiral.bake(this.dial)
    hull.bake(this.body)
    veins.bake(this.body,this.light)
  }

  private arm(side:number) {
    const g = joint(this.body,28*side,44,.6)
    this.arms.push(g)
    const arm = new Masonry()
    arm.shell([[-55,7,8,7,4*side],[-46,9,9,6,4*side],[-35,11,10,4,3*side],
      [-33.5,10.8,10.4,4,3*side],[-31,10.1,9.9,4,3*side],[-27,7,7,2,3*side],
      [-24,8,8,1,2*side],[-14,9.3,10,0,side],[-10,9,9]], [granite,limestone,gilt,granite,slate,ochre,ivory,granite])
    arm.shell([[-11,9,10],[-8,12,11],[-6.6,12.22,11.65],[-4,12.6,12],[4.6,11.4,11.5],
      [7.4,10.6,10.4],[8.5,9.6,9.7],[9.6,9,9]], [granite,ochre,gilt,ivory,limestone,ivory,moss],10)
    arm.plate([[-6.2,5],[.4,7.3],[9.7,.5],[2.1,-14.7],[-4.8,-11.4]],11.75,6,limestone,ochre,side)
    arm.plate([[-4.1,3],[.3,5.2],[6.9,.1],[1.56,-11.4],[-2.7,-9.48]],12.1,1.2,ivory,gilt,side)
    arm.plate([[-2.57,-1],[.9,2.7],[4.63,-1.3],[1.25,-8.66]],12.45,.8,jade,ochre,side)
    arm.plate([[-.8,-1],[.99,.76],[2.94,-1.35],[1.34,-5.18]],12.65,.7,gilt,ochre,side)
    arm.gem([-1,9.23,.2],[10.13,1.64,9.7],grass)
    arm.grove(3.1*side,9.61,-2.7,side>0?6.9:5.2,true)
    arm.grove(-2.5*side,9.41,-3.1,4.42,false)
    arm.grove(6*side,9.08,2.1,2.8,false)
    for(let j=0; j<7; j++) {
      const angle = 1.56 - j*.47
      const x=side*9.48*Math.sin(angle), z=9.37*Math.cos(angle)
      arm.gem([x,8.91,z],[3.22,1.72,3.14],j%2 ? grass : moss)
      const h = 6.4 + 5.2*Math.sin(j*2.47+side)
      const tip: Point = [x*1.43,8.6-h,z*1.42]
      arm.triangle([x*1.23-.72,9.46,z*1.22],[x*1.23+.72,9.46,z*1.22],tip,moss)
      arm.triangle([x*1.23,9.46,z*1.22-.77],[x*1.23,9.46,z*1.22+.77],tip,grass)
    }
    arm.bake(g)
  }

  update(time:number,awake:number) {
    const lift=T.MathUtils.smootherstep(awake,0,1)
    this.body.position.y = .34*Math.sin(.54*time) + 3.1*lift
    this.head.rotation.x = .265-.367*lift+.007*Math.sin(.68*time)
    this.head.rotation.z = -.037*(1-lift)
    this.head.position.y = 68.4 + 3.6*lift
    this.eyes.scale.y = .15+.96*lift
    this.iris.color.setScalar(.59 + 2.1*lift)
    this.light.color.setScalar(.91 + .082*Math.sin(1.9*time)+.94*lift)
    this.sun.rotation.z = .014*time + lift*1.4
    this.dial.rotation.z = -.041*time - lift*4.53
    for(let i=0;i<2;i++) {
      const s=2*i-1
      this.arms[i].rotation.set(-.072-.79*lift,-.034*s,s*(.027+.51*lift))
    }
  }
}
