import * as T from './three.min.js'
import {clamp,side,mix,untilContact} from './match.js?v=4'
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0),{abs,cos,sin,PI,sqrt,hypot}=Math
const oval=new T.SphereGeometry(1,14,10),tube=new T.CylinderGeometry(1,1,1,12)
function shape(rows,cloth=false){
 let verts=[],index=[],n=cloth?28:16
 rows.forEach(([y,w,d,z=0],j)=>{
 for(let i=0;i<n;i++){
 let a=i+n*j,b=(i+1)%n+j*n,t=i*2*PI/n
 const ripple=cloth?.004*sin(t*5+y*27)+.0025*cos(t*9-y*9):0
 const fold=cloth?.008*sin(t*3-y*8)+.007*sin(t*2+y*10):0
 verts.push((w+ripple)*sin(t),y+fold,(d+ripple)*cos(t)+z)
 if(j)index.push(a-n,b-n,a,b-n,b,a)
 }})
 const geo=new T.BufferGeometry();geo.setIndex(index);geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals();return geo
}
function joint(a,b,l1,l2,bend){
 const v=b.clone().sub(a),d=clamp(v.length(),.01,l1+l2-.001),proj=(l1*l1-l2*l2+d*d)/(2*d)
 v.normalize();bend.addScaledVector(v,-bend.dot(v)).normalize()
 return a.clone().addScaledVector(v,proj).addScaledVector(bend,sqrt(Math.max(0,l1*l1-proj*proj)))
}
export function athlete(world,i){
 const root=new T.Group(),dir=side(i),colors={}
 world.add(root);root.rotation.y=i?PI:0
 const skin=i?0xa96543:0xc58661,shirt=i?0x1173d4:0xf5f5f2,trim=i?0xe7f764:0x413178,shorts=i?0xe9edf2:0x1f1c37,white=0xfffdf7,hair=i?0x241817:0x2c1b17
 function mesh(parent,geo,color,x=0,y=0,z=0,w=1,h=1,d=1){
 let mat=colors[color]??=new T.MeshStandardMaterial({color,roughness:.84,side:T.DoubleSide})
 let o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=o.receiveShadow=true;parent.add(o);return o
 }
 function group(parent,x=0,y=0,z=0){let o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
 const ball=(parent,color,...args)=>mesh(parent,oval,color,...args)
 function link(rows,c){
 let obj=mesh(root,shape(rows),c)
 return (a,b)=>{const v=b.clone().sub(a);obj.position.copy(a);obj.scale.y=v.length();obj.quaternion.setFromUnitVectors(Y,v.normalize())}
 }
 function rod(parent,a,b,r,c){
 const p=a.clone().lerp(b,.5),v=b.clone().sub(a)
 mesh(parent,tube,c,p.x,p.y,p.z,r,v.length(),r).quaternion.setFromUnitVectors(Y,v.normalize())
 }
 const pelvis=group(root),body=group(root)
 mesh(pelvis,shape([[-.128,.088,.074],[-.096,.172,.123],[-.048,.196,.142],[.025,.189,.136],[.108,.16,.114]],true),shorts)
 // Tailored fabric with a loose hem, diagonal folds around the ribs and sloped shoulders.
 mesh(body,shape([[.025,.174,.133],[.034,.188,.149],[.052,.189,.146],[.064,.177,.133],
 [.082,.18,.137],[.104,.174,.132],[.116,.178,.136],[.15,.162,.122],[.18,.164,.119],
 [.196,.158,.117],[.24,.162,.12],[.284,.175,.129],[.35,.199,.14,-.004],[.4,.212,.145,-.009],
 [.456,.218,.131],[.483,.22,.119],[.505,.206,.104],[.528,.16,.091],[.558,.077,.072]],true),shirt)
 const seam=i?0x094797:0xb7afdb
 mesh(body,shape([[.029,.19,.149],[.042,.191,.15]],true),seam)
 mesh(body,shape([[.506,.208,.106],[.532,.164,.095],[.558,.083,.075]],true),trim)
 mesh(body,shape([[.547,.099,.085],[.564,.079,.075],[.573,.076,.072]]),i?white:shorts)
 mesh(body,shape([[.54,.071,.072],[.59,.062,.07,-.003],[.65,.059,.067,-.022],[.67,.068,.086,-.028]]),skin)
 // Small back yoke and contrasting seam tape.
 for(let j of [-1,1]){
 rod(body,V(j*.057,.507,.107),V(j*.174,.474,.081),.006,seam)
 rod(body,V(.165*j,.067,.054),V(.151*j,.219,.041),.009,seam)
 }
 for(let j=0;j<3;j++)rod(body,V(.019*j-.028,.448,.137),V(.019*j-.016,.473,.125),.005,trim)
 const head=group(body,0,.737,-.05)
 mesh(head,shape([[-.127,.021,.043,-.052],[-.11,.049,.071,-.034],[-.082,.07,.087,-.019],[-.042,.078,.096,-.01],[-.015,.083,.105], [.016,.081,.103],[.052,.084,.106],[.094,.076,.095],[.121,.049,.068],[.13,.01,.022]]),skin)
 ball(head,hair,0,.046,.037,.093,.096,.092)
 ball(head,hair,0,.083,.004,.092,.065,.105)
 ball(head,skin,0,-.019,-.105,.014,.028,.017)
 ball(head,0x814635,0,-.067,-.104,.028,.004,.005)
 for(let j of [-1,1]){
 ball(head,skin,j*.082,-.018,.007,.014,.029,.018)
 ball(head,hair,j*.034,.007,-.094,.015,.006,.008)
 ball(head,hair,j*.035,.025,-.092,.024,.005,.009)
 ball(head,hair,j*.076,.026,.003,.014,.038,.056)
 }
 if(i){
 ball(head,white,0,.077,.002,.104,.08,.125)
 ball(head,white,0,.053,-.127,.102,.009,.095)
 ball(head,shirt,0,.064,-.119,.019,.014,.008)
 }else{
 for(let j=0;j<13;j++){
 const a=j*2.4
 ball(head,j%3?hair:0x422c21,.064*sin(a),.1+.019*sin(3*a),.083*cos(a),.037,.041,.042)
 }
 mesh(head,tube,trim,0,.052,.002,.099,.035,.118)
 mesh(head,tube,white,0,.066,.002,.1,.005,.119)
 }
 const racket=group(root)
 rod(racket,V(0,-.1,0),V(0,.15,0),.018,white)
 rod(racket,V(0,-.1,0),V(0,-.078,0),.022,trim)
 for(let s of [-1,1])rod(racket,V(0,.125,0),V(s*.084,.295,0),.012,0x20262b)
 mesh(racket,new T.TorusGeometry(.137,.012,7,38),i?0xff541d:0x996bf2,0,.443,0,1,1.3,1)
 const lines=[]
 for(let j=-8;j<=8;j++){
 let x=j/9,h=sqrt(1-x*x)
 lines.push(x*.132,.443-h*.174,0,x*.132,.443+h*.174,0,-h*.132,.443+x*.174,0,h*.132,.443+x*.174,0)
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(lines,3));racket.add(new T.LineSegments(geom,new T.LineBasicMaterial({color:0x363730,transparent:true,opacity:.58})))
 let legs=[],arms=[]
 for(let j of [-1,1]){
 let thigh=link([[0,.088,.096],[.31,.094,.11],[.57,.087,.098],[.78,.071,.082],[.89,.058,.067],[1,.055,.06]],skin)
 let fabric=link([[-.03,.09,.105],[.15,.107,.126],[.27,.103,.12],[.42,.097,.112],[.515,.1,.116],[.55,.103,.119]],shorts)
 let piping=link([[.52,.103,.119],[.55,.105,.121]],seam)
 let knee=ball(root,skin,0,0,0,.061,.068,.062)
 let shin=link([[0,.053,.06],[.13,.05,.059],[.29,.059,.07,.009],[.4,.057,.066,.012],[.59,.043,.048,.009],[.87,.031,.034],[1,.031,.033]],skin)
 let sock=link([[.59,.049,.052],[.62,.05,.053],[.83,.037,.04],[.93,.039,.042],[1.04,.038,.044]],white)
 let band=link([[.61,.054,.058],[.65,.053,.057]],trim)
 let shoe=group(root)
 ball(shoe,white,0,-.025,-.053,.067,.066,.149)
 ball(shoe,0x32414a,0,-.064,-.054,.07,.031,.157)
 ball(shoe,white,0,-.064,-.054,.071,.024,.16)
 ball(shoe,trim,0,.001,-.003,.069,.02,.065)
 ball(shoe,0xb997ff,0,-.034,.067,.05,.018,.029)
 legs.push((hip,foot,kick)=>{
 const k=joint(hip,foot,.449,.457,V(.24*j+foot.x*.5,.12,-1))
 thigh(hip,k);fabric(hip,k);piping(hip,k);shin(k,foot);sock(k,foot);band(k,foot);knee.position.copy(k)
 shoe.position.copy(foot);shoe.rotation.set(-kick,-.19*j-foot.x*.32,0)
 })
 let upper=link([[0,.068,.072],[.34,.064,.071],[.58,.058,.066],[.81,.046,.051],[1,.04,.043],[1.05,.037,.038]],skin)
 let sleeve=link([[-.24,.021,.025],[-.16,.059,.07],[0,.078,.088],[.19,.081,.083],[.35,.072,.079],[.46,.071,.075]],shirt)
 let hem=link([[.41,.073,.078],[.468,.072,.077]],trim)
 let fore=link([[-.08,.032,.031],[0,.044,.041],[.25,.05,.048],[.42,.046,.042],[.78,.031,.029],[.97,.026,.025]],skin)
 let wrist=link([[.62,.045,.045],[.85,.04,.04]],i?white:trim)
 let hand=ball(root,skin,0,0,0,.042,.056,.04)
 arms.push((shoulder,palm,pole)=>{
 let elbow=joint(shoulder,palm,.32,.309,pole)
 upper(shoulder,elbow);sleeve(shoulder,elbow);hem(shoulder,elbow);fore(elbow,palm);wrist(elbow,palm);hand.position.copy(palm)
 })
 }
 let strideX=0,strideZ=0,previous=0
 return (p,m)=>{
 const dt=clamp(m.clock-previous,0,.1);previous=m.clock
 const ease=1-Math.exp(-dt*22)
 if(m.phase==='ready'&&m.time<.1)strideX=strideZ=0
 const vx=strideX=mix(strideX,p.vx*dir,ease),vz=strideZ=mix(strideZ,p.vz*dir,ease)
 const run=clamp(hypot(vx,vz)/5.7),step=p.step
 const serve=i===m.server&&m.phase==='toss',ready=i===m.server&&m.phase==='ready'
 const incoming=m.phase==='flight'&&m.b.hitter!==i
 const toss=serve?clamp(m.time/.62):0,follow=clamp(p.swing/.48)
 const arc=sin(PI*follow),swing=(1-follow)**2
 const reach=incoming?Math.sign((p.offset||m.b.x-p.x)*dir)||1:p.hand
 const eta=incoming?untilContact(m.b,p,i):2
 const drive=incoming&&p.queue?clamp(1-(eta-.012)/.14):0
 const load=(p.wind||0)*(1-swing)*(1-drive)
 const jump=.068*(serve?toss**6:p.over?swing:0)
 const split=incoming?.031*Math.sin(PI*clamp(m.time/.225)):0
 const h=.908+run*.048*abs(sin(step))-.099*swing*clamp((.95-p.contact)*1.6)+.007*sin(m.clock*4)-.058*load+jump+split
 root.position.set(p.x,0,p.z)
 const twist=-.083*vx+.113*run*sin(step)+reach*(.68*load-.61*arc)+.47*toss
 const shift=.042*reach*load+.012*vx+.017*run*cos(step)
 pelvis.position.set(shift,h,0);pelvis.rotation.set(-.06,twist*.39,run*.064*cos(step))
 body.position.set(shift,h,0);body.rotation.order='YXZ'
 body.rotation.set(-.19+.18*toss+.024*vz-.115*load+.12*swing*(p.over?1:0),twist,-vx*.03-.075*reach*load)
 head.rotation.y=-twist*.81-clamp((m.b.x-p.x)*dir*.077,-.43,.43);head.rotation.x=.17+.65*toss-.024*vz
 for(let n=0;n<2;n++){
 const j=2*n-1,phase=step+n*PI,lift=Math.max(0,sin(phase))*run,trail=-cos(phase)
 const foot=V(j*(.253-.124*run+.06*load)+vx*.061*trail,.098+lift*.199+jump+split,vz*.061*trail+.064*j+.104*lift-.14*j*toss)
 legs[n](V(shift+j*.092,h+.012*j*run*cos(step),-twist*.045*j),foot,lift*.78)
 }
 body.updateMatrix()
 const sh=j=>V(.203*j,.454,0).applyMatrix4(body.matrix),R=sh(1),L=sh(-1)
 let hand=V(.32+.12*run*cos(step),h+.215+.095*run*sin(step),-.41+.22*run*sin(step))
 let aim=V(.28,.51,-.82),other=V(-.36,h+.27-.08*run*sin(step),-.345-.26*run*sin(step))
 if(ready){hand.set(.37,h+.112,-.28);aim.set(.77,.25,-.45);other.set(-.34,h+.09,-.31)}
 if(serve){
 other.lerp(V(-.25,1.97,-.35),clamp(toss*2))
 hand.lerp(V(.5,1.65,.24),clamp(toss*2));aim.set(.3,.95,.5)
 hand.lerp(V(.29,2.05,-.19),toss**5);aim.lerp(V(.04,1,-.04),toss**5)
 }else{
 hand.lerp(V(.49*reach,h+.35,.07),load);aim.lerp(V(reach,.42,.36),load)
 let swinging=1-follow**2
 let target=p.over?V(.32,2.04,-.2):V(clamp((p.contactX||0)*.48,-.58,.58),clamp(p.contact,.76,1.61),-.43)
 target.lerp(V(-.44*reach,h+.66,-.51),arc)
 hand.lerp(target,swinging)
 aim.lerp((p.over?V(.08,1,-.05):V((p.contactX||.5*reach)-hand.x,p.contact-hand.y,-Math.max(.13,(p.contactZ||.6)+hand.z)).normalize()).lerp(V(-.9*reach,.83,-.08),arc),swinging)
 if(drive){
 const tx=(m.b.x+m.b.vx*eta-p.x)*dir
 const height=clamp(m.b.y+m.b.vy*eta-.5*m.b.g*eta**2,.18,2.2)
 hand.lerp(V(clamp(tx*.48,-.58,.58),clamp(height,.76,1.61),-.43),drive)
 aim.lerp(V(tx-hand.x,height-hand.y,-.31).normalize(),drive)
 }
 other.lerp(V(-.63,h+.38,.085),Math.max(arc,load))
 }
 hand.sub(R).clampLength(0,.637).add(R);other.sub(L).clampLength(0,.642).add(L)
 arms[0](L,other,V(-1,-1,.5));arms[1](R,hand,V(1,-1,.6))
 racket.position.copy(hand);racket.quaternion.setFromUnitVectors(Y,aim.normalize())
 }
}
