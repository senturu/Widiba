'use strict';
{
const $=q=>document.querySelector(q),app=$('#app'),dlg=$('#dlg'),KEY='su-di-giri-1';
const DUO=!$('meta[name=bd-solo]'); // la modalità a due telefoni serve un sito proprio (es. GitHub Pages)
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const R=[,
 {n:'Quiz a raffica',r:s=>[`Ogni squadra ha ${s.c.t1} secondi per rispondere a più domande possibile.`,'Le domande le legge la squadra avversaria.','Non la sapete? Saltate la carta.','Ogni risposta giusta vale 1 punto.']},
 {n:'Ascolta e indovina',r:s=>['Comincia chi ha meno punti: pesca 4 carte e sceglie una playlist, lato A o B.','Gli avversari scansionano il QR e scelgono 5 canzoni.',`${s.c.t2} secondi a canzone per dire titolo e artista.`,'Poi si invertono i ruoli. Chi ne riconosce di più prende 3 punti; in parità si ripete.']},
 {n:'Canticchia o mima',r:s=>['Ogni giocatore pesca una carta e sceglie una delle tre canzoni, senza mostrarla.',`Ha ${s.c.t3} secondi per farla indovinare alla sua squadra: titolo e artista.`,'Se non ci riesce, gli avversari hanno un solo tentativo per rubare il punto.','La squadra con meno giocatori fa turni in più.']},
 {n:'Karaoke al volo',r:s=>[`Giocano tutti insieme. Scatola al centro e mazzo di ${s.c.k} carte, girate una alla volta.`,'Chi pensa a una canzone con una delle parole afferra la scatola e canta.','I verbi valgono anche coniugati.','Ogni carta vale 1 punto.']}];
const DEF=['Squadra rosa','Squadra verde'];
const fresh=()=>({v:'setup',teams:DEF.map(n=>({n,p:['','']})),c:{t1:45,t2:30,t3:30,k:7,snd:true},first:0,round:1,sub:'intro',start:0,log:[],g:{},wins:[0,0]});
let S,H=[],T={left:45,end:0},V='home',beep=-1,ac,wl,OV='';
let peerAt=0; // ultimo cambio di schermata deciso dall'altro telefono
let N=null; // collegamento: {role,code,id,mate,seq,seen,off,rtt,no}
const cp=o=>JSON.parse(JSON.stringify(o));

/* Ciò che arriva dalla memoria o dall'altro telefono viene ricostruito campo per campo */
const num=(x,a,b,d=a)=>x!==null&&Number.isFinite(+x)?Math.min(b,Math.max(a,+x)):d,int=(...a)=>Math.round(num(...a)),arr=x=>Array.isArray(x)?x:[];
const team=(t,i)=>({n:String(t?.n??DEF[i]).slice(0,22),p:(arr(t?.p).length?arr(t.p):['','']).slice(0,10).map(x=>String(x??'').slice(0,18)),o:!!t?.o});
function norm(s){const f=fresh(),g=s?.g||{},c=s?.c||{};return{
 v:['setup','game','end'].includes(s?.v)?s.v:'setup',teams:[0,1].map(i=>team(s?.teams?.[i],i)),
 c:{t1:int(c.t1,5,180,45),t2:int(c.t2,5,180,30),t3:int(c.t3,5,180,30),k:int(c.k,1,30,7),snd:c.snd!==false},
 first:int(s?.first,0,1),start:int(s?.start,0,1),round:int(s?.round,1,4),sub:['intro','play','done'].includes(s?.sub)?s.sub:'intro',
 log:arr(s?.log).slice(-600).map(l=>{const o={r:int(l?.r,0,4),t:int(l?.t,0,1),n:int(l?.n,-3,3)};if(l?.p!=null)o.p=int(l.p,0,9);return o}),
 wins:[0,1].map(i=>int(s?.wins?.[i],0,999)),
 g:{i:int(g.i,0,99),n:int(g.n,0,99),k:int(g.k,1,99,7),tot:int(g.tot,2,20,2),ph:g.ph==='steal'?'steal':'play',s:[0,1].map(i=>int(g.s?.[i],0,99)),
  res:[0,1].map(i=>arr(g.res?.[i]).slice(0,5).map(x=>int(x,0,1))),o:[0,1].map(i=>arr(g.o?.[i]).length?g.o[i].slice(0,10).map(x=>int(x,0,9)):[0])}}}

const tot=t=>S.log.reduce((a,l)=>a+(l.t===t?l.n:0),0),rt=(r,t)=>S.log.reduce((a,l)=>a+(l.t===t&&l.r===r?l.n:0),0);
const nm=t=>esc(S.teams[t].n||DEF[t]);
const pn=(t,i)=>esc(S.teams[t].p[i]||'Giocatore '+(i+1)),who=()=>{const o=S.g.o[turn()];return o[(S.g.i>>1)%o.length]};
const run=()=>T.end>0,left=()=>run()?Math.max(0,(T.end-Date.now())/1000):T.left;
const dur=()=>S.c['t'+S.round]||1;
const key=()=>S.v+S.round+S.sub+(S.round<4?[S.g.i,S.g.ph,S.round===2?S.g.n:'']:'');
const turn=()=>S.v!=='game'||S.sub!=='play'||S.round===4?-1:(S.start+S.g.i)%2;
const duo=()=>!!(N&&N.mate),me=()=>N?N.role:-1;
// Chi segna: nel quiz e nell'ascolto la squadra che fa le domande; nel canticchia chi ha la carta in mano.
const boss=()=>S.round===3?turn():1-turn();
const ctrl=()=>!duo()||S.round===4||boss()===me()||OV===key();

const pack=()=>({S,H:H.slice(-12),T:{left:left(),end:T.end},N:N&&N.code?{role:N.role,code:N.code,id:N.id,mate:N.mate,seq:N.seq,ask:N.ask}:null,V});
function save(){try{localStorage.setItem(KEY,JSON.stringify(pack()))}catch(e){}}
function snap(){H.push({S:cp(S),left:left()});if(H.length>40)H.shift()}
function reset(){T={left:dur(),end:0};beep=-1}
function commit(u){if(duo()){N.seq++;sendS(u)}draw()}
function act(f){snap();const k=key();f();const n=key()!==k;if(n)reset();commit();if(n)scrollTo(0,0)}

/* ---------- due telefoni ---------- */
const sendS=u=>Net.send({k:'s',f:N.id,q:N.seq,u:!!u,S,T:{left:left(),end:T.end}},true);
const say=(k,o={})=>Net.send({k,f:N.id,...o});
function link(){
 const n=N;N.t0=Date.now();
 Net.open(N.code,N.role,{status:bar,ready(){bar();if(n!==N)return;
   if(N.mate){sendS();ping()}else if(N.role&&N.ask)ask()},
  msg(m){if(N===n&&m&&m.f!==N.id)got(m)}}).catch(()=>{N=null;V='home';draw();note('Questo browser non permette il collegamento. Apri l’app da un indirizzo https.')});
}
const ask=()=>say('join',{team:S.teams[1]}),ping=()=>say('ping',{a:Date.now(),q:N.seq,w:N.rtt==null||(N.pc=(N.pc||0)+1)%8===0});
function got(m){
 const mate=N.mate&&m.f===N.mate;if(mate){N.seen=Date.now();bar()}
 if(m.k==='join'&&N.role===0){
  if(mate)return say('ok',{to:m.f,S,q:N.seq});
  if(N.mate)return say('no',{to:m.f,full:1});
  if(N.no===m.f||dlg.open&&N.req===m.f)return;
  N.req=m.f;N.reqT=team(m.team,1);sheet('req')}
 else if(m.k==='ok'&&N.role===1&&!N.mate&&m.to===N.id){const my=S.teams[1];N.mate=m.f;N.seq=int(m.q,0,1e9);N.seen=Date.now();S=norm(m.S);S.teams[1]=my;H=[];V='';reset();say('team',{t:my});ping();draw();scrollTo(0,0)}
 else if(m.k==='no'&&m.to===N.id&&!N.mate){drop();V='join';draw();note(m.full?'La partita ha già due squadre.':'L’altra squadra non ha accettato la richiesta.')}
 else if(!mate)return;
 else if(m.k==='ping'){if(int(m.q,0,1e9)<N.seq)sendS();if(m.w)say('pong',{a:m.a,b:Date.now()})}
 else if(m.k==='pong'){const t=Date.now(),r=t-m.a;if(r>=0&&r<=(N.rtt??1e9)+20){N.rtt=r;N.off=num(m.b,0,1e15,t)-(m.a+t)/2}}
 else if(m.k==='team'){S.teams[1-N.role]=team(m.t,1-N.role);draw()}
 else if(m.k==='bye'){drop();note('L’altra squadra ha chiuso il collegamento. La partita continua su questo telefono.')}
 else if(m.k==='s'){
  const q=int(m.q,0,1e9);if(q<N.seq)return sendS();if(q===N.seq&&m.f<N.id)return;
  const s=norm(m.S),k=key(),same=q===N.seq&&JSON.stringify(s)===JSON.stringify(norm(S));
  if(same&&run()===(m.T?.end>0))return;
  if(m.u)H.pop();else if(S.v!=='setup'&&JSON.stringify(s.log)+s.round+s.sub+JSON.stringify(s.g)!==JSON.stringify(S.log)+S.round+S.sub+JSON.stringify(norm(S).g)){snap();peerAt=Date.now()}
  if(s.v==='setup')s.teams[N.role]=S.teams[N.role];
  if(s.v!=='setup'&&S.v==='setup')H=[];
  if(s.v!=='game'||s.sub==='intro')OV='';
  S=s;N.seq=q;V='';beep=-1;
  T=m.T?.end>0?{left:0,end:num(m.T.end,0,1e15)-(N.off||0)}:{left:num(m.T?.left,0,180,dur()),end:0};
  draw();if(key()!==k)scrollTo(0,0)}
}
function drop(){if(N)Net.close();N=null;V=V==='host'||V==='join'?V:'';OV='';draw()}
function leave(){if(duo())say('bye').then(drop);else drop()}
function bar(){const e=$('#link');if(!e||!N)return;
 if(!duo()){const up=Net.up();e.className=up?'on':'';e.textContent=up?(N.role?'Collegato. In attesa della conferma…':'Collegato. In attesa dell’altra squadra…'):Date.now()-(N.t0||0)<9000?'Mi collego…':'Non riesco a collegarmi. Controlla la rete e, se hai una VPN, prova a spegnerla.';return}
 const ok=Net.up(),on=ok&&Date.now()-(N.seen||0)<16000;
 e.className=on?'on':'';e.textContent=on?'Collegati':ok?'L’altro telefono è in pausa':'Mi ricollego…'}
setInterval(()=>{if(!N)return;if(N.mate)ping();else if(N.role&&N.ask)ask();bar()},5000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(N)Net.wake();awake();}});

