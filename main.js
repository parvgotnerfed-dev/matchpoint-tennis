import {backup} from './relay.js?v=3'
let relay
import {input,match,tick,clamp,mix,side,untilContact} from './match.js?v=4'
import {arena} from './arena.js?v=4'
const $=s=>document.getElementById(s),now=()=>performance.now(),touch=()=>matchMedia('(any-pointer:coarse),(max-width:650px),(max-height:540px) and (max-width:960px)').matches
let audio,sound=true,bank,master,roomTone,noise
// The one bank is decoded once. Play only the range for this contact.
const clips=fetch(new URL('./court-fx.mp3',import.meta.url)).then(r=>r.ok?r.arrayBuffer():null).catch(()=>null)
function unlock(){
 if(!sound)return
 if(!audio){
 const C=window.AudioContext||window.webkitAudioContext;if(!C)return
 audio=new C({latencyHint:'interactive'})
 master=audio.createGain();master.gain.value=.85;master.connect(audio.destination)
 noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
 const a=noise.getChannelData(0)
 for(let n=0;n<a.length;n++)a[n]=2*Math.random()-1
 // Soft early reflections from opposite sides of the stadium.
 roomTone=audio.createBiquadFilter();roomTone.type='lowpass';roomTone.frequency.value=3550
 for(const [time,level,pan] of [[.058,.115,-.57],[.102,.067,.55]]){
 const delay=audio.createDelay(),gain=audio.createGain()
 delay.delayTime.value=time;gain.gain.value=level;roomTone.connect(delay).connect(gain)
 route(gain,master,pan)
 }
 clips.then(buf=>buf&&audio.decodeAudioData(buf)).then(data=>bank=data).catch(()=>{})
 }
 if(audio.state==='suspended')audio.resume().catch(()=>{})
}
function route(src,dest,pan){
 if(audio.createStereoPanner){
 const node=audio.createStereoPanner();node.pan.value=clamp(pan,-1,1);src.connect(node).connect(dest)
 }else src.connect(dest)
}
function fx(type,force=0,x=0,z=0){
 if(!audio||!sound)return
 const t=audio.currentTime,rand=()=>Math.random()-.5
 const p=clamp(force),pan=clamp(x*.096,-.67,.67),distance=clamp((12-z)/24)
 const bus=audio.createGain()
 bus.gain.value=1-.36*distance
 route(bus,master,pan)
 if(type!=='ui'&&type!=='point')bus.connect(roomTone)
 function sample(offset,duration,level,rate=1,delay=0,fade=0){
 if(!bank)return
 const src=audio.createBufferSource(),vol=audio.createGain(),start=t+delay
 src.buffer=bank;src.playbackRate.value=rate
 vol.gain.setValueAtTime(level,start)
 if(fade>0){vol.gain.setValueAtTime(level,start+duration/rate-fade);vol.gain.linearRampToValueAtTime(0,start+duration/rate)}
 src.connect(vol).connect(bus);src.start(start,offset,duration)
 }
 function air(hz,span,level,attack=.009){
 const src=audio.createBufferSource(),f=audio.createBiquadFilter(),amp=audio.createGain()
 src.buffer=noise;f.type='bandpass';f.Q.value=.84
 f.frequency.setValueAtTime(hz,t);f.frequency.exponentialRampToValueAtTime(hz*.37,t+span)
 amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(level,t+attack);amp.gain.exponentialRampToValueAtTime(.0001,t+span)
 src.connect(f).connect(amp).connect(bus);src.start(t,Math.random()*.5,span)
 }
 if(type==='hit'||type==='slice'){
 const slice=type==='slice'
 sample(rand()>0?0:.25,.24,.41+.48*p,.79+.18*p+rand()*.095)
 sample(.5,.23,.16+.20*p,.89+.22*p,.002)
 if(slice||!bank)air(4100,.127,.19)
 if(!bank)air(390,.09,.83,.002)
 }else if(type==='swing')air(1050+420*p,.148,.074+.112*p,.063)
 else if(type==='bounce'){
 sample(rand()>0?.5:.75,.245,.23+.048*clamp(force,0,6),.86+.14*rand())
 if(!bank)air(290,.095,.44,.003)
 }else if(type==='step')sample(rand()>0?1:1.5,.38,.047+.13*p,.95+rand()*.18,0,.105)
 else if(type==='slide'){sample(2,.49,.20,.94+rand()*.18,0,.18);air(2700,.25,.053,.032)}
 else if(type==='point'){
 const d=clamp(.87+.092*force,1,2.7)
 sample(2.5,d,.155+.011*clamp(force,0,13),1+rand()*.05,.22,.46)
 }else if(type==='net')air(1050,.17,.32)
 else air(2400,.043,.12,.002)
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
const feet=[{},{}]
let swingId=''
let level=1,m,draw,keys=[input(),input()],mode='',me=0,peer,conn,room='',timer,netTime=0,frames=[],lastEvent=0,epoch=0,again=false,them=false,onlineAt=0
const online=()=>mode==='host'||mode==='guest',levels=['Easy','Medium','Hard']
let held={},joy={x:0,z:0},dismiss=null
function clearInputs(){
 resetPad();held={};joy={x:0,z:0};$('stick').firstElementChild.style.transform=''
 keys.forEach(u=>Object.assign(u,{x:0,z:0,key:''}));resetAim()
}
function dialog(title,html,close){
 $('title').textContent=title;$('panel').innerHTML=html;$('shade').hidden=false;dismiss=close;$('close').hidden=!close
}
function hide(){$('shade').hidden=true;dismiss=null}
$('close').onclick=()=>dismiss?.()
const button=(id,title,alt=false)=>'<button id="'+id+'" class="act '+(alt?'alt':'')+'">'+title+'</button>'
function help(back){
 dialog('How to play','<p><b>Win the tiebreak.</b> First to 7, ahead by 2. The dot marks the server. Serve once, then switch every two points.</p><p><b>Move</b> with WASD, arrows or the thumbstick. On touchscreens, switch controls beside the sound button. Track the bounce ring. Release near the ball, up to half a second early.</p><p><b>Serve or hit</b> with Space or Hit. Tap for a soft shot, hold to load a drive. Release movement to stop. While charging, tap a direction for a gentle angle or hold it to aim wide. Forward plays deeper. A hard shot on the run can go out.</p><p><b>X</b> cuts a low slice. <b>C</b> lifts a lob. Let serves bounce once. Volley other shots or return before the second bounce.</p>'+button('done','Got it'),back)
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
 keys=[input(),input()];frames=[];lastEvent=0;swingId='';feet.forEach(f=>Object.assign(f,{step:0,speed:0,slide:0}));again=them=false;netTime=0;onlineAt=now()
 simTime=now();acc=0;clearInputs();hide();$('layout').hidden=mode==='local';$('game').hidden=$('pause').hidden=false;$('menu').hidden=true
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
 advance(now())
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
 simTime=now();acc=0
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
// Accumulate each direction for the exact time it was held, independently
// of paint speed or how often a phone delivers pointermove events.
const aimState=[{},{}]
function resetAim(){
 for(const a of aimState)Object.assign(a,{x:0,z:0,t:now()})
}
function sampleAim(i,t){
 const a=aimState[i],u=keys[i],elapsed=Math.max(0,t-a.t)
 for(const k of ['x','z']){
 const tau=!u[k]?62:82
 a[k]=mix(a[k],u[k],1-Math.exp(-elapsed/tau))
 }
 a.t=t;return a
}
function movement(){
 const t=now();advance(t)
 sampleAim(me,t);if(mode==='local')sampleAim(1,t)
 const ax=(a,b)=>(held[a]?1:0)-(held[b]?1:0)
 let u=keys[me],v=keys[1],dir=side(me)
 let x=ax('ArrowRight','ArrowLeft'),z=ax('ArrowDown','ArrowUp')
 if(mode==='local'){v.x=x;v.z=z;x=z=0}
 u.x=dir*clamp(joy.x+x+ax('KeyD','KeyA'),-1,1);u.z=dir*clamp(joy.z+z+ax('KeyS','KeyW'),-1,1)
 if((!joy.x&&!joy.z)||now()-netTime>20){sendKeys();if(mode==='guest')netTime=now()}
}
function hit(i,kind,down){
 if(!m||m.paused||m.phase==='over')return
 const t=now();advance(t)
 const u=keys[i]
 if(down&&!u.key){u.key=kind;u.start=t}
 if(!down&&u.key===kind){
 const a=sampleAim(i,t)
 u.kind=kind;u.power=clamp((t-u.start)/680);u.aim=a.x;u.depth=a.z;u.id++;u.key=''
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
 const distance=Math.hypot(x,z),length=clamp((distance/rect.width-.075)/.315)**1.28,d=Math.max(1,distance)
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
 const d=Math.hypot(x,z),prev=fingers.get(e.pointerId)||[0,0]
 // A distinct inner dead zone and different entry/exit angles keep a
 // horizontal thumb slide from flickering between straight and diagonal.
 const axis=(v,last)=>d<.115?0:Math.abs(v/d)>(last*v>0?.44:.57)?Math.sign(v):0
 const pair=[axis(x,prev[0]),axis(z,prev[1])]
 fingers.set(e.pointerId,pair)
 if(pair[0]!==prev[0]||pair[1]!==prev[1])updatePad()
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
 const time=untilContact(b,p,me)
 if(time<(me?.57:.45)&&time>-.04&&!p.queue)message=u.key?'Release now':touch()?'Tap Hit':'Hit · Space'
 else if(m.pts[0]+m.pts[1]===0&&!u.key)message=touch()?'Move to the ring and hold Hit':'Move with WASD or arrows · Hold Space'
 }
 if(p.miss&&m.phase==='flight'&&b.hitter!==me)message='Early swing'
 $('hint').classList.toggle('now',message==='Release now'||message==='Tap Hit'||message==='Hit · Space')
 put('hint',message);put($('hit').lastElementChild,ready&&mine?'Serve':'Hit')
 const charge=local?Math.max(p.charge,m.p[1].charge):u.key&&(ready&&mine||m.phase==='flight'&&b.hitter!==me)?clamp((now()-u.start)/680):0
 $('meter').hidden=!charge||m.phase==='point'
 if(charge){$('meter').lastChild.style.width=charge*100+'%';put($('meter').firstChild,charge<.31?'Soft':charge<.77?'Drive':'Power')}
 if(m.phase==='point'&&$('call').hidden){
 $('call').hidden=false;$('call').textContent=local?'Player '+(m.winner+1)+' scores':m.winner===me?'Your point':'Their point'
 const detail=document.createElement('small');detail.textContent=m.reason+'  ·  '+m.pts[me]+' – '+m.pts[1-me];$('call').append(detail)
 }else if(m.phase!=='point')$('call').hidden=true
 if(m.phase==='over')finish()
 const dir=side(me)
 for(const e of m.events)if(e.id>lastEvent){
 fx(e.type,e.power,dir*(e.x||0),dir*(e.z||0))
 if(e.type==='point'&&m.reason==='Net')fx('net')
 lastEvent=e.id
 }
 if(m.phase==='flight'||m.phase==='toss'){
 const r=m.phase==='toss'?m.server:1-b.hitter,h=m.p[r]
 const eta=m.phase==='toss'?.62-m.time:untilContact(b,h,r)
 const id=m.pts.join('-')+'/'+m.rally
 if(swingId!==id&&eta<.128&&eta>-.025&&(h.queue||m.phase==='toss')){
 swingId=id;fx('swing',h.queue?.power??m.shot?.power,dir*h.x,dir*h.z)
 }
 }
 m.p.forEach((person,i)=>{
 const f=feet[i],speed=Math.hypot(person.vx,person.vz)
 if(person.step<f.step)f.step=0
 if(person.step-f.step>=Math.PI){
 if(speed>1.4)fx('step',speed/6.35,dir*person.x,dir*person.z)
 f.step=person.step
 }
 if(f.speed>4.55&&speed<=4.55&&m.clock>f.slide){
 fx('slide',1,dir*person.x,dir*person.z);f.slide=m.clock+.46
 }
 f.speed=speed
 })
}
let last=now(),simTime=last,acc=0
// Consume the previous input up to the event before mutating it. A short tap
// entirely between frames still produces the same number of physics steps.
function advance(t){
 if(!m||mode==='guest')return
 const elapsed=clamp((t-simTime)/1000,0,.12)
 simTime=t
 if(m.paused||m.phase==='over'){acc=0;return}
 acc+=elapsed
 while(acc>=1/120){tick(m,keys,1/120);acc-=1/120}
}
function frame(t){
 requestAnimationFrame(frame)
 let dt=clamp((t-last)/1000,0,.12);last=t
 if(!m)return
 if(mode==='guest')interpolate(t)
 else advance(now())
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
