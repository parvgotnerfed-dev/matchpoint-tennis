// Software triangle renderer for machines without WebGL2.
import * as T from './three.min.js'
const {min,max,floor,ceil,sqrt,abs}=Math
export function software(canvas){
 const ctx=canvas.getContext('2d',{alpha:false}),back=document.createElement('canvas'),g=back.getContext('2d')
 const tile=document.createElement('canvas'),brush=tile.getContext('2d')
 let W,H,ready=false,reversed,view=new T.Matrix4(),vp=new T.Matrix4()
 const shadowSize=new Float64Array(8),shadowX=new Float64Array(8),shadowY=new Float64Array(8)
 const normalX=[1,1,0,-1,-1,-1,0,1],normalY=[0,1,1,1,0,-1,-1,-1]
 const project=(x,y,z)=>{
 let p=new T.Vector3(x,y,z).applyMatrix4(vp)
 return [(1+p.x)*W*.5,(1-p.y)*H*.5]
 }
 function line(c,a,b,color,w){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
 function quad(c,a,b,d,e,color){c.fillStyle=color;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.lineTo(...e);c.closePath();c.fill()}
 function build(world){
 const [clay,poster,stands]=world.children.filter(o=>o.material?.map).map(o=>o.material.map.image)
 g.fillStyle='#354247';g.fillRect(0,0,W,H)
 const f=reversed?-1:1
 let [x0,y0]=project(-13,0,-18*f),[x2]=project(13,0,-18*f),top=project(0,2.4,-18*f)[1]
 let sw=Math.max(W,abs(x2-x0)*1.6)
 g.drawImage(stands,(W-sw)/2,top-sw*.17,sw,sw*.17)
 g.fillStyle='#e6dec5';g.fillRect(0,top-2,W,3)
 g.fillStyle='#453472';g.fillRect(0,top,W,y0-top+1)
 g.drawImage(poster,min(x0,x2),top+(y0-top)*.14,abs(x2-x0),(y0-top)*.72)
 g.fillStyle='#ab522e';g.fillRect(0,y0,W,H-y0)
 let old=null
 for(let k=0;k<=3200;k++){
 let z=-18+k*.0118,[x,y]=project(-13,0,z*f)
 if(old&&floor(y)>floor(old.y)){
 let left=min(x,W-x)
 g.drawImage(clay,0,(old.z+20)*clay.height/40,clay.width,max(1.2,(z-old.z)*clay.height/40),left,floor(old.y),W-2*left,ceil(y)-floor(old.y))
 old={z,y}
 }
 if(!old)old={z,y};if(y>H+3)break
 }
 for(let s of [-1,1]){
 let a=project(11.5*s,0,-18*f),b=project(11.5*s,0,10*f),c=project(11.5*s,2.4,10*f),d=project(11.5*s,2.4,-18*f)
 quad(g,a,b,c,d,'#453472');line(g,d,c,'#d9d8bf',2)
 for(let t of [-1,1]){
 quad(g,project(s*8.1,0,2.8*t),project(s*8.1,0,6*t),project(s*9.5,0,6*t+.3),project(s*9.5,0,2.8*t+.3),'#49191644')
 for(let z of [2.96,5.87])for(let x of [8.13,8.87])line(g,project(s*x,0,z*t),project(s*x,.52,z*t),'#c8c4b8',4)
 quad(g,project(s*8,.5,2.8*t),project(s*8,.5,6*t),project(s*9,.5,6*t),project(s*9,.5,2.8*t),'#f1eddd')
 quad(g,project(s*9,.5,2.8*t),project(s*9,.5,6*t),project(s*9,1.3,6*t),project(s*9,1.3,2.8*t),'#453472')
 }
 }
 line(g,project(-5.68,0,.4*f),project(7.1,0,.4*f),'#421d1d40',2)
 }
 // Fixed camera: keep the full string grid out of the per-frame draw loop.
 const netLayer=document.createElement('canvas')
 function net(){
 const ctx=netLayer.getContext('2d')
 netLayer.width=W;netLayer.height=H
 const cord=x=>.914+.156*(x/6.38)**2
 for(let j=-115;j<=115;j++){
 let x=j*6.38/115;line(ctx,project(x,0,0),project(x,cord(x),0),'#18191ebb',.67)
 }
 for(let k=0;k<=17;k++)for(let j=-6;j<6;j++){
 let x=j*6.38/6,x2=(j+1)*6.38/6
 line(ctx,project(x,cord(x)*k/17,0),project(x2,cord(x2)*k/17,0),k===17?'#fdf8e9':'#171817bb',k===17?max(2,H/320):.7)
 }
 for(let x of [-6.38,0,6.38])line(ctx,project(x,0,0),project(x,x?1.12:.92,0),x?'#172b27':'#fff9ed',x?W*.004:2)
 }
 let mat=new T.Matrix4(),normal=new T.Matrix3(),col=new T.Color(),cache=new WeakMap()
 function person(root){
 let parts=[],minx=W,maxx=0,miny=H,maxy=0,strings
 root.traverse(o=>{
 if(o.isLineSegments)strings=o
 if(!o.isMesh)return
 let geo=o.geometry,verts=geo.attributes.position.array,norm=geo.attributes.normal.array
 let data=cache.get(o)
 if(!data){data={p:new Float32Array(verts.length/3*4),idx:geo.index.array};cache.set(o,data)}
 let {p}=data,M=mat.multiplyMatrices(view,o.matrixWorld).elements,N=normal.getNormalMatrix(o.matrixWorld).elements
 col.copy(o.material.color).convertLinearToSRGB();data.r=col.r*255;data.g=col.g*255;data.b=col.b*255
 for(let j=0,k=0;j<verts.length;j+=3,k+=4){
 let x=verts[j],y=verts[j+1],z=verts[j+2],q=1/(M[3]*x+M[7]*y+M[11]*z+M[15])
 let u=p[k]=(1+(M[0]*x+M[4]*y+M[8]*z+M[12])*q)*W*.5,v=p[k+1]=(1-(M[1]*x+M[5]*y+M[9]*z+M[13])*q)*H*.5
 p[k+2]=q;minx=min(minx,u);maxx=max(maxx,u);miny=min(miny,v);maxy=max(maxy,v)
 x=norm[j];y=norm[j+1];z=norm[j+2]
 let nx=N[0]*x+N[3]*y+N[6]*z,ny=N[1]*x+N[4]*y+N[7]*z,nz=N[2]*x+N[5]*y+N[8]*z
 p[k+3]=.72+(.16*ny+.47*max(0,-.6*nx+.79*ny-.26*nz))/sqrt(nx*nx+ny*ny+nz*nz+.0001)
 }
 parts.push(data)
 })
 minx=floor(minx);miny=floor(miny);let w=ceil(maxx)-minx+2,h=ceil(maxy)-miny+2
 if(w<1||h<1||w>W*2||h>H*2)return
 let image=brush.createImageData(w,h),pixels=image.data,depth=new Float32Array(w*h)
 for(let {p,idx,r,g,b} of parts){
 for(let n=0;n<idx.length;n+=3){
 let i=idx[n]*4,j=idx[n+1]*4,k=idx[n+2]*4
 let x=p[i]-minx,y=p[i+1]-miny,dx=p[j]-minx-x,dy=p[j+1]-miny-y,ex=p[k]-minx-x,ey=p[k+1]-miny-y,det=dx*ey-dy*ex
 if(abs(det)<.003)continue
 let x0=ceil(min(x,x+dx,x+ex)),x1=floor(max(x,x+dx,x+ex)),y0=ceil(min(y,y+dy,y+ey)),y1=floor(max(y,y+dy,y+ey))
 for(let v=y0;v<=y1;v++)for(let u=x0;u<=x1;u++){
 const a=((u-x)*ey-(v-y)*ex)/det,d=((v-y)*dx-(u-x)*dy)/det,c=1-a-d
 if(a<-.0001||d<-.0001||c<-.0001)continue
 let pos=v*w+u,z=c*p[i+2]+a*p[j+2]+d*p[k+2]
 if(z<depth[pos])continue
 depth[pos]=z;let shade=c*p[i+3]+a*p[j+3]+d*p[k+3]
 pixels[pos*4]=shade*r;pixels[pos*4+1]=shade*g;pixels[pos*4+2]=shade*b;pixels[pos*4+3]=255
 }
 }
 }
 if(tile.width<w||tile.height<h){tile.width=w+64;tile.height=h+64}
 brush.putImageData(image,0,0);ctx.drawImage(tile,0,0,w,h,minx,miny,w,h)
 if(strings){
 const m=mat.multiplyMatrices(view,strings.matrixWorld)
 const pt=(x,y)=>{let p=new T.Vector3(x,y,0).applyMatrix4(m);return [(1+p.x)*W*.5,(1-p.y)*H*.5]}
 for(let i=-5;i<=5;i++){let a=i/6,h=sqrt(1-a*a);line(ctx,pt(.135*a,.443-.173*h),pt(.135*a,.443+.173*h),'#1a1817aa',.65);line(ctx,pt(.135*h,.443+.173*a),pt(-.135*h,.443+.173*a),'#1a1817aa',.65)}
 }
 }
 return {cpu:true,shadowMap:{},setPixelRatio(){},setSize(w,h){
 let scale=min(1.5,Math.sqrt(1420000/(w*h)))
 W=canvas.width=back.width=Math.round(w*scale);H=canvas.height=back.height=Math.round(h*scale);ready=false
 },render(scene,camera){
 let world=scene.children[0];world.updateMatrixWorld();camera.updateMatrixWorld()
 view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);vp.multiplyMatrices(view,world.matrixWorld)
 if(!ready||reversed!==!!world.rotation.y){reversed=!!world.rotation.y;build(world);net();ready=true}
 ctx.drawImage(back,0,0)
 const circles=world.children.filter(o=>o.geometry?.type==='SphereGeometry'),models=world.children.filter(o=>o.isGroup)
 const ring=world.children.find(o=>o.geometry?.type==='RingGeometry')
 function oval(p,r,c,scale=1){ctx.beginPath();ctx.ellipse(p[0],p[1],r,r*scale,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 if(ring.visible){let p=ring.position;oval(project(p.x,0,p.z),H*.019,'#efff7ea6',.48)}
 for(let model of models){
 let {x,z}=model.position,pt=project(x,0,z),q=project(x,1,z),size=pt[1]-q[1]
 oval(pt,size*.6,'#351d2640',.2)
 // Project the animated body and racket onto the ground in the sun direction.
 ctx.beginPath()
 const inv=world.matrixWorld.clone().invert(),mat=new T.Matrix4()
 model.traverse(o=>{
 if(!o.isMesh)return
 const a=o.geometry.attributes.position.array
 mat.multiplyMatrices(inv,o.matrixWorld)
 // Project a small convex outline without sorting a new point cloud per limb.
 const me=mat.elements,screen=vp.elements
 const stride=3*Math.max(1,Math.ceil(a.length/120))
 const extent=shadowSize;extent.fill(-Infinity)
 for(let n=0;n<a.length;n+=stride){
 const x=a[n],y=a[n+1],z=a[n+2]
 const h=me[1]*x+me[5]*y+me[9]*z+me[13]
 const u=me[0]*x+me[4]*y+me[8]*z+me[12]+h*.78
 const w=me[2]*x+me[6]*y+me[10]*z+me[14]+h*.39
 const r=1/(screen[3]*u+screen[11]*w+screen[15])
 const sx=(1+(screen[0]*u+screen[8]*w+screen[12])*r)*W*.5
 const sy=(1-(screen[1]*u+screen[9]*w+screen[13])*r)*H*.5
 for(let j=0;j<8;j++){
 const score=sx*normalX[j]+sy*normalY[j]
 if(score>extent[j]){extent[j]=score;shadowX[j]=sx;shadowY[j]=sy}
 }
 }
 ctx.moveTo(shadowX[0],shadowY[0])
 for(let j=1;j<8;j++)ctx.lineTo(shadowX[j],shadowY[j])
 ctx.closePath()
 })
 ctx.fillStyle='#39151c55';ctx.fill()
 }
 person(models[reversed?0:1]);ctx.drawImage(netLayer,0,0);person(models[reversed?1:0])
 for(let i=circles.length-1;i>=0;i--){
 const o=circles[i],p=o.position;if(!o.visible)continue
 const xy=project(p.x,p.y,p.z),rad=max(4,abs(project(p.x+o.scale.x,p.y,p.z)[0]-xy[0]))
 if(!i){oval(project(p.x,.01,p.z),rad*1.12,'#31150fb5',.48);oval(xy,rad+.8,'#665d16')}
 oval(xy,rad,i?'#eaff4229':'#edff36')
 }
 }}
}