/* ---------- timer e suoni ---------- */
function awake(){if(S&&S.v==='game')try{navigator.wakeLock?.request('screen').then(w=>wl=w).catch(()=>{})}catch(e){}}
function tone(f,d,at=0){if(!S.c.snd||!ac)return;try{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+at;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+d)}catch(e){}}
const buzz=p=>{try{navigator.vibrate&&navigator.vibrate(p)}catch(e){}};
function tick(){if(!S||!run())return;const l=left(),s=Math.ceil(l);
 if(l<=0){T={left:0,end:0};tone(330,.35);tone(247,.4,.3);tone(165,.9,.6);buzz([200,80,400]);draw();return}
 if(s<=5&&s!==beep){beep=s;tone(880,.12);buzz(40)}paint()}
function paint(){const e=$('#sec');if(!e)return;const l=left();e.textContent=Math.ceil(l);$('#prog').style.width=100*Math.min(1,l/dur())+'%'}

/* ---------- equalizzatore ---------- */
const PAL=[[[255,62,150],[255,120,120],[255,220,62]],[[40,200,180],[90,150,240],[190,140,255]]],LV=Array.from({length:40},()=>Math.random()*.6+.2),TG=[...LV];
const still=matchMedia('(prefers-reduced-motion:reduce)');
const mix=(p,x)=>{const i=x<.5?0:1,f=x*2-i;return`rgb(${p[i].map((a,j)=>a+(p[i+1][j]-a)*f|0)})`};
function eq(){
 const b=.55+.45*Math.abs(Math.sin(Date.now()/310));
 for(let i=0;i<40;i++){if(Math.random()<.3)TG[i]=(.2+.8*Math.random())*b;LV[i]+=(TG[i]-LV[i])*.38}
 document.querySelectorAll('canvas').forEach(c=>{
  const w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio||1);if(!w||!h)return;
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=w*d;c.height=h*d}
  const x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,w,h);
  const m=c.dataset.m,cols=Math.max(8,Math.round(w/30/2)*2),cw=w/cols,rows=Math.floor(h/11);
  const e=m==='duel'?1:run()?.35+.65*left()/dur():.16;
  for(let i=0;i<cols;i++){const s=m==='duel'?(i<cols/2?0:1):+m,edge=m==='duel'?.45+.55*Math.abs(i-(cols-1)/2)/(cols/2):1;
   const n=Math.max(1,Math.round((still.matches||(m!=='duel'&&!run())?.4+.5*Math.abs(Math.sin(i*1.9)):LV[i%40])*rows*e*edge));
   for(let r=0;r<n;r++){x.fillStyle=mix(PAL[s],r/rows);x.fillRect(i*cw+2,h-(r+1)*11+2,cw-4,8)}}})}

