import {Vector3} from 'three'
import {type Stop,titanPosition} from './route'
import {flat,forward,heading} from './motion'
import {game} from './config'

export const memories=[
  '第一片风羽　「山巅曾是海岸。」',
  '第二片风羽　「涨潮那天，巨像托起了群岛。」',
  '第三片风羽　「石头也会累，守望者沉入长眠。」',
  '第四片风羽　「每一枚光种，都藏着远行人的祝福。」',
  '第五片风羽　「风在呼唤，欢迎回家。」'
]
export interface Trail {origin:Stop, route:Stop[], feather:Vector3, entry:Stop}
function join(a:Stop,b:Stop){
  a.yaw=heading(b.center.clone().sub(a.center))
  const pivot=a.center.clone().lerp(b.center,.55)
  pivot.y=Math.max(a.center.y,b.center.y)+game.hookHeight
  a.link={from:a,to:b,pivot}
}

// Five side routes lead to fragments of the guardian's story. Each can
// be completed or left independently of the main sequence of seals.
export function trails(path:Stop[]):Trail[]{
  const result:Trail[]=[]
  const used=[...path]
  for(const origin of path.filter(stop=>stop.seedNo!==undefined&&stop.seedNo%3===1)){
    const chapter=origin.chapter
    let best=-Infinity,route:Stop[]=[]
    const shape=[
      [[29,0,2],[29,12,2]],
      [[29,-4,1],[34,6,1],[29,16,1]],
      [[31,4,3],[37,-5,3.3],[33,-15,3.6]],
      [[28,-10,3],[36,-3,3],[36,8,3],[28,15,3]],
      [[28,13,4],[35,5,4],[35,-6,4],[26,-13,4]]
    ][chapter]
    for(let j=0;j<24;j++){
      const angle=origin.yaw+j*Math.PI/12
      const along=forward(angle),right=forward(angle+Math.PI/2)
      const stops=shape.map(([u,v,h],i):Stop=>({
        center:origin.center.clone().addScaledVector(along,u).addScaledVector(right,v).add(new Vector3(0,h,0)),
        i:-1-i, r:4, yaw:0,chapter,kind:'small',wind:0
      }))
      const clearance=Math.min(...stops.map(p=>Math.min(flat(titanPosition,p.center)-42,...used.map(q=>flat(q.center,p.center)-q.r))))
      if(clearance>best){route=stops;best=clearance}
    }
    const entry={...origin,seed:undefined}
    join(entry,route[0])
    for(let i=0;i<route.length-1;i++)route[i].yaw=heading(route[i+1].center.clone().sub(route[i].center))
    const last=route.at(-1)!
    join(last,origin)
    const feather=last.center.clone().add(new Vector3(0,1.45,0))
    used.push(...route)
    result.push({origin,route,feather,entry})
  }
  return result
}
