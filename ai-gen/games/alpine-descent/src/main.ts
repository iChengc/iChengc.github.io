import './style.css'
import {Ride} from './ride'
import {View} from './view'
import {UI} from './ui'
import {Sound} from './sound'
import {config as C,clamp} from './config'

const sound=new Sound()
const view=new View(document.querySelector('#world')!)
const game=new Ride(id=>{
  sound.play(id)
  if(id==='hit')view.shake=1.5
  if(id==='land')view.shake=.56
  if(id==='jump'||id==='boost')view.shake=.28
  view.trails.burst(id,game)
  ui.cue(id)
})
const ui=new UI(game)
const start=()=>{view.reset();ui.start();sound.update(game)}
function pause(){
  if(game.mode!=='riding')return
  game.pause();sound.update(game);ui.show()
}
function toggle(){
  if(game.mode==='paused'){game.mode='riding';ui.show();sound.update(game)}
  else if(ui.help){ui.help=false;ui.show()}
  else pause()
}
function mute(){
  ui.changeSound()
  sound.setMuted(ui.muted)
}
function action(id:string,fn:()=>void){
  document.getElementById(id)!.onclick=()=>{
    sound.unlock()
    fn()
    sound.play('click')
  }
}
action('start',start)
action('replay',start)
action('again',start)
action('back',()=>ui.preview(ui.selected))
action('resume',toggle)
action('close',toggle)
action('ok',toggle)
action('pause',pause)
action('how',()=>{ui.help=true;ui.show()})
action('sound',mute)
action('camera',()=>game.press('KeyC'))
action('fullscreen',()=>{
  const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
  p.catch(()=>{document.getElementById('fullscreen')!.hidden=true})
})
C.regions.forEach((_,i)=>action('stage'+i,()=>ui.preview(i)))
document.querySelectorAll<HTMLElement>('[data-key]').forEach(el=>{
  const key=el.dataset.key!
  el.onpointerdown=e=>{
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    game.press(key)
    el.classList.add('down')
  }
  el.onlostpointercapture=()=>{game.keys.delete(key);el.classList.remove('down')}
  el.oncontextmenu=e=>e.preventDefault()
})
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  if(!['Escape','KeyP','KeyC','KeyR','KeyM','Enter','Space','KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return
  if((e.code==='Enter'||e.code==='Space')&&e.target instanceof HTMLButtonElement&&e.target.matches(':focus-visible')&&game.mode!=='riding')return
  e.preventDefault()
  if(e.repeat)return
  sound.unlock()
  switch(e.code){
    case 'Escape':case 'KeyP':toggle();break
    case 'KeyM':mute();break
    case 'KeyR':if(game.mode!=='menu')start();break
    case 'Enter':
      if(game.mode==='paused'||ui.help)toggle()
      else if(game.mode!=='riding')start()
      break
    default:
      if(game.mode==='menu'&&!ui.help&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
        ui.preview((ui.selected+(e.code==='ArrowLeft'?3:1))%4)
        sound.play('click')
      }else game.press(e.code)
  }
})
window.addEventListener('keyup',e=>game.keys.delete(e.code))
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
let last=0,bank=0,t=0,frames=0,elapsed=0
window.addEventListener('resize',()=>{
  if(game.mode==='paused'||ui.help)view.render(game,0,t)
})
function loop(ms:number){
  const dt=last?clamp((ms-last)*.001,0,.08):0
  last=ms
  if(game.mode!=='paused'&&!ui.help){
    bank+=dt;t+=dt
    while(bank>=C.step){game.step(C.step);bank-=C.step}
    sound.update(game)
    view.render(game,dt,t)
    ui.tick(dt)
    frames++;elapsed+=dt
    if(elapsed>2.5){
      const fps=frames/elapsed,old=view.dpr
      view.dpr=clamp(old+(fps<51?-.15:fps>58?.05:0),C.minDpr,Math.min(devicePixelRatio,C.maxDpr))
      if(old!==view.dpr)view.resize()
      elapsed=frames=0
    }
  }
  requestAnimationFrame(loop)
}
if(import.meta.env.DEV&&location.search.includes('qa'))Object.assign(window,{game,view,ui,sound})
requestAnimationFrame(loop)
