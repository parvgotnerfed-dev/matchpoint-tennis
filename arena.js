import * as T from './three.min.js'
import {athlete} from './player.js?v=4'
import {mix,clamp} from './match.js?v=4'
import {software} from './soft.js?v=4'
const {random:r,PI,sin,cos,abs}=Math
function texture(w,h,draw){
 let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function clay(g,w,h){
 g.fillStyle='#ca693d';g.fillRect(0,0,w,h)
 let data=g.getImageData(0,0,w,h),a=data.data
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 let i=(y*w+x)*4,f=1+(r()-.5)*.24+.008*sin(.017*x+.5*cos(y*.01))+.01*sin(y*.034)+.007*sin(y*.12+x*.002)
 a[i]*=f;a[i+1]*=f;a[i+2]*=f
 }
 g.putImageData(data,0,0);g.scale(w/26,h/40);g.translate(13,20)
 for(let i=0;i<3400;i++){
 let x=(r()-.5)*15,z=(r()<.5?-1:1)*(11.5+(r()-.5)*4+(r()<.35?r()*-9:0))
 g.strokeStyle=r()>.45?'#72291824':'#ffd4a62a';g.lineWidth=.01+r()*.05;g.beginPath();g.moveTo(x,z);g.lineTo(x+(r()-.5)*1.1,z+(r()-.5)*.4);g.stroke()
 }
 for(let i=0;i<220;i++){
 g.strokeStyle='#f6b28512';g.lineWidth=r()*.075;g.beginPath();g.arc(r()*22-11,r()*34-17,1+r()*6,r()*PI,PI+r()*PI);g.stroke()
 }
 g.fillStyle='#fff9e9'
 for(let s of [-1,1]){
 for(let x of [4.115,5.485])g.fillRect(x*s-.029,-11.885,.058,23.77)
 g.fillRect(-5.515,11.885*s-.042,11.03,.084);g.fillRect(-4.115,6.4*s-.029,8.23,.058)
 g.fillRect(-.028,11.885*s,.056,-.15*s)
 }
 g.fillRect(-.029,-6.4,.058,12.8)
 let grad=g.createLinearGradient(-12,0,12,0)
 for(let [pos,c] of [[0,'#35101e96'],[.18,'#46161716'],[.5,'#ffce7b08'],[.8,'#46161708'],[1,'#2d182854']])grad.addColorStop(pos,c)
 g.fillStyle=grad;g.fillRect(-13,-20,26,40)
 g.fillStyle='#20122655';g.beginPath();g.moveTo(-13,-20);g.lineTo(14,-20);g.lineTo(14,-16);g.lineTo(-8,-14.7);g.lineTo(-10,18);g.lineTo(-13,20);g.fill()
}
function stands(g,w,h){
 g.fillStyle='#242e33';g.fillRect(0,0,w,h)
 const colors=['#eee4d1','#fff','#c18770','#3a4648','#889ba9','#94b9ba','#324259','#dfc4aa','#bcdbef','#ffefe7','#d0a873','#344762','#d9dce1','#eddcc9']
 for(let y=25;y<h+50;y+=51){
 g.fillStyle='#756c5c';g.fillRect(0,y-4,w,5)
 for(let n=0;n<80;n++){
 let x=n*52-5+r()*4
 if(n%19<2)continue
 g.fillStyle='#384a48';g.fillRect(x,y,48,49)
 if(r()<.15)continue
 let v=y+r()*7-9
 g.save();g.translate(x+23,v)
 let skin=['#904a30','#c0855e','#f7c7a3','#df9974'][Math.floor(r()*4)]
 function oval(c,x,y,a,b){g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,PI*2);g.fill()}
 oval(skin,0,28,20,14);oval(colors[Math.floor(r()*colors.length)],0,28,16,22)
 oval(skin,0,1,8,11);oval('#402e25',0,-5,9,6)
 if(r()<.45){oval('#f4eadf',0,-6,12,6);oval('#d6d1bb',2,-3,16,2)}
 if(r()<.46)oval('#282321',0,0,7,2)
 g.fillStyle='#10101f55';g.fillRect(-21,35,46,12);g.restore()
 }
 }
 const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#080e18d9');grad.addColorStop(.57,'#0d141c62');grad.addColorStop(1,'#12182144');g.fillStyle=grad;g.fillRect(0,0,w,h)
}
export function arena(canvas){
 const gl=canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})
 const renderer=gl?new T.WebGLRenderer({canvas,context:gl,antialias:true}):software(canvas)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),world=new T.Group(),camera=new T.PerspectiveCamera(40,1,.15,120)
 scene.add(world);scene.background=new T.Color(0xb3d1df);scene.fog=new T.FogExp2(0xf4dfd0,.0065)
 const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),sphere=new T.SphereGeometry(1,20,14)
 function add(geo,material,x,y,z,a,b,c){
 let mesh=new T.Mesh(geo,material.isMaterial?material:new T.MeshLambertMaterial({color:material}))
 mesh.position.set(x,y,z);mesh.scale.set(a,b,c);world.add(mesh);return mesh
 }
 const block=(...args)=>add(cube,...args),panel=(...args)=>add(plane,...args,1)
 const textured=(map,options={})=>new T.MeshBasicMaterial({map,...options})
 let ground=panel(new T.MeshLambertMaterial({map:texture(1536,2304,clay)}),0,0,0,26,40)
 ground.rotation.x=-PI/2;ground.receiveShadow=true
 const light=new T.DirectionalLight(0xffedda,2.13)
 light.position.set(-10,13,-5);light.castShadow=true;light.shadow.mapSize.set(1536,1536);light.shadow.normalBias=.018;light.shadow.bias=-.00025
 Object.assign(light.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:.15,far:50})
 world.add(light,new T.HemisphereLight(0xf9faff,0xe4a585,1.83))
 const audience=textured(texture(4096,512,stands)),dark=0x453472
 const banner=textured(texture(2048,128,(g,w,h)=>{
 g.fillStyle='#453472';g.fillRect(0,0,w,h);g.textAlign='center';g.font='bold italic 57px Arial'
 ;['V E L A','MATCHPOINT','C L A Y   O P E N','MATCHPOINT','V E L A'].forEach((v,i)=>{g.fillStyle=i===2?'#e8ddff':'#faf8e8';g.fillText(v,205+i*410,85,333)})
 }))
 for(let s of [-1,1]){
 block(dark,0,1.21,-18.4*s,26,2.42,.6)
 let end=panel(banner,0,1.25,-18.07*s,25,1.56);end.rotation.y=s===1?0:PI
 block(0xf3e4ca,0,2.42,-18.4*s,26,.07,.66)
 let seats=panel(audience,0,5.02,-22*s,43,8.8);seats.rotation.order='YXZ';seats.rotation.y=s===1?0:PI;seats.rotation.x=-.95
 block(dark,11.45*s,1.24,0,.45,2.48,38)
 let side=panel(banner,11.18*s,1.24,0,36,1.75);side.rotation.y=-s*PI/2
 let stand=panel(audience,14.8*s,5.05,0,43,8.7);stand.rotation.order='YXZ';stand.rotation.y=-s*PI/2;stand.rotation.x=-.94
 for(let t of [-1,1]){
 block(0xf8f2da,s*8.4,.51,t*4.5,1,.12,3.3).castShadow=true
 block(dark,s*8.85,.92,t*4.5,.12,.8,3.3).castShadow=true
 for(let u of [-1,1])block(0xf5f3ef,s*8.4,.27,t*4.5+u*1.32,.7,.54,.12)
 block(0x233642,s*8.4,.7,t*4.8,.62,.31,1.16).castShadow=true
 block(0xdedfd6,s*8.4,.72,t*3.69,.45,.39,.45)
 }
 block(0x172721,s*6.38,.56,0,.104,1.12,.104).castShadow=true
 block(0xeee9d4,s*6.38,1.126,0,.105,.03,.105)
 for(let t of [-1,1]){
 let pole=block(0xdfe4d7,s*8.25,.95,t*.55,.065,2.18,.065);pole.rotation.x=t*.18;pole.castShadow=true
 }
 block(0x453472,s*8.25,1.9,0,1.1,.15,1).castShadow=true
 block(0x453472,s*8.75,2.22,0,.12,.8,1)
 for(let j=0;j<6;j++)block(0xc2cfc0,s*8.25,.28+j*.29,.72-j*.055,.88,.04,.1)
 }
 const netMap=texture(2048,256,(g,w,h)=>{
 g.fillStyle='#131417e8'
 for(let x=0;x<w;x+=8)g.fillRect(x,0,1.43,h)
 for(let y=0;y<h;y+=12)g.fillRect(0,y,w,2.12)
 })
 let netGeo=new T.PlaneGeometry(12.76,1,64,1)
 for(let j=0;j<130;j++){
 const x=netGeo.attributes.position.getX(j),height=.914+.156*(x/6.38)**2
 netGeo.attributes.position.setY(j,j<65?height:.006)
 }
 add(netGeo,textured(netMap,{transparent:true,side:T.DoubleSide,depthWrite:false}),0,0,0,1,1,1)
 let cord=new T.CatmullRomCurve3(Array.from({length:17},(_,i)=>new T.Vector3((i-8)*.7975,.914+.156*((i-8)/8)**2,0)))
 add(new T.TubeGeometry(cord,48,.027,6,false),0xfffcf5,0,0,0,1,1,1).castShadow=true
 block(0xfbf6f0,0,.46,0,.048,.92,.04)
 const shadeMap=texture(128,128,g=>{let grad=g.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'#100918ab');grad.addColorStop(1,'#17091800');g.fillStyle=grad;g.fillRect(0,0,128,128)})
 function shadow(a,b){let v=panel(textured(shadeMap,{transparent:true,depthWrite:false}),0,.014,0,a,b);v.rotation.x=-PI/2;return v}
 let players=[0,1].map(i=>athlete(world,i)),feet=[shadow(1.6,.85),shadow(1.6,.85)],ball=add(sphere,new T.MeshBasicMaterial({color:0xe8ff31}),0,0,0,.093,.093,.093),dot=shadow(.32,.25)
 let ring=add(new T.RingGeometry(.265,.305,48),new T.MeshBasicMaterial({color:0xf9ff9f,transparent:true,opacity:.85}),0,.018,0,1,1,1);ring.rotation.x=-PI/2
 let trail=Array.from({length:7},()=>add(sphere,new T.MeshBasicMaterial({color:0xeeff49,transparent:true,opacity:.15,depthWrite:false}),0,-1,0,.05,.05,.05))
 function resize(){
 const a=camera.aspect=innerWidth/innerHeight
 renderer.setPixelRatio(Math.min(1.75,devicePixelRatio,Math.sqrt(1750000/(innerWidth*innerHeight)))*quality)
 renderer.setSize(innerWidth,innerHeight,false)
 camera.fov=Math.max(37.8,2*Math.atan(.36/a)*180/PI)
 camera.updateProjectionMatrix()
 }
 let cx=0,quality=1,slow=0
 resize();window.addEventListener('resize',resize)
 return function render(m,me,dt){
 const b=m.b,dir=me?-1:1,portrait=camera.aspect<.9
 // Reduce fill load once on slower GPUs. Keep simulation and input at full rate.
 if(!renderer.cpu&&quality===1){
 slow=clamp(slow+(dt>.026?1:-.6),0,55)
 if(slow>=55){quality=.8;resize()}
 }
 world.rotation.y=me?PI:0
 for(let i=0;i<2;i++){
 let p=m.p[i];players[i](p,m);feet[i].position.set(p.x,.014,p.z)
 }
 let radius=clamp((24-dir*b.z)*.0048,.081,.155)*(portrait?1.24:1)
 ball.position.set(b.x,b.y,b.z);ball.scale.setScalar(radius)
 dot.position.set(b.x,.012,b.z);dot.material.opacity=1/(1+.28*b.y)
 ring.visible=m.phase==='flight'&&!b.bounces&&(b.hitter!==me||m.ai===-2)
 if(ring.visible)ring.position.set(b.tx,.018,b.tz)
 trail.forEach((v,i)=>{
 let t=.005*(i+1);v.visible=m.phase==='flight'&&b.y>.12
 if(v.visible){v.position.set(b.x-b.vx*t,b.y-b.vy*t,b.z-b.vz*t);v.scale.setScalar(radius*(.93-i*.1));v.material.opacity=.24-i*.03}
 })
 cx=renderer.cpu?0:mix(cx,dir*(m.p[me].x*.22+b.x*.026),1-Math.exp(-dt*3.2))
 camera.position.set(cx,portrait?10.7:7.95,portrait?26:23.75)
 camera.lookAt(cx*.32,0,portrait?5:6.85)
 renderer.render(scene,camera)
 }
}
