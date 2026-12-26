'use strict';
/* Collegamento tra i due telefoni.
   I messaggi passano insieme da due broker MQTT pubblici e da tre relay Nostr: i relay usano
   la porta 443, quindi funzionano anche con VPN o reti che bloccano le altre porte.
   Tutto viaggia cifrato con una chiave ricavata dal codice partita. */
const Net=(()=>{
 const BROKERS=globalThis.BD_BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
 const RELAYS=globalThis.BD_RELAYS||['wss://nos.lol','wss://relay.primal.net','wss://offchain.pub'];
 const VER=globalThis.BD_VER||5,enc=new TextEncoder(),dec=new TextDecoder();
 let cs=[],key,topic,seen=[],cb,role,gen=0;
 const uid=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');
 async function derive(code){
  const k=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
  const b=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('beat-duel'),iterations:100000},k,384));
  key=await crypto.subtle.importKey('raw',b.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);
  topic='beatduel/v1/'+[...b.slice(32)].map(x=>x.toString(16).padStart(2,'0')).join('');
 }
 // Un relay Nostr presentato con gli stessi metodi del client MQTT
 const hex=u=>[...u].map(b=>b.toString(16).padStart(2,'0')).join('');
 function relay(url,g){
  const sk=BDSign.key(),pk=BDSign.pub(sk),c={connected:false,last:0};let w,dead=false,timer;
  const go=()=>{if(dead||w&&w.readyState<2)return;clearTimeout(timer);
   const x=w=new WebSocket(url),lost=()=>{if(w!==x)return;const was=c.connected;c.connected=false;if(was&&g===gen)cb.status();clearTimeout(timer);if(!dead)timer=setTimeout(go,3000)};
   x.onopen=()=>x.send(JSON.stringify(['REQ','bd',{kinds:[21234],'#t':[topic.slice(12)],since:Math.floor(Date.now()/1000)-60}]));
   x.onmessage=e=>{if(w!==x)return;let m;try{m=JSON.parse(e.data)}catch(_){return}if(!Array.isArray(m))return;
    if(m[0]==='EOSE'&&!c.connected){c.connected=true;if(g===gen)cb.ready()}
    else if(m[0]==='CLOSED')x.close();
    else if(m[0]==='EVENT'&&typeof m[2]?.content==='string'){c.last=Date.now();try{take(Uint8Array.from(atob(m[2].content),k=>k.charCodeAt(0)),g)}catch(_){}}};
   x.onclose=lost;x.onerror=()=>{}};
  c.push=async b=>{const at=Math.floor(Date.now()/1000),tags=[['t',topic.slice(12)]],content=btoa(String.fromCharCode(...b));
   const h=new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify([0,pk,at,21234,tags,content]))));
   if(c.connected&&w.readyState===1)w.send(JSON.stringify(['EVENT',{id:hex(h),pubkey:pk,created_at:at,kind:21234,tags,content,sig:BDSign.sign(h,sk)}]))};
  c.reconnect=go;c.end=(f,o,then)=>{const x=w;c.connected=false;w=null;clearTimeout(timer);if(x)x.close();if(then)then();else dead=true};
  go();return c}
 async function take(u,g){
  if(!u.length||g!==gen)return;
  try{const m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},key,u.slice(12))));
   if(seen.includes(m.m)||g!==gen)return;seen.push(m.m);if(seen.length>200)seen.shift();cb.msg(m)}catch(e){}}
 async function open(code,r,h){
  close();const g=++gen;cb=h;role=r;seen=[];await derive(code);if(g!==gen)return;
  cs=BROKERS.map(url=>{
   const c=mqtt.connect(url,{clientId:'bd_'+uid(),protocolVersion:VER,clean:true,keepalive:20,reconnectPeriod:2000,connectTimeout:7000,queueQoSZero:false});
   c.last=0;
   c.on('connect',()=>c.subscribe(topic+'/#',e=>{if(!e&&g===gen)cb.ready()}));
   c.on('close',()=>g===gen&&cb.status());c.on('error',()=>{});
   c.push=(b,t,keep)=>{const opt={qos:0,retain:!!keep};if(VER===5&&keep)opt.properties={messageExpiryInterval:21600};c.publish(t,b,opt)};
   c.on('message',(t,p)=>{c.last=Date.now();take(new Uint8Array(p),g)});
   return c});
  cs.push(...RELAYS.map(u=>relay(u,g)));
 }
 async function send(o,keep){
  if(!cs.length)return;const list=cs,t=topic+(keep?'/s'+role:'/e');
  const iv=crypto.getRandomValues(new Uint8Array(12)),x=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({...o,m:uid()}))));
  const b=new Uint8Array(12+x.length);b.set(iv);b.set(x,12);
  list.forEach(c=>{if(c.connected)c.push(b,t,keep)});
 }
 function close(){gen++;const old=cs,t=topic,r=role;cs=[];
  old.forEach(c=>{if(c.connected&&c.publish)c.publish(t+'/s'+r,'',{retain:true});setTimeout(()=>c.end(true),600)})}
 // Al ritorno da un'altra app (Spotify) il telefono può aver congelato la connessione: la verifichiamo e la riapriamo.
 function wake(){const t=Date.now(),g=gen;cs.forEach(c=>{if(!c.connected)c.reconnect()});send({k:'echo'});
  setTimeout(()=>{if(g===gen)cs.forEach(c=>{if(c.connected&&c.last<t)c.end(true,{},()=>g===gen&&c.reconnect())})},2500)}
 return{open,send,close,wake,uid,up:()=>cs.some(c=>c.connected)};
})();
