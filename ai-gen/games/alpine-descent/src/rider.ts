import * as T from 'three'
import {Batch,joint,makeFork,makeFrame,makeWheel,grip,type P,
  alloy,steel,black,carbon,teal,blue,orange,red,white,gold} from './bikeParts'

const {sin,cos,max,sqrt}=Math
const midnight=0x10273a,slate=0x224554,safety=0xff7928,ice=0x3fdae8
const V=T.Vector3
const down=new V(0,-1,0)
const steering=new V(0,.905,.426).normalize()

function jersey(group:T.Group){
  const b=new Batch()
  b.loft([
    [-.072,.154,.116],[.005,.174,.131],[.081,.153,.106],[.111,.152,.109],
    [.134,.159,.118],[.184,.167,.121],[.34,.188,.129],[.45,.218,.14],
    [.514,.226,.132],[.56,.192,.106],[.58,.096,.088]
  ],[midnight,slate,black,blue,red,red,orange,orange,safety,red])
  b.tube([0,.56,0],[0,.688,-.038],.079,black,.067)
  b.tube([0,.574,0],[0,.604,-.008],.1,white,.092)
  b.tube([0,.604,-.008],[0,.627,-.016],.092,teal,.087)
  for(const side of [-1,1]){
    const s=side
    b.quad([s*.163,.147,.029],[s*.177,.279,.061],[s*.215,.461,.03],[s*.179,.306,-.053],midnight)
    b.tri([s*.166,.175,.035],[s*.178,.324,.071],[s*.185,.356,.046],white)
    b.quad([s*.207,.494,.064],[s*.129,.554,.086],[s*.097,.57,-.069],[s*.201,.509,-.075],white)
  }

  // Map an original, slanted two-digit race number onto the jersey's back.
  const back=(x:number,y:number):P=>{
    const width=.147+.129*y
    return [x,y,.116+.065*y-.087*(x/width)**2]
  }
  const strip=(left:number,right:number,low:(x:number)=>number,high:(x:number)=>number,col:number)=>{
    for(let j=0;j<8;j++){
      const a=left+(right-left)*j/8,c=a+(right-left)/8
      b.quad(back(a,low(a)),back(c,low(c)),back(c,high(c)),back(a,high(a)),col)
    }
  }
  strip(-.15,.15,x=>.168+.235*x,x=>.199+.235*x,white)
  strip(-.153,.144,x=>.209+.235*x,x=>.221+.235*x,gold)
  strip(-.188,.188,x=>.442+.105*x,x=>.493+.105*x,midnight)
  strip(-.187,.187,x=>.495+.105*x,x=>.516+.105*x,white)
  const number=(x:number,y:number)=>back(x+.18*(y-.346),y)
  const shape=(a:[number,number],c:[number,number],d:[number,number],e:[number,number])=>{
    b.quad(number(...a),number(...c),number(...d),number(...e),white)
  }
  shape([-.106,.29],[-.075,.29],[-.075,.396],[-.106,.396])
  shape([-.04,.29],[-.009,.29],[-.009,.396],[-.04,.396])
  shape([-.106,.396],[-.009,.396],[-.027,.421],[-.088,.421])
  shape([-.106,.29],[-.088,.265],[-.027,.265],[-.009,.29])
  shape([.009,.389],[.102,.389],[.102,.421],[.009,.421])
  shape([.067,.389],[.102,.389],[.048,.265],[.011,.265])
  for(let i=0;i<3;i++){
    const x=(i-1)*.03
    b.quad(back(x-.012,.46),back(x+.005,.46),back(x+.016,.478),back(x-.001,.478),i===0?orange:white)
  }
  b.bake(group)
}

