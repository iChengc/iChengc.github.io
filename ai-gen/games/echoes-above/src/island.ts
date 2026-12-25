import * as T from 'three'

type Point = [number, number, number]
type Kind = 'start' | 'ruin' | 'garden' | 'shrine' | 'small'
type Paint = number | T.Color

const TAU = Math.PI * 2
const { sin, cos } = Math
const surface = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
export const islandTime={value:0}
surface.onBeforeCompile=shader=>{
  shader.uniforms.windTime=islandTime
  shader.vertexShader='attribute float bend; uniform float windTime;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`
      #include <begin_vertex>
      if (bend > 0.) {
        float gust = sin(2.6*windTime+position.z*1.35+.86*position.x);
        transformed.x += bend*(.043+.078*gust);
        transformed.z += bend*.035*cos(windTime*3.1+position.x);
      } else if (bend < 0.) {
        float wave=windTime*4.3+bend*1.6;
        transformed.z += .095*bend*sin(wave);
        transformed.y += .047*bend*cos(wave*1.3);
      }
    `)
}
const ivory = 0xf3ddae, marble = 0xffedc2, limestone = 0xd5bb92, bronze = 0x9c6836, gold = 0xffc452
const rock = [0x7e8282, 0x89857d, 0x646e71, 0x52606a, 0x414f60, 0x536369]
const seasons = [
  { grass: 0x76bb64, blade: 0xc1e974, dark: 0x34825f, leaf: [0xe74526, 0xff7028, 0xffad38], flower: 0xffcd35 },
  { grass: 0xbfc354, blade: 0xffe365, dark: 0x7c853c, leaf: [0xeb6b23, 0xffac2c, 0xffd842], flower: 0xf96428 },
  { grass: 0x63b78d, blade: 0xbfe398, dark: 0x286967, leaf: [0x99c8b1, 0xd3e1bc, 0xfff4d9], flower: 0xc2c2ff },
  { grass: 0x96c571, blade: 0xd3ec9b, dark: 0x328b72, leaf: [0xda4064, 0xfa7181, 0xffb6ac], flower: 0xf78288 },
  { grass: 0x52b79b, blade: 0x95ebc9, dark: 0x227377, leaf: [0x146e73, 0x329a7a, 0x74d2a0], flower: 0xffcb58 },
]

/** All terrain, stonework, and vegetation share a single vertex-coloured draw. */
class Facets {
  private positions: number[] = []
  private colors: number[] = []
  private tint = new T.Color()
  private blades: number[] = []
  private fabric: [number,number][]=[]
  streamer(x:number,emit:()=>void) {
    const start=this.positions.length
    emit()
    for(let i=start;i<this.positions.length;i+=3)this.fabric.push([i/3,-Math.abs(this.positions[i]-x)])
  }

  tri(a: Point, b: Point, c: Point, color: Paint) {
    const { r, g, b: blue } = this.tint.set(color)
    this.positions.push(...a, ...b, ...c)
    this.colors.push(r, g, blue, r, g, blue, r, g, blue)
  }
  blade(a: Point,b: Point,c: Point,color: Paint) {
    this.blades.push(this.positions.length / 3)
    this.tri(a,b,c,color)
  }
  quad(a: Point, b: Point, c: Point, d: Point, color: Paint) {
    this.tri(a, b, c, color)
    this.tri(c, d, a, color)
  }
  fan(center: Point, rim: Point[], color: Paint) {
    rim.forEach((a, i) => this.tri(center, a, rim[(i + 1) % rim.length], color))
  }
  tube(a: Point[], b: Point[], color: Paint) {
    a.forEach((p, i) => {
      const next = (i + 1) % a.length
      this.quad(p, a[next], b[next], b[i], color)
    })
  }
  // Slanted stems, polygonal column drums, tree branches and rock shards.
  shaft(a: Point, b: Point, base: number, top: number, color: Paint, sides = 6, cap = true) {
    const rim = ellipse(a, base, base, sides, Math.PI / sides)
    if (top === 0) return this.fan(b, rim, color)
    const end = ellipse(b, top, top, sides, Math.PI / sides)
    this.tube(rim, end, color)
    if (cap) this.fan(b, end, color)
  }
  lump(x: number, y: number, z: number, w: number, h: number, d: number, color: Paint, angle = 0) {
    const rim = ellipse([x, y, z], w, d, 6, angle)
    this.fan([x + w * .21, y + h, z + d * .12], rim, color)
    this.fan([x - w * .23, y - h, z], rim, color)
  }
  turnAbout(x:number, angle:number, emit:()=>void) {
    const start = this.positions.length
    emit()
    for (let i=start; i<this.positions.length; i+=3) {
      const u = this.positions[i]-x, v = this.positions[i+2]
      this.positions[i] = x + u*cos(angle) + v*sin(angle)
      this.positions[i+2] = v*cos(angle) - u*sin(angle)
    }
  }
  mesh() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.computeVertexNormals()
    // Bias the blades towards the sky, as if the upper tips transmit light.
    const bend = new Float32Array(this.positions.length/3)
    for(const [i,value] of this.fabric)bend[i]=value
    geo.setAttribute('bend',new T.BufferAttribute(bend,1))
    const normals = geo.getAttribute('normal')
    for (const first of this.blades) {
      bend[first+2]=this.positions[3*(first+2)+1]*1.8
      for(let i=0;i<3;i++) normals.setXYZ(first+i,0,.96,.28)
    }
    geo.computeBoundingSphere()
    return new T.Mesh(geo, surface)
  }
}

function ellipse([x, y, z]: Point, w: number, d: number, sides: number, offset = 0): Point[] {
  return Array.from({length:sides}, (_, i) => {
    const angle = i * TAU / sides + offset
    return [x + w * sin(angle), y, z + d * cos(angle)]
  })
}

export function createIsland(radius: number, seed: number, kind: Kind, biome: number): T.Group {
  const f = new Facets()
  let state = (Math.imul(seed + 50, 48271) + 2345671) >>> 0
  function rand() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
  const range = (a: number, b: number) => a + (b - a) * rand()
  const pick = <V>(array: V[]) => array[Math.floor(rand() * array.length)]
  const shade = (base: number, value: number) => new T.Color(base).multiplyScalar(value)
  const col = seasons[biome] ?? seasons[0]
  const r = radius, start = kind === 'start', small = kind === 'small'
  const road = small ? .96 : start ? 1.73 : 1.44

  // A continuous walkable lip with irregular shelves descending into basalt spires.
  const n = Math.round(14 + 1.65 * r)
  const lip = ellipse([0, -.024, 0], r, r, n)
  const turf: Point[] = [], shelf: Point[] = [], core: Point[] = []
  lip.forEach(([x,,z], i) => {
    const width = range(.94, 1.045)
    turf.push([x * width, -range(.22,.68), z * width])
    const edge = range(.8,.98), inner = range(.32,.62)
    shelf.push([x * edge, -r * range(.18,.46), z * edge])
    core.push([x * inner, -r * range(.59,1.03), z * inner])
  })
  // Small irregular patches preserve a faceted lawn without conspicuous
  // triangular wedges all meeting under the player.
  let outer = lip
  for (let ring = start ? 5 : 3; ring > 0; ring--) {
    const inner = lip.map(([x,y,z]):Point => {
      const t = (ring-range(.16,.84))/(start ? 6 : 4)
      return [x*t,y,z*t]
    })
    for (let j=0;j<n;j++) {
      const next = (j+1)%n
      const light = range(.88,1.12)
      f.tri(outer[j],outer[next],inner[j],shade(col.grass,light))
      f.tri(inner[j],inner[next],outer[next],shade(col.grass,light*range(.91,1.08)))
    }
    outer = inner
  }
  f.fan([0,-.024,0],outer,col.grass)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    f.quad(lip[i], lip[j], turf[j], turf[i], shade(col.dark, range(.9, 1.3)))
    f.quad(turf[i], turf[j], shelf[j], shelf[i], shade(pick(rock.slice(0,3)), range(.8,1.25)))
    f.tri(shelf[i], shelf[j], core[i], pick(rock))
    f.tri(core[i], shelf[j], core[j], pick(rock.slice(2)))
    f.tri(core[i], core[j], [.1 * r,-r * 1.36,0], pick(rock.slice(2)))
    if (i % 2 === 0) {
      const [x,,z] = lip[i]
      const width = range(.085,.18) * r
      f.shaft([x * .85,-.58,z * .85], [x * .72,-r * range(.4,.95),z * .72], width, 0, pick(rock), 5)
    }
    if (rand() < .42) {
      const [x,,z] = lip[i]
      const length = range(.1,.47) * r
      for (let k = -1; k <= 1; k++) {
        const u = k * .22, dx = u * z / r, dz = -u * x / r
        const a = x * 1.015 + dx, b = z * 1.015 + dz
        f.tri([a - .21 * z / r, -.14, b + .21 * x / r], [a + .21 * z / r, -.14, b - .21 * x / r],
          [a + .12,-length * range(.53,1.1), b], shade(col.dark, range(.72, 1.24)))
      }
    }
  }

  function path() {
    // Offset joints, chipped corners, forked cracks and worn gold inlays.
    const rows = Math.round(r * 1.56), end = Math.sqrt(r*r - road*road)
    const cuts = Array.from({length:rows+1},(_,i) => -end + (i + (i && i<rows ? range(-.19,.19) : 0))*2*end/rows)
    const slopes = cuts.map((_,i)=> i && i<rows ? range(-.12,.12) : 0)
    f.quad([-road+.22,-.013,-end],[road-.22,-.013,-end],[road-.22,-.013,end],[-road+.22,-.013,end],0x978e74)
    for (let i = 0; i < rows; i++) {
      const seam = range(-.42,.42)*road, slant = range(-.11,.11)
      const z = (cuts[i]+cuts[i+1])*.5
      for (const dir of [-1,1]) {
        const a = seam + dir * .018, b = dir*(road-range(-.05,.19)), y = range(-.004,.001)
        const front = (x:number) => cuts[i]+.016+x*slopes[i]/road
        const back = (x:number) => cuts[i+1]-.016+x*slopes[i+1]/road
        const chip = range(.045,small ? .14 : .36), worn = range(.03,.18)
        const top: Point[] = [
          [a-slant,y,front(a)+worn], [a-slant+dir*worn,y,front(a)],
          [b-dir*chip,y,front(b)], [b,y,front(b)+chip*.82],
          [b-dir*.05,y,back(b)-worn], [b-dir*worn,y,back(b)],
          [a+slant+dir*.06,y,back(a)], [a+slant,y,back(a)-.08]
        ]
        const stone = pick([0xefe1c6,0xd6ccae,0xf6ebcd,0xe5d8b4,0xd2c4a7])
        f.fan([(a+b)*.5,y,z],top,shade(stone,range(.9,1.04)))
        if (!small && rand() < .87) {
          const x = (road - .36) * dir, lo = front(x)+.13, hi = back(x)-.1
          f.quad([x,y+.004,lo], [x+.061,y+.004,lo], [x+.061,y+.004,hi], [x,y+.004,hi], bronze)
          f.quad([x,y+.007,lo+.02],[x+.038,y+.007,lo],[x+.038,y+.007,hi-.06],[x,y+.007,hi],gold)
        }
        if (rand() < .64) {
          const k = (a-b)*range(.18,.43), q = z+range(-.12,.12), h = y+.009
          const u:Point = [b+k,h,q+.11], v:Point = [b+k*1.23,h,q+.067]
          f.tri([b-dir*.03,h,q],[b-dir*.03,h,q+.052],u,0x9e8f76)
          f.tri([u[0],h,u[2]-.029],u,v,0x9e8f76)
          f.tri([v[0],h,v[2]-.025],v,[b+k*1.78,h,q+.22],0x9e8f76)
          f.tri([u[0],h,u[2]-.018],u,[b+k*1.11,h,q-.12],0xa9a28e)
        }
        if (start) {
          for(let j=0;j<3;j++) {
            const x = b+dir*range(-.24,.37), d = z+range(-.48,.48), size=range(.04,.135)
            f.tri([x,.012,d-size],[x+size,.024,d],[x-size,.007,d+size],pick([ivory,limestone,0xb3a185]))
          }
        }
      }
    }
    if (kind !== 'shrine') {
      const z = -r * .55
      for (const dir of [-1,1]) {
        for (const offset of [0,.31]) {
          const d = z + offset
          f.quad([0,.011,d], [dir*.7,.011,d+.53], [dir*.7,.011,d+.68], [0,.011,d+.2], bronze)
          f.quad([0,.014,d+.02], [dir*.7,.014,d+.53], [dir*.67,.014,d+.61], [0,.014,d+.15], gold)
        }
      }
    }
  }
  path()

  function shadow(x: number, z: number, w: number, d: number) {
    f.fan([x,-.021,z], ellipse([x,-.021,z], w*1.16, d*1.13, 9), shade(col.grass,.64))
    f.fan([x,-.019,z], ellipse([x,-.019,z], w, d, 9), shade(col.dark, 1.24))
    f.fan([x,-.016,z], ellipse([x,-.016,z], w*.63, d*.77, 8), shade(col.dark, .78))
  }

  function pillar(x: number, z: number, height: number, width: number, broken = false) {
    shadow(x + width * .4,z,width * 1.8,width * 1.3)
    function drum(y: number, h: number, w: number, top: number, color: number, capped = true) {
      f.shaft([x,y,z], [x,y+h,z], w*width, top*width, color, 8, capped)
    }
    drum(-.04,.29,1.35,1.27,limestone)
    drum(.24,.18,1.16,1.16,ivory)
    drum(.42,.09,1.04,1.04,bronze)
    drum(.51,.18,1,.83,marble,false)
    drum(.69,height-.69,.82,.72,ivory)
    if (height > 2.2) {
      for (const side of [-1,1]) {
        const face = z + side * width * .76
        const end = Math.min(1.1,(height-1.2)/2)
        const center = height - end - .35
        function diamond(depth: number, w: number, h: number, tint: number) {
          const t = face + side * depth
          f.quad([x-w,center,t], [x,center+h,t], [x+w,center,t], [x,center-h,t], tint)
        }
        diamond(.01,.47*width,end,bronze)
        diamond(.025,.4*width,end*.9,gold)
        diamond(.042,.29*width,end*.73,0x24666b)
        diamond(.055,.13*width,end*.35,0x94f9d4)
      }
    }
    if (!broken) {
      drum(height-.09,.11,.83,.84,bronze,false)
      drum(height+.02,.12,.88,.97,gold,false)
      drum(height+.14,.32,1.02,1.17,limestone,false)
      drum(height+.46,.22,1.26,1.26,marble)
      drum(height+.68,.11,1.23,1.12,col.dark)
    } else {
      f.lump(x,height,z,width*.75,.32,width*.62,limestone)
    }
  }
  // A line of cut voussoirs, split by narrow shadow joints. Side arcades
  // frame the sky without crossing the flying path.
  function arcade(x: number, half: number, height: number, broken: boolean) {
    const base = height + .72
    pillar(x,-half,height,.67)
    pillar(x, half,broken ? height * .54 : height,.67,broken)
    const count = 13
    for (let i = 0; i < (broken ? 5 : count); i++) {
      const angle = Math.PI * i / count, next = angle + Math.PI / count - .007
      const key = i === 6
      const curve = (a:number, rad:number, offset:number): Point =>
        [x+offset, base + sin(a)*rad, -cos(a)*rad]
      const pad = key ? .14 : 0
      const inner = half - .47 - pad, outer = half + .47 + pad
      function cross(a:number) {
        const w = .5 + pad
        return [curve(a,inner,-w),curve(a,outer,-w),curve(a,outer,w),curve(a,inner,w)]
      }
      const a = cross(angle), b = cross(next)
      f.quad(a[0],a[1],a[2],a[3],limestone)
      f.quad(b[0],b[1],b[2],b[3],limestone)
      f.quad(a[3],a[0],b[0],b[3],0xb49b78)
      f.quad(a[1],a[2],b[2],b[1],i%3===0 ? col.dark : col.grass)
      for (const side of [-1,1]) {
        const w = (.5 + pad) * side
        f.quad(curve(angle,inner,w),curve(angle,outer,w),curve(next,outer,w),curve(next,inner,w),key ? gold : pick([marble,ivory]))
        const offset = (half - .25), face = w + .015*side
        f.quad(curve(angle,offset,face),curve(angle,offset+.08,face),curve(next,offset+.08,face),curve(next,offset,face),bronze)
      }
      if (i%3 === 0) {
        const side = x < 0 ? 1 : -1
        const [cx,y,z] = curve(next,outer,.53*side)
        for (let j=0; j<3; j++) {
          const dz = z + (j-1)*.23
          f.tri([cx,y,dz-.2],[cx,y,dz+.2],[cx+side*.2,y-range(.57,1.92),dz+.05],shade(col.dark,range(.85,1.4)))
        }
      }
    }
  }

  function streamer(x: number, y: number, z: number, side: number) {
    f.shaft([x,y-.12,z],[x,y+2.92,z],.055,.035,bronze,5)
    f.lump(x,y+2.94,z,.12,.25,.12,gold)
    const edge = (j: number, h: number): Point => {
      const k = j / 7
      return [x+side*2.8*k,y+2.67-.34*sin(k*3.9)-h*(1-k*.62),z+.3*sin(k*6)]
    }
    f.streamer(x,()=>{
      for (let j=0; j<7; j++) {
        f.quad(edge(j,0),edge(j+1,0),edge(j+1,.62),edge(j,.62),j===1 ? gold : 0xe34321)
        f.quad(edge(j,.62),edge(j+1,.62),edge(j+1,.68),edge(j,.68),gold)
      }
      f.tri(edge(7,0),edge(7,.34),[x+3.54*side,y+3.1,z-.22],0xe34321)
      f.tri(edge(7,.34),edge(7,.68),[x+3.47*side,y+2.86,z-.23],0xe34321)
    })
  }

  function tree(x: number, z: number, size: number, dir: number) {
    // Irregular patches of cast shade are baked into the same draw.
    for(let i=0;i<14;i++) {
      const t = TAU*i/14
      const a = x+size*(.45+1.43*cos(t)), b = z+size*.91*sin(t)
      if (Math.hypot(a,b)+size*.8 > r) continue
      const y = -.0228+i*.0002
      f.fan([a,y,b],ellipse([a,y,b],size*range(.5,.92),size*range(.3,.68),6),shade(col.grass,range(.51,.83)))
    }
    shadow(x,z,size*1.38,size*.94)
    const bark = 0x64423a
    const at = (a:number,b:number,c:number):Point => [x+a*size*dir,b*size,z+c*size]
    const trunk = at(-.31,1.25,.08)
    f.shaft(at(0,-.05,0),trunk,.34*size,.22*size,bark,6,false)
    for (let i = 0; i < 4; ++i) {
      f.shaft(at(-.11,.43,.04),at(.86*cos(i*1.57),0,.79*sin(i*1.57)),size*.19,0,bark,4)
    }
    const clusters = [[.21,3.32,0,1.42],[-1.05,2.36,.13,1.08],[1.18,2.65,.57,1.21],[.35,2.3,-.92,1.1]]
    for (const [a,b,c,s] of clusters) {
      const branch = at(a*.77,b*.74,c*.71)
      f.shaft(trunk,branch,.16*size,.085*size,bark,5,false)
      f.shaft(branch,at(a,b,c),.09*size,.03*size,bark,4,false)
      const [cx,cy,cz] = at(a,b,c)
      const width = s * size
      // One continuous lobed crown per branch. The curled fringe breaks
      // up the silhouette without overlapping flat disks of foliage.
      const band = (y:number, radius:number, rotation:number):Point[] =>
        Array.from({length:14},(_,j)=>{
          const a = TAU*j/14+rotation
          const v = radius*width*range(.86,1.14)
          return [cx+cos(a)*v, cy+width*(y+range(-.11,.11)), cz+.8*v*sin(a)]
        })
      const lo = band(-.21,.79,0), mid = band(.09,1.12,.1), hi = band(.48,.76,.23)
      f.fan([cx,cy-.38*width,cz],lo,shade(col.leaf[1],1.25))
      f.tube(lo,mid,col.leaf[0])
      f.tube(mid,hi,col.leaf[1])
      f.fan([cx-.18*width,cy+.77*width,cz],hi,col.leaf[2])
      for (let j=0;j<mid.length;j++) {
        const [u,v,w] = mid[j], dx = (u-cx)*.21, dz = (w-cz)*.21
        const leaf = pick(col.leaf.slice(1))
        f.tri([u-dz,v,w+dx],[u+dx,v-width*.13,w+dz],[u+dz,v+.09,w-dx],leaf)
        f.tri([u,v+.14,w],[u+dx*1.31,v+.012,w+dz*1.31],[u+dz,v+.09,w-dx],leaf)
        const l = u+dx*range(1,1.7), k = v-width*range(.11,.32)
        f.tri([l-.1,k,w],[l+.08,k+.063,w],[l+.03,k-.08,w+.12],pick(col.leaf))
      }
    }
  }

  if (start) {
    tree(-6.35,-2.6,1.48,-1)
    pillar(-4.64,-6.64,4.92,.65)
    streamer(-4.64,5.67,-6.64,-1)
    pillar(-7.12,-5.65,2.28,.54,true)
    pillar(7.75,-4.8,.95,.56,true)
    pillar(5.82,1.1,1.8,.56,true)
  } else if (kind === 'garden') {
    const dir = rand() < .5 ? 1 : -1
    tree(dir*r*.72,r*range(-.25,.16),Math.max(.32,Math.min(r*.2, (r*.72-2.4)*.43)),dir)
    pillar(-dir*.71*r,.19*r,1.55,.46,true)
    if (r >= 6.5) tree(-dir*.74*r,-.24*r, r*.115,-dir)
  } else if (kind === 'ruin') {
    const dir = rand() < .5 ? 1 : -1, offset = Math.max(3.48,r*.69)
    const high = range(2.72,4.79)
    if (r >= 5.7) {
      const turn = r < 6.5 ? .17 : .36
      f.turnAbout(dir*offset,dir*turn,()=>arcade(dir*offset,r*.34,high,rand()<.37))
    }
    else {
      pillar(dir*offset,-.3,high,.63)
      streamer(dir*offset,high+.74,-.3,dir)
    }
    pillar(-dir*offset,-.3,range(1.32,2.62),.59,true)
  } else if (kind === 'shrine') {
    for (const dir of [-1,1]) {
      f.turnAbout(dir*.62*r,dir*.39,()=> {
        arcade(dir*.62*r,r*.39,5.18,false)
        streamer(dir*.62*r,5.18+.72+.39*r+.58,0,dir)
      })
    }
    // A sunburst mosaic surrounds the altar.
    const rim = (w:number,y:number) => ellipse([0,y,0],w,w,32)
    f.fan([0,.009,0],rim(3.81,.009),limestone)
    f.tube(rim(3.78,.012),rim(3.67,.012),gold)
    f.tube(rim(3.66,.014),rim(3.27,.014),0x336360)
    f.tube(rim(3.25,.016),rim(3.11,.016),gold)
    for (let j=0; j<32; j++) {
      const a = TAU*j/32
      const at = (t:number, w:number):Point => [w*sin(t),.02,w*cos(t)]
      f.quad(at(a-.036,3.47),at(a,3.66),at(a+.036,3.47),at(a,3.29),gold)
      f.tri(at(a-.085,3.04),at(a+.085,3.04),at(a,j%2 ? 2.69 : 2.18),marble)
    }
  } else if (small && r > 3.6) {
    const x = (rand() > .5 ? 1 : -1)*.79*r, z = range(-.14,.14)*r
    shadow(x,z,.64,.62)
    for (let j=0; j<4; j++) {
      const w = .41 - j*.069
      f.lump(x + range(-.07,.07),.11+.21*j,z,w,.16,w*.95,j===2 ? gold : limestone,rand())
    }
  }

  // Dappled meadows. Nearby blades lean in the prevailing wind.
  for (let i = 0; i < r * (start ? 7 : 2.6); i++) {
    const side = rand() < .5 ? 1 : -1
    const z = range(-r*.84,r*.84), limit = Math.sqrt(r*r - z*z)
    const x = side * (road + .39 + rand() ** 1.6 * (limit - road - .96))
    if (limit < road + .5) continue
    const size = range(.24,.72), y = range(-.022,-.019)
    f.fan([x,y,z], ellipse([x,y,z],size,size*.66,5,rand()), shade(col.grass,range(.49,1.17)))
    if (rand() < .41) {
      const w = size*.54
      f.lump(x,.035,z,w,size*range(.21,.45),size*.41,pick([limestone,0xb7b89f,0x909782]),rand())
      f.fan([x+w,.093,z+w],ellipse([x+w,-.018,z+w],w*.55,w*.41,5,rand()),0xc4b597)
    }
  }

  function herb(x:number,z:number,h:number,flower:boolean) {
    for (let j = 0; j < 4; j++) {
      const a = x + range(-.21,.21), b = z + range(-.21,.21)
      const w = range(.042,.094)
      const tint = j<2 ? shade(col.dark,range(.86,1.45)) : shade(col.blade,range(.68,1.16))
      f.blade([a-w,-.021,b],[a+w,-.021,b],[a+range(-.12,.29),h*range(.6,1.11),b-.08],tint)
    }
    if (flower) {
      const y = h * 1.19, w=range(.084,.15)
      const color = pick([0xfffce9,0xfff6d7,col.flower,col.flower,0xff8033])
      f.tri([x-.021,0,z],[x+.021,0,z],[x+.06,y,z],col.dark)
      f.fan([x+.06,y-.049,z],ellipse([x+.06,y+.011,z],w,w*.87,5,rand()),color)
      f.tri([x,y,z],[x+.13,y,z],[x+.085,y+.048,z-.04],0xffa023)
    }
  }
  for (let i = 0; i < r * (start ? 33 : 13); i++) {
    const dir = i % 2 ? 1 : -1
    const z = range(-r*.94,r*.94)
    const limit = Math.sqrt(r*r-z*z)
    if (limit < road + .3) continue
    const x = dir * (road - .08 + (limit - road - .28) * rand() ** 1.51)
    if (kind === 'shrine' && x*x+z*z < 15) continue
    herb(x,z,range(.14,.49),rand()<.23)
  }
  if (start) {
    const beds = [[-3.3,-2.5],[-5.1,-3.6],[-2.3,.84],[2.52,.49],[4.3,-1.8],[3.2,-5.4],[5.98,-4.51]]
    for (const [x,z] of beds) {
      f.fan([x,-.014,z],ellipse([x,-.014,z],.92,.49,8),shade(col.grass,.68))
      for(let j=0;j<15;j++) {
        const h = range(.26,.63)
        herb(x+range(-.74,.74),z+range(-.44,.44),h,j%3===0)
      }
    }
    for (let i=0;i<67;i++) {
      const x = range(-6.7,3.2), z = range(-6.1,1.6)
      const w = range(.045,.13)
      f.tri([x-w,.018,z],[x+w,.03,z-.06],[x,.016,z+w],pick(col.leaf))
    }
  }

  // Exposed turquoise seams and isolated fragments under the floating crags.
  for (let i = 0; i < r*.94; ++i) {
    const t = TAU * i/r, w = range(.16,.48)
    const x = cos(t)*r, z = sin(t)*r
    const offset = range(.93,1.27)
    f.lump(x*offset,-range(.52,1.18)*r,z*offset,w,w*range(1.24,2.7),w,pick(rock),rand())
    if (i%2 === 0) {
      f.shaft([x*.71,-.23*r,z*.71],[x*.73,-.76*r,z*.73],.119*r,0,0x398782,5)
      f.shaft([x*.81,-.28*r,z*.81],[x*.83,-.61*r,z*.83],.06*r,0,0x68ceb2,5)
    }
  }

  const group = new T.Group()
  group.add(f.mesh())
  return group
}
