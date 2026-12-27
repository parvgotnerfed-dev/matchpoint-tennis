import {backup} from './relay.js?v=3'
let relay
import {input,match,tick,clamp,mix,side} from './match.js?v=3'
import {arena} from './arena.js?v=3'
const $=s=>document.getElementById(s),now=()=>performance.now(),touch=()=>matchMedia('(any-pointer:coarse),(max-width:650px),(max-height:540px) and (max-width:960px)').matches
let audio,sound=true,noise
function unlock(){
 if(!sound)return
 if(!audio){
 const C=window.AudioContext||window.webkitAudioContext;if(!C)return
 audio=new C();noise=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate)
 let a=noise.getChannelData(0);for(let n=0;n<a.length;n++)a[n]=2*Math.random()-1
 }
 if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function fx(type,force=0){
 if(!audio||!sound)return
 let t=audio.currentTime
 function pulse(hz,end,duration,volume,offset=0,noisy=false){
 const src=noisy?audio.createBufferSource():audio.createOscillator(),g=audio.createGain(),f=audio.createBiquadFilter(),start=t+offset
 if(noisy)src.buffer=noise
 f.type='bandpass';f.Q.value=1.2
 const pitch=noisy?f.frequency:src.frequency
 pitch.setValueAtTime(hz,start);pitch.exponentialRampToValueAtTime(end,start+duration)
 g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.005);g.gain.exponentialRampToValueAtTime(.0001,start+duration)
 if(noisy)src.connect(f).connect(g);else src.connect(g)
 g.connect(audio.destination);src.start(start);src.stop(start+duration)
 }
 let j=.96+.08*Math.random()
 if(type==='hit'||type==='slice'){
 pulse(235*j+65*force,83,.19,.46);pulse(632*j,407,.1,.1);pulse(type==='slice'?4900:2450,620,.18,.68,0,true);pulse(1150,600,.3,.085,.09,true)
 }else if(type==='bounce'){pulse(165*j,77,.135,.25);pulse(1300,400,.11,.3,0,true)}
 else if(type==='step')pulse(950*j,350,.19,.16,0,true)
 else if(type==='point'){for(let n=0;n<30+Math.min(force,10)*4;n++)pulse(800+Math.random()*1800,680,.18,.115,Math.random()*1.06,true);pulse(700,930,1.65,.2,.1,true)}
 else pulse(660,440,.055,.06)
}
document.addEventListener('pointerdown',unlock)
$('audio').onclick=()=>{sound=!sound;$('waves').setAttribute('d',sound?'M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14':'M16 9l6 6m0-6-6 6');if(sound){unlock();fx('ui')}else audio?.suspend()}
const full=()=>document.fullscreenElement||document.webkitFullscreenElement
const root=document.documentElement
const requestFull=root.requestFullscreen||root.webkitRequestFullscreen
let autoFull=false,layout='arrows'
try{layout=localStorage.getItem('matchpoint.pad')==='stick'?'stick':'arrows'}catch{}
async function enterFull(auto=true){
 if((auto&&!touch())||!requestFull||full()||matchMedia('(display-mode: fullscreen)').matches)return
 try{
 await requestFull.call(root,{navigationUI:'hide'})
 autoFull=auto
 if(touch()&&full())try{await screen.orientation?.lock?.('landscape')}catch{}
 }catch{
 if(!auto){
 const note=document.createElement('div')
 note.id='fullNote';note.setAttribute('role','status')
 note.textContent='Fullscreen blocked by this browser. Try opening the game from your home screen.'
 $('fullNote')?.remove();document.body.append(note);setTimeout(()=>note.remove(),3700)
 }
 }
}
function leaveFull(){
 autoFull=false
 try{screen.orientation?.unlock?.()}catch{}
 if(full())try{(document.exitFullscreen||document.webkitExitFullscreen).call(document)?.catch(()=>{})}catch{}
}
$('expand').onclick=()=>full()?leaveFull():enterFull(false)
$('expand').hidden=!requestFull||document.fullscreenEnabled===false&&!document.webkitFullscreenEnabled
function fullChange(){
 $('expand').setAttribute('aria-label',full()?'Exit fullscreen':'Fullscreen')
 if(!full()&&autoFull){autoFull=false;if(m&&!m.paused&&m.phase!=='over')pause(true)}
}
for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,fullChange)
function applyLayout(){
 root.dataset.layout=layout
 $('layout').setAttribute('aria-label',layout==='stick'?'Use arrows':'Use joystick')
 $('layout').title=$('layout').getAttribute('aria-label')
 if($('swap'))$('swap').textContent=layout==='stick'?'Use arrows':'Use joystick'
 try{localStorage.setItem('matchpoint.pad',layout)}catch{}
}
function swap(){
 clearInputs();layout=layout==='stick'?'arrows':'stick';applyLayout();fx('ui')
}
$('layout').onclick=swap
applyLayout()
const fingers=new Map()
let stickPointer=null
function resetPad(){
 fingers.clear();stickPointer=null
 for(const el of $('pad').children)el.classList.remove('lit')
 for(const id of ['lob','slice','hit'])$(id).classList.remove('lit')
}
let level=1,m,draw,keys=[input(),input()],mode='',me=0,peer,conn,room='',timer,netTime=0,frames=[],lastEvent=0,lastStep=0,epoch=0,again=false,them=false,onlineAt=0
const online=()=>mode==='host'||mode==='guest',levels=['Easy','Medium','Hard']
let held={},joy={x:0,z:0},dismiss=null
function clearInputs(){
 resetPad();held={};joy={x:0,z:0};$('stick').firstElementChild.style.transform=''
 keys.forEach(u=>Object.assign(u,{x:0,z:0,key:''}))
}
function dialog(title,html,close){
 $('title').textContent=title;$('panel').innerHTML=html;$('shade').hidden=false;dismiss=close;$('close').hidden=!close
}
function hide(){$('shade').hidden=true;dismiss=null}
$('close').onclick=()=>dismiss?.()
const button=(id,title,alt=false)=>'<button id="'+id+'" class="act '+(alt?'alt':'')+'">'+title+'</button>'
function help(back){
 dialog('How to play','<p><b>Win the tiebreak.</b> First to 7, ahead by 2. The dot marks the server. Serve once, then switch every two points.</p><p><b>Move</b> with WASD, arrows or the thumbstick. On touchscreens, switch controls beside the sound button. Track the bounce ring. Release near the ball, up to half a second early.</p><p><b>Serve or hit</b> with Space or Hit. Tap for a soft shot, hold to load a drive. Aim left or right as you release. Forward plays deeper. A hard shot on the run can go out.</p><p><b>X</b> cuts a low slice. <b>C</b> lifts a lob. Let serves bounce once. Volley other shots or return before the second bounce.</p>'+button('done','Got it'),back)
 $('done').onclick=back
}
$('how').onclick=()=>help(hide)
Array.from($('level').children).forEach((el,i)=>el.onclick=()=>{
 level=i;fx('ui');Array.from($('level').children).forEach((e,j)=>e.setAttribute('aria-pressed',String(i===j)))
})
function disconnect(){
 clearTimeout(timer);const p=peer,c=conn;peer=conn=null;room='';relay?.close();relay=null;c?.close();p?.destroy()
}
function home(){
 $('layout').hidden=true
 if(autoFull)leaveFull()
 disconnect();m=null;mode='';me=0;hide();clearInputs();$('menu').hidden=false;$('game').hidden=$('pause').hidden=true
 if(location.hash)history.replaceState({},'',location.pathname+location.search)
}
function start(kind,initial,replay=false){
 const first=replay&&m?1-m.first:0

 if(!draw){try{draw=arena($('court'))}catch(err){console.error(err);dialog('Court unavailable','<p>Reload in a browser with Canvas or WebGL support to play.</p>',home);return}}
 mode=kind;me=mode==='guest'?1:0;m=initial||match(kind==='ai'?level:kind==='local'?-2:-1,first)
 keys=[input(),input()];frames=[];lastStep=lastEvent=0;again=them=false;netTime=0;onlineAt=now()
 clearInputs();hide();$('layout').hidden=mode==='local';$('game').hidden=$('pause').hidden=false;$('menu').hidden=true
 $('mobile').style.visibility=mode==='local'?'hidden':''
 $('n0').textContent=mode==='local'?'Player 1':'You'
 $('n1').textContent=mode==='local'?'Player 2':mode==='ai'?'AI · '+levels[level]:'Rival'
 document.activeElement.blur()
 $('score').classList.toggle('reverse',!!me)
 $('call').hidden=$('meter').hidden=true
 if(kind==='host'){epoch++;sendState()}
}
$('ai').onclick=()=>{enterFull();fx('ui');start('ai')}
function lobby(code=''){
 disconnect()
 dialog('Multiplayer',button('create','Create room')+'<form id="form"><input id="code" maxlength="6" autocomplete="off" placeholder="Room code" aria-label="Room code" required pattern="[a-zA-Z0-9]{6}">'+button('join','Join',true)+'</form><hr>'+button('here','Same keyboard',true)+'<p>Share a room code or use one keyboard. If direct play fails, the game tries an encrypted relay.</p>',home)
 $('code').value=code;$('create').onclick=()=>openRoom('')
 $('form').onsubmit=e=>{e.preventDefault();openRoom($('code').value.toUpperCase())}
 $('here').onclick=()=>{
 dialog('Two players','<p><b>Player 1 · near court</b><br>WASD to run. Space to serve or hit. X for slice and C for lob.</p><p><b>Player 2 · far court</b><br>Arrow keys to run. Enter to serve or hit. K for slice and L for lob.</p><p>Tap for a soft shot or hold for power. Aim with your movement keys on release.</p>'+button('begin','Start match'),()=>lobby())
 $('begin').onclick=()=>{enterFull();start('local')}
 }
}
$('multi').onclick=()=>lobby()
function failed(reason){
 $('layout').hidden=true
 disconnect();m=null;mode='';$('game').hidden=$('pause').hidden=true;$('menu').hidden=false
 dialog('Connection','<p>'+reason+'</p>'+button('retry','Multiplayer')+button('back','Main menu',true),home)
 $('retry').onclick=()=>lobby();$('back').onclick=home
}
function send(data){if(conn?.open)conn.send(data)}
function openRoom(code){
 enterFull()
 disconnect();let host=!code,abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 room=code||Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>abc[v%abc.length]).join('')
 dialog(host?'Creating room':'Joining room','<p>Connecting to the court…</p>',()=>lobby())
 if(!window.Peer){failed('The connection service could not load. Try again or play on one keyboard.');return}
 let shown=false
 const id='matchpoint-clay-3-'+room
 let p=peer=new Peer(host?id:'mpt-guest-'+crypto.randomUUID(),{debug:0,secure:true})
 timer=setTimeout(()=>failed('Could not connect. Check the room code and try another network.'),18000)
 p.on('error',err=>{if(p===peer&&!conn&&err.type==='unavailable-id')failed('That code was already taken. Create another room.')})
 function attach(c){
 if(p!==peer||conn){c.close();return}
 c.on('open',()=>{
 if(p!==peer||conn){c.close();return}
 conn=c;clearTimeout(timer);onlineAt=now()
 if(c.relay)p.destroy()
 else relay?.close()
 if(host)start('host')
 else timer=setTimeout(()=>failed('The host did not start the match.'),12000)
 })
 c.on('data',data=>{if(conn!==c||!data)return
 onlineAt=now()
 if(!host&&data.type==='state'){syncState(data);return}
 if(!m||data.epoch!==epoch)return
 if(host&&data.type==='keys'){
 const v=data.u
 if(!v||![v.x,v.z,v.power,v.aim,v.depth,v.id].every(Number.isFinite))return
 keys[1]={x:clamp(v.x,-1,1),z:clamp(v.z,-1,1),power:clamp(v.power),id:v.id,aim:clamp(v.aim,-1,1),depth:clamp(v.depth,-1,1),kind:['hit','slice','lob'].includes(v.kind)?v.kind:'hit',key:v.key?'hit':''}
 }
 if(host&&data.type==='keys'&&(m.phase==='over'||m.paused)&&data.round===(m.voteRound||0)&&them!==!!data.vote){
 them=!!data.vote;if(them&&$('done'))pauseUI();showVotes();checkVotes()
 }
 if(data.type==='pause'&&host&&m.phase!=='over')setPaused(!!data.value)
 })
 const lost=()=>{if(c===conn)failed('Your opponent disconnected. Create a new room to reconnect.')}
 c.on('close',lost);c.on('error',lost)
 }
 p.on('connection',c=>{if(host)attach(c);else c.close()})
 p.on('open',()=>{
 if(p!==peer||conn)return
 if(!host){attach(p.connect(id,{reliable:true,serialization:'json'}));return}
 showRoom()
 })
 relay=backup(room,host,showRoom,attach)
 function showRoom(){
 if(p!==peer||shown||conn)return
 shown=true;clearTimeout(timer)
 dialog('Your room','<output>'+room+'</output><p>Waiting for a player. Send the invite link or share this room code.</p>'+button('copy','Copy invite link')+button('cancel','Cancel',true),()=>lobby())
 $('cancel').onclick=()=>lobby();$('copy').onclick=async()=>{
 const link=location.href.split('#')[0]+'#room='+room
 try{await navigator.clipboard.writeText(link);if($('copy'))$('copy').textContent='Link copied'}catch{if($('copy')){$('copy').outerHTML='<input aria-label="Invite link" readonly id="link" style="width:100%;text-transform:none">';$('link').value=link;$('link').select()}}
 }
 }
}
function sendKeys(){if(mode==='guest'&&m)send({type:'keys',epoch,u:keys[1],vote:again,round:m.voteRound||0})}
function sendState(){send({type:'state',epoch,m,vote:again})}
function syncState(data){
 const next=data.m
 if(!m||data.epoch>epoch){
 clearTimeout(timer);epoch=data.epoch;start('guest',next)
 if(next.paused)pauseUI()
 sendKeys()
 }
 if(data.epoch!==epoch)return
 const resume=m.paused!==next.paused,change=next.phase!==m.phase||next.seq!==m.seq||resume
 if(resume)again=false
 if(change){m=next;frames=[]}
 if(resume)pauseUI()
 if(them!==!!data.vote){them=!!data.vote;if(them&&$('done'))pauseUI();showVotes()}
 frames.push({t:now(),state:next});if(frames.length>7)frames.shift()
}
function interpolate(t){
 if(!frames.length)return
 const target=t-(conn?.relay?58:30)
 while(frames.length>1&&frames[1].t<=target)frames.shift()
 const [a,b]=frames;m=a.state
 if(m.paused||m.phase==='over')return
 if(!b){
 // Bridge small gaps only. Never predict a hit, line call or bounce.
 const dt=clamp((target-a.t)/1000,0,conn?.relay?.09:.046)
 if(!dt)return
 const ball=m.b
 if(m.phase==='flight'){
 const k=(1-Math.exp(-.32*dt))/.32
 m={...m,b:{...ball,x:ball.x+ball.vx*k,z:ball.z+ball.vz*k,y:Math.max(.034,ball.y+ball.vy*dt-.5*ball.g*dt*dt)}}
 }
 m={...m,clock:m.clock+dt,time:m.time+dt,p:m.p.map(p=>({...p,x:p.x+p.vx*dt,z:p.z+p.vz*dt,step:p.step+Math.hypot(p.vx,p.vz)*dt*2.29,swing:p.swing+dt}))}
 return
 }
 const f=clamp((target-a.t)/Math.max(1,b.t-a.t))
 const blend=(u,v,props)=>{let o={...u};for(let key of props)o[key]=mix(u[key],v[key],f);return o}
 m={...blend(m,b.state,['clock','time']),b:blend(m.b,b.state.b,['x','y','z']),p:m.p.map((p,i)=>blend(p,b.state.p[i],['x','z','vx','vz','swing','step','charge','wind']))}
}
function pauseUI(){
 clearInputs()
 if(!m.paused){hide();return}
 dialog('Paused',button('resume','Resume')+(online()?button('again','Request rematch',true)+'<p id="waiting" role="status"></p>':'')+(touch()&&mode!=='local'?button('swap','Movement',true):'')+button('instructions','Controls',true)+button('leave','Leave match',true),()=>pause(false))
 $('resume').onclick=()=>pause(false);$('leave').onclick=home;$('instructions').onclick=()=>help(pauseUI)
 if($('swap')){$('swap').onclick=swap;applyLayout()}
 if(online())showVotes()
}
function pause(value){
 if(!m||m.phase==='over')return
 if(!value)enterFull()
 if(mode==='guest')send({type:'pause',epoch,value})
 else setPaused(value)
}
function setPaused(value){
 if(m.paused===value)return
 m.paused=value;again=them=false;m.voteRound=(m.voteRound||0)+1
 pauseUI();if(online())sendState()
}
$('pause').onclick=()=>pause(true)
function showVotes(){
 const btn=$('again')
 if(!btn)return
 btn.textContent=again?'Cancel request':them?'Accept rematch':m.paused?'Request rematch':'Rematch'
 btn.classList.toggle('alt',again||m.paused&&!them)
 $('waiting').textContent=again?'Waiting for your opponent…':them?'Your opponent wants a rematch.':''
 btn.onclick=()=>{
 if(!online()){enterFull();start(mode,null,true);return}
 if(!again)enterFull()
 again=!again
 showVotes()
 if(mode==='host')checkVotes()
 else sendKeys()
 }
}
function checkVotes(){
 if(!m.paused&&m.phase!=='over')return
 if(again&&them)start('host',null,true)
 else sendState()
}
function finish(){
 if(!$('shade').hidden)return
 const who=mode==='local'?'Player '+(1+m.winner)+' wins':m.winner===me?'Victory':'Defeat'
 dialog(who,'<div class="result"><div><span>'+ $('n0').textContent+'</span><strong>'+m.pts[me]+'</strong></div><i>–</i><div><span>'+$('n1').textContent+'</span><strong>'+m.pts[1-me]+'</strong></div></div><div class="stats"><span>Best rally<b>'+m.best+(m.best===1?' shot':' shots')+'</b></span><span>Top speed<b>'+m.fastest+' km/h</b></span></div>'+button('again','Rematch')+'<p id="waiting" role="status"></p>'+button('leave','Main menu',true),home)
 $('leave').onclick=home;showVotes()
}
const moves=['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const shots={Space:'hit',KeyX:'slice',KeyC:'lob',Enter:'hit',KeyK:'slice',KeyL:'lob'}
function movement(){
 const ax=(a,b)=>(held[a]?1:0)-(held[b]?1:0)
 let u=keys[me],v=keys[1],dir=side(me)
 let x=ax('ArrowRight','ArrowLeft'),z=ax('ArrowDown','ArrowUp')
 if(mode==='local'){v.x=x;v.z=z;x=z=0}
 u.x=dir*clamp(joy.x+x+ax('KeyD','KeyA'),-1,1);u.z=dir*clamp(joy.z+z+ax('KeyS','KeyW'),-1,1)
 if((!joy.x&&!joy.z)||now()-netTime>20){sendKeys();if(mode==='guest')netTime=now()}
}
function hit(i,kind,down){
 if(!m||m.paused||m.phase==='over')return
 const u=keys[i]
 if(down&&!u.key){u.key=kind;u.start=now()}
 if(!down&&u.key===kind){
 u.kind=kind;u.power=clamp((now()-u.start)/680);u.aim=u.x;u.depth=u.z;u.id++;u.key=''
 }
 sendKeys()
}
function key(e){
 const down=e.type==='keydown',k=e.code
 if(down&&k==='Escape'&&!e.repeat){if(dismiss)dismiss();else if(m)pause(true);return}
 if(!m||m.paused||m.phase==='over'||(!moves.includes(k)&&!shots[k]))return
 e.preventDefault();if(e.repeat)return;unlock()
 held[k]=down;movement()
 if(shots[k])hit(mode==='local'&&['Enter','KeyK','KeyL'].includes(k)?1:me,shots[k],down)
}
window.addEventListener('keydown',key);window.addEventListener('keyup',key)
window.addEventListener('blur',()=>{clearInputs();if(m&&!online()&&!m.paused)pause(true)})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&m&&!m.paused)pause(true)})
const stick=$('stick'),pad=$('pad')
function moveStick(e){
 const rect=stick.getBoundingClientRect(),x=e.clientX-rect.x-rect.width/2,z=e.clientY-rect.y-rect.height/2
 const distance=Math.hypot(x,z),length=clamp((distance/rect.width-.06)/.24),d=Math.max(1,distance)
 joy.x=x/d*length;joy.z=z/d*length
 stick.firstElementChild.style.transform='translate('+joy.x*rect.width*.28+'px,'+joy.z*rect.height*.28+'px)'
 movement()
}
stick.onpointerdown=e=>{if(stickPointer!==null)return;stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e)}
stick.onpointermove=e=>{if(e.pointerId===stickPointer)moveStick(e)}
stick.onlostpointercapture=e=>{if(e.pointerId!==stickPointer)return;stickPointer=null;joy.x=joy.z=0;stick.firstElementChild.style.transform='';movement()}
function pressPad(e){
 const rect=pad.getBoundingClientRect()
 const x=(e.clientX-rect.left)/rect.width-.5,z=(e.clientY-rect.top)/rect.height-.5
 const d=Math.max(.11,Math.hypot(x,z))
 fingers.set(e.pointerId,[Math.abs(x/d)>.42?Math.sign(x):0,Math.abs(z/d)>.42?Math.sign(z):0])
 updatePad()
}
function updatePad(){
 joy.x=joy.z=0
 for(const [x,z] of fingers.values()){joy.x+=x;joy.z+=z}
 const on=[joy.z<0,joy.x>0,joy.z>0,joy.x<0]
 Array.from(pad.children).forEach((b,i)=>b.classList.toggle('lit',on[i]))
 movement()
}
pad.onpointerdown=e=>{e.preventDefault();pad.setPointerCapture(e.pointerId);pressPad(e)}
pad.onpointermove=e=>{if(fingers.has(e.pointerId))pressPad(e)}
pad.onlostpointercapture=e=>{if(fingers.delete(e.pointerId))updatePad()}
for(let k of ['hit','slice','lob']){
 const el=$(k)
 el.onpointerdown=e=>{
 if(keys[me].key)return
 e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add('lit');hit(me,k,true)
 }
 el.onpointercancel=()=>{if(keys[me].key===k)keys[me].key=''}
 el.onlostpointercapture=()=>{el.classList.remove('lit');hit(me,k,false)}
}
$('game').oncontextmenu=e=>e.preventDefault()
function put(id,t){const el=typeof id==='string'?$(id):id;if(el.textContent!==String(t))el.textContent=t}
function hud(){
 const b=m.b,u=keys[me],p=m.p[me],ready=m.phase==='ready',local=mode==='local',mine=m.server===me
 for(let i=0;i<2;i++){
 let j=i?1-me:me;put('s'+i,m.pts[j]);$('n'+i).classList.toggle('serve',m.server===j)
 }
 put('status',m.phase==='point'?m.reason:Math.max(...m.pts)>=6&&m.pts[0]!==m.pts[1]?'Match point':m.rally>1?m.rally+' shots':'First to 7  ·  Win by 2')
 $('speed').hidden=!m.speed
 if(m.speed){put($('speed').firstChild,m.lastShot);put($('speed').querySelector('b'),m.speed)}
 let message=''
 if(ready){
 message=local?(mine?'P1 · Space':'P2 · Enter')+' to serve':mine?(touch()?'Hold Serve, then release':'Hold Space, release to serve'):'Opponent serving'
 }else if(m.phase==='flight'&&b.hitter!==me&&!local){
 let dist=(p.z-b.z)*side(me),time=dist/Math.max(1,Math.abs(b.vz))
 if(time<(me?.55:.46)&&time>-.04&&!p.queue)message=u.key?'Release now':touch()?'Tap Hit':'Hit · Space'
 else if(m.pts[0]+m.pts[1]===0&&!u.key)message=touch()?'Move to the ring and hold Hit':'Move with WASD or arrows · Hold Space'
 }
 if(p.miss&&m.phase==='flight'&&b.hitter!==me)message='Early swing'
 $('hint').classList.toggle('now',message==='Release now'||message==='Tap Hit'||message==='Hit · Space')
 put('hint',message);put($('hit').lastElementChild,ready&&mine?'Serve':'Hit')
 const charge=local?Math.max(p.charge,m.p[1].charge):mode==='guest'&&u.key?clamp((now()-u.start)/680):p.charge
 $('meter').hidden=!charge||m.phase==='point'
 if(charge){$('meter').lastChild.style.width=charge*100+'%';put($('meter').firstChild,charge<.31?'Soft':charge<.77?'Drive':'Power')}
 if(m.phase==='point'&&$('call').hidden){
 $('call').hidden=false;$('call').textContent=local?'Player '+(m.winner+1)+' scores':m.winner===me?'Your point':'Their point'
 const detail=document.createElement('small');detail.textContent=m.reason+'  ·  '+m.pts[me]+' – '+m.pts[1-me];$('call').append(detail)
 }else if(m.phase!=='point')$('call').hidden=true
 if(m.phase==='over')finish()
 for(const e of m.events)if(e.id>lastEvent){fx(e.type,e.power);lastEvent=e.id}
 if(p.step-lastStep>Math.PI){fx('step');lastStep=p.step}
 if(lastStep>p.step)lastStep=0
}
let last=now(),acc=0
function frame(t){
 requestAnimationFrame(frame)
 let dt=clamp((t-last)/1000,0,.12);last=t
 if(!m)return
 if(mode==='guest')interpolate(t)
 else{acc+=dt;while(acc>=1/120){tick(m,keys,1/120);acc-=1/120}}
 const idle=m.phase==='ready'&&!keys.some(u=>u.key||u.x||u.z)&&!m.p.some(p=>Math.abs(p.vx)+Math.abs(p.vz)>.01)
 if(online()&&t-netTime>=(m.paused||m.phase==='over'||idle?320:conn?.relay?72:30)){
 if(t-onlineAt>20000){failed('The connection timed out. Keep both game tabs open while playing.');return}
 if(mode==='guest')sendKeys()
 else sendState()
 netTime=t
 }
 if(!m.paused){hud();if(m.phase!=='over')draw(m,me,dt)}
}
setInterval(()=>{
 if(online()&&document.hidden&&conn?.open){
 if(mode==='guest')sendKeys()
 else sendState()
 }
},1600)
requestAnimationFrame(frame)
if(/^#room=[A-Z0-9]{6}$/i.test(location.hash))lobby(location.hash.slice(6))
