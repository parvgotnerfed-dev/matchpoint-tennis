// SI units. One host owns line calls and the tiebreak.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,f)=>a+(b-a)*f,side=i=>i?-1:1
const {abs,exp,sign,random,hypot}=Math,rand=()=>random()*2-1,drag=.32,travel=t=>(1-exp(-drag*t))/drag
export const input=()=>({x:0,z:0,key:'',id:0,kind:'hit',aim:0,power:0,depth:0})
export function match(ai=1,first=0){
 const m={ai,first,best:0,fastest:0,winners:[0,0],pts:[0,0],p:[{},{}],clock:0,seq:0,events:[],paused:false}
 setup(m);return m
}
function setup(m){
 const count=m.pts[0]+m.pts[1],s=m.server=(m.first+Math.floor((count+1)/2))%2
 m.box=count%2?-1:1;m.phase='ready';m.time=m.rally=m.speed=0
 m.p.forEach((p,i)=>Object.assign(p,{x:m.box*side(i)*(i===s?1.05:1.8),z:side(i)*(i===s?12.25:11.55),vx:0,vz:0,swing:1,hand:1,contact:1,charge:0,step:0,over:false,queue:null,last:p.last||0,recovery:0,offset:0,wind:0,miss:0}))
 m.b={x:m.p[s].x-.34*side(s),y:1,z:side(s)*11.94,hitter:s,bounces:0}
 m.serveDelay=1.25+random()*.42
}
function event(m,type,power){m.events.push({id:++m.seq,type,power});if(m.events.length>5)m.events.shift()}
function point(m,winner,reason){
 m.best=Math.max(m.best,m.rally);if(reason!=='Out'&&reason!=='Net')m.winners[winner]++;m.pts[winner]++;m.winner=winner;m.reason=reason;m.phase='point';m.time=0;event(m,'point',m.rally)
}
function move(p,x,z,dt,speed,i){
 const len=Math.max(1,hypot(x,z)),vx=x/len*speed,vz=z/len*speed
 // Brake into a plant, then push off. Preserve a short skid at sprint speed.
 const turn=vx*p.vx+vz*p.vz<0,braking=hypot(vx,vz)<hypot(p.vx,p.vz)
 const accel=turn?31:braking?26:speed>6?24:19
 const k=clamp(dt*accel/Math.max(.001,hypot(vx-p.vx,vz-p.vz)))
 p.vx=mix(p.vx,vx,k);p.vz=mix(p.vz,vz,k)
 p.x=clamp(p.x+p.vx*dt,-6.1,6.1);p.z=side(i)*clamp(side(i)*(p.z+p.vz*dt),1.25,14.1)
 if(p.x*p.vx>0&&abs(p.x)>=6.1)p.vx=0
 if((abs(p.z)>=14.1&&p.vz*side(i)>0)||(abs(p.z)<=1.25&&p.vz*side(i)<0))p.vz=0
 p.step+=hypot(p.vx,p.vz)*dt*2.29
}
// Predict the ball at the player's depth. Keep space for a forehand or backhand.
export function intercept(b,p,i){
 const s=side(i),depth=s*b.tz
 let z=s*clamp(s*p.z,Math.min(13,depth+1.05),13.6)
 if((b.slice||depth<6&&!b.serve)&&abs(p.z)>depth+3.4)z=s*(depth+2.78)
 if(!b.serve&&s*p.z<depth-1.1)z=p.z
 const x=b.tx+(z-s*.55-b.tz)*b.vx/b.vz
 return {x:clamp(x,-5.8,5.8),z}
}
function decide(m,p){
 const b=m.b,d=m.ai
 if(m.phase==='ready')return m.time>=m.serveDelay?{kind:'hit',power:[.36,.61,.88][d],aim:rand()}:null
 if(m.time<p.delay||p.z<b.z-.81||abs(p.x-b.x)>1.45||b.y>2.12)return null
 const opp=m.p[0],away=-sign(opp.x)||sign(rand())
 let aim=(random()<[.5,.65,.87][d]?away:-away)*([.59,.82,.97][d]+rand()*.15)
 let kind=opp.z<6&&random()<.64?'lob':random()<(opp.z>11?.17:.05)?'slice':'hit'
 return {aim,kind,power:[.37,.63,.85][d]+rand()*.13,depth:rand()*.38,bot:true,life:.4}
}
function strike(m,i,q,serve){
 const p=m.p[i],b=m.b,s=side(i),power=clamp(q.power)
 p.recovery=.17;p.contactX=(b.x-p.x)*s;p.contactZ=(p.z-b.z)*s;p.hand=serve?1:sign((b.x-p.x)*s)||1;p.swing=0;p.contact=b.y;p.over=serve||b.y>1.78;p.queue=null;p.charge=0
 let slice=q.kind==='slice'&&!serve,lob=q.kind==='lob'&&!serve
 const reach=hypot(b.x-p.x,(b.z-p.z)*.67)
 let risk=serve?0:Math.max(0,reach-.92)*.99+Math.max(0,hypot(p.vx,p.vz)-4.2)*.1+Math.max(0,power-.8)*1.26
 const spread=.15+risk*(.55+.97*power)+.18*clamp(m.rally/18)*power
 let tx=serve?-s*m.box*(2.24-s*m.box*q.aim*1.48):clamp(q.aim,-1,1)*(slice?3.66:3.78)+rand()*spread
 let depth=serve?5.55+rand()*.5:(slice?4.45+power*2.45:lob?10.35:7.55+power*3.22)-s*(q.depth||0)*.72+rand()*spread*1.55
 if(q.bot){
 const d=m.ai,scramble=clamp((reach-.64)*1.2+abs(p.vx)*.135,0,1.6)
 if(random()<[.09,.03,.008][d]+scramble*[.13,.087,.04][d]+Math.min(.09,m.rally*.002)){
 if(random()<.55)tx=(sign(tx)||1)*(4.15+random()*.44)
 else depth=11.94+random()*.65
 }
 }
 const tz=-s*depth,dist=abs(tz-b.z)
 let t=serve?.91-power*.34:lob?1.97:slice?.99+dist*.023:(.46+dist*.044)*(1-.415*power)
 let g=serve?10.2:lob?9.81:slice?8.85:10.4+power*3
 // Integrate horizontal drag analytically. Vary spin and net clearance with shot quality.
 for(let k=0;k<32;k++){
 let tn=-Math.log(1-drag*travel(t)*abs(b.z)/dist)/drag
 let y=b.y+((.034-b.y)/t+g*t/2)*tn-.5*g*tn*tn
 if(y>1.14+abs(tx)*.021-risk*.24)break
 t+=.024
 }
 Object.assign(b,{tx,tz,vx:(tx-b.x)/travel(t),vz:(tz-b.z)/travel(t),vy:(.034-b.y)/t+g*t/2,g,hitter:i,bounces:0,slice,serve})
 m.speed=Math.round(3.6*hypot(b.vx,b.vz,b.vy));m.fastest=Math.max(m.fastest,m.speed);m.rally++;m.lastShot=serve?'Serve':lob?'Lob':slice?'Slice':b.y>1.78?'Smash':power>.77?'Power':power<.3?'Soft':'Drive';m.phase='flight';m.time=0
 const receiver=m.p[1-i],lane=intercept(b,receiver,1-i)
 receiver.offset=clamp((lane.x-receiver.x)*1.25,-1,1)*.57
 receiver.miss=0
 m.p[1-i].delay=([.4,.29,.19][m.ai]||0)+random()*.09
 m.p[1-i].error=rand()*([.9,.62,.31][m.ai]||0)
 event(m,slice?'slice':'hit',power)
}
export function tick(m,keys,dt){
 if(m.paused||m.phase==='over')return
 m.clock+=dt;m.time+=dt
 const b=m.b,s=m.server
 if(m.phase==='point'){
 for(let i=0;i<2;i++){
 const p=m.p[i];p.swing+=dt;p.charge=0;p.queue=null;p.wind*=exp(-dt*13);move(p,0,0,dt,6,i)
 }
 if(m.time>1.24){
 if(Math.max(...m.pts)>=7&&abs(m.pts[1]-m.pts[0])>=2){m.phase='over';return}
 setup(m);m.p.forEach((p,i)=>p.last=keys[i].id)
 }
 return
 }
 for(let i=0;i<2;i++){
 const p=m.p[i],u=keys[i],cpu=i===1&&m.ai>=0,dir=side(i)
 p.swing+=dt;p.recovery=Math.max(0,p.recovery-dt);p.miss=Math.max(0,p.miss-dt)
 let ready=m.phase==='ready'&&s===i,incoming=m.phase==='flight'&&b.hitter!==i
 if(!cpu){
 p.charge=u.key&&(ready||incoming)?Math.min(1,p.charge+dt/.68):0
 if(u.id!==p.last){
 p.last=u.id
 if(ready||incoming)p.queue={kind:u.kind,power:clamp(u.power,.08,1),aim:u.aim,depth:u.depth,life:.56}
 }
 }else if((ready||incoming)&&!p.queue)p.queue=decide(m,p)
 if(ready&&p.queue){m.phase='toss';m.time=0;m.shot=p.queue;p.queue=null;p.charge=0}
 const preparing=incoming&&(p.queue||u.key&& !cpu)
 const wind=preparing?clamp(.36+.72*(p.queue?.power||p.charge)):0
 p.wind=mix(p.wind,wind,1-exp(-dt*16))
 if(m.phase!=='flight'){
 if(i!==s&&!cpu)move(p,u.x,u.z,dt,4.9,i)
 continue
 }
 let dx=u.x,dz=u.z,speed=6.8-.84*clamp((m.rally-6)/15)
 if(cpu){
 speed=[4.1,4.85,5.78][m.ai]-.73*clamp((m.rally-6)/15)
 let target={x:0,z:-11.1}
 if(incoming){
 if(m.time<p.delay)target={x:p.x,z:p.z}
 else{target=intercept(b,p,i);target.x+=p.error-p.offset*.55}
 }
 dx=(target.x-p.x)*.87;dz=(target.z-p.z)*.85
 }else if(!incoming){
 // The direction held at impact is aim. Don't sprint in that direction after contact.
 if(p.recovery>0){dx=dz=0}
 else if(!dx&&!dz){
 dx=clamp(-p.x*.38,-.42,.42)
 dz=abs(p.z)>8?clamp((dir*11.6-p.z)*.52,-.42,.42):0
 }
 }else{
 const target=intercept(b,p,i),toX=target.x-p.offset-p.x,toZ=target.z-p.z
 const timeLeft=dir*(p.z-b.z)/Math.max(1,abs(b.vz))
 const assistance=preparing?.71:m.ai===0?.41:m.ai===2?.115:.22
 // Holding a stroke lets you aim across the court without fighting the movement keys.
 if(preparing||!dx||abs(toX)<1.12&&dx*toX>0)dx=clamp(toX*.96-p.vx*.032,-assistance,assistance)
 if(!dz||preparing)dz=clamp(toZ*.87-p.vz*.032,-.85,.85)
 if(timeLeft<-.08&&!b.bounces&&!preparing){dx=u.x;dz=u.z}
 }
 move(p,dx,dz,dt,speed,i)
 if(p.queue){
 p.queue.life-=dt
 const dz=(p.z-b.z)*dir
 if(incoming&&(!b.serve||b.bounces)&&b.y<2.43&&b.y>.08&&dz<.73&&dz>-.73&&hypot(b.x-p.x,dz*.62)<(cpu?[1.12,1.27,1.39][m.ai]:1.47)){
 strike(m,i,p.queue,false);return
 }
 if(p.queue.life<=0){p.queue=null;p.miss=.44;p.swing=0;p.contactX=1;p.contactZ=.52;p.over=false;p.contact=1;p.hand=sign((b.x-p.x)*dir)||1}
 }
 }
 if(m.phase==='ready'){b.y=.96+.045*Math.sin(4*m.time);return}
 if(m.phase==='toss'){
 let f=Math.min(1,m.time/.62)
 b.x=m.p[s].x+side(s)*mix(-.34,.32,f);b.y=1+1.68*f+2.82*f*(1-f);b.z=side(s)*(11.94-.1*f)
 if(f===1)strike(m,s,m.shot,true)
 return
 }
 let prev=b.z
 b.z+=b.vz*travel(dt);b.x+=b.vx*travel(dt);b.vx*=exp(-drag*dt);b.vz*=exp(-drag*dt)
 b.y+=b.vy*dt-b.g*dt*dt*.5;b.vy-=b.g*dt
 if(prev*b.z<=0&&b.y<.948+.14*(b.x/5.48)**2){point(m,1-b.hitter,'Net');return}
 if(b.y<.034&&b.vy<0){
 b.y=.034
 if(b.bounces){point(m,b.hitter,'Double bounce');return}
 if(abs(b.tx)>4.14||abs(b.tz)>(b.serve?6.425:11.91)){point(m,1-b.hitter,'Out');return}
 b.vy*=b.slice?-.53:-.729;b.vx*=.68;b.vz*=.68;b.g=9.81;b.bounces++
 event(m,'bounce',b.vy)
 }
 if(abs(b.z)>15.35||abs(b.x)>7.6)point(m,b.bounces?b.hitter:1-b.hitter,b.bounces?'Winner':'Out')
}