/* ---------- regole ---------- */
const add=(t,n,p)=>S.log.push({r:S.round,t,n,p});
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
function begin(){S.log=S.log.filter(l=>l.r!==S.round);S.sub='play';
 S.g={i:0,n:0,s:[0,0],res:[[],[]],ph:'play',k:S.c.k,o:S.teams.map(t=>shuf(t.p.map((_,i)=>i))),tot:2*Math.max(...S.teams.map(t=>t.p.length))}}
function intro(r){S.round=r;S.sub='intro';S.g=norm({}).g;const a=tot(0),b=tot(1);S.start=r===2&&a!==b?(a<b?0:1):S.first}
function next3(){const g=S.g;g.i++;g.ph='play';if(g.i>=g.tot)S.sub='done'}
const own=e=>{const[t,d]=e.dataset.v.split(',').map(Number);return[t,d]};
const teamCh=t=>{if(duo()&&t===me())say('team',{t:S.teams[t]});draw()};
const A={
 home(){if(N)leave();V='home';S.v='setup';draw();scrollTo(0,0)},
 solo(){S.v='setup';V='';draw();scrollTo(0,0)},
 host(){const c=[...crypto.getRandomValues(new Uint8Array(6))].map(x=>ABC[x%ABC.length]).join('');
  S={...fresh(),teams:[S.teams[0],fresh().teams[1]],c:S.c};H=[];reset();N={role:0,code:c,id:Net.uid(),seq:0};V='host';link();draw();scrollTo(0,0)},
 join(){V='join';draw();scrollTo(0,0)},
 ask(){const c=code($('#code').value);if(c.length!==6)return note('Il codice ha 6 caratteri.');
  if(S.teams[1].n===DEF[0])S.teams[1].n=DEF[1];N={role:1,code:c,id:Net.uid(),seq:0,ask:1};link();draw()},
 stop(){drop();V='join';draw()},
 yes(){const t=N.reqT;if(!t)return;N.mate=N.req;N.seen=Date.now();if(t.n===S.teams[0].n)t.n=t.n===DEF[1]?DEF[0]:DEF[1];S.teams[1]=t;S.v='setup';V='';N.seq=1;dlg.close();say('ok',{to:N.mate,S,q:1});sendS();ping();draw();scrollTo(0,0)},
 nope(){N.no=N.req;say('no',{to:N.req});N.req='';dlg.close()},
 app(){sheet('app')},
 async share(e){const[t,u]=msg(e.dataset.v);try{await navigator.share({title:'Beat Duel',text:t,url:u})}catch(x){}},
 async copy(e){const[t,u]=msg(e.dataset.v);try{await navigator.clipboard.writeText(t+' '+u);e.textContent='Copiato!'}catch(x){note(u)}},
 num(e){const[t,d]=own(e),p=S.teams[t].p;if(d>0){if(p.length<10)p.push('')}else if(p.length>1)p.pop();teamCh(t)},
 names(e){const t=S.teams[+e.dataset.v];t.o=!t.o;draw()},
 mix(){const a=shuf([...S.teams[0].p,...S.teams[1].p]),h=S.teams[0].p.length;S.teams[0].p=a.slice(0,h);S.teams[1].p=a.slice(h);draw()},
 opt(){sheet('opt')},
 stp(e){const[k,d]=e.dataset.v.split(',');const m=k==='k'?[1,30]:[5,180];S.c[k]=Math.min(m[1],Math.max(m[0],S.c[k]+ +d));if(!run()&&S.sub!=='play')reset();commit();sheet('opt')},
 snd(){S.c.snd=!S.c.snd;commit();sheet('opt')},
 go(){H=[];OV='';S.v='game';S.log=[];S.first=Math.random()*2|0;intro(1);reset();V='';commit();scrollTo(0,0);awake()},
 swap(){S.start=1-S.start;if(S.round===1)S.first=S.start;commit()},
 begin(){act(begin)},
 toggle(){awake();if(run())T={left:left(),end:0};else{if(T.left<=0)T.left=dur();T.end=Date.now()+T.left*1000;beep=-1;tone(660,.15)}commit()},
 undo(){const h=H.pop();if(!h)return;const k=key();S=h.S;if(key()!==k)T={left:h.left,end:0};commit(1)},
 over(){OV=key();draw()},
 ok1(){act(()=>{add(turn(),1);S.g.s[0]++})},
 sk1(){act(()=>{S.g.s[1]++})},
 nx1(){act(()=>{S.g.s=[0,0];if(++S.g.i>1)S.sub='done'})},
 r2(e){act(()=>{const g=S.g,t=turn();g.res[t].push(+e.dataset.v);g.n++;if(g.n>4){g.n=0;if(++g.i>1){S.sub='done';const[a,b]=g.res.map(sum);if(a!==b)add(a>b?0:1,3)}}})},
 ok3(){act(()=>{add(turn(),1,who());next3()})},
 no3(){act(()=>{S.g.ph='steal'})},
 st3(e){act(()=>{if(+e.dataset.v)add(1-turn(),1);next3()})},
 k4(e){act(()=>{const[t,i]=own(e);if(t>=0)add(t,1,i>=0?i:undefined);if(++S.g.n>=S.g.k)S.sub='done'})},
 extra(){act(()=>{S.g.k++;S.sub='play'})},
 next(){act(()=>intro(S.round+1))},
 end(){act(()=>{S.v='end';const a=tot(0),b=tot(1);if(a!==b)S.wins[a>b?0:1]++})},
 re(){H=[];S.v='setup';S.log=[];V='';commit();scrollTo(0,0)},
 fix(){sheet('fix')},adj(e){const[t,n]=own(e);act(()=>S.log.push({r:0,t,n}));sheet('fix')},
 rules(){sheet('rules')},menu(){sheet('menu')},
 jump(e){const r=+e.dataset.v;dlg.close();act(()=>intro(r))},
 quit(){dlg.close();A.re()},alone(){dlg.close();leave()},
 wipe(){S.wins=[0,0];commit()},close(){dlg.close()}};
