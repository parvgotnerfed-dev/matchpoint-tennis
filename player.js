import * as T from './three.min.js'
import {clamp,side} from './match.js?v=3'
const V=(...a)=>new T.Vector3(...a),Y=V(0,1,0),{abs,cos,sin,PI,sqrt,hypot}=Math
const oval=new T.SphereGeometry(1,14,10),tube=new T.CylinderGeometry(1,1,1,12)
function shape(rows){
 let verts=[],index=[],n=16
 rows.forEach(([y,w,d,z=0],j)=>{
 for(let i=0;i<n;i++){
 let a=i+n*j,b=(i+1)%n+j*n,t=i*2*PI/n
 verts.push(w*sin(t),y,d*cos(t)+z)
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
 const skin=i?0xa96543:0xc58661,shirt=i?0x128ada:0xf7f8f1,trim=i?0xffe580:0x193238,shorts=i?0xf6f7ef:0x122732,white=0xfffdf7,hair=i?0x241817:0x38251a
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
 const pelvis=ball(root,shorts,0,.9,0,.181,.136,.141),body=group(root)
 mesh(body,shape([[-.048,.164,.125],[.025,.18,.139],[.074,.172,.131],[.11,.181,.135],[.22,.16,.121],[.37,.198,.14],[.46,.227,.135],[.51,.21,.115],[.55,.14,.09],[.56,.068,.07]]),shirt)
 mesh(body,shape([[.525,.121,.098],[.562,.084,.086]]),trim)
 mesh(body,tube,skin,0,.595,-.016,.074,.135,.071)
 const head=group(body,0,.718,-.047)
 mesh(head,shape([[-.12,.035,.055,-.044],[-.088,.078,.095,-.021],[-.015,.103,.113],[.057,.108,.117],[.126,.081,.095],[.147,.027,.04]]),skin)
 ball(head,hair,0,.078,.023,.12,.099,.134)
 ball(head,hair,0,.02,.077,.104,.09,.072)
 ball(head,skin,0,-.016,-.111,.02,.031,.024)
 for(let j of [-1,1]){
 ball(head,skin,j*.101,-.003,.005,.019,.036,.024)
 ball(head,hair,j*.045,.013,-.102,.018,.007,.008)
 rod(body,V(j*.065,.542,.066),V(j*.208,.473,.071),.012,trim)
 rod(body,V(.169*j,.061,.04),V(.153*j,.226,.044),.012,trim)
 }
 mesh(head,tube,i?white:trim,0,.057,.004,.122,.046,.136)
 if(i){ball(head,white,0,.095,.001,.124,.09,.143);ball(head,white,0,.052,-.139,.119,.012,.113)}
 else for(let j=0;j<11;j++)ball(head,hair,.081*sin(j*2.4),.126-.01*(j%3),.082*cos(j*2.4),.047,.046,.058)
 const racket=group(root)
 rod(racket,V(0,-.1,0),V(0,.15,0),.018,white)
 rod(racket,V(0,-.1,0),V(0,-.078,0),.022,trim)
 for(let s of [-1,1])rod(racket,V(0,.125,0),V(s*.084,.295,0),.012,0x20262b)
 mesh(racket,new T.TorusGeometry(.137,.012,7,38),i?0xff541d:0xc2ed28,0,.443,0,1,1.3,1)
 const lines=[]
 for(let j=-8;j<=8;j++){
 let x=j/9,h=sqrt(1-x*x)
 lines.push(x*.132,.443-h*.174,0,x*.132,.443+h*.174,0,-h*.132,.443+x*.174,0,h*.132,.443+x*.174,0)
 }
 const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(lines,3));racket.add(new T.LineSegments(geom,new T.LineBasicMaterial({color:0x363730,transparent:true,opacity:.58})))
 let legs=[],arms=[]
 for(let j of [-1,1]){
 let thigh=link([[0,.095,.106],[.32,.103,.111],[.73,.076,.084],[1,.058,.066]],skin)
 let fabric=link([[-.085,.084,.111],[.16,.106,.136],[.55,.111,.128],[.64,.11,.124]],shorts)
 let knee=ball(root,skin,0,0,0,.061,.068,.062)
 let shin=link([[0,.058,.061],[.27,.064,.073,.012],[.59,.047,.055],[1,.033,.037]],skin)
 let sock=link([[.55,.054,.058],[.9,.039,.045],[1.04,.042,.047]],white)
 let band=link([[.61,.054,.058],[.65,.053,.057]],trim)
 let shoe=group(root)
 ball(shoe,white,0,-.025,-.053,.067,.066,.149)
 ball(shoe,0x32414a,0,-.064,-.054,.07,.031,.157)
 ball(shoe,white,0,-.064,-.054,.071,.024,.16)
 ball(shoe,trim,0,.001,-.003,.069,.02,.065)
 ball(shoe,0xd9ef52,0,-.034,.067,.05,.018,.029)
 legs.push((hip,foot,kick)=>{
 const k=joint(hip,foot,.437,.443,V(.22*j,.14,-1))
 thigh(hip,k);fabric(hip,k);shin(k,foot);sock(k,foot);band(k,foot);knee.position.copy(k)
 shoe.position.copy(foot);shoe.rotation.set(-kick,-.19*j,0)
 })
 let upper=link([[0,.071,.07],[.46,.065,.073],[.96,.046,.047],[1.06,.044,.043]],skin)
 let sleeve=link([[-.18,.041,.045],[0,.081,.086],[.33,.084,.085],[.58,.078,.079]],shirt)
 let hem=link([[.53,.08,.082],[.593,.079,.081]],trim)
 let fore=link([[-.06,.045,.044],[.26,.054,.053],[.91,.033,.032],[1,.03,.032]],skin)
 let wrist=link([[.62,.045,.045],[.85,.04,.04]],i?white:trim)
 let hand=ball(root,skin,0,0,0,.045,.063,.046)
 arms.push((shoulder,palm,pole)=>{
 let elbow=joint(shoulder,palm,.32,.309,pole)
 upper(shoulder,elbow);sleeve(shoulder,elbow);hem(shoulder,elbow);fore(elbow,palm);wrist(elbow,palm);hand.position.copy(palm)
 })
 }
 return (p,m)=>{
 let vx=p.vx*dir,vz=p.vz*dir,run=clamp(hypot(vx,vz)/5.5),step=p.step
 const serve=i===m.server&&m.phase==='toss',ready=i===m.server&&m.phase==='ready'
 let toss=serve?clamp(m.time/.62):0,follow=clamp(p.swing/.47)
 let swing=(1-follow)**2,load=(p.wind||0)*(1-swing),reach=p.hand
 if(m.phase==='flight'&&m.b.hitter!==i)reach=Math.sign((p.offset||m.b.x-p.x)*dir)||1
 let jump=.083*(serve?toss**6:p.over?swing:0)
 let h=.89+run*.048*abs(sin(step))-.105*swing*clamp((.95-p.contact)*1.6)+.009*sin(m.clock*4)-.057*load+jump
 root.position.set(p.x,0,p.z);pelvis.position.y=h
 body.position.set(0,h,0);body.rotation.order='YXZ'
 body.rotation.set(-.21+.18*toss+.022*vz-.085*load,-.092*vx+.17*run*sin(step)+reach*(.78*load-.7*sin(follow*PI))+.57*toss,-vx*.021)
 head.rotation.y=-body.rotation.y*.85-clamp((m.b.x-p.x)*dir*.077,-.43,.43);head.rotation.x=.18+.65*toss
 for(let n=0;n<2;n++){
 const j=2*n-1,phase=step+n*PI,lift=Math.max(0,sin(phase))*run,trail=cos(phase)
 let foot=V(j*(.27-.125*run)+vx*.063*trail,.098+lift*.253+jump,vz*.063*trail+.04*j+.127*lift)
 legs[n](V(j*.096,h,0),foot,lift*.92)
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
 let arc=sin(PI*follow),swinging=1-follow**2
 let target=p.over?V(.32,2.04,-.2):V(clamp((p.contactX||0)*.48,-.58,.58),clamp(p.contact,.76,1.61),-.43)
 target.lerp(V(-.44*reach,h+.66,-.51),arc)
 hand.lerp(target,swinging)
 aim.lerp((p.over?V(.08,1,-.05):V((p.contactX||.5*reach)-hand.x,p.contact-hand.y,-Math.max(.13,(p.contactZ||.6)+hand.z)).normalize()).lerp(V(-.9*reach,.83,-.08),arc),swinging)
 other.lerp(V(-.63,h+.38,.085),Math.max(arc,load))
 }
 hand.sub(R).clampLength(0,.637).add(R);other.sub(L).clampLength(0,.642).add(L)
 arms[0](L,other,V(-1,-1,.5));arms[1](R,hand,V(1,-1,.6))
 racket.position.copy(hand);racket.quaternion.setFromUnitVectors(Y,aim.normalize())
 }
}