function fullFaceHelmet(group:T.Group){
  const b=new Batch()
  // Angled neck guard, rear exhaust vents, goggle strap and peaked visor.
  b.loft([
    [-.123,.102,.103,.018],[-.09,.135,.143,.018],[-.061,.147,.156,.015],
    [-.019,.152,.168,.009],[.019,.154,.166,.009],[.043,.156,.164,.009],
    [.094,.132,.143,.017],[.136,.078,.103,.022],[.147,.033,.044,.022]
  ],[black,red,orange,midnight,white,orange,safety,red])
  b.loft([
    [-.141,.092,.09,-.087],[-.123,.125,.136,-.078],[-.094,.137,.135,-.078],
    [-.065,.125,.122,-.069]
  ],[black,orange,red])
  b.box([0,-.108,-.211],[.093,.034,.017],black,[.15,0,0])
  b.box([0,-.013,-.157],[.251,.086,.035],carbon)
  b.box([0,-.014,-.176],[.221,.064,.016],blue)
  b.quad([-.109,.016,-.186],[.107,.016,-.186],[.069,-.008,-.186],[-.108,-.026,-.186],ice)
  b.box([0,-.015,.174],[.093,.035,.013],black)
  b.box([0,-.018,.182],[.069,.012,.007],white)
  for(const s of [-1,1]){
    b.quad([0,.086,-.105],[s*.118,.055,-.067],[s*.122,.044,-.232],[0,.078,-.245],red)
    b.quad([0,.086,-.105],[s*.106,.069,-.087],[s*.109,.054,-.233],[0,.078,-.245],orange)
    b.tube([0,.073,-.245],[s*.12,.044,-.232],.006,black)
    b.box([s*.057,.121,.048],[.038,.014,.121],midnight,[-.23,0,-s*.24])
    b.quad([s*.013,.144,-.067],[s*.034,.14,-.068],[s*.044,.141,.104],[s*.019,.148,.114],white)
    b.quad([s*.018,.145,.115],[s*.044,.141,.104],[s*.07,.049,.156],[s*.041,.049,.17],white)
    b.quad([s*.045,.054,.175],[s*.113,.049,.125],[s*.09,.091,.131],[s*.053,.089,.157],carbon)
    b.tri([s*.018,-.052,.179],[s*.085,-.073,.136],[s*.038,-.084,.161],black)
    b.box([s*.146,.008,-.036],[.014,.052,.063],carbon)
    b.box([s*.154,.009,-.043],[.008,.018,.045],alloy)
    b.quad([s*.148,-.04,-.038],[s*.142,-.093,-.018],[s*.12,-.108,-.154],[s*.139,-.055,-.132],white)
    b.tri([s*.149,-.046,-.041],[s*.143,-.087,-.055],[s*.139,-.077,-.114],midnight)
    b.quad([s*.146,.042,-.037],[s*.139,.07,-.018],[s*.124,.08,.097],[s*.14,.039,.073],black)
  }
  b.bake(group)
}

