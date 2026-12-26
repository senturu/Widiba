'use strict';
/* Collegamento tra i due telefoni.
   I messaggi passano da due broker MQTT pubblici insieme (se uno cade resta l'altro)
   e viaggiano cifrati con una chiave ricavata dal codice partita. */
const Net=(()=>{
 const BROKERS=globalThis.BD_BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
 const VER=globalThis.BD_VER||5,enc=new TextEncoder(),dec=new TextDecoder();
 let cs=[],key,topic,seen=[],cb,role,gen=0;
 const uid=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(16).padStart(2,'0')).join('');
 async function derive(code){
  const k=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits']);
  const b=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('beat-duel'),iterations:100000},k,384));
  key=await crypto.subtle.importKey('raw',b.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);
  topic='beatduel/v1/'+[...b.slice(32)].map(x=>x.toString(16).padStart(2,'0')).join('');
 }
 async function open(code,r,h){
  close();const g=++gen;cb=h;role=r;seen=[];await derive(code);if(g!==gen)return;
  cs=BROKERS.map(url=>{
   const c=mqtt.connect(url,{clientId:'bd_'+uid(),protocolVersion:VER,clean:true,keepalive:20,reconnectPeriod:2000,connectTimeout:7000,queueQoSZero:false});
   c.last=0;
   c.on('connect',()=>c.subscribe(topic+'/#',e=>{if(!e&&g===gen)cb.ready()}));
   c.on('close',()=>g===gen&&cb.status());c.on('error',()=>{});
   c.on('message',async(t,p)=>{
    c.last=Date.now();if(!p.length||g!==gen)return;
    try{const u=new Uint8Array(p),m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.slice(0,12)},key,u.slice(12))));
     if(seen.includes(m.m)||g!==gen)return;seen.push(m.m);if(seen.length>200)seen.shift();cb.msg(m)}catch(e){}
   });
   return c});
 }
 async function send(o,keep){
  if(!cs.length)return;const list=cs,t=topic+(keep?'/s'+role:'/e');
  const iv=crypto.getRandomValues(new Uint8Array(12)),x=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({...o,m:uid()}))));
  const b=new Uint8Array(12+x.length);b.set(iv);b.set(x,12);
  const opt={qos:0,retain:!!keep};if(VER===5&&keep)opt.properties={messageExpiryInterval:21600};
  list.forEach(c=>c.connected&&c.publish(t,mqtt.Buffer?mqtt.Buffer.from(b):b,opt));
 }
 function close(){gen++;const old=cs,t=topic,r=role;cs=[];
  old.forEach(c=>{if(c.connected)c.publish(t+'/s'+r,'',{retain:true});setTimeout(()=>c.end(true),600)})}
 // Al ritorno da un'altra app (Spotify) il telefono può aver congelato la connessione: la verifichiamo e la riapriamo.
 function wake(){const t=Date.now(),g=gen;cs.forEach(c=>{if(!c.connected)c.reconnect()});send({k:'echo'});
  setTimeout(()=>{if(g===gen)cs.forEach(c=>{if(c.connected&&c.last<t)c.end(true,{},()=>g===gen&&c.reconnect())})},2500)}
 return{open,send,close,wake,uid,up:()=>cs.some(c=>c.connected)};
})();
