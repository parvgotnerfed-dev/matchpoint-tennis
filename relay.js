// A low-rate WebSocket transport for pairs that cannot negotiate WebRTC.
// Only ephemeral, encrypted game messages are published. No names or profiles.
export function backup(code,host,ready,accept){
 let stopped=false,client,sequence=0,other,open=false,retry,hello,tx=Promise.resolve(),rx=Promise.resolve()
 const encoder=new TextEncoder(),decoder=new TextDecoder(),listeners={}
 const random=n=>crypto.getRandomValues(new Uint8Array(n))
 const token=[...random(8)].map(x=>x.toString(16).padStart(2,'0')).join('')
 const data={relay:true,get open(){return open},on(k,fn){listeners[k]=fn},send(v){publish(v)},close:stop}
 function stop(){if(stopped)return;stopped=true;open=false;clearTimeout(retry);clearInterval(hello);try{client?.disconnect()}catch{}}
 function establish(){
 if(stopped||open)return
 clearInterval(hello);accept(data);if(stopped)return
 open=true;listeners.open?.()
 }
 let key,topic
 function publish(value){
 if(stopped||!client?.isConnected())return
 let plain=encoder.encode(JSON.stringify({token,other,seq:++sequence,value},(k,v)=>typeof v==='number'?Math.round(v*1e4)/1e4:v))
 tx=tx.then(async()=>{
 const iv=random(12),packet=new Uint8Array(12+16+plain.length)
 packet.set(iv);packet.set(new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plain)),12)
 if(!stopped&&client?.isConnected())client.send(topic+(host?'h':'g'),packet.buffer,0,false)
 }).catch(()=>{})
 }
 let last=0
 async function receive(packet){
 if(stopped||packet.length>8000||packet.length<29)return
 const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12)},key,packet.slice(12))
 const msg=JSON.parse(decoder.decode(raw))
 if(stopped||msg.other&&msg.other!==token||other&&msg.token!==other||msg.seq<=last)return
 if(host&&msg.value==='join'&&!open){other=msg.token;publish('ack');return}
 if(!host&&msg.value==='ack'&&!open){other=msg.token;publish('accept');establish();return}
 if(host&&msg.value==='accept'&&other&&!open){establish();return}
 if(open&&typeof msg.value==='object'){last=msg.seq;listeners.data?.(msg.value)}
 }
 async function init(){
 if(!window.Paho||!crypto.subtle)return
 let base=await crypto.subtle.importKey('raw',encoder.encode(code),'PBKDF2',false,['deriveBits'])
 let bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode('matchpoint-tennis-v2'),iterations:100000,hash:'SHA-256'},base,384)
 topic='matchpoint-v2/'+Array.from(new Uint8Array(bits,32)).map(x=>x.toString(16).padStart(2,'0')).join('')+'/'
 key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt'])
 if(stopped)return
 client=new Paho.Client('wss://broker.emqx.io:8084/mqtt','mpt'+token)
 client.onMessageArrived=msg=>{if(!msg.retained)rx=rx.then(()=>receive(new Uint8Array(msg.payloadBytes))).catch(()=>{})}
 client.onConnectionLost=()=>{if(!stopped&&open)listeners.close?.()}
 client.connect({timeout:9,mqttVersion:4,cleanSession:true,useSSL:true,onFailure:()=>{},onSuccess:()=>{
 if(stopped){client.disconnect();return}
 client.subscribe(topic+(host?'g':'h'),{onSuccess:()=>{
 if(stopped)return
 if(host)ready()
 else retry=setTimeout(()=>{if(!stopped&&!open){publish('join');hello=setInterval(()=>publish('join'),1250)}},3500)
 }})
 }})
 }
 init().catch(()=>{})
 return data
}