function gear(side:number,thigh:T.Group,leg:T.Group,shoe:T.Group,upper:T.Group,lower:T.Group,glove:T.Group){
  const t=new Batch(),l=new Batch(),f=new Batch(),a=new Batch(),b=new Batch(),g=new Batch()
  t.loft([
    [-.438,.068,.077,-.02],[-.367,.078,.082],[-.321,.086,.084],
    [-.293,.092,.092],[-.252,.091,.095],[-.084,.096,.109],[.014,.085,.096]
  ],[black,slate,teal,carbon,midnight,midnight],10)
  t.box([side*.088,-.174,.018],[.014,.192,.043],teal,[.135,0,0])
  t.box([side*.091,-.21,.018],[.012,.039,.048],orange,[.135,0,0])
  l.loft([
    [-.445,.047,.049],[-.36,.048,.05],[-.31,.057,.06],[-.282,.063,.065],
    [-.15,.074,.082,.016],[-.117,.073,.074],[-.088,.07,.067],[.022,.071,.074]
  ],[black,teal,white,midnight,black,slate,black],10)
  l.gem([0,-.011,-.052],[.084,.108,.063],carbon)
  l.gem([0,.004,-.094],[.058,.062,.025],teal)
  l.box([0,-.009,-.112],[.061,.022,.012],orange)
  l.box([0,-.181,.092],[.044,.079,.012],carbon)
  l.box([0,-.188,.1],[.035,.021,.006],white)
  f.box([0,-.069,-.061],[.11,.031,.268],black)
  f.box([0,-.048,-.065],[.112,.013,.256],white)
  f.gem([0,-.007,-.035],[.069,.065,.135],carbon,[.18,0,0])
  f.gem([0,-.022,-.136],[.066,.043,.082],black)
  f.box([0,.001,.054],[.103,.069,.046],orange)
  f.box([0,.029,-.066],[.109,.019,.044],teal,[.23,0,0])
  f.box([side*.054,.001,-.053],[.009,.024,.073],white,[.15,0,0])
  a.loft([
    [-.307,.062,.059],[-.274,.064,.061],[-.23,.069,.065],[-.187,.074,.07],
    [-.142,.078,.074],[-.036,.083,.082],[.011,.076,.077]
  ],[black,teal,white,orange,red,orange],10)
  a.gem([0,-.006,0],[.092,.092,.094],orange)
  b.loft([
    [-.296,.044,.042],[-.273,.045,.045],[-.245,.047,.046],[-.167,.056,.054],
    [-.067,.064,.062],[-.032,.066,.064],[.015,.062,.061]
  ],[black,orange,teal,midnight,black,carbon],9)
  b.gem([0,-.032,.04],[.066,.078,.055],black)
  b.box([0,-.046,.082],[.072,.025,.017],teal)
  g.gem([0,.018,0],[.069,.054,.066],black)
  g.box([0,.04,0],[.081,.035,.077],orange,[-.27,0,0])
  g.box([0,.056,-.012],[.063,.012,.019],white,[-.27,0,0])
  g.gem([-side*.04,-.004,.026],[.029,.026,.047],carbon)
  t.bake(thigh);l.bake(leg);f.bake(shoe)
  a.bake(upper);b.bake(lower);g.bake(glove)
}

// Analytic two-link IK. Both feet follow the cranks, while the hands remain
// attached to the bars as the fork turns and the suspension compresses.
class Limb {
  first:T.Group
  second:T.Group
  tip:T.Group
  origin=new V()
  private line=new V()
  private bend=new V()
  private axis=new V()
  constructor(parent:T.Group,private a:number,private b:number,private pole:T.Vector3){
    this.first=joint(parent)
    this.second=joint(parent)
    this.tip=joint(parent)
  }
  solve(){
    const line=this.line.subVectors(this.tip.position,this.origin)
    const d=max(.001,line.length())
    line.multiplyScalar(1/d)
    const x=(d*d+this.a*this.a-this.b*this.b)/(2*d)
    const h=sqrt(max(0,this.a*this.a-x*x))
    this.bend.copy(this.pole).addScaledVector(line,-this.pole.dot(line)).normalize()
    this.first.position.copy(this.origin)
    this.second.position.copy(this.origin).addScaledVector(line,x).addScaledVector(this.bend,h)
    this.first.quaternion.setFromUnitVectors(down,this.axis.subVectors(this.second.position,this.origin).normalize())
    this.second.quaternion.setFromUnitVectors(down,this.axis.subVectors(this.tip.position,this.second.position).normalize())
  }
}

export class Rider {
  readonly root=new T.Group()
  private bike=joint(this.root)
  private rear=joint(this.bike,0,.365,.6)
  private fork=joint(this.bike,0,.365,-.6)
  private front=joint(this.fork)
  private frame=joint(this.bike)
  private swingarm=joint(this.frame,0,.34,.139)
  private crank=joint(this.frame,0,.34,.139)
  private torso=joint(this.bike)
  private helmet=joint(this.bike)
  private arms:Limb[]=[]
  private legs:Limb[]=[]
  private pedals:T.Group[]=[]
  private grips=[new V(...grip(-1)),new V(...grip(1))]
  private wheelAngle=0
  private rotation=.75
  private cadence=0
  private stance=0
  private impact=0

