import {Vector3, MathUtils} from 'three'
import {Dial} from './dial'
import type {Session} from './session'
import type {View} from './view'
import {game as G} from './config'
import {turn,heading} from './motion'

const icon=(d:string,fill='none')=>`<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`
const speaker='M3 9v6h4l5 4V5L7 9H3 M16 8q4 4 0 8 M19 5q7 7 0 14'
const muted='M3 9v6h4l5 4V5L7 9H3 M16 9l6 6M22 9l-6 6'
const expand='M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5'
const book='M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14'
const gem=icon('M12 2L20 12 12 22 4 12Z M12 7L15 12 12 17 9 12Z','currentColor')
const mark=`<svg class="mark" viewBox="0 0 220 80" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true">
<path d="M7 40H50L80 54L99 54M213 40H170L140 54L121 54M63 32L84 43H94L83 31L56 25L71 34M157 32L136 43H126L137 31L164 25L149 34"/>
<path fill="currentColor" stroke="none" d="M31 15L76 25L87 36L57 28ZM189 15L144 25L133 36L163 28ZM76 44L96 46L99 51L85 49ZM144 44L124 46L121 51L135 49Z"/>
<circle cx="110" cy="35" r="23"/><path d="M110 3L115 22L128 35L116 48L110 71L104 48L92 35L105 22Z"/>
<path fill="currentColor" d="M110 20L117 35L110 51L103 35Z"/><path d="M85 19L90 23M135 19L130 23M98 7L100 12M122 7L120 12"/>
</svg>`
const el=<T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!
const button=(id:string,title:string,glyph:string)=>`<button class="tool" id="${id}" title="${title}" aria-label="${title}">${icon(glyph)}</button>`
const timeText=(time:number)=>[Math.floor(time/60),Math.floor(time%60)].map(n=>String(n).padStart(2,'0')).join(':')
const hints=[
  ['W A S D','移动 · 空中修正方向'],
  ['鼠标','转动视角，未锁定时按住右键拖动'],
  ['空格','跳跃 · 越过短距离断桥'],
  ['左键 / E','按住挂钩，松手飞出。连环处保持按住'],
  ['F','开启星盘，金针进入青色区域时再按 F'],
  ['支路','每区第二枚光种处按 F 探索，寻回记忆之羽'],
  ['Q','对准当前目标'],
  ['Esc / P','暂停游戏　 M 开关音效']
]
export class UI {
  dial=new Dial()
  help=false
  previousHint=''
  activePanel=''
  constructor(public run:Session,public view:View, public action:(id:string)=>void){
    el('#ui').innerHTML=`
      <div id="shade"></div><div id="flash"></div>
      <div id="home">
        ${mark}
        <h1>云海回响</h1>
        <div class="roman"><i></i>ECHOES ABOVE<i></i></div>
        <div class="buttons">
          <button id="start" class="primary"><span>开始旅程</span>${icon('M9 5L16 12 9 19')}</button>
          <button id="help" class="ghost">${icon(book)}操作指南</button>
        </div>
      </div>
      <div id="hud" hidden>
        <div id="quest"><div class="windmark">${mark}</div><div class="questcopy">
        <div id="region"></div><div id="goal"></div>
        <div id="progress"></div></div></div>
        <div id="clock">${icon('M6 3h12M6 21h12M7 3C7 10 11 10 12 12C13 10 17 10 17 3M7 21C7 14 11 14 12 12C13 14 17 14 17 21')}<span></span></div>
        <div id="marker"><b></b><i></i></div>
        <div id="optional" hidden></div>
        <div id="hint"></div>
        <div id="toast" hidden></div>
        <div id="keys"><kbd>WASD</kbd> 移动　<kbd>空格</kbd> 跳跃　<kbd>Q</kbd> 对准目标</div>
      </div>
      <div id="overlay" hidden><section></section></div>
      <div id="tools">
        ${button('audio','关闭音效',speaker)}
        ${button('fullscreen','切换全屏',expand)}
        ${button('pause','暂停游戏','M8 5v14M16 5v14')}
      </div>
      <div id="cinema" hidden><p>守望者听见了风的回响。</p></div>
    `
    el('#hud').append(this.dial.root)
    el('#ui').addEventListener('click',e=>{
      const btn=(e.target as Element).closest('button')
      if(btn){btn.blur();this.action(btn.id)}
    })
    this.sync()
  }
  sound(off:boolean){
    const b=el('#audio')
    b.innerHTML=icon(off?muted:speaker)
    b.title=off?'开启音效':'关闭音效'
    b.setAttribute('aria-label',b.title)
  }
  sync(){
    const s=this.run,m=s.mode
    const panel=this.help?'guide':m
    const playing=panel==='play'
    el('#home').hidden=panel!=='menu'
    el('#hud').hidden=!playing
    el('#pause').hidden=!playing
    el('#tools').hidden=m==='awakening'
    el('#cinema').hidden=m!=='awakening'
    if(m==='awakening')el('#cinema p').textContent=s.feathers.size===5?'风带回了五片记忆。欢迎回家，守望者。':'守望者听见了风的回响。'
    el('#shade').className=panel==='menu'?'menu':playing?'play':''
    const modal=el('#overlay')
    modal.hidden=panel==='menu'||playing||panel==='awakening'
    if(modal.hidden){this.activePanel='';return}
    if(this.activePanel===panel)return
    this.activePanel=panel
    const help=this.help,pause=m==='paused',win=m==='win'
    const title=help?'操作指南':pause?'旅程暂停':win?'巨像苏醒':'天光已尽'
    const desc=help?'在 15 分钟内收集光种，点亮五座风印，唤醒守望巨像。':pause?'时间已停在云海之上':win?'五座风印重燃，守望者再度睁开双眼。':'最后一线天光消散了，巨像仍在沉睡。'
    const primary=help?'back':pause?'resume':'restart'
    el('section').innerHTML=`
      ${mark}<h2>${title}</h2><p class="desc">${desc}</p>
      ${help?`<dl>${hints.map(([key,val])=>`<div><dt>${key}</dt><dd>${val}</dd></div>`).join('')}</dl>`:
        `<div class="stats"><div>${s.seals} / 5<label>风印</label></div><div>${timeText(G.seconds-s.time)}<label>消耗时间</label></div><div>${s.falls}<label>坠落</label></div></div>`}
      ${help?'':`<div class="awards">精准松手　${s.perfect} 次　　 记忆之羽　${s.feathers.size} / 5</div>`}
      <button class="primary" id="${primary}">${help?'返回':pause?'继续旅程':'再来一次'}</button>
      ${help?'':`<div class="sub">${pause?'<button id="help">操作指南</button><button id="restart">重新开始</button>':''}<button id="homeBtn">回到标题</button></div>`}
    `
  }
  guidance(){
    const s=this.run,p=s.player,k=(x:string)=>'<kbd>'+x+'</kbd>'
    if(s.cooldown>0)return '风印共鸣中…'
    if(s.tuning)return s.aligned?'现在按 '+k('F')+' · 点亮星盘':'金针进入青色区域时按 '+k('F')
    if(s.needFeather)return '走近金色的记忆之羽'
    if(s.needSeal)return s.distance<3.8?k('F')+' 开启风印星盘':'靠近祭坛中央的风印'
    if(s.needSeed){
      if(s.distance<1.96)return k('空格')+' 跳起摘取光种'
      return k('WASD')+' 靠近发光的光种'
    }
    if(s.next?.chain && (p.hook?.to===s.next||p.flying?.to===s.next))return '连环飞荡 · 持续按住 '+k('左键')+' 或 '+k('E')
    if(p.hook)return p.ready?'现在松手 · 顺风加速':'保持按住 · 等待松手时机'
    if(p.flying)return s.current.wind?'侧风 · '+k('A')+' / '+k('D')+' 修正落点':'飞行中 · '+k('WASD')+' 微调落点'
    if(!p.grounded && p.vel.y<-9)return '坠落时会回到最近的岛屿'
    if(!s.link){
      if(!p.grounded)return k('WASD')+' 调整落点'
      if(s.jumpNow)return '现在按 '+k('空格')+' · 向前跳'
      return k('W')+' 跑向金色箭头，再按 '+k('空格')+' 跳跃'
    }
    if(!s.canHook)return k('W')+' 向金环靠近'
    if(s.heldBack)return '松开钩爪，准备再次出发'
    return (s.next?.chain?'连环飞荡 · ':'')+'按住 '+k('左键')+' 或 '+k('E')+' 钩住金环'
  }
  draw(){
    const s=this.run
    el('#flash').style.opacity=String(s.flash*.72)
    if(s.mode!=='play')return
    this.dial.root.hidden=!s.tuning
    if(s.tuning)this.dial.update(s.angle,s.sector,s.tolerance,s.aligned,s.progress,s.rounds)
    el('#keys').hidden=s.tuning
    const opt=el('#optional')
    opt.hidden=!(s.optional || s.side>=0 && s.player.grounded)
    if(!opt.hidden){
      const content=s.optional?'<kbd>F</kbd> 可选支路 · 寻找记忆之羽':'<kbd>F</kbd> 返回主路'
      if(opt.innerHTML!==content)opt.innerHTML=content
    }
    el('#hint').classList.toggle('ready',s.tuning?s.aligned:s.player.ready||(!s.link&&!s.busy&&s.jumpNow))
    const text=(selector:string,val:string)=>{const e=el(selector);if(e.textContent!==val)e.textContent=val}
    text('#clock span',timeText(Math.ceil(s.time)))
    el('#clock').classList.toggle('urgent',s.time<90)
    text('#region',`0${s.chapter+1}　${G.chapters[s.chapter]}`)
    const count=s.seeds-s.chapter*3
    text('#goal',s.side>=0?(s.feathers.has(s.chapter)?'沿金环返回主路':'寻找记忆之羽'):count<3?'收集光种　'+count+' / 3':'点亮祭坛上的风印')
    const progress=el('#progress')
    if(progress.dataset.seals!==String(s.seals)){
      progress.dataset.seals=String(s.seals)
      progress.innerHTML='<span>风印</span>'+Array.from({length:5},(_,i)=>`<i class="${i<s.seals?'lit':''}">${gem}</i>`).join('')
    }
    const hint=this.guidance()
    if(this.previousHint!==hint){el('#hint').innerHTML=hint;this.previousHint=hint}
    el('#toast').hidden=s.ttl<=0
    if(s.ttl>0)text('#toast',s.toast)
    const marker=el('#marker'), p=s.player
    marker.hidden=s.tuning||s.cooldown>0||!!p.hook||!!p.flying||s.distance<2.1
    if(marker.hidden)return
    const pos=new Vector3().copy(s.link?.pivot??s.target)
    pos.y+=s.link?-1.95:s.needSeed?1.05:2.8
    const a=turn(heading(pos.clone().sub(p.pos))-s.input.yaw)
    const meters=Math.round(pos.distanceTo(p.pos))
    pos.project(this.view.camera)
    const out=pos.z>1||Math.abs(pos.x)>.91||Math.abs(pos.y)>.9
    let x=pos.x,y=pos.y
    if(pos.z>1){x=a>0?.9:-.9;y=0}
    const left=MathUtils.clamp(.5+x*.5,.07,.93),top=MathUtils.clamp(.5-y*.5,.14,.78)
    marker.style.left=left*100+'%';marker.style.top=top*100+'%'
    text('#marker b',(out?(a<0?'‹ ':'› '):'')+(s.link?'':s.needSeed?'光种 · ':s.needSeal?'祭坛 · ':'')+meters+' m')
    el('#marker i').hidden=!!s.link||out
  }
}
