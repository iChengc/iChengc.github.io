import {Navigator} from './navigator'
import {icon,logo} from './icons'
import {config as C,clamp} from './config'
import {altitude,gates} from './track'
import type {Cue,Ride} from './ride'

const el=(id:string)=>document.getElementById(id)!
const txt=(id:string,t:string)=>{
  if(el(id).textContent!==t)el(id).textContent=t
}
const key=(v:string)=>'<kbd>'+v+'</kbd>'
const button=(id:string,t:string,solid=false)=>'<button id="'+id+'" class="action '+(solid?'solid':'')+'"><span>'+t+'</span></button>'
const tool=(id:string,t:string,svg:string)=>'<button id="'+id+'" class="tool" title="'+t+'" aria-label="'+t+'">'+svg+'</button>'
const two=(n:number)=>String(n).padStart(2,'0')
const clock=(s:number)=>two(Math.floor(s/60))+':'+two(Math.floor(s%60))
const distance=(d:number)=>+(d/1000).toFixed(2)+' km'
const guide=[
  ['W ↑','踩踏加速'],['S ↓','按住刹车'],['A D','向左 / 右压弯'],['空格','提车越障'],['C','切换视角'],['Esc','暂停 / 继续'],
]
export class UI{
  private nav=new Navigator()
  private toast=0
  private finish=0
  private message=''
  private total=0
  help=false
  muted=false
  selected=0
  constructor(private r:Ride){
    el('ui').innerHTML=`
    <section id="home">
      <div class="hero">
        <div class="brand">${logo} ALPINE DESCENT</div>
        <h1>雪岭速降</h1>
        <div class="spec">
          <div>${icon('path')}<b id="km"></b></div><i></i>
          <div>${icon('mountain')}落差 <b id="drop"></b></div><i></i>
          <div>${icon('clock')}限时 <b id="limit"></b></div>
        </div>
        <div class="actions">
          ${button('start','开始骑行'+icon('next'),true)}
          ${button('how',icon('keys')+'操作指南')}
        </div>
      </div>
      <div class="route">
        <div class="caption">${icon('pin')}选择出发点</div>
        <div class="choices">${C.regions.map((v,i)=>`<button id="stage${i}"><b>0${i+1}</b>${v.name}</button>`).join('<i></i>')}</div>
      </div>
    </section>
    <section id="hud" hidden>
      <div class="corner">
        <div class="location"><b id="stageNo"></b><strong id="where"></strong></div>
        <div class="progress"><i id="bar"></i><div id="marks"></div></div>
        <div class="below"><span id="left"></span><span class="alt">${icon('mountain')}<span id="altitude"></span></span></div>
      </div>
      <div id="bend" hidden>
        <svg fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="square" viewBox="0 0 32 32"><path d="M7 28v-9Q7 10 16 10h10m-6-7 7 7-7 7"/></svg>
        <div><b id="turn"></b><small id="metres"></small></div>
      </div>
      <div id="timer">${icon('clock')}<span id="time"></span></div>
      <div class="meter">
        <div><strong id="speed"></strong> <em>km/h</em></div>
        <div class="ticks"><i id="pace"></i></div>
      </div>
      <div class="score">
        <div>${icon('flag')} 旗门 <b id="passed"></b></div>
        <div class="streak">${icon('boost')}<i></i><i></i><i></i></div>
      </div>
      <div id="cue" aria-live="polite"></div>
      <div id="hint"></div>
      <div id="touch">
        <div><button data-key="KeyA">❮</button><button data-key="KeyD">❯</button></div>
        <div><button data-key="Space">提车</button><button data-key="KeyS">刹车</button><button data-key="KeyW">踩踏</button></div>
      </div>
    </section>
    <div id="tools">
      ${tool('sound','音效 · M',icon('volume'))}
      ${tool('fullscreen','全屏',icon('expand'))}
      ${tool('camera','切换视角 · C',icon('camera'))}
      ${tool('pause','暂停 · Esc',icon('pause'))}
    </div>
    <section id="modal" hidden>
      <div class="panel" role="dialog" aria-modal="true" aria-labelledby="dialogTitle">
        <div class="brand">${logo}<span id="label"></span></div>
        <h2 id="dialogTitle"></h2>
        <div id="guide">
          <p>在倒计时结束前，冲过山脚村道的黑白方格拱门。</p>
          <div class="keys">${guide.map(([k,d])=>'<div><span>'+k.split(' ').map(key).join('')+'</span>'+d+'</div>').join('')}</div>
          <p>停止踩踏可顺坡滑行，方向键也能操控。连过 <b>3</b> 道橙色旗门可加速。绕开或跳过障碍，撞车罚时 <b>${C.crashPenalty} 秒</b>。</p>
        </div>
        <div id="stats"></div>
        <div class="actions">
          ${button('resume','继续骑行',true)}
          ${button('replay','再骑一次',true)}
          ${button('again','重新开始')}
          ${button('back','返回起点')}
          ${button('ok','知道了'+icon('next'),true)}
        </div>
        ${tool('close','关闭',icon('close'))}
      </div>
    </section>`
    el('fullscreen').hidden=!document.fullscreenEnabled
    document.addEventListener('fullscreenchange',()=>{
      el('fullscreen').innerHTML=icon(document.fullscreenElement?'contract':'expand')
    })
    this.preview(0)
  }
  preview(i:number){
    const {r}=this
    this.selected=i
    r.start(C.regions[i].s)
    r.mode='menu';r.v=0
    for(let j=0;j<C.regions.length;j++){
      el('stage'+j).setAttribute('aria-pressed',String(j===i))
    }
    txt('km',distance(C.length-r.s))
    txt('drop',Math.round(altitude(r.s)-altitude(C.length)).toLocaleString('en-US')+' m')
    txt('limit',clock(r.limit))
    this.show()
  }
  changeSound(){
    this.muted=!this.muted
    el('sound').innerHTML=icon(this.muted?'muted':'volume')
    el('sound').title=(this.muted?'开启':'关闭')+'音效 · M'
    el('sound').setAttribute('aria-label',el('sound').title)
  }
  start(){
    this.r.start(C.regions[this.selected].s)
    this.toast=this.finish=0
    this.message=''
    this.total=gates.filter(g=>g.s>=this.r.s).length
    el('marks').innerHTML=C.regions.slice(this.selected+1).map(v=>'<i style="left:'+100*(v.s-this.r.startAt)/(C.length-this.r.startAt)+'%"></i>').join('')
    this.show()
    this.tick(0)
  }
  show(){
    const {r,help}=this,live=r.mode==='riding',menu=r.mode==='menu',paused=r.mode==='paused',won=r.mode==='win'
    el('home').hidden=!menu
    el('home').inert=help
    el('hud').hidden=!live
    el('tools').hidden=!(live||menu)||help
    el('camera').hidden=el('pause').hidden=!live
    el('fullscreen').hidden=live||!document.fullscreenEnabled
    el('modal').hidden=(live||menu)&&!help
    if(el('modal').hidden)return
    txt('dialogTitle',help?'操作指南':paused?'骑行暂停':won?'成功冲线':'挑战超时')
    txt('label',help?'HOW TO RIDE':paused?'PAUSED':won?'FINISH':'TIME OUT')
    el('guide').hidden=el('ok').hidden=!help
    el('stats').hidden=el('back').hidden=help
    el('close').hidden=!help&&!paused
    el('resume').hidden=el('again').hidden=!paused
    el('replay').hidden=paused||help
    if(help)return
    let badge=''
    if(won){
      const entry='alpine-descent:best:'+r.startAt
      try{
        const best=Number(localStorage.getItem(entry))||Infinity
        if(r.time<best){
          localStorage.setItem(entry,String(r.time))
          badge='　·　本机新纪录'
        }else badge='　·　个人最佳 '+clock(best)
      }catch{ /* Private windows may block local storage. */ }
    }
    const metrics=[
      ['骑行距离',distance(r.s-r.startAt)],['总用时',clock(r.time)],
      ['最高时速',Math.round(3.6*r.peak)+' km/h'],['通过旗门',r.gates+' / '+this.total],
      ['成功越障',String(r.clean)],['撞车罚时','+'+r.hits*C.crashPenalty+' s']
    ]
    el('stats').innerHTML='<p>'+C.regions[this.selected].name+'　→　山脚终点'+
      (won?badge: '　·　还剩 '+distance(C.length-r.s))+'</p><div class="results">'+
      metrics.map(([k,v])=>'<div>'+k+'<strong>'+v+'</strong></div>').join('')+'</div>'+
      (paused?'<p>W 踩踏　A / D 压弯　S 刹车　空格 提车　C 视角</p>':won?'':'<p>尝试多踩踏，绕开障碍。也可以选择更靠近终点的出发点。</p>')
  }
  cue(id:Cue){
    const r=this.r
    if(id==='win'||id==='lost'){this.finish=id==='win'?1.32:.38;return}
    const labels:Partial<Record<Cue,string>>={
      hit:'撞车　+'+C.crashPenalty+' 秒',gate:r.streak===1?'通过旗门':'连过 '+r.streak+' 道旗门',boost:'连过 '+r.streak+' 道　加速！',
      zone:'0'+(r.zone+1)+'　'+C.regions[r.zone].name,clear:'完美越障',miss:'错过旗门'
    }
    if(!labels[id])return
    this.toast=id==='zone'?2.25:id==='hit'?1.8:id==='miss'?.72:1.04
    txt('cue',labels[id]!)
    el('cue').className=id
    el('cue').animate([{transform:'translateX(-50%) translateY(9px) scale(.85)'},{transform:'translateX(-50%) scale(1)'}],{duration:145})
  }
  private hint(){
    const r=this.r,e=r.target,s=r.s-r.startAt
    if(r.stunned>0)return '正在回到赛道'
    if(r.v<1.5)return key('W')+' 踩踏起步'
    if(r.edge)return '回到路中间'
    if(C.length-r.s<70)return '冲过方格终点！'
    if(e&&e.kind!=='gate'&&e.s-r.s<Math.max(10,r.v*C.warningTime)){
      if(e.kind==='ramp')return s<550?'对准木跳台，自动腾空':''
      if(e.kind==='cone')return e.u<0?'左侧路锥　向右避让':'右侧路锥　向左避让'
      const type=e.kind==='rock'?'岩石':e.kind==='log'?'倒木':'草垛'
      if(r.height>.05)return ''
      const d=e.s-r.s,eta=d/Math.max(1,r.v)
      const collision=Math.abs(r.u+r.du*Math.min(.23,eta)-e.u)<e.radius+.24
      if(!collision&&s>225)return ''
      if(collision&&eta<.65)return key('空格')+' 现在提车！'
      return type+' '+Math.ceil(d)+' m　'+key('空格')+' 提车或绕行'
    }
    if(matchMedia('(pointer:coarse)').matches&&s<24)return '踩踏加速，左右压弯'
    if(s<24)return key('W')+' 踩踏　'+key('A')+key('D')+' 压弯　'+key('S')+' 刹车'
    if(s<56)return '穿过橙色旗门，连过 3 道可加速'
    if(s<100)return '轻点方向键转向，按 '+key('S')+' 减速'
    if(s<132)return key('C')+' 切换视角　'+key('Esc')+' 暂停'
    return ''
  }
  tick(dt:number){
    const r=this.r
    if(this.finish>0){
      this.finish-=dt
      if(this.finish<=0)this.show()
      return
    }
    if(r.mode!=='riding')return
    this.toast-=dt
    el('cue').hidden=this.toast<=0
    const approaching=this.nav.update(r)
    el('bend').hidden=!approaching
    if(approaching){
      const left=approaching.direction<0
      el('bend').classList.toggle('left',left)
      el('bend').classList.toggle('slow',r.v>approaching.speed)
      txt('turn',(left?'左弯':'右弯')+(r.v>approaching.speed?'　减速':''))
      txt('metres',Math.ceil(approaching.s-r.s)+' m')
    }
    const h=matchMedia('(pointer:coarse)').matches?this.hint().replace(key('空格'),'').replace(key('W'),'').replace(key('S'),'刹车').replace(key('C')+' 切换视角　'+key('Esc')+' 暂停','右上角可切换视角或暂停'):this.hint()
    el('hint').classList.toggle('now',h.includes('现在'))
    if(this.message!==h){el('hint').innerHTML=this.message=h}
    el('hint').hidden=!h
    txt('where',C.regions[r.zone].name)
    txt('stageNo','0'+(r.zone+1))
    txt('left','距终点 '+(C.length-r.s>999?((C.length-r.s)/1000).toFixed(2)+' km':Math.ceil(C.length-r.s)+' m'))
    txt('altitude',Math.round(altitude(r.s))+' m')
    txt('time',clock(Math.ceil(r.remaining)))
    txt('speed',String(Math.round(r.v*3.6)))
    txt('passed',r.gates+' / '+this.total)
    el('timer').classList.toggle('urgent',r.remaining<30)
    el('hud').classList.toggle('collision',r.stunned>0)
    el('hud').classList.toggle('boosting',r.boost>0)
    el('bar').style.transform='scaleX('+(r.s-r.startAt)/(C.length-r.startAt)+')'
    el('pace').style.transform='scaleX('+clamp(r.v/25,0,1)+')'
    document.querySelectorAll('.streak i').forEach((e,i)=>e.classList.toggle('active',r.boost>0||i<r.streak%3))
  }
}
