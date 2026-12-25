import './style.css'
import {game as G} from './config'
import {Input} from './input'
import {View} from './view'
import {UI} from './ui'
import {Session} from './session'
import {Relics} from './relics'
import {Effects} from './effects'
import {Sound} from './sound'

const canvas=document.querySelector('canvas')!
const sound=new Sound()
let muted=false
const input=new Input()
input.bind(canvas,press)
const session=new Session(input,(action,at)=>{
  if(action==='win'||action==='lose')document.exitPointerLock?.()
  effects.burst(action,at)
  sound.play(action)
  view.shake=action==='seal'?1:action==='land'?.62:.36
})
const view=new View(canvas,session.islands)
const relics=new Relics(view.scene,session)
const effects=new Effects(view.scene)
const ui=new UI(session,view,command)
let snap=true
function lock(){
  if(document.pointerLockElement!==canvas){
    // Embedded WebViews may deny pointer lock. Right-drag and arrow keys stay available.
    if(canvas.requestPointerLock)void canvas.requestPointerLock()?.catch(()=>{})
  }
}
function pause(){
  if(session.mode!=='play')return
  input.active=false
  input.clear()
  session.mode='paused'
  document.exitPointerLock?.()
  ui.sync()
}
function command(id:string){
  sound.unlock()
  if(id!=='audio')sound.play('click')
  switch(id){
    case 'audio':muted=!muted;sound.setMuted(muted);ui.sound(muted);if(!muted)sound.play('click');break
    case 'start':
    case 'restart':session.start();snap=true;lock();break
    case 'resume':session.mode='play';input.active=true;lock();break
    case 'help':ui.help=true;break
    case 'back':ui.help=false;break
    case 'pause':pause();break
    case 'homeBtn':
      session.start()
      session.mode='menu';input.active=false;session.flash=0
      break
    case 'fullscreen':
      if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
      else document.documentElement.requestFullscreen().catch(()=>{})
      break
  }
  ui.sync()
}
function press(code:string){
  if(ui.help){if(code==='Escape'||code==='Enter')command('back');return}
  if(code==='KeyM'){command('audio');return}
  if(code==='KeyP'||code==='Escape'){
    if(session.mode==='play')pause()
    else if(session.mode==='paused')command('resume')
    return
  }
  if(code==='Enter' && !(document.activeElement instanceof HTMLButtonElement)){
    if(session.mode==='menu')command('start')
    else if(session.mode==='paused')command('resume')
    else if(session.mode==='win'||session.mode==='lost')command('restart')
    return
  }
  if(code==='KeyR'&&session.mode==='paused'){command('restart');return}
  const prev=session.mode
  session.press(code)
  if(prev!==session.mode)ui.sync()
}
document.addEventListener('pointerlockchange',()=>{
  if(!document.pointerLockElement)pause()
})
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
let last=0,bank=0,t=0,frames=0,elapsed=0
function frame(ms:number){
  const dt=last?Math.min(.1,(ms-last)*.001):0
  last=ms
  const paused=session.mode==='paused'
  const step=paused?0:dt
  t+=step;bank+=step
  const prev=session.mode
  while(bank>=G.step){
    session.step(G.step)
    bank-=G.step
  }
  if(prev!==session.mode)ui.sync()
  const p=session.player
  if(session.mode==='menu')view.title(t)
  else if(session.mode==='win'||session.mode==='awakening')view.finale(session.outro)
  else if(!paused){view.follow(dt,p,input,snap);snap=false}
  relics.update(t,session,view.camera)
  sound.update(p.speed,session.mode==='play'||session.mode==='awakening')
  effects.update(step,t,p)
  const link=session.mode==='menu'?undefined:p.hook??(p.flying?(session.next?.chain?session.next.link:undefined):session.link)
  view.draw(step,t,p,link)
  ui.draw()
  if(!paused){
    frames++;elapsed+=dt
    if(elapsed>2.5){
      const fps=frames/elapsed
      const dpr=Math.max(G.minDpr,Math.min(view.dpr+(fps<51?-.16:fps>59?.04:0),G.maxDpr,devicePixelRatio))
      if(Math.abs(view.dpr-dpr)>.025){view.dpr=dpr;view.resize()}
      frames=elapsed=0
    }
  }
  requestAnimationFrame(frame)
}
if(import.meta.env.DEV && location.search.includes('qa')) Object.assign(window,{session,view,input,ui,sound})
requestAnimationFrame(frame)