// Testo e link da condividere: l'app oppure l'invito alla partita in corso
const msg=k=>k==='app'?['Scarica Beat Duel, il segnapunti per la sfida musicale:',site()]:['Sfidaci a Beat Duel! Codice '+N.code+':',url()];
const via=k=>`${navigator.share?b('share','Condividi link via…','big dark',k):''}<div class="row"><a class="btn" href="https://wa.me/?text=${encodeURIComponent(msg(k).join(' '))}" target="_blank" rel="noopener">WhatsApp</a>${b('copy','Copia link','',k)}</div>`;
const sum=r=>r.reduce((x,y)=>x+y,0),code=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6),site=()=>location.href.split(/[?#]/)[0].replace(/index\.html$/,''),url=()=>site()+'#'+N.code;

/* ---------- schermate ---------- */
const BOLT='<svg class="bolt" viewBox="0 0 60 100" aria-hidden="true"><path d="M41 1 6 57h21L17 99l37-58H32z"/></svg>';
// Presentatore con microfono e cartoncino
const HOST=`<svg viewBox="0 0 96 84" aria-hidden="true"><path d="M12 84 33 0h30l21 84z" fill="#ffdc3e" opacity=".16"/>
<path d="M20 84c0-19 9-28 28-28s28 9 28 28z" fill="#ff62ab"/><path d="m39 56 9 13 9-13-9-3z" fill="#fff"/><path d="m48 62-8-5v10zm0 0 8-5v10z" fill="#121016"/>
<path d="M42 44h12v11q-6 5-12 0z" fill="#e9a982"/><path d="M34 27q0-15 14-15t14 15v6q0 15-14 15T34 33z" fill="#ffc9a3"/>
<path d="M32 30q-3-22 17-23 18 0 15 23-3-3-4-10-13 2-21-4-1 9-7 14z" fill="#5b3fa8"/>
<circle cx="42" cy="30" r="2" fill="#121016"/><circle cx="54" cy="30" r="2" fill="#121016"/><path d="M41 37h14q-1 7-7 7t-7-7z" fill="#fff"/>
<path d="m72 82 4-20" stroke="#ff62ab" stroke-width="10" stroke-linecap="round"/><path d="m79 66-8-20" stroke="#cfc8dd" stroke-width="5" stroke-linecap="round"/><circle cx="76" cy="60" r="6" fill="#ffc9a3"/><circle cx="69" cy="41" r="7" fill="#35cdb6"/>
<path d="m14 60 15-4 5 19-15 4z" fill="#fff"/><path d="m18 65 8-2m-7 6 9-2" stroke="#35cdb6" stroke-width="2.500"/><circle cx="31" cy="76" r="5" fill="#ffc9a3"/></svg>`;
// Mirino della fotocamera su un piccolo QR stilizzato
const SCAN=`<svg viewBox="0 0 96 84" aria-hidden="true"><path d="M12 22V10q0-6 6-6h12M66 4h12q6 0 6 6v12M84 62v12q0 6-6 6H66M30 80H18q-6 0-6-6V62" fill="none" stroke="#35cdb6" stroke-width="5" stroke-linecap="round"/>
<g fill="none" stroke="#fff" stroke-width="4"><path d="M26 16h14v14H26zM56 16h14v14H56zM26 54h14v14H26z"/></g>
<path d="M31 21h4v4h-4zM61 21h4v4h-4zM31 59h4v4h-4zM46 14h5v7h-5zM46 25h5v7h-5zM24 47h7v-5h-7zM54 52h7v7h-7zM65 52h7v5h-7zM60 62h6v8h-6zM48 63h6v7h-6zM68 63h4v7h-4zM44 50h6v6h-6z" fill="#fff"/>
<path class="ray" d="M8 41h80" stroke="#ff62ab" stroke-width="5" stroke-linecap="round"/></svg>`;
const b=(a,l,c='',v='')=>`<button type="button" data-a="${a}" data-v="${v}" class="${c}">${l}</button>`;
const logo=`<h1 class="logo" aria-label="Beat Duel"><span>Beat</span>${BOLT}<span>Duel</span></h1>`;
function note(t){dlg.innerHTML=`<div class="stack"><p>${esc(t)}</p>${b('close','Ho capito','dark')}</div>`;if(!dlg.open)dlg.showModal()}
function sheet(k){
 const step=(l,id,u,d)=>`<div class="set"><span>${l}</span><div class="step">${b('stp','−','',id+','+-d)}<b>${S.c[id]}${u}</b>${b('stp','+','',id+','+d)}</div></div>`;
 const X={
 app:()=>`<h2>Scarica Beat Duel</h2><p>Inquadra il QR con la fotocamera, poi aggiungi l’app alla schermata Home dal menu del browser.</p><div class="qr">${qr(site())}</div>${via('app')}`,
 req:()=>`<h2>${esc(N.reqT.n)} vuole entrare</h2><p>Giocatori: ${N.reqT.p.length}. Accetti la sfida?</p><div class="row">${b('nope','Rifiuta','big')}${b('yes','Accetta','big dark')}</div>`,
 opt:()=>`<h2>Impostazioni</h2>${step('Quiz, a squadra','t1',' s',5)}${step('Ascolto, a canzone','t2',' s',5)}${step('Canticchia o mima','t3',' s',5)}${step('Carte karaoke','k','',1)}<div class="set"><span>Suoni del timer</span>${b('snd',S.c.snd?'Attivi':'Spenti')}</div>`,
 fix:()=>`<h2>Correggi il punteggio</h2>${[0,1].map(t=>`<div class="set t${t}"><span>${nm(t)}</span><div class="step">${b('adj','−','fill',t+',-1')}<b class="d" style="font-size:38px">${tot(t)}</b>${b('adj','+','fill',t+',1')}</div></div>`).join('')}${table()}`,
 rules:()=>`<h2>${R[S.round].n}</h2>${rules()}`,
 menu:()=>`<h2>Partita</h2><p>Vai a un round. Se lo rigiochi, i suoi punti ripartono da zero.</p>${[1,2,3,4].map(r=>b('jump',`Round ${r}: ${R[r].n}`,r===S.round?'dark':'',r)).join('')}${b('opt','Tempi e suoni')}${duo()?b('alone','Continua solo su questo telefono'):''}${b('quit','Chiudi la partita e torna alle squadre','ghost')}`};
 dlg.innerHTML=`<div class="stack r${S.v==='game'?S.round:1}">${X[k]()}${k==='req'?'':b('close',k==='app'?'Chiudi':'Fatto',k==='app'?'ghost':'dark')}</div>`;if(!dlg.open)dlg.showModal()}
const rules=()=>`<ul>${R[S.round].r(S).map(x=>`<li>${x}</li>`).join('')}</ul>`;
function table(){const c=S.log.some(l=>!l.r);return `<table><tr><th>Round</th><th>${nm(0)}</th><th>${nm(1)}</th></tr>${[1,2,3,4,...(c?[0]:[])].map(r=>`<tr><td>${r?R[r].n:'Correzioni'}</td><td>${rt(r,0)}</td><td>${rt(r,1)}</td></tr>`).join('')}</table>`}
const timer=(t,can=true)=>`<button type="button" data-a="toggle" ${can?'':'disabled'} class="timer t${t}" aria-label="${run()?'Metti in pausa':'Avvia il timer'}"><canvas data-m="${t}"></canvas><span class="d" id="sec"></span><small>${!can?(run()?'Tempo in corso':left()<=0?'Tempo!':'In attesa'):run()?'Tocca per la pausa':left()<=0?'Tempo! Tocca per ripartire':left()<dur()?'Tocca per riprendere':'Tocca per avviare'}</small><i><i id="prog"></i></i></button>`;
function home(){return `<section class="hero"><canvas data-m="duel"></canvas>${logo}<p>Sfida musicale a squadre</p></section>
 <section class="pad">${DUO?`${b('host','Crea una partita','big dark')}${b('join','Entra con un codice','big fill t1')}<p class="c">Un telefono per squadra, collegati.</p><div class="row">${b('solo',HOST+'<span>Un telefono solo<small>Conduce uno per tutti</small></span>','tile')}${b('app',SCAN+'<span>Scan me<small>Scarica l’app</small></span>','tile')}</div>`:`${b('solo','Prepara la partita','big dark')}<p class="c">Qui si gioca con un telefono solo. La sfida con due telefoni funziona nella versione su GitHub Pages.</p>`}</section>`}
function qr(u=url()){try{const q=qrcode(0,'M');q.addData(u);q.make();return q.createSvgTag({cellSize:4,margin:8,scalable:true})}catch(e){return ''}}
const head=(t,p)=>`<header class="top">${b('home','Indietro')}<div class="mini">${BOLT}</div></header><div class="ttl"><h2>${t}</h2><p>${p}</p></div>`;
const host=()=>`${head('Invita l’altra squadra','Fai inquadrare il QR o detta il codice. Poi accetti tu chi entra.')}<section class="pad"><div class="code">${N.code.slice(0,3)} ${N.code.slice(3)}</div><div class="qr">${qr()}</div>${via('game')}<div id="link"></div></section>${panel(0)}`;
const join=()=>N?`${head('Richiesta inviata','Chi ha creato la partita deve accettarvi sul suo telefono.')}<section class="hero short"><canvas data-m="duel"></canvas></section><section class="pad"><div class="code">${N.code.slice(0,3)} ${N.code.slice(3)}</div><div id="link"></div>${b('stop','Cambia codice')}</section>`
 :`${head('Entra in una partita','Scrivi il codice che vedi sull’altro telefono.')}<section class="pad"><input id="code" class="code" maxlength="7" placeholder="ABC 234" aria-label="Codice partita" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(V2)}">${b('ask','Chiedi di entrare','big dark')}</section>${panel(1)}`;
let V2='',tt;
function panel(i){const t=S.teams[i],n=t.p.length;return `<section class="team t${i}"><input class="nm" id="nm${i}" maxlength="22" value="${esc(t.n)}" aria-label="Nome squadra ${i+1}"><div class="set"><span>Giocatori</span><div class="step"><button type="button" data-a="num" data-v="${i},-1" aria-label="Un giocatore in meno" ${n<2?'disabled':''}>−</button><b>${n}</b><button type="button" data-a="num" data-v="${i},1" aria-label="Un giocatore in più" ${n>9?'disabled':''}>+</button></div></div>${b('names',t.o?'Nascondi i nomi':'Nomi dei giocatori (facoltativi)','ghost',i)}${t.o?`<div class="names">${t.p.map((p,j)=>`<input id="pl${i}-${j}" maxlength="18" value="${esc(p)}" placeholder="Giocatore ${j+1}" aria-label="Nome giocatore ${j+1}" autocomplete="off">`).join('')}</div>`:''}</section>`}
const other=i=>`<section class="team t${i}"><span>Avversari</span><h2>${nm(i)}</h2><p>${S.teams[i].p.length} ${S.teams[i].p.length>1?'giocatori':'giocatore'}</p></section>`;
function setup(){const n=S.teams.map(t=>t.p.length),any=S.teams.some(t=>t.p.some(x=>x)),d=duo();
 return `${head(d?'Pronti alla sfida':'Le squadre',d?'<span id="link"></span>':'Tocca un nome per cambiarlo.')}${[0,1].map(i=>d&&i!==me()?other(i):panel(i)).join('')}
 <section class="pad">${Math.min(...n)<2?'<p>Con almeno 2 giocatori per squadra funzionano tutti i round.</p>':''}${d&&me()?`<p class="c">Quando siete pronti, ${nm(0)} fa partire la gara.</p>`:b('go','Inizia la partita','big dark')}
 <div class="row">${any&&!d?b('mix','Mescola i nomi'):''}${b('opt','Tempi e suoni')}</div>
 ${S.wins[0]+S.wins[1]?`<div class="set"><span>Partite vinte: ${nm(0)} ${S.wins[0]}, ${nm(1)} ${S.wins[1]}</span>${b('wipe','Azzera','ghost')}</div>`:''}</section>`}
const watch=t=>`<div class="stack"><p class="tip">${t}</p>${b('over','Segna da questo telefono','ghost')}</div>`;
function play(){const g=S.g,t=turn(),r=S.round,c=ctrl(),d=duo(),mine=d&&t===me();
 const T1=(a,b)=>`<div><h2>${a}</h2><p>${b}</p></div>`;
 if(r===1)return T1(mine?'Rispondete voi!':d?'Leggete le domande':'Risponde '+nm(t),`${mine?nm(1-t)+' legge, avvia il tempo e segna':d?'Risponde '+nm(t)+': voi avviate il tempo e segnate':nm(1-t)+' legge le domande e segna'}<br>Giuste ${g.s[0]}, saltate ${g.s[1]}`)+timer(t,c)+(c?`<div class="stack t${t}"><div class="row">${b('sk1','Salta','big')}${b('ok1','Giusta +1','big fill')}</div>${b('nx1',g.i?'Chiudi il round':'Passa a '+nm(1-t),!run()&&left()<=0?'dark':'ghost')}</div>`:watch('Rispondete a voce: gli avversari leggono le carte e segnano i punti.'));
 if(r===2)return T1(mine?'Ascoltate bene!':d?'Fate partire la musica':'Indovina '+nm(t),`Canzone ${g.n+1} di 5: titolo e artista`)+`<div class="dots">${[0,1,2,3,4].map(i=>{const x=g.res[t][i];return `<i class="${x===1?'y':x===0?'n':''}">${x===1?'✓':x===0?'×':i+1}</i>`}).join('')}</div>`+timer(t)+(c?`<div class="stack t${t}"><div class="row">${b('r2','Mancata','big',0)}${b('r2','Indovinata','big fill',1)}</div><a class="ghost" href="https://open.spotify.com" target="_blank" rel="noopener">Apri Spotify</a></div>`:watch('Avviate voi il timer appena parte la canzone.'));
 if(r===3){const w=who(),has=S.teams[t].p[w];
  if(g.ph==='steal')return T1(d&&!mine?'Potete rubare!':nm(1-t)+' può rubare!','Un solo tentativo: titolo e artista')+(c?`<div class="stack t${1-t}">${b('st3','Rubata +1','big fill',1)}${b('st3','Nessun punto','big',0)}</div>`:watch('Dite la vostra risposta: chi ha la carta conferma.'));
  return T1('Tocca a '+(has?pn(t,w):nm(t)),`${has?nm(t):pn(t,w)}, turno ${g.i+1} di ${g.tot}`)+timer(t,c)+(c?`<div class="row t${t}">${b('no3','Non indovinata','big')}${b('ok3','Indovinata +1','big fill')}</div>`:watch('Ascoltate anche voi: se non indovinano, potete rubare il punto.'))}
 return T1(`Carta ${g.n+1} di ${g.k}`,`Chi ha cantato? Tocca la squadra${S.teams.some(t=>t.p.some(x=>x))?' o il nome':''}.`)+`<div class="cols">${[0,1].map(t=>`<div class="t${t}">${b('k4',nm(t)+' +1','big fill',t+',-1')}${S.teams[t].p.map((p,i)=>p?b('k4',esc(p),'p',t+','+i):'').join('')}</div>`).join('')}</div>${b('k4','Nessuno, prossima carta','','-1,-1')}`}
function done(){const r=S.round,a=rt(r,0),c=rt(r,1),e=tot(0)===tot(1);
 if(r===2){const[x,y]=S.g.res.map(sum);
  return `<div><h2>${x===y?'Parità, si ripete!':nm(x>y?0:1)+' prende 3 punti'}</h2><p>Canzoni riconosciute: ${nm(0)} ${x}, ${nm(1)} ${y}</p></div><div class="stack">${x===y?b('begin','Ripeti il round','big dark')+b('next','Vai avanti senza punti','ghost'):b('next','Vai al round 3','big dark')}</div>`}
 return `<div><h2>Round ${r} finito</h2><p>In questo round: ${nm(0)} ${a}, ${nm(1)} ${c}</p></div>${table()}<div class="stack">${r<4?b('next','Vai al round '+(r+1),'big dark'):e?b('extra','Carta di spareggio','big dark')+b('end','Finisce in parità','ghost'):b('end','Scopri chi ha vinto','big dark')}</div>`}
function end(){const a=tot(0),c=tot(1),w=a>c?0:1,m={};S.log.forEach(l=>{if(l.p>=0&&S.teams[l.t].p[l.p]){const k=l.t+'-'+l.p;m[k]=(m[k]||0)+l.n}});
 const mx=Math.max(0,...Object.values(m)),top=Object.keys(m).filter(k=>m[k]===mx).map(k=>pn(...k.split('-').map(Number)));
 return `<div class="win"><canvas data-m="duel"></canvas></div><div class="t${w}"><h2 class="xl">${a===c?'Pari e patta!':'Vince '+nm(w)+'!'}</h2>${top.length?`<p>${top.length>1?'Migliori voci':'Miglior voce'}: ${top.join(', ')} (${mx} ${mx>1?'punti':'punto'})</p>`:''}</div>${table()}<div class="stack">${b('go','Rivincita','big dark')}${b('re','Cambia squadre')}</div>`}
function draw(){
 const f=document.activeElement,id=f&&app.contains(f)&&f.id,sel=id&&f.selectionStart;
 if(V==='home')app.innerHTML=home();else if(V==='host'&&N)app.innerHTML=host();else if(V==='join')app.innerHTML=join();
 else if(S.v==='setup')app.innerHTML=setup();
 else{const t=turn(),g=S.v==='game';
 app.innerHTML=`<header class="score">${[0,1].map(i=>`<button type="button" data-a="fix" class="t${i} ${t===i?'on':''}" aria-label="${nm(i)}: ${tot(i)}. Correggi"><span>${nm(i)}${duo()&&i===me()?' (voi)':''}</span><span class="d">${tot(i)}</span></button>`).join('')}</header>
 <nav class="bar">${g?b('menu','Round '+S.round+' di 4'):'<span></span>'}<span>${g&&S.sub!=='intro'?b('rules','Regole'):''}<button type="button" data-a="undo" ${H.length?'':'disabled'}>Annulla</button></span></nav>${duo()?'<div id="link"></div>':''}
 <section class="main r${g?S.round:1}">${!g?end():S.sub==='play'?play():S.sub==='done'?done():`<h2 class="xl">${R[S.round].n}</h2>${rules()}<div class="stack"><div class="set t${S.start}" ${S.round<4?'':'hidden'}><span>${S.round===1?'Risponde per prima':'Comincia'} <b>${nm(S.start)}</b>${S.round===1?`<br>Legge e segna ${nm(1-S.start)}`:''}</span>${b('swap','Cambia')}</div>${b('begin','Si parte','big dark')}</div>`}</section>`}
 if(id){const e=document.getElementById(id);if(e&&e!==document.activeElement){e.focus({preventScroll:true});try{if(sel!=null)e.setSelectionRange(sel,sel)}catch(x){}}}
 paint();bar();if(still.matches)eq();save()}
document.addEventListener('click',e=>{try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state!=='running')ac.resume()}catch(x){}
 const x=e.target.closest('[data-a]');if(!x||x.disabled)return;
 // Due tocchi quasi insieme sui due telefoni contano una volta sola
 if(Date.now()-peerAt<900&&/^(k4|begin|next|end|go|extra|swap)$/.test(x.dataset.a))return;A[x.dataset.a](x)});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
