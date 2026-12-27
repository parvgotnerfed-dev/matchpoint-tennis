import {backup} from './relay.js'
let relay
import {input,match,tick,clamp,mix,side} from './match.js'
import {arena} from './arena.js?v=2'
const $=s=>document.getElementById(s),now=()=>performance.now(),touch=()=>matchMedia('(pointer:coarse),(max-width:650px)').matches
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
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
if(!document.fullscreenEnabled)$('expand').hidden=true
let level=1,m,draw,keys=[input(),input()],mode='',me=0,peer,conn,room='',timer,netTime=0,frames=[],lastEvent=0,lastStep=0,epoch=0,again=false,them=false,onlineAt=0
const online=()=>mode==='host'||mode==='guest',levels=['Easy','Medium','Hard']
let held={},joy={x:0,z:0},dismiss=null
function clearInputs(){
 held={};joy={x:0,z:0};$('stick').firstElementChild.style.transform=''
 keys.forEach(u=>Object.assign(u,{x:0,z:0,key:''}))
}
function dialog(title,html,close){
 $('title').textContent=title;$('panel').innerHTML=html;$('shade').hidden=false;dismiss=close;$('close').hidden=!close
}
function hide(){$('shade').hidden=true;dismiss=null}
$('close').onclick=()=>dismiss?.()
const button=(id,title,alt=false)=>'<button id="'+id+'" class="act '+(alt?'alt':'')+'">'+title+'</button>'
function help(back){
 dialog('How to play','<p><b>Win the tiebreak.</b> First to 7, ahead by 2. The dot marks the server. Serve once, then switch every two points.</p><p><b>Move</b> with WASD, arrows or the thumbstick. Track the bounce ring. Release near the ball, up to half a second early.</p><p><b>Serve or hit</b> with Space or Hit. Tap for a soft shot, hold to load a drive. Aim left or right as you release. Forward plays deeper. A hard shot on the run can go out.</p><p><b>X</b> cuts a low slice. <b>C</b> lifts a lob. Let serves bounce once. Volley other shots or return before the second bounce.</p>'+button('done','Got it'),back)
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
 disconnect();m=null;mode='';me=0;hide();clearInputs();$('menu').hidden=false;$('game').hidden=$('pause').hidden=true
 if(location.hash)history.replaceState({},'',location.pathname+location.search)
}
function start(kind,initial){
 if(!draw){try{draw=arena($('court'))}catch(err){console.error(err);dialog('Court unavailable','<p>Reload in a browser with Canvas or WebGL support to play.</p>',home);return}}
 mode=kind;me=mode==='guest'?1:0;m=initial||match(kind==='ai'?level:kind==='local'?-2:-1)
 keys=[input(),input()];frames=[];lastStep=lastEvent=0;again=them=false;netTime=0;onlineAt=now()
 clearInputs();hide();$('game').hidden=$('pause').hidden=false;$('menu').hidden=true
 $('mobile').style.visibility=mode==='local'?'hidden':''
 $('n0').textContent=mode==='local'?'Player 1':'You'
 $('n1').textContent=mode==='local'?'Player 2':mode==='ai'?'AI · '+levels[level]:'Rival'
 document.activeElement.blur()
 if(kind==='host')send({type:'start',m,epoch:++epoch})
}
$('ai').onclick=()=>{fx('ui');start('ai')}
function lobby(code=''){
 disconnect()
 dialog('Multiplayer',button('create','Create room')+'<form id="form"><input id="code" maxlength="6" autocomplete="off" placeholder="Room code" aria-label="Room code" required pattern="[a-zA-Z0-9]{6}">'+button('join','Join',true)+'</form><hr>'+button('here','Same keyboard',true)+'<p>Share a room code or use one keyboard. If direct play fails, the game tries an encrypted relay.</p>',home)
 $('code').value=code;$('create').onclick=()=>openRoom('')
 $('form').onsubmit=e=>{e.preventDefault();openRoom($('code').value.toUpperCase())}
 $('here').onclick=()=>{
 dialog('Two players','<p><b>Player 1 · near court</b><br>WASD to run. Space to serve or hit. X for slice and C for lob.</p><p><b>Player 2 · far court</b><br>Arrow keys to run. Enter to serve or hit. K for slice and L for lob.</p><p>Tap for a soft shot or hold for power. Aim with your movement keys on release.</p>'+button('begin','Start match'),()=>lobby())
 $('begin').onclick=()=>start('local')
 }
}
$('multi').onclick=()=>lobby()
function failed(reason){
 disconnect();m=null;mode='';$('game').hidden=$('pause').hidden=true;$('menu').hidden=false
 dialog('Connection','<p>'+reason+'</p>'+button('retry','Multiplayer')+button('back','Main menu',true),home)
 $('retry').onclick=()=>lobby();$('back').onclick=home
}
function send(data){if(conn?.open)conn.send(data)}
function openRoom(code){
 disconnect();let host=!code,abc='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
 room=code||Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>abc[v%abc.length]).join('')
 dialog(host?'Creating room':'Joining room','<p>Connecting to the court…</p>',()=>lobby())
 if(!window.Peer){failed('The connection service could not load. Try again or play on one keyboard.');return}
 let shown=false
 const id='matchpoint-clay-2-'+room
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
 if(!host&&data.type==='start'){clearTimeout(timer);epoch=data.epoch;start('guest',data.m);return}
 if(!m||data.epoch!==epoch)return
 if(host&&data.type==='keys'){
 const v=data.u
 if(!v||![v.x,v.z,v.power,v.aim,v.depth,v.id].every(Number.isFinite))return
 keys[1]={x:clamp(v.x,-1,1),z:clamp(v.z,-1,1),power:clamp(v.power),id:v.id,aim:clamp(v.aim,-1,1),depth:clamp(v.depth,-1,1),kind:['hit','slice','lob'].includes(v.kind)?v.kind:'hit',key:v.key?'hit':''}
 }
 if(!host&&data.type==='state'){
 if(m.phase!==data.m.phase||data.m.seq!==m.seq){m=data.m;frames=[]}
 frames.push({t:now(),state:data.m})
 if(frames.length>8)frames.shift()
 if(data.m.paused!==m.paused){m=data.m;frames=[];pauseUI()}
 }
 if(data.type==='pause'&&host&&m.phase!=='over'){m.paused=!!data.value;pauseUI();send({type:'state',epoch,m})}
 if(data.type==='again'){them=true;rematch()}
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
function sendKeys(){if(mode==='guest')send({type:'keys',epoch,u:keys[1]})}
function interpolate(t){
 if(!frames.length)return
 const target=t-(conn?.relay?86:42)
 while(frames.length>1&&frames[1].t<=target)frames.shift()
 let a=frames[0],b=frames[1];m=a.state
 if(!b||b.state.phase!==m.phase||b.state.seq!==m.seq)return
 const f=clamp((target-a.t)/Math.max(1,b.t-a.t))
 const blend=(u,v,props)=>{let o={...u};for(let key of props)o[key]=mix(u[key],v[key],f);return o}
 m={...m,b:blend(m.b,b.state.b,['x','y','z']),p:m.p.map((p,i)=>blend(p,b.state.p[i],['x','z','swing','step','charge']))}
}
function pauseUI(){
 clearInputs()
 if(!m.paused){hide();return}
 dialog('Paused',button('resume','Resume')+button('instructions','Controls',true)+button('leave','Leave match',true),()=>pause(false))
 $('resume').onclick=()=>pause(false);$('leave').onclick=home;$('instructions').onclick=()=>help(pauseUI)
}
function pause(value){
 if(!m||m.phase==='over')return
 if(mode==='guest')send({type:'pause',epoch,value})
 else{m.paused=value;pauseUI();if(online())send({type:'state',epoch,m})}
}
$('pause').onclick=()=>pause(true)
function rematch(){
 if(!online()){start(mode);return}
 if(again&&them&&mode==='host'){start('host');return}
 if($('again'))$('again').textContent=again?'Waiting for opponent…':them?'Accept rematch':'Rematch'
}
function finish(){
 if(!$('shade').hidden)return
 const who=mode==='local'?'Player '+(1+m.winner)+' wins':m.winner===me?'You win':'You lose'
 dialog(who,'<p>Final score &nbsp; <b>'+m.pts[me]+' – '+m.pts[1-me]+'</b> &nbsp; · &nbsp; '+m.rally+' shots on the last point</p>'+button('again',them?'Accept rematch':'Rematch')+button('leave','Main menu',true),home)
 $('leave').onclick=home;$('again').onclick=()=>{again=true;send({type:'again',epoch});rematch()}
}
const moves=['KeyA','KeyD','KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
const shots={Space:'hit',KeyX:'slice',KeyC:'lob',Enter:'hit',KeyK:'slice',KeyL:'lob'}
function movement(){
 const ax=(a,b)=>(held[a]?1:0)-(held[b]?1:0)
 let u=keys[me],v=keys[1],dir=side(me)
 let x=ax('ArrowRight','ArrowLeft'),z=ax('ArrowDown','ArrowUp')
 if(mode==='local'){v.x=x;v.z=z;x=z=0}
 u.x=dir*clamp(joy.x+x+ax('KeyD','KeyA'),-1,1);u.z=dir*clamp(joy.z+z+ax('KeyS','KeyW'),-1,1)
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
const stick=$('stick')
function moveStick(e){
 const rect=stick.getBoundingClientRect(),x=e.clientX-rect.x-rect.width/2,z=e.clientY-rect.y-rect.height/2,d=Math.max(1,Math.hypot(x,z)/(rect.width*.33))
 joy.x=clamp(x/(rect.width*.27*d),-1,1);joy.z=clamp(z/(rect.height*.27*d),-1,1)
 stick.firstElementChild.style.transform='translate('+x/d+'px,'+z/d+'px)';movement()
}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);moveStick(e)}
stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))moveStick(e)}
stick.onlostpointercapture=()=>{joy.x=joy.z=0;stick.firstElementChild.style.transform='';movement()}
for(let k of ['hit','slice','lob']){
 $(k).onpointerdown=e=>{e.preventDefault();$(k).setPointerCapture(e.pointerId);hit(me,k,true)}
 $(k).onlostpointercapture=()=>hit(me,k,false)
}
function put(id,t){if($(id).textContent!==String(t))$(id).textContent=t}
function hud(){
 const b=m.b,u=keys[me],p=m.p[me],ready=m.phase==='ready',local=mode==='local',mine=m.server===me
 for(let i=0;i<2;i++){
 let j=i?1-me:me;put('s'+i,m.pts[j]);$('n'+i).classList.toggle('serve',m.server===j)
 }
 put('status',m.phase==='point'?'Point complete':Math.max(...m.pts)>=6&&m.pts[0]!==m.pts[1]?'Match point':m.rally>1?m.rally+' shots':'First to 7  ·  Win by 2')
 put('speed',m.speed?m.speed+' km/h':'')
 let message=''
 if(ready){
 message=local?(mine?'P1 · Space':'P2 · Enter')+' to serve':mine?(touch()?'Hold Serve, then release':'Hold Space, release to serve'):'Opponent serving'
 }else if(m.phase==='flight'&&b.hitter!==me&&!local){
 let dist=(p.z-b.z)*side(me),time=dist/Math.max(1,Math.abs(b.vz))
 if(time<.48&&time>-.04&&!p.queue)message=u.key?'Release now':touch()?'Tap Hit':'Hit · Space'
 else if(m.pts[0]+m.pts[1]===0&&!u.key)message=touch()?'Move to the ring and hold Hit':'Move with WASD or arrows · Hold Space'
 }
 put('hint',message);put('hit',ready&&mine?'Serve':'Hit')
 const charge=local?Math.max(p.charge,m.p[1].charge):mode==='guest'&&u.key?clamp((now()-u.start)/680):p.charge
 $('meter').hidden=!charge||m.phase==='point'
 if(charge){$('meter').lastChild.style.width=charge*100+'%';$('meter').firstChild.textContent=charge<.31?'Soft':charge<.77?'Drive':'Power'}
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
 if(online()&&t-netTime>=(m.paused||m.phase==='over'||m.phase==='ready'&&!keys[me].key?350:conn?.relay?96:30)){
 if(t-onlineAt>20000){failed('The connection timed out. Keep both game tabs open while playing.');return}
 if(mode==='guest')sendKeys()
 else send({type:'state',epoch,m})
 netTime=t
 }
 if(!m.paused){hud();draw(m,me,dt)}
}
setInterval(()=>{
 if(online()&&document.hidden&&conn?.open){
 if(mode==='guest')sendKeys()
 else send({type:'state',epoch,m})
 }
},1600)
requestAnimationFrame(frame)
if(/^#room=[A-Z0-9]{6}$/i.test(location.hash))lobby(location.hash.slice(6))