  constructor(){
    makeWheel(this.rear,true)
    makeWheel(this.front,false)
    makeFrame(this.frame,this.swingarm)
    makeFork(this.fork)
    jersey(this.torso)
    fullFaceHelmet(this.helmet)
    const cranks=new Batch()
    for(const s of [-1,1]){
      cranks.tube([s*.081,0,0],[s*.084,0,-s*.168],.019,carbon,.014)
      cranks.tube([s*.083,0,-s*.168],[s*.142,0,-s*.168],.012,steel)
      const pedal=joint(this.crank,s*.143,0,-s*.168)
      this.pedals.push(pedal)
      const platform=new Batch()
      platform.box([0,0,0],[.11,.021,.096],orange)
      platform.box([0,.004,0],[.092,.019,.08],black)
      platform.bake(pedal)
      const leg=new Limb(this.bike,.438,.434,new V(s*.19,.005,-1))
      const arm=new Limb(this.bike,.303,.284,new V(s*.62,-.36,1))
      this.legs.push(leg);this.arms.push(arm)
      gear(s,leg.first,leg.second,leg.tip,arm.first,arm.second,arm.tip)
    }
    cranks.bake(this.crank)
    this.update(0,0,0,0,0,0,0,0,0)
  }

  update(dt:number,time:number,speed:number,steer:number,lean:number,pedal:number,brake:number,air:number,compress:number){
    const ease=1-Math.exp(-dt*12)
    const ride=T.MathUtils.clamp(speed/16,0,1)
    this.wheelAngle=(this.wheelAngle-dt*speed/.365)%(2*Math.PI)
    this.cadence+=((pedal*(1-air)*(1-brake))-this.cadence)*ease
    this.stance+=(ride-this.stance)*ease
    this.impact+=(compress-this.impact)*(1-Math.exp(-dt*26))
    const bump=this.impact*.073+ride*(1-air)*(.005+.004*cos(time*20))
    this.rotation=(this.rotation-(4.55+ride*5.4)*this.cadence*dt)%(2*Math.PI)
    if(this.cadence<.13)this.rotation+=Math.asin(-sin(this.rotation*2))*.24*ease

    this.bike.rotation.z=-lean
    this.frame.position.y=-bump
    this.swingarm.rotation.x=-Math.asin(bump/.461)
    this.rear.rotation.x=this.front.rotation.x=this.wheelAngle
    this.fork.quaternion.setFromAxisAngle(steering,-steer*(.28-.15*ride))
    this.fork.scale.y=1-bump/.62
    this.crank.rotation.x=this.rotation

    const hips=this.torso.position
    const drive=sin(this.rotation)*this.cadence
    const breathing=sin(time*2.67)*.005
    hips.set(-.072*lean+.014*drive,.986+.053*this.stance-.023*air+.014*drive-1.65*bump,
      .254+.059*brake+.017*air+.015*this.stance)
    this.torso.rotation.set(-.79-.159*this.stance-.052*brake-.12*air+breathing-.87*bump,
      .056*drive-.065*steer,.39*lean+.039*drive,'ZXY')
    this.helmet.position.set(0,.756,-.092).applyQuaternion(this.torso.quaternion).add(hips)
    this.helmet.rotation.set(.139+.054*this.stance+.12*air+.17*bump,-steer*.29+sin(.99*time)*.024,lean*.56)
    for(let i=0;i<2;i++){
      const s=i*2-1,leg=this.legs[i],arm=this.arms[i],pedalNode=this.pedals[i]
      const toe=.078+.112*sin(this.rotation)*s*this.cadence-.112*brake
      pedalNode.rotation.x=toe-this.rotation
      leg.tip.rotation.set(toe,-s*.044,0)
      leg.tip.position.set(0,.095,.067).applyQuaternion(leg.tip.quaternion)
      leg.tip.position.x+=pedalNode.position.x
      leg.tip.position.y+=this.crank.position.y+this.frame.position.y+.168*s*sin(this.rotation)
      leg.tip.position.z+=this.crank.position.z-.168*s*cos(this.rotation)
      leg.origin.set(.099*s,0,.006).add(hips)
      leg.solve()
      arm.tip.position.copy(this.grips[i]).multiply(this.fork.scale).applyQuaternion(this.fork.quaternion).add(this.fork.position)
      arm.tip.quaternion.copy(this.fork.quaternion)
      arm.origin.set(.218*s,.477,.009).applyQuaternion(this.torso.quaternion).add(hips)
      arm.solve()
    }
  }
}