app.addEventListener('input',e=>{const i=e.target.id,m=/^nm(\d)$/.exec(i),q=/^pl(\d)-(\d)$/.exec(i);if(i==='code')V2=e.target.value;if(!m&&!q)return;
 const t=+(m||q)[1];if(m)S.teams[t].n=e.target.value;else S.teams[t].p[q[2]]=e.target.value.trim();if(duo()&&t===me()){clearTimeout(tt);tt=setTimeout(()=>duo()&&say('team',{t:S.teams[t]}),350)}save()});
app.addEventListener('keydown',e=>{if(e.key==='Enter'){if(e.target.id==='code')A.ask();else if(e.target.matches('input'))e.target.blur()}});
function invite(){const c=code(location.hash.slice(1));if(!DUO||c.length!==6)return false;history.replaceState(null,'',location.pathname);if(N&&N.code===c)return false;if(N)drop();V2=c.slice(0,3)+' '+c.slice(3);S.v='setup';V='join';return true}
addEventListener('hashchange',()=>{if(invite())draw()});
function start(d){
 if(!d||!d.S)try{d=JSON.parse(localStorage.getItem(KEY))}catch(e){}
 if(d&&d.S){S=norm(d.S);H=arr(d.H).map(h=>({S:norm(h.S),left:num(h.left,0,180)}));T={left:num(d.T?.left,0,180,dur()),end:0};V=S.v==='setup'?'home':'';
  if(DUO&&d.N&&d.N.code){N={...d.N};V=N.mate?'':N.role?'join':'host';if(!N.role||N.mate||N.ask)link();else N=null;if(N&&N.mate&&d.T?.end>Date.now())T.end=num(d.T.end,0,1e15)}}
 else{S=fresh();reset()}
 invite();draw();setInterval(tick,100);if(!still.matches)setInterval(()=>document.hidden||eq(),70);addEventListener('resize',eq);eq()}
const h=window.claude?.hot;h?.snapshot?.(pack);if(h?.ready)h.ready(start);else start(h?.data);
if(DUO&&'serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
