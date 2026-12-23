/* ============================================================
   VICE STATE v0.8 — mundo abierto original de SoyHckrcitoo
   España entera en miniatura jugable con DOBLE PROTAGONISTA:
   Marco Vidal y Lola Ferrer, pareja criminal original (N para
   cambiar; cada uno conserva posición, coche, salud y chaleco;
   el dinero es compartido). Todo el contenido (ciudad, historia,
   personajes, vehículos) es original: ningún asset, modelo, cara,
   ropa ni nombre de Rockstar/GTA.
   Motor: Three.js r170 (MIT). Texturas PBR CC0 de Poly Haven
   embebidas (ver LICENCIAS-ASSETS.md); el resto del arte se
   genera por código. Funciona offline y ligero en Intel UHD.
   Escalado FSR (render interno reducido + nitidez) para ganar
   FPS: DLSS es solo de NVIDIA RTX y no existe en Intel UHD.
   ============================================================ */
;(async()=>{
const bootPhase=(pct,text)=>window.__viceBoot?window.__viceBoot.setPhase(pct,text):Promise.resolve();
await bootPhase(8,"Preparando España");
/* Cooperativo: NET se declara ANTES de init()/frame() (v0.9.1: TDZ) */
const NET={role:null,phase:"off",code:null,ws:null,pc:null,dc:null,
  myHero:null,partnerHero:null,partnerPick:null,myPick:null,
  connected:false,ping:null,lastPing:0,lastState:0,lastAuth:0,
  partner:null,partnerPrev:null,partnerAt:0,remoteCar:null,
  reconnectT:0,leaving:false,chatOpen:false,applyingAuth:false,
  guestMoneySeen:null,started:false,storyMode:"continue",guestId:null};
const $ = id => document.getElementById(id);
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const lerp = (a,b,t)=>a+(b-a)*t;
const rand = (a,b)=>a+Math.random()*(b-a);
const randi = (a,b)=>Math.floor(rand(a,b+1));
const pick = arr=>arr[Math.floor(Math.random()*arr.length)];
const dist2d = (ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
function angleLerp(a,b,t){let d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*t;}

/* ---------- Mundo: constantes ---------- */
const WORLD = 1280;                      // España en miniatura: ~2,5 km de lado jugable
const AVENUES = [-160,-100,-40,20,80,140];   // calles verticales (x)
const STREETS = [-180,-120,-60,0,60,120,180]; // calles horizontales (z)
const ROAD_W = 15;                       // ancho de calzada
const BEACH_X = 168, OCEAN_X = 192;      // playa y océano al este
const PLACES = {
  restaurante:{x:52,z:-42,name:"Restaurante La Brasa · Madrid"},
  discoteca:{x:-72,z:32,name:"Discoteca Neón · Madrid"},
  taller:{x:-128,z:88,name:"Taller Turbo Sur · Madrid"},
  gasolinera:{x:668,z:128,name:"Gasolinera Sol · Valencia"},
  puerto:{x:872,z:168,name:"Puerto de Valencia"},
  aeropuerto:{x:118,z:-632,name:"Aeródromo Brisa · Bilbao"},
  comisaria:{x:-12,z:-92,name:"Comisaría Central · Madrid"},
  hospital:{x:52,z:92,name:"Hospital Santa Clara · Madrid"},
  spawn:{x:34,z:-28,name:"Gran Vía · Madrid"}
};
/* España completa en miniatura jugable (~2,5 km): ciudades como
   distritos conectados por autovías, como GTA comprime una región. */
const CITIES=[
  {name:"MADRID",x:0,z:0,r:270,size:1,region:"Comunidad de Madrid"},
  {name:"BARCELONA",x:850,z:-540,r:190,size:0.9,region:"Cataluña"},
  {name:"VALENCIA",x:780,z:80,r:175,size:0.8,region:"Comunitat Valenciana"},
  {name:"SEVILLA",x:-540,z:580,r:165,size:0.75,region:"Andalucía"},
  {name:"MÁLAGA",x:-280,z:730,r:150,size:0.65,region:"Costa del Sol"},
  {name:"BILBAO",x:190,z:-700,r:150,size:0.65,region:"País Vasco"},
  {name:"A CORUÑA",x:-920,z:-640,r:125,size:0.5,region:"Galicia"},
  {name:"PALMA",x:1020,z:230,r:115,size:0.5,region:"Illes Balears"},
  {name:"LAS PALMAS",x:-1080,z:810,r:105,size:0.45,region:"Canarias"}
];
const TOWNS=[
  {name:"Zaragoza",x:430,z:-330},{name:"Alicante",x:690,z:340},
  {name:"Granada",x:-140,z:630},{name:"Valladolid",x:-260,z:-330},
  {name:"Toledo",x:-70,z:300},{name:"Córdoba",x:-380,z:440},
  {name:"Murcia",x:560,z:470},{name:"León",x:-560,z:-520},
  {name:"Burgos",x:60,z:-480},{name:"Pamplona",x:520,z:-640}
];
function nearestCity(x,z){
  let best=null,bd=1e18;
  for(const c of CITIES){const d=dist2d(x,z,c.x,c.z)-c.r;if(d<bd){bd=d;best=c;}}
  return {city:best,dist:bd};
}
/* grafo de autovías para tráfico y ruta GPS */
const ROAD_NODES={};
CITIES.forEach(c=>ROAD_NODES[c.name]={x:c.x,z:c.z,name:c.name});
TOWNS.forEach(t=>ROAD_NODES[t.name]={x:t.x,z:t.z,name:t.name});
const HIGHWAYS=[
  ["MADRID","Zaragoza"],["Zaragoza","BARCELONA"],["MADRID","VALENCIA"],
  ["MADRID","Toledo"],["Toledo","Córdoba"],["Córdoba","SEVILLA"],
  ["MADRID","Valladolid"],["Valladolid","Burgos"],["Burgos","BILBAO"],
  ["Valladolid","León"],["León","A CORUÑA"],["BARCELONA","VALENCIA"],
  ["VALENCIA","Alicante"],["Alicante","Murcia"],["Murcia","MÁLAGA"],
  ["SEVILLA","Granada"],["Granada","MÁLAGA"],["BILBAO","Pamplona"],
  ["Pamplona","Zaragoza"],["VALENCIA","PALMA"],["MÁLAGA","LAS PALMAS"],
  ["SEVILLA","MÁLAGA"],["BILBAO","BARCELONA"]
];
const ROAD_GRAPH={};
for(const [a,b] of HIGHWAYS){
  (ROAD_GRAPH[a]=ROAD_GRAPH[a]||[]).push(b);
  (ROAD_GRAPH[b]=ROAD_GRAPH[b]||[]).push(a);
}
function nearestNode(x,z){
  let best=null,bd=1e18;
  for(const k in ROAD_NODES){const n=ROAD_NODES[k];
    const d=dist2d(x,z,n.x,n.z);if(d<bd){bd=d;best=k;}}
  return best;
}
function gpsRoute(x0,z0,x1,z1){
  const start=nearestNode(x0,z0),goal=nearestNode(x1,z1);
  if(!start||!goal)return [{x:x0,z:z0},{x:x1,z:z1}];
  const dist={[start]:0},prev={},open=new Set([start]);
  while(open.size){
    let cur=null,bd=1e18;
    for(const k of open)if(dist[k]<bd){bd=dist[k];cur=k;}
    if(cur===goal)break;
    open.delete(cur);
    for(const nb of ROAD_GRAPH[cur]||[]){
      const w=dist2d(ROAD_NODES[cur].x,ROAD_NODES[cur].z,ROAD_NODES[nb].x,ROAD_NODES[nb].z);
      if(dist[nb]===undefined||dist[cur]+w<dist[nb]){
        dist[nb]=dist[cur]+w;prev[nb]=cur;open.add(nb);
      }
    }
  }
  const path=[];let cur=goal;
  while(cur){path.unshift(ROAD_NODES[cur]);cur=prev[cur];}
  return [{x:x0,z:z0},...path,{x:x1,z:z1}];
}
/* silueta de España (x este, z sur) */
const SPAIN_POLY=[[-1010,-560],[-950,-700],[-810,-725],[-620,-705],[-460,-735],
  [-280,-715],[-60,-745],[140,-785],[340,-755],[530,-715],[710,-695],
  [885,-655],[1010,-555],[975,-415],[915,-295],[875,-135],[900,25],
  [825,175],[755,305],[695,435],[585,545],[425,615],[245,685],[55,765],
  [-125,805],[-305,815],[-475,760],[-650,695],[-800,610],[-835,500],
  [-790,430],[-760,260],[-745,80],[-755,-120],[-790,-300],[-860,-430],[-965,-480]];
function inSpain(x,z){
  if(dist2d(x,z,1020,230)<150||dist2d(x,z,-1080,810)<140)return true; // Palma y Las Palmas
  let inside=false;
  for(let i=0,j=SPAIN_POLY.length-1;i<SPAIN_POLY.length;j=i++){
    const xi=SPAIN_POLY[i][0],zi=SPAIN_POLY[i][1];
    const xj=SPAIN_POLY[j][0],zj=SPAIN_POLY[j][1];
    if(((zi>z)!==(zj>z))&&(x<(xj-xi)*(z-zi)/(zj-zi)+xi))inside=!inside;
  }
  return inside;
}

/* ---------- Estado ---------- */
const S = {
  mode:"menu",            // menu | foot | car | interior
  paused:false, mapOpen:false, choiceOpen:false, dialogueOpen:false, invOpen:false,
  inventory:{bocadillo:2,botiquin:1,llaveInglesa:1,bidon:1,chaleco:0,llaves:1},
  gangPeaceT:0, shotsFired:0, sideErrand:null, replay:null, replayStep:0,
  money:250, health:100, armor:50, stars:0, mission:0, step:0, storyDone:false,
  timeH:18.65,            // hora del día (atardecer al empezar)
  raining:false, rainAmt:0, weatherTimer:60,
  camMode:0, camView:0,   // V: 0 tercera lejos, 1 tercera cerca, 2 primera persona/capó, 3 cinematográfica (coche)
  radio:0,                // 0 apagada, 1..3 emisoras
  hero:"marco",           // protagonista activo: marco | lola (v0.3)
  fps:60, showFps:false,
  loseTimer:0, bustTimer:0, lastCrime:-99, playTime:0,
  settings:{quality:"alta",patata:false,res:1,fsr:"calidad",weather:"auto",
            volMaster:80,volEngine:80,volAmbient:60,volRadio:70,showFps:false}
};
/* pixel = factor de render interno SOBRE la ventana nativa (solo
   Alta supersamplea). Antes Baja multiplicaba 0.75 el canvas y el
   FSR otro 0.67: render al 50% estirado por CSS sin nitidez, el
   pixelado que se veía. Ahora el canvas es siempre nativo y el
   único escalado es el pase FSR con nitidez. */
const QUALITY = {
  patata:{pixel:1.0, draw:130,shadow:0,   traffic:4, peds:5, detail:70},
  baja:  {pixel:1.0, draw:230,shadow:512, traffic:7, peds:10,detail:140},
  media: {pixel:1.0, draw:390,shadow:1024,traffic:12,peds:18,detail:230},
  alta:  {pixel:1.15,draw:560,shadow:2048,traffic:16,peds:26,detail:360}
};
const PATATA_HIDE=[]; // detalle que desaparece en modo patata (feo pero rápido)
function q(){ return S.settings.patata ? QUALITY.patata : QUALITY[S.settings.quality]; }
/* FSR: escalado con nitidez (equivalente abierto a DLSS; DLSS es
   solo NVIDIA RTX, en la Intel UHD de Hckrcitoo toca FSR). */
const FSR_MODES={no:1,calidad:0.77,equilibrado:0.67,rendimiento:0.5,ultra:0.4};
const FSR_DEFAULT={patata:"rendimiento",baja:"calidad",media:"calidad",alta:"calidad"};
function fsrScale(){ return FSR_MODES[S.settings.fsr]||1; }

/* ---------- Guardado ---------- */
const SAVE_KEY="vice-state-save-v1";
function heroSnapshot(h){
  const inInterior = h.id===S.hero && S.mode==="interior";
  return {x:inInterior?PLACES.restaurante.x:h.pos.x,
    z:inInterior?PLACES.restaurante.z+12.5:h.pos.z,
    heading:h.heading,health:Math.round(h.health),armor:Math.round(h.armor),
    inCar:!!h.car,
    car:h.car?{type:h.car.type,color:h.car.color,x:h.car.pos.x,z:h.car.pos.z,
      heading:h.car.heading,health:h.car.health,fuel:h.car.fuel,parts:h.car.parts}:null};
}
function saveGame(silent){
  if(window.__viceSafe)return false; // modo seguro: nunca pisa el guardado real
  try{
    syncHeroFromPlayer();
    const car = player.car;
    const data={version:5,inventory:S.inventory,money:S.money,health:S.health,armor:S.armor,mission:S.mission,step:S.step,storyDone:S.storyDone,
      timeH:S.timeH,settings:S.settings,playTime:S.playTime,stars:S.stars,radio:S.radio,
      deliver:(typeof deliverTarget!=="undefined"&&deliverTarget)?{x:deliverTarget.x,z:deliverTarget.z,reward:deliverReward,stars:deliverStars}:null,
      active:S.hero,
      heroes:{marco:heroSnapshot(HEROES.marco),lola:heroSnapshot(HEROES.lola)},
      pos:S.mode==="interior"?{x:PLACES.restaurante.x,z:PLACES.restaurante.z+12.5}:{x:player.pos.x,z:player.pos.z},
      car: car?{type:car.type,color:car.color,x:car.pos.x,z:car.pos.z,heading:car.heading,health:car.health,fuel:car.fuel,parts:car.parts}:null};
    localStorage.setItem(SAVE_KEY,JSON.stringify(data));
    if(!silent) toast("Partida guardada");
    return true;
  }catch(e){ if(!silent) toast("No se pudo guardar"); return false; }
}
function sanitizeSave(d){
  if(!d||typeof d!=="object"||Array.isArray(d))return null;
  const num=(v,def,min,max)=>{v=Number(v);return Number.isFinite(v)?clamp(v,min,max):def;};
  const out={version:5,inventory:null,money:num(d.money,250,0,99999999),health:num(d.health,100,1,100),
    armor:num(d.armor,50,0,100),mission:Math.floor(num(d.mission,0,0,10000)),
    step:Math.floor(num(d.step,0,0,20)),storyDone:!!d.storyDone,
    timeH:num(d.timeH,18.65,0,24),playTime:num(d.playTime,0,0,1e9),
    active:d.active==="lola"?"lola":"marco",settings:null,heroes:null,pos:null,car:null};
  if(d.settings&&typeof d.settings==="object"){
    const s=d.settings;
    out.settings={quality:["baja","media","alta"].includes(s.quality)?s.quality:"media",
      patata:!!s.patata,res:[0.6,0.8,1].includes(Number(s.res))?Number(s.res):1,
      fsr:["no","calidad","equilibrado","rendimiento","ultra"].includes(s.fsr)?s.fsr:"equilibrado",
      weather:["auto","sol","lluvia"].includes(s.weather)?s.weather:"auto",
      volMaster:num(s.volMaster,80,0,100),volEngine:num(s.volEngine,80,0,100),
      volAmbient:num(s.volAmbient,60,0,100),volRadio:num(s.volRadio,70,0,100),
      showFps:!!s.showFps};
  }
  const cleanCar=c=>{
    if(!c||typeof c!=="object")return null;
    const types=["deportivo","berlina","compacto","familiar","suv","pickup","furgoneta","policia","taxi","moto"];
    if(!types.includes(c.type))return null;
    return {type:c.type,color:num(c.color,0xe23b3b,0,0xffffff),
      x:num(c.x,34,-1400,1400),z:num(c.z,-28,-1100,1100),
      heading:num(c.heading,0,-20,20),health:num(c.health,100,1,100),fuel:num(c.fuel,72,0,100),
      parts:(()=>{const pp=(c.parts&&typeof c.parts==='object')?c.parts:{};
        const pn=v=>num(v,0,0,100);
        return {front:pn(pp.front),rear:pn(pp.rear),left:pn(pp.left),right:pn(pp.right),
          hood:pn(pp.hood),glass:pn(pp.glass),engine:pn(pp.engine),
          wheels:Array.isArray(pp.wheels)?[0,1,2,3].map(i=>pn(pp.wheels[i])):[0,0,0,0]};})()};
  };
  const cleanHero=h=>{
    if(!h||typeof h!=="object")return null;
    return {x:num(h.x,34,-1400,1400),z:num(h.z,-28,-1100,1100),
      heading:num(h.heading,0,-20,20),health:num(h.health,100,1,100),
      armor:num(h.armor,50,0,100),inCar:!!h.inCar,car:cleanCar(h.car)};
  };
  const defHero={x:34,z:-28,heading:0,health:100,armor:50,inCar:false,car:null};
  out.heroes={marco:cleanHero(d.heroes&&d.heroes.marco)||{...defHero},
              lola:cleanHero(d.heroes&&d.heroes.lola)||{...defHero,x:-72,z:44}};
  out.pos=(d.pos&&typeof d.pos==="object")
    ?{x:num(d.pos.x,34,-1400,1400),z:num(d.pos.z,-28,-1100,1100)}:{x:34,z:-28};
  out.stars=Math.floor(num(d.stars,0,0,5));
  out.radio=Math.floor(num(d.radio,0,0,3));
  out.deliver=(d.deliver&&typeof d.deliver==="object")
    ?{x:num(d.deliver.x,0,-1400,1400),z:num(d.deliver.z,0,-1100,1100),
      reward:num(d.deliver.reward,0,0,99999),stars:Math.floor(num(d.deliver.stars,0,0,5))}:null;
  out.car=cleanCar(d.car);
  if(d.inventory&&typeof d.inventory==="object"){out.inventory={};
    for(const k of ["bocadillo","botiquin","llaveInglesa","bidon","chaleco","llaves"])
      out.inventory[k]=Math.floor(num(d.inventory[k],0,0,99));}
  return out;
}
function loadSave(){
  if(window.__viceSafe)return null;
  try{const d=localStorage.getItem(SAVE_KEY);return d?sanitizeSave(JSON.parse(d)):null;}
  catch(e){return null;}
}
let autosaveTimer=45;

/* ============================================================
   AUDIO — todo sintetizado con WebAudio, cero archivos.
   ============================================================ */
const AU={ctx:null};
function audioInit(){
  if(AU.ctx) { if(AU.ctx.state==="suspended") AU.ctx.resume(); return; }
  const C=window.AudioContext||window.webkitAudioContext; if(!C) return;
  const ctx=AU.ctx=new C();
  AU.master=ctx.createGain();
  const comp=ctx.createDynamicsCompressor();
  comp.threshold.value=-14;comp.ratio.value=6;comp.attack.value=0.003;comp.release.value=0.18;
  AU.master.connect(comp);comp.connect(ctx.destination);
  AU.gEngine=ctx.createGain(); AU.gEngine.connect(AU.master);
  AU.gAmbient=ctx.createGain(); AU.gAmbient.connect(AU.master);
  AU.gRadio=ctx.createGain(); AU.gRadio.connect(AU.master);
  AU.gSfx=ctx.createGain(); AU.gSfx.connect(AU.master);
  // motor: dos osciladores + filtro
  AU.engOsc=ctx.createOscillator(); AU.engOsc.type="sawtooth"; AU.engOsc.frequency.value=55;
  AU.engOsc2=ctx.createOscillator(); AU.engOsc2.type="square"; AU.engOsc2.frequency.value=28;
  AU.engFilter=ctx.createBiquadFilter(); AU.engFilter.type="lowpass"; AU.engFilter.frequency.value=420;
  AU.engGain=ctx.createGain(); AU.engGain.gain.value=0;
  AU.engOsc.connect(AU.engFilter); AU.engOsc2.connect(AU.engFilter);
  AU.engFilter.connect(AU.engGain); AU.engGain.connect(AU.gEngine);
  AU.engOsc.start(); AU.engOsc2.start();
  // ruido blanco reutilizable (lluvia, mar, derrape)
  const len=ctx.sampleRate*2, buf=ctx.createBuffer(1,len,ctx.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
  AU.noiseBuf=buf;
  const mkNoise=(freq,type)=>{const src=ctx.createBufferSource();src.buffer=buf;src.loop=true;
    const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;
    const g=ctx.createGain();g.gain.value=0;src.connect(f);f.connect(g);g.connect(AU.gAmbient);src.start();return g;};
  AU.rainGain=mkNoise(1400,"lowpass");
  AU.seaGain=mkNoise(420,"lowpass");
  // sirena policial
  AU.sirenOsc=ctx.createOscillator(); AU.sirenOsc.type="triangle"; AU.sirenOsc.frequency.value=760;
  AU.sirenGain=ctx.createGain(); AU.sirenGain.gain.value=0;
  AU.sirenOsc.connect(AU.sirenGain); AU.sirenGain.connect(AU.gEngine); AU.sirenOsc.start();
  applyVolumes();
}
function applyVolumes(){
  if(!AU.ctx) return; const s=S.settings;
  AU.master.gain.value=s.volMaster/100*0.9;
  AU.gEngine.gain.value=s.volEngine/100;
  if(AU.gSfx)AU.gSfx.gain.value=s.volEngine/100;
  AU.gAmbient.gain.value=s.volAmbient/100;
  AU.gRadio.gain.value=s.volRadio/100*0.8;
}
function beep(freq,dur,type,vol,when){
  if(!AU.ctx) return; const ctx=AU.ctx,t=ctx.currentTime+(when||0);
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type||"sine"; o.frequency.value=freq;
  g.gain.setValueAtTime(vol||0.16,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g); g.connect(AU.gSfx||AU.gEngine); o.start(t); o.stop(t+dur+0.02);
}
function jingle(ok){ if(ok){beep(660,.16,"triangle",.2,0);beep(880,.2,"triangle",.2,.13);beep(1320,.34,"triangle",.18,.27);}
  else {beep(300,.25,"triangle",.2,0);beep(210,.4,"triangle",.2,.2);} }
function thud(vol){ if(!AU.ctx)return; const ctx=AU.ctx,src=ctx.createBufferSource();src.buffer=AU.noiseBuf;
  const f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=240;
  const g=ctx.createGain();g.gain.setValueAtTime(clamp(vol,0,0.7),ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.22);
  src.connect(f);f.connect(g);g.connect(AU.gSfx||AU.gEngine);src.start();src.stop(ctx.currentTime+0.25); }
function shotSound(){ if(!AU.ctx)return; const ctx=AU.ctx,src=ctx.createBufferSource();src.buffer=AU.noiseBuf;
  const f=ctx.createBiquadFilter();f.type="highpass";f.frequency.value=900;
  const g=ctx.createGain();g.gain.setValueAtTime(0.5,ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.16);
  src.connect(f);f.connect(g);g.connect(AU.gSfx||AU.gEngine);src.start();src.stop(ctx.currentTime+0.18);
  beep(140,0.08,"square",0.12); }
function punchSound(){ thud(0.32); beep(95,0.07,"sine",0.14); }
function stepSound(run){ if(!AU.ctx)return; const ctx=AU.ctx,src=ctx.createBufferSource();src.buffer=AU.noiseBuf;
  const f=ctx.createBiquadFilter();f.type="lowpass";f.frequency.value=run?520:380;
  const g=ctx.createGain();g.gain.setValueAtTime(run?0.11:0.07,ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.09);
  src.connect(f);f.connect(g);g.connect(AU.gSfx||AU.gEngine);src.start();src.stop(ctx.currentTime+0.1); }
function doorSound(){ thud(0.22); beep(180,0.06,"square",0.05,0.02); }
function hornSound(){ beep(392,0.32,"square",0.13); beep(494,0.32,"square",0.10); }
function uiSound(){ beep(880,0.06,"triangle",0.08); }
function skidSound(vol){ if(!AU.ctx)return; const ctx=AU.ctx,src=ctx.createBufferSource();src.buffer=AU.noiseBuf;
  const f=ctx.createBiquadFilter();f.type="bandpass";f.frequency.value=1600;f.Q.value=2.2;
  const g=ctx.createGain();g.gain.setValueAtTime(clamp(vol,0,0.2),ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+0.28);
  src.connect(f);f.connect(g);g.connect(AU.gSfx||AU.gEngine);src.start();src.stop(ctx.currentTime+0.3); }
/* Radio: 3 emisoras originales con secuenciador por pasos */
const RADIO=[
  null,
  {name:"MADRID FM · Synthwave",bpm:112,wave:"sawtooth",
   bass:[45,0,45,0,48,0,45,0,43,0,43,0,50,0,48,0],
   lead:[69,0,72,0,76,0,72,0,74,0,71,0,69,0,0,0]},
  {name:"BRISA 98.1 · Funk",bpm:104,wave:"square",
   bass:[41,0,0,41,0,44,0,0,46,0,0,46,0,44,43,0],
   lead:[65,0,68,65,0,0,70,0,68,0,65,0,63,0,65,0]},
  {name:"NOCHE AZUL · Chill",bpm:82,wave:"sine",
   bass:[38,0,0,0,45,0,0,0,41,0,0,0,43,0,0,0],
   lead:[74,0,0,71,0,0,69,0,71,0,0,74,0,0,76,0]}
];
let radioStep=0,radioNext=0;
function radioTick(){
  if(!AU.ctx||S.radio===0||S.mode!=="car"||S.paused) return;
  const st=RADIO[S.radio],ctx=AU.ctx,spb=60/st.bpm/2;
  if(radioNext<ctx.currentTime) radioNext=ctx.currentTime+0.05;
  while(radioNext<ctx.currentTime+0.18){
    const i=radioStep%16,when=radioNext-ctx.currentTime;
    const note=(midi,type,vol,dur)=>{ if(!midi)return;
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type=type;o.frequency.value=440*Math.pow(2,(midi-69)/12);
      g.gain.setValueAtTime(vol,ctx.currentTime+when);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+when+dur);
      o.connect(g);g.connect(AU.gRadio);o.start(ctx.currentTime+when);o.stop(ctx.currentTime+when+dur+0.02); };
    note(st.bass[i],"triangle",0.30,spb*1.8);
    note(st.lead[i],st.wave,0.10,spb*1.6);
    if(i%4===2){ // charles
      const src=ctx.createBufferSource();src.buffer=AU.noiseBuf;
      const f=ctx.createBiquadFilter();f.type="highpass";f.frequency.value=7000;
      const g=ctx.createGain();g.gain.setValueAtTime(0.05,ctx.currentTime+when);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+when+0.05);
      src.connect(f);f.connect(g);g.connect(AU.gRadio);src.start(ctx.currentTime+when);src.stop(ctx.currentTime+when+0.07);
    }
    radioStep++; radioNext+=spb;
  }
}

/* ============================================================
   ESCENA
   ============================================================ */
await bootPhase(14,"Encendiendo la gráfica (WebGL)");
let renderer;
try{
  renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:true,powerPreference:"high-performance"});
}catch(e1){
  try{ // gráfica integrada floja / driver quisquilloso: opciones mínimas
    renderer=new THREE.WebGLRenderer({canvas:$("gl"),antialias:false,powerPreference:"low-power"});
  }catch(e2){
    throw new Error("WebGL no está disponible en este navegador o gráfica. Activa la aceleración por hardware en los ajustes del navegador y reintenta. Detalle: "+(e2.message||e1.message||e2));
  }
}
$("gl").addEventListener("webglcontextlost",ev=>{
  ev.preventDefault();
  if(window.__viceBoot&&!window.__viceBoot.done)
    window.__viceBoot.fail(new Error("La gráfica ha perdido el contexto WebGL al arrancar (driver o memoria)."));
  else toast("La gráfica se ha reiniciado: recarga el juego si la pantalla se queda negra");
});
renderer.outputColorSpace=THREE.SRGBColorSpace;
try{ // GPU por software (tests/VM) o PC muy flojo: arrancar ligero
  const gl=renderer.getContext(),ext=gl.getExtension("WEBGL_debug_renderer_info");
  const gpu=ext?String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)):"";
  window.__gpu=gpu;
  window.__softwareGPU=/swiftshader|software|llvmpipe/i.test(gpu);
  if(window.__softwareGPU){
    S.settings.quality="baja";S.settings.fsr="rendimiento";
  }else if(/intel.*(uhd|hd graphics|iris)/i.test(gpu)){
    // Intel integrada (el HP de Hckrcitoo): Alta de primeras puede
    // colgar el primer frame; Media + FSR arranca seguro y se puede subir.
    S.settings.quality="media";S.settings.fsr="calidad";
  }
}catch(e){}
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog(0xf2a56b,90,240);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.3,900);
camera.position.set(60,26,40);

const hemi=new THREE.HemisphereLight(0xffe2cc,0x3a5a76,1.15); scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffc088,2.9); scene.add(sun); scene.add(sun.target);
sun.castShadow=false;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-90;sun.shadow.camera.right=90;sun.shadow.camera.top=90;sun.shadow.camera.bottom=-90;
sun.shadow.camera.near=1;sun.shadow.camera.far=420;sun.shadow.bias=-0.0004;
sun.shadow.normalBias=0.35;

/* Cielo degradado (shader barato, sin postprocesado) */
const skyUni={top:{value:new THREE.Color(0x35507e)},mid:{value:new THREE.Color(0xf28bb4)},
              bot:{value:new THREE.Color(0xffb37a)},sunDir:{value:new THREE.Vector3(0,0.2,-1)},
              sunCol:{value:new THREE.Color(0xffd9a0)}};
const sky=new THREE.Mesh(new THREE.SphereGeometry(400,24,14),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,uniforms:skyUni,
  vertexShader:"varying vec3 vW;void main(){vW=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
  fragmentShader:`varying vec3 vW;uniform vec3 top,mid,bot,sunCol;uniform vec3 sunDir;
    void main(){float h=clamp(vW.y,-0.08,1.0);
      vec3 c=mix(bot,mid,smoothstep(0.0,0.22,h)); c=mix(c,top,smoothstep(0.18,0.65,h));
      float s=max(dot(normalize(vW),normalize(sunDir)),0.0);
      c+=sunCol*(pow(s,260.0)*1.7+pow(s,18.0)*0.5+pow(s,3.0)*0.16);
      c+=bot*pow(1.0-clamp(h,0.0,1.0),6.0)*0.35;
      vec2 uv=vec2(atan(vW.z,vW.x)*3.0,vW.y*7.0);
      float cl=sin(uv.x*2.1+sin(uv.y*3.0)*1.4)*sin(uv.y*2.3+sin(uv.x*1.7)*1.2);
      cl=smoothstep(0.55,0.95,cl)*smoothstep(0.02,0.18,h)*smoothstep(0.85,0.35,h);
      c=mix(c,mix(mid,vec3(1.0,0.92,0.88),0.55),cl*0.4);
      gl_FragColor=vec4(c,1.0);}`}));
scene.add(sky);
/* Estrellas */
const starGeo=new THREE.BufferGeometry();
{ const pts=[]; for(let i=0;i<700;i++){const a=rand(0,Math.PI*2),e=rand(0.08,1.4),r=385;
  pts.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r);}
  starGeo.setAttribute("position",new THREE.Float32BufferAttribute(pts,3)); }
const starMat=new THREE.PointsMaterial({color:0xcfe4ff,size:1.7,sizeAttenuation:false,transparent:true,opacity:0,fog:false});
const starPts=new THREE.Points(starGeo,starMat);starPts.frustumCulled=false;scene.add(starPts);

/* ---------- Entorno PBR: cielo de atardecer para reflejos ---------- */
{
  const c=document.createElement("canvas");c.width=1024;c.height=512;
  const g=c.getContext("2d");
  const grad=g.createLinearGradient(0,0,0,512);
  grad.addColorStop(0,"#2c4a7e");grad.addColorStop(0.42,"#c86a9e");
  grad.addColorStop(0.55,"#ffb37a");grad.addColorStop(0.62,"#5e4a52");
  grad.addColorStop(1,"#1c222c");
  g.fillStyle=grad;g.fillRect(0,0,1024,512);
  const sunG=g.createRadialGradient(256,276,4,256,276,180);
  sunG.addColorStop(0,"rgba(255,240,210,1)");sunG.addColorStop(0.12,"rgba(255,190,120,.95)");
  sunG.addColorStop(1,"rgba(255,150,90,0)");
  g.fillStyle=sunG;g.fillRect(0,80,600,400);
  g.fillStyle="rgba(20,26,38,.85)";
  for(let i=0;i<70;i++){const w=14+Math.random()*42,h=26+Math.random()*88;
    g.fillRect(Math.random()*1024,316-h,w,h);}
  const envTex=new THREE.CanvasTexture(c);
  envTex.mapping=THREE.EquirectangularReflectionMapping;
  envTex.colorSpace=THREE.SRGBColorSpace;
  const pmrem=new THREE.PMREMGenerator(renderer);
  window.__envTex=pmrem.fromEquirectangular(envTex).texture;
  // OJO: scene.environment haría muestrear el entorno a TODOS los
  // materiales PBR (caro en UHD). Se asigna solo donde se nota:
  // pintura de coches, cristales, cromo, océano y fachadas cristal.
  pmrem.dispose(); envTex.dispose();
}

/* ---------- Texturas PBR CC0 embebidas (Poly Haven) ---------- */
const _texCache={};
const _allTex=[];
function pbrTex(name,kind,rx,ry){
  const key=name+":"+kind+":"+rx+"x"+ry;
  if(_texCache[key])return _texCache[key];
  let t=null;
  if(typeof TEX!=="undefined"&&TEX[name]&&TEX[name][kind]){
    const img=new Image();
    t=new THREE.Texture(img);
    t.userData.loaded=false;
    img.onload=()=>{t.userData.loaded=true;t.needsUpdate=true;};
    img.src=TEX[name][kind];
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.repeat.set(rx||1,ry||1);
    t.anisotropy=window.__softwareGPU?1:8;
    if(kind==="map")t.colorSpace=THREE.SRGBColorSpace;
    _allTex.push(t);
  }
  _texCache[key]=t; return t;
}
function pbrMat(name,opts){
  opts=opts||{};
  const rx=opts.rx||1,ry=opts.ry||1;
  const m=new THREE.MeshStandardMaterial({
    color:opts.color!==undefined?opts.color:0xffffff,
    roughness:opts.roughness!==undefined?opts.roughness:0.92,
    metalness:opts.metalness||0,
    envMapIntensity:opts.env!==undefined?opts.env:0.45});
  if((opts.env||0)>=0.55&&window.__envTex)m.envMap=window.__envTex;
  const map=pbrTex(name,"map",rx,ry); if(map)m.map=map;
  if(opts.normal!==false){const n=pbrTex(name,"normal",rx,ry); if(n){m.normalMap=n;m.normalScale.set(0.75,0.75);}}
  if(opts.roughMap){const r=pbrTex(name,"rough",rx,ry); if(r)m.roughnessMap=r;}
  return m;
}
/* textura radial para halos de luz */
const glowTexC=document.createElement("canvas");glowTexC.width=glowTexC.height=128;
{const g=glowTexC.getContext("2d");
 const gr=g.createRadialGradient(64,64,2,64,64,62);
 gr.addColorStop(0,"rgba(255,255,255,1)");gr.addColorStop(0.25,"rgba(255,255,255,.55)");
 gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,128,128);}
const glowTexture=new THREE.CanvasTexture(glowTexC);
function addGlow(x,y,z,scale,color,opacity,parent){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture,color,
    transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}));
  sp.position.set(x,y,z);sp.scale.setScalar(scale);
  (parent||scene).add(sp); return sp;
}
/* sombra de contacto barata */
const blobTexC=document.createElement("canvas");blobTexC.width=blobTexC.height=128;
{const g=blobTexC.getContext("2d");
 const gr=g.createRadialGradient(64,64,6,64,64,60);
 gr.addColorStop(0,"rgba(0,0,0,.62)");gr.addColorStop(0.7,"rgba(0,0,0,.34)");
 gr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=gr;g.fillRect(0,0,128,128);}
const blobTexture=new THREE.CanvasTexture(blobTexC);
const blobMat=new THREE.MeshBasicMaterial({map:blobTexture,transparent:true,depthWrite:false});
function addBlob(parent,w,d,y){
  const b=new THREE.Mesh(new THREE.PlaneGeometry(w,d),blobMat);
  b.rotation.x=-Math.PI/2;b.position.y=y||0.03;b.renderOrder=1;parent.add(b);return b;
}

/* ---------- FSR: render target reducido + escalado con nitidez ----------
   EASU-lite (muestreo bilineal del buffer reducido) + RCAS-lite
   (nitidez adaptativa por contraste local, como el pase RCAS de
   FSR1). La UI/HUD es DOM: siempre a resolución nativa. */
const fsrRT=new THREE.WebGLRenderTarget(960,540,{samples:2,type:THREE.HalfFloatType,
  minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
const fsrScene=new THREE.Scene();
const fsrCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const fsrUni={tDiffuse:{value:fsrRT.texture},texel:{value:new THREE.Vector2(1/960,1/540)},
              sharp:{value:0.55},exposure:{value:1.14}};
const fsrQuad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
  uniforms:fsrUni,depthTest:false,depthWrite:false,
  vertexShader:"varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}",
  fragmentShader:`
    varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 texel;uniform float sharp;uniform float exposure;
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      vec3 n=texture2D(tDiffuse,vUv+vec2(0.0,texel.y)).rgb;
      vec3 s=texture2D(tDiffuse,vUv-vec2(0.0,texel.y)).rgb;
      vec3 e=texture2D(tDiffuse,vUv+vec2(texel.x,0.0)).rgb;
      vec3 w=texture2D(tDiffuse,vUv-vec2(texel.x,0.0)).rgb;
      vec3 d1=texture2D(tDiffuse,vUv+texel).rgb;
      vec3 d2=texture2D(tDiffuse,vUv-texel).rgb;
      vec3 d3=texture2D(tDiffuse,vUv+vec2(texel.x,-texel.y)).rgb;
      vec3 d4=texture2D(tDiffuse,vUv+vec2(-texel.x,texel.y)).rgb;
      vec3 blur=(n+s+e+w)*0.2+(d1+d2+d3+d4)*0.05;
      vec3 mn=min(c,min(min(n,s),min(e,w)));
      vec3 mx=max(c,max(max(n,s),max(e,w)));
      vec3 range=max(mx-mn,vec3(0.001));
      vec3 amp=clamp(min(mn,1.0-mx)/range,0.0,1.0);
      float wgt=sharp*(0.55+0.75*dot(amp,vec3(0.333)));
      vec3 outc=max(c+(c-blur)*wgt,vec3(0.0));
      // ACES filmic aprox + lineal->sRGB, igual que el render directo
      outc*=exposure;
      outc=clamp((outc*(2.51*outc+0.03))/(outc*(2.43*outc+0.59)+0.14),0.0,1.0);
      outc=pow(outc,vec3(0.4545));
      gl_FragColor=vec4(outc,1.0);
    }`}));
fsrScene.add(fsrQuad);
let renderW=960,renderH=540,canvasW=1280,canvasH=720;
const perfStats={frameMs:0,updateMs:0,renderMs:0,drawCalls:0,triangles:0,frames:0};
renderer.info.autoReset=false;
function renderFrame(){
  const t0=performance.now();
  renderer.info.reset();
  if(renderW!==canvasW||renderH!==canvasH){
    renderer.setRenderTarget(fsrRT);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    renderer.render(fsrScene,fsrCam);
  }else{
    renderer.setRenderTarget(null);
    renderer.render(scene,camera);
  }
  perfStats.renderMs=perfStats.renderMs*0.85+(performance.now()-t0)*0.15;
  perfStats.drawCalls=renderer.info.render.calls;
  perfStats.triangles=renderer.info.render.triangles;
}

/* ---------- Texturas generadas ---------- */
function canvasTex(w,h,draw,repeat){
  const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d"),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=4; if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;} return t;
}
/* Fachadas: base PBR real (ladrillo/estuco/hormigón de Poly Haven)
   + ventanales dibujados con marco, reflejo y persianas. Cada
   estilo genera map + emissiveMap (ventanas encendidas de noche).
   La baldosa representa ~12x12 m: 4 plantas x 4 ventanas. */
const FACADE_STYLES={
  cristal:{base:null,tint:"#7fa8c4",glass:true,win:"#22384c",cols:5,rows:5},
  estuco:{base:"stucco",tint:"#f2e2cc",win:"#2c3e50",cols:4,rows:4},
  ladrillo:{base:"brick",tint:"#ffffff",win:"#26313e",cols:4,rows:4},
  hormigon:{base:"concrete",tint:"#cfd4d8",win:"#2a3644",cols:4,rows:4},
  metal:{base:"metal",tint:"#b9c4c9",win:"#22303c",cols:3,rows:3}
};
const _facadeCache={};
function facadeTextures(style,variant){
  const cacheKey=style+"#"+(variant||0);
  if(_facadeCache[cacheKey])return _facadeCache[cacheKey];
  const st=FACADE_STYLES[style]||FACADE_STYLES.estuco;
  const W=1024,H=1024;
  const mapC=document.createElement("canvas");mapC.width=W;mapC.height=H;
  const emiC=document.createElement("canvas");emiC.width=W;emiC.height=H;
  const lit=[]; // qué ventanas se encienden (fijo por estilo)
  let seed=style.length*7919+13+(variant||0)*104729;
  const srnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<st.cols*st.rows;i++)lit.push(srnd());
  function draw(baseImg){
    const g=mapC.getContext("2d"),e=emiC.getContext("2d");
    g.fillStyle=st.tint;g.fillRect(0,0,W,H);
    if(baseImg){g.globalAlpha=0.92;g.drawImage(baseImg,0,0,W,H);g.globalAlpha=1;
      g.fillStyle=st.tint;g.globalAlpha=0.28;g.fillRect(0,0,W,H);g.globalAlpha=1;}
    // suciedad vertical y zócalo
    for(let i=0;i<36;i++){g.fillStyle=`rgba(40,34,30,${0.03+srnd()*0.05})`;
      g.fillRect(srnd()*W,0,3+srnd()*14,H);}
    const cw=W/st.cols,ch=H/st.rows;
    e.fillStyle="#000";e.fillRect(0,0,W,H);
    for(let r=0;r<st.rows;r++)for(let c=0;c<st.cols;c++){
      const x=c*cw+cw*0.2,y=r*ch+ch*0.16,w=cw*0.6,h=ch*0.62;
      const idx=r*st.cols+c, isLit=lit[idx]<0.64;
      // marco y antepecho
      g.fillStyle="rgba(240,240,238,.9)";g.fillRect(x-4,y-4,w+8,h+8);
      g.fillStyle="rgba(90,84,80,.9)";g.fillRect(x-6,y+h+4,w+12,5);
      // cristal con reflejo de cielo
      const grad=g.createLinearGradient(x,y,x+w,y+h);
      if(st.glass){grad.addColorStop(0,"#9fd0e8");grad.addColorStop(0.45,"#3d6a8c");
        grad.addColorStop(0.55,"#7fb6d4");grad.addColorStop(1,"#274a66");}
      else{grad.addColorStop(0,"#5d7d96");grad.addColorStop(0.5,st.win);grad.addColorStop(1,"#1c2836");}
      g.fillStyle=isLit?"#6e7d8a":grad;g.fillRect(x,y,w,h);
      g.fillStyle="rgba(255,255,255,.35)";g.fillRect(x,y,w,3);
      g.fillStyle="rgba(20,24,30,.85)";g.fillRect(x+w/2-1.5,y,3,h);g.fillRect(x,y+h/2-1.5,w,3);
      // persiana / aire acondicionado en algunas
      if(lit[idx]>0.72){g.fillStyle="rgba(235,232,224,.92)";g.fillRect(x,y,w,h*0.45);
        g.fillStyle="rgba(120,116,108,.8)";for(let i=1;i<5;i++)g.fillRect(x,y+h*0.45*i/5,w,1.6);}
      if(lit[idx]<0.22){g.fillStyle="#c9ced2";g.fillRect(x+w*0.55,y+h+7,w*0.4,13);
        g.fillStyle="#7d848a";g.fillRect(x+w*0.58,y+h+10,w*0.34,2);}
      if(isLit){e.fillStyle=lit[idx]<0.25?"#ffc46b":"#ffdf9e";e.fillRect(x,y,w,h);
        e.fillStyle="rgba(0,0,0,.55)";e.fillRect(x+w/2-1.5,y,3,h);}
    }
  }
  draw(null);
  if(st.base&&typeof TEX!=="undefined"&&TEX[st.base]){
    const img=new Image();
    img.onload=()=>{draw(img);map.needsUpdate=true;emi.needsUpdate=true;};
    img.src=TEX[st.base].map;
  }
  const map=new THREE.CanvasTexture(mapC);map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;
  const emi=new THREE.CanvasTexture(emiC);emi.colorSpace=THREE.SRGBColorSpace;
  emi.wrapS=emi.wrapT=THREE.RepeatWrapping;
  const out={map,emi};_facadeCache[cacheKey]=out;return out;
}
const _win=facadeTextures("estuco");
const windowTex=_win.map, windowEmissive=_win.emi;
const facadeMats={}; // estilo|bucket -> material (emissiveIntensity global de noche)
function facadeMat(style,bucket,variant){
  const key=style+"|"+bucket+"|"+(variant||0);
  if(facadeMats[key])return facadeMats[key];
  const tex=facadeTextures(style,variant||0);
  const map=tex.map.clone();map.needsUpdate=true;
  const emi=tex.emi.clone();emi.needsUpdate=true;
  const repY=[1,2,3,5][bucket]||2, repX=[1,2,2,3][bucket]||2;
  map.repeat.set(repX,repY);emi.repeat.set(repX,repY);
  const m=new THREE.MeshStandardMaterial({map,emissive:0xffc98a,emissiveMap:emi,
    emissiveIntensity:0,roughness:style==="cristal"?0.32:0.88,
    metalness:style==="cristal"?0.35:0.02,envMapIntensity:style==="cristal"?0.9:0.35,
    envMap:style==="cristal"?window.__envTex:null});
  facadeMats[key]=m;return m;
}
function setFacadeNight(night){
  for(const k in facadeMats)facadeMats[k].emissiveIntensity=night*1.55;
  for(const m of shopMats)m.emissiveIntensity=0.1+night*1.15;
}
const shopMats=[];
const SHOP_SIGNS=[["CAFÉ","#2a1408","#ffb35c"],["MODA","#1c0630","#ff9ecb"],
  ["MERCADO","#0a2a1c","#7dffb0"],["LIBROS","#123a5e","#9be7ff"]];
function shopfrontTex(variant){
  const [label,bg,fg]=SHOP_SIGNS[variant%SHOP_SIGNS.length];
  return canvasTex(512,256,(g,w,h)=>{
    g.fillStyle="#241a20";g.fillRect(0,0,w,h);
    g.fillStyle=bg;g.fillRect(0,0,w,52);
    g.fillStyle=fg;g.font="900 34px 'Segoe UI',Arial";g.textAlign="center";
    g.shadowColor=fg;g.shadowBlur=14;g.fillText(label,w/2,38);g.shadowBlur=0;
    // interior: estanterías, mostrador y siluetas
    const grad=g.createLinearGradient(0,52,0,h);
    grad.addColorStop(0,"#ffe9c4");grad.addColorStop(1,"#b8845a");
    g.fillStyle=grad;g.fillRect(14,62,w-28,h-76);
    for(let shelf=0;shelf<3;shelf++){
      const y=92+shelf*44;
      g.fillStyle="rgba(90,58,36,.9)";g.fillRect(26,y+26,w-52,6);
      for(let i=0;i<16;i++){
        g.fillStyle=["#e2574c","#19c8d8","#ffd23f","#2e9e5b","#ff409f"][(i+shelf+variant)%5];
        g.fillRect(34+i*28,y+((i*7)%9),16,26-((i*7)%9));
      }
    }
    g.fillStyle="rgba(40,26,20,.85)";
    g.beginPath();g.arc(120+variant*70,168,13,0,7);g.fill();
    g.fillRect(104+variant*70,180,32,52);
    g.beginPath();g.arc(360-variant*40,172,12,0,7);g.fill();
    g.fillRect(346-variant*40,183,28,49);
    // cristal con reflejo y marcos
    const gl=g.createLinearGradient(0,52,w,h);
    gl.addColorStop(0,"rgba(200,235,255,.42)");gl.addColorStop(0.4,"rgba(200,235,255,.05)");
    gl.addColorStop(0.62,"rgba(200,235,255,.3)");gl.addColorStop(1,"rgba(200,235,255,.04)");
    g.fillStyle=gl;g.fillRect(14,62,w-28,h-76);
    g.fillStyle="#17121c";
    for(let i=0;i<=4;i++)g.fillRect(12+i*(w-24)/4,58,7,h-70);
    g.fillRect(10,58,w-20,8);g.fillRect(10,h-16,w-20,8);
    g.fillRect(w/2-4,120,8,h-136); // puerta central
  },true);
}
function shopfrontMat(variant){
  const tex=shopfrontTex(variant);
  const m=new THREE.MeshStandardMaterial({map:tex,emissive:0xffd9a0,
    emissiveMap:tex,emissiveIntensity:0.1,roughness:0.24,metalness:0.25,
    envMapIntensity:1.1,envMap:window.__envTex});
  shopMats.push(m);return m;
}
function signTex(text,bg,fg){
  return canvasTex(512,128,(g,w,h)=>{
    g.fillStyle=bg;g.fillRect(0,0,w,h);
    g.strokeStyle=fg;g.lineWidth=6;g.strokeRect(8,8,w-16,h-16);
    g.fillStyle=fg;g.font="900 54px 'Segoe UI',Arial,sans-serif";
    g.textAlign="center";g.textBaseline="middle";
    g.shadowColor=fg;g.shadowBlur=26;g.fillText(text,w/2,h/2+2);g.shadowBlur=8;g.fillText(text,w/2,h/2+2);
  });
}

await bootPhase(24,"Pintando España");
/* ---------- Mapa de España (canvas) + suelo de Madrid ----------
   mapCanvas: España entera para minimapa/mapa completo y textura
   del terreno. El suelo detallado de Madrid usa su propio canvas. */
const MAP_PX=2048, MAP_SPAN=2600;
const mapCanvas=document.createElement("canvas");mapCanvas.width=mapCanvas.height=MAP_PX;
const mx=v=>(v+MAP_SPAN/2)/MAP_SPAN*MAP_PX;
const mScale=MAP_PX/MAP_SPAN;
function paintSpain(g,forGround){
  // mar
  const sea=g.createLinearGradient(0,0,MAP_PX,MAP_PX);
  sea.addColorStop(0,"#155e75");sea.addColorStop(0.55,"#177e97");sea.addColorStop(1,"#0f4c63");
  g.fillStyle=sea;g.fillRect(0,0,MAP_PX,MAP_PX);
  for(let i=0;i<900;i++){g.strokeStyle=`rgba(255,255,255,${0.03+Math.random()*0.08})`;
    g.lineWidth=1.4;const x=Math.random()*MAP_PX,y=Math.random()*MAP_PX;
    g.beginPath();g.moveTo(x,y);g.lineTo(x+14+Math.random()*30,y);g.stroke();}
  const polyPath=()=>{g.beginPath();
    SPAIN_POLY.forEach(([x,z],i)=>i?g.lineTo(mx(x),mx(z)):g.moveTo(mx(x),mx(z)));
    g.closePath();};
  // tierra base
  polyPath();g.fillStyle="#8a9a5b";g.fill();
  g.save();polyPath();g.clip();
  // parcelas de cultivo / campo por zonas
  const fieldCols=["#97a85e","#b5a05e","#7d9455","#c2b078","#6e8a4e","#a8905a","#87995a"];
  for(let i=0;i<2600;i++){
    const x=-1050+Math.random()*2100,z=-820+Math.random()*1700;
    if(!inSpain(x,z))continue;
    g.fillStyle=fieldCols[i%fieldCols.length];
    g.globalAlpha=0.55+Math.random()*0.4;
    g.fillRect(mx(x),mx(z),(30+Math.random()*90)*mScale,(22+Math.random()*70)*mScale);
  }
  g.globalAlpha=1;
  // meseta central más seca
  g.fillStyle="rgba(196,170,110,.5)";
  g.beginPath();g.ellipse(mx(-60),mx(-160),430*mScale,330*mScale,0.2,0,7);g.fill();
  // norte verde
  g.fillStyle="rgba(74,130,74,.55)";
  g.fillRect(mx(-1050),mx(-820),2100*mScale,190*mScale);
  // Andalucía: olivar y tierra clara
  g.fillStyle="rgba(210,190,140,.42)";
  g.fillRect(mx(-900),mx(380),1500*mScale,460*mScale);
  for(let i=0;i<1400;i++){
    const x=-820+Math.random()*1300,z=400+Math.random()*400;
    if(!inSpain(x,z))continue;
    g.fillStyle="rgba(70,105,55,.8)";
    g.beginPath();g.arc(mx(x),mx(z),2.6*mScale,0,7);g.fill();
  }
  // cordilleras sombreadas
  const ridge=(pts,col)=>{g.strokeStyle=col;g.lineWidth=26*mScale;g.lineCap="round";
    g.beginPath();pts.forEach(([x,z],i)=>i?g.lineTo(mx(x),mx(z)):g.moveTo(mx(x),mx(z)));g.stroke();};
  ridge([[330,-740],[560,-700],[820,-640]],"rgba(110,100,95,.75)");   // Pirineos
  ridge([[-820,-700],[-420,-715],[60,-745]],"rgba(96,110,92,.7)");    // Cantábrica
  ridge([[-520,-300],[-160,-260],[260,-300]],"rgba(130,115,90,.55)"); // Sistema Central
  ridge([[-420,560],[-140,640],[180,700]],"rgba(120,105,95,.65)");    // Béticas / Sierra Nevada
  ridge([[620,-420],[700,-80],[660,300]],"rgba(125,112,88,.5)");      // Ibérica
  g.restore();
  // costa
  polyPath();g.strokeStyle="#e3cf9e";g.lineWidth=7*mScale;g.stroke();
  polyPath();g.strokeStyle="rgba(255,255,255,.65)";g.lineWidth=2*mScale;g.stroke();
  // Baleares y Canarias
  const island=(x,z,r)=>{g.fillStyle="#97a85e";g.beginPath();
    g.ellipse(mx(x),mx(z),r*mScale,r*0.72*mScale,0.4,0,7);g.fill();
    g.strokeStyle="#e3cf9e";g.lineWidth=4*mScale;g.stroke();};
  island(1020,230,105);island(1120,330,52);island(930,360,44);
  island(-1080,810,92);island(-930,880,56);island(-1190,720,48);
  // autovías
  g.lineCap="round";
  for(const [a,b] of HIGHWAYS){
    const A=ROAD_NODES[a],B=ROAD_NODES[b];
    g.strokeStyle=forGround?"#33373d":"#f2f2f2";g.lineWidth=(forGround?15:5)*mScale;
    g.beginPath();g.moveTo(mx(A.x),mx(A.z));g.lineTo(mx(B.x),mx(B.z));g.stroke();
    if(forGround){g.strokeStyle="#f2c94c";g.lineWidth=1.6*mScale;
      g.setLineDash([14*mScale,12*mScale]);
      g.beginPath();g.moveTo(mx(A.x),mx(A.z));g.lineTo(mx(B.x),mx(B.z));g.stroke();
      g.setLineDash([]);}
  }
  // ciudades
  for(const c of CITIES){
    g.fillStyle=forGround?"#9aa0a6":"rgba(216,221,226,.82)";
    const cr=forGround?c.r*0.82:c.r*0.42;
    g.beginPath();g.ellipse(mx(c.x),mx(c.z),cr*mScale,cr*0.8*mScale,0.3,0,7);g.fill();
    g.fillStyle=forGround?"#7d848a":"#aeb6bd";
    for(let i=0;i<26;i++){
      const a=Math.random()*6.28,r=Math.random()*c.r*0.62;
      g.fillRect(mx(c.x+Math.cos(a)*r)-3,mx(c.z+Math.sin(a)*r*0.8)-3,6,6);
    }
  }
  for(const t of TOWNS){
    g.fillStyle=forGround?"#8b9299":"#c8ced4";
    g.beginPath();g.arc(mx(t.x),mx(t.z),34*mScale,0,7);g.fill();
  }
}
function paintMap(){ paintSpain(mapCanvas.getContext("2d"),false); }
paintMap();
/* terreno de España entera */
const spainCanvas=document.createElement("canvas");spainCanvas.width=spainCanvas.height=MAP_PX;
paintSpain(spainCanvas.getContext("2d"),true);
const spainTex=new THREE.CanvasTexture(spainCanvas);
spainTex.colorSpace=THREE.SRGBColorSpace;spainTex.anisotropy=4;
const spainGround=new THREE.Mesh(new THREE.PlaneGeometry(MAP_SPAN,MAP_SPAN),
  new THREE.MeshStandardMaterial({map:spainTex,roughness:0.97,envMapIntensity:0.18}));
spainGround.rotation.x=-Math.PI/2;spainGround.position.y=-0.06;
spainGround.receiveShadow=true;scene.add(spainGround);
/* suelo detallado de Madrid (su canvas de calles) */
const MAD_PX=2048,MAD_SPAN=560;
const madCanvas=document.createElement("canvas");madCanvas.width=madCanvas.height=MAD_PX;
const mdx=v=>(v+MAD_SPAN/2)/MAD_SPAN*MAD_PX, mdScale=MAD_PX/MAD_SPAN;
(function paintMadrid(){
  const g=madCanvas.getContext("2d"),mx2=mdx,mScale2=mdScale;
  g.fillStyle="#4c6e44";g.fillRect(0,0,MAD_PX,MAD_PX);
  for(let i=0;i<2600;i++){g.fillStyle=Math.random()<.5?"rgba(0,0,0,.07)":"rgba(255,255,220,.05)";
    g.fillRect(rand(0,MAD_PX),rand(0,MAD_PX),rand(6,30),rand(6,30));}
  const lot=(x,z,w,d,col)=>{g.fillStyle=col;g.fillRect(mx2(x-w/2),mx2(z-d/2),w*mScale2,d*mScale2);};
  lot(PLACES.taller.x,PLACES.taller.z,34,30,"#8b8f94");
  const roadV=x=>{g.fillStyle="#878d93";g.fillRect(mx2(x-ROAD_W/2-2.4),0,(ROAD_W+4.8)*mScale2,MAD_PX);
                  g.fillStyle="#2b2f34";g.fillRect(mx2(x-ROAD_W/2),0,ROAD_W*mScale2,MAD_PX);};
  const roadH=z=>{g.fillStyle="#878d93";g.fillRect(0,mx2(z-ROAD_W/2-2.4),MAD_PX,(ROAD_W+4.8)*mScale2);
                  g.fillStyle="#2b2f34";g.fillRect(0,mx2(z-ROAD_W/2),MAD_PX,ROAD_W*mScale2);};
  AVENUES.forEach(roadV);STREETS.forEach(roadH);
  lot(PLACES.restaurante.x+16,PLACES.restaurante.z+4,20,26,"#43484f");
  lot(PLACES.discoteca.x-18,PLACES.discoteca.z,22,26,"#43484f");
})();
const groundTex=new THREE.CanvasTexture(madCanvas);
groundTex.colorSpace=THREE.SRGBColorSpace;groundTex.anisotropy=8;
const groundMat=new THREE.MeshStandardMaterial({map:groundTex,roughness:0.96,envMapIntensity:0.3});
groundMat.color.setRGB(1.18,1.18,1.18);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(MAD_SPAN,MAD_SPAN),groundMat);
ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);

/* Océano con normales animadas y brillo de sol */
const oceanNorm=(()=>{ // normal map de olas generado
  const c=document.createElement("canvas");c.width=c.height=256;
  const g=c.getContext("2d");g.fillStyle="#8080ff";g.fillRect(0,0,256,256);
  for(let i=0;i<900;i++){const x=rand(0,256),y=rand(0,256),r=rand(6,26);
    const gr=g.createRadialGradient(x,y,1,x,y,r);
    const dx=rand(-70,70)|0,dy=rand(-70,70)|0;
    gr.addColorStop(0,`rgba(${128+dx},${128+dy},255,.55)`);
    gr.addColorStop(1,"rgba(128,128,255,0)");
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.repeat.set(14,34);return t;})();
const oceanMat=new THREE.MeshStandardMaterial({color:0x146b84,roughness:0.16,
  metalness:0.05,normalMap:oceanNorm,normalScale:new THREE.Vector2(0.85,0.85),
  envMapIntensity:1.25,transparent:true,opacity:0.96,envMap:window.__envTex});
const ocean=new THREE.Mesh(new THREE.PlaneGeometry(3400,3400),oceanMat);
ocean.rotation.x=-Math.PI/2; ocean.position.set(0,-0.22,0); scene.add(ocean);
/* espuma de orilla animada */
const foamMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.35,depthWrite:false});
const foam=new THREE.Mesh(new THREE.PlaneGeometry(7,560),foamMat);
foam.rotation.x=-Math.PI/2;foam.position.set(905,0.05,40);foam.scale.set(0.7,0.5,1);foam.renderOrder=2;scene.add(foam);PATATA_HIDE.push(foam);

/* ---------- Superficies PBR sobre el suelo pintado ----------
   Carreteras de asfalto real, aceras elevadas, hierba y arena
   con textura: esto es lo que más quita el aspecto de juguete. */
const surfaces=[]; // superficies pisables (se rellena aquí y en la ciudad)
const roadMat=pbrMat("asphalt",{rx:2.2,ry:80,roughness:0.94,env:0.4,roughMap:true});roadMat.color.setRGB(1.7,1.7,1.75);
const roadMatH=pbrMat("asphalt",{rx:80,ry:2.2,roughness:0.94,env:0.4,roughMap:true});roadMatH.color.setRGB(1.7,1.7,1.75);
const wetMats=[roadMat,roadMatH];
{
  const roadGeoV=new THREE.PlaneGeometry(ROAD_W,478);
  const roadGeoH=new THREE.PlaneGeometry(478,ROAD_W);
  AVENUES.forEach(x=>{
    const m=new THREE.Mesh(roadGeoV,roadMat);
    m.rotation.x=-Math.PI/2;m.position.set(x,0.02,0);m.receiveShadow=true;scene.add(m);});
  STREETS.forEach(z=>{
    const m=new THREE.Mesh(roadGeoH,roadMatH);
    m.rotation.x=-Math.PI/2;m.position.set(-38,0.021,z);m.receiveShadow=true;scene.add(m);});
  // marcas viales: líneas de borde y guiones centrales (instanciados)
  const dashMat=new THREE.MeshStandardMaterial({color:0xf2c94c,roughness:0.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const edgeMat=new THREE.MeshStandardMaterial({color:0xe8ecee,roughness:0.7,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const dashes=[];
  AVENUES.forEach(x=>{for(let z=-232;z<232;z+=8)
    if(!STREETS.some(s=>Math.abs(z-s)<10))dashes.push([x,z,0]);});
  STREETS.forEach(z=>{for(let x=-232;x<158;x+=8)
    if(!AVENUES.some(a=>Math.abs(x-a)<10))dashes.push([x,z,1]);});
  const dashInst=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34,3.4),dashMat,dashes.length);
  const dm=new THREE.Object3D();
  dashes.forEach(([x,z,horiz],i)=>{
    dm.position.set(x,0.035,z);dm.rotation.set(-Math.PI/2,0,horiz?Math.PI/2:0);
    dm.scale.setScalar(1);dm.updateMatrix();dashInst.setMatrixAt(i,dm.matrix);});
  scene.add(dashInst);
  const edges=[];
  AVENUES.forEach(x=>[-1,1].forEach(sd=>edges.push([x+sd*(ROAD_W/2-0.55),0,0])));
  STREETS.forEach(z=>[-1,1].forEach(sd=>edges.push([-38,z+sd*(ROAD_W/2-0.55),1])));
  const edgeInst=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28,478),edgeMat,edges.length);
  edges.forEach(([x,z,horiz],i)=>{
    dm.position.set(x,0.033,z);dm.rotation.set(-Math.PI/2,0,horiz?Math.PI/2:0);
    dm.updateMatrix();edgeInst.setMatrixAt(i,dm.matrix);});
  scene.add(edgeInst);
  // pasos de cebra en cada cruce
  const zebra=[];
  AVENUES.forEach(x=>STREETS.forEach(z=>{
    for(let i=-3;i<=3;i++){
      zebra.push([x+i*1.9,z-ROAD_W/2-1.7,0]);zebra.push([x+i*1.9,z+ROAD_W/2+1.7,0]);
      zebra.push([x-ROAD_W/2-1.7,z+i*1.9,1]);zebra.push([x+ROAD_W/2+1.7,z+i*1.9,1]);}}));
  const zebraInst=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15,2.6),
    new THREE.MeshStandardMaterial({color:0xdfe5e8,roughness:0.85,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),zebra.length);
  zebra.forEach(([x,z,horiz],i)=>{
    dm.position.set(x,0.034,z);dm.rotation.set(-Math.PI/2,0,horiz?Math.PI/2:0);
    dm.updateMatrix();zebraInst.setMatrixAt(i,dm.matrix);});
  scene.add(zebraInst);
}
/* aceras elevadas con losas de hormigón */
const sidewalkMat=pbrMat("sidewalk",{rx:1,ry:16,roughness:0.95,env:0.3});sidewalkMat.color.setRGB(1.25,1.22,1.18);
{
  const segs=[];
  const gapsV=STREETS.map(z=>[z-ROAD_W/2-2.6,z+ROAD_W/2+2.6]);
  AVENUES.forEach(x=>[-1,1].forEach(sd=>{
    let z=-238;
    const sorted=[...gapsV].sort((a,b)=>a[0]-b[0]);
    for(const [g0,g1] of sorted){
      if(g0-z>6)segs.push([x+sd*(ROAD_W/2+1.35),(z+g0)/2,2.7,g0-z]);
      z=Math.max(z,g1);
    }
    if(238-z>6)segs.push([x+sd*(ROAD_W/2+1.35),(z+238)/2,2.7,238-z]);
  }));
  const gapsH=AVENUES.map(x=>[x-ROAD_W/2-2.6,x+ROAD_W/2+2.6]);
  STREETS.forEach(z=>[-1,1].forEach(sd=>{
    let x=-238;
    const sorted=[...gapsH].sort((a,b)=>a[0]-b[0]);
    for(const [g0,g1] of sorted){
      if(g0-x>6&&x<160)segs.push([(x+Math.min(g0,162))/2,z+sd*(ROAD_W/2+1.35),Math.min(g0,162)-x,2.7]);
      x=Math.max(x,g1);
    }
    if(x<160)segs.push([(x+162)/2,z+sd*(ROAD_W/2+1.35),162-x,2.7]);
  }));
  const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,0.16,1),sidewalkMat,segs.length);
  const dm=new THREE.Object3D();
  segs.forEach(([x,z,w,d],i)=>{
    dm.position.set(x,0.08,z);dm.rotation.set(0,0,0);dm.scale.set(w,1,d);
    dm.updateMatrix();inst.setMatrixAt(i,dm.matrix);
    surfaces.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y:0.16});
  });
  inst.receiveShadow=true;scene.add(inst);
}
/* hierba y arena con textura en las manzanas y la playa */
{
  const grassMat=pbrMat("grass",{rx:14,ry:14,roughness:1,env:0.15});
  grassMat.color.setRGB(0.82,1.28,0.72);
  const xEdges=[-240,...AVENUES.flatMap(a=>[a-ROAD_W/2-2.7,a+ROAD_W/2+2.7]),162];
  const zEdges=[-240,...STREETS.flatMap(z=>[z-ROAD_W/2-2.7,z+ROAD_W/2+2.7]),240];
  for(let i=0;i<xEdges.length-1;i+=2)for(let j=0;j<zEdges.length-1;j+=2){
    const x0=xEdges[i],x1=xEdges[i+1],z0=zEdges[j],z1=zEdges[j+1];
    if(x1-x0<4||z1-z0<4)continue;
    const cx=(x0+x1)/2,cz=(z0+z1)/2;
    if(cz>158&&cx<-60)continue;              // aeródromo
    if(cx>105&&cz<-95)continue;              // puerto
    const cell=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),grassMat);
    cell.rotation.x=-Math.PI/2;cell.position.set(cx,0.012,cz);
    cell.receiveShadow=true;scene.add(cell);
  }
}
/* nubes suaves a la deriva + siluetas lejanas */
const clouds=[];
{
  const cTexC=document.createElement("canvas");cTexC.width=256;cTexC.height=128;
  const g=cTexC.getContext("2d");
  for(let i=0;i<26;i++){const x=30+Math.random()*196,y=44+Math.random()*40,r=16+Math.random()*30;
    const gr=g.createRadialGradient(x,y,2,x,y,r);
    gr.addColorStop(0,"rgba(255,255,255,.55)");gr.addColorStop(1,"rgba(255,255,255,0)");
    g.fillStyle=gr;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  const cTex=new THREE.CanvasTexture(cTexC);
  for(let i=0;i<22;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:cTex,transparent:true,
      opacity:rand(0.35,0.7),depthWrite:false,fog:false}));
    sp.position.set(rand(-420,420),rand(95,165),rand(-420,420));
    sp.scale.set(rand(120,240),rand(36,64),1);
    scene.add(sp);clouds.push(sp);PATATA_HIDE.push(sp);
  }
}
/* semáforos en los cruces principales (instanciados) */
const trafficLightMats={red:new THREE.MeshBasicMaterial({color:0x551111}),
  amber:new THREE.MeshBasicMaterial({color:0x554411}),
  green:new THREE.MeshBasicMaterial({color:0x115522})};
{
  const spots=[];
  AVENUES.forEach(x=>STREETS.forEach(z=>{
    if((x+z)%3!==0)return;
    spots.push([x+ROAD_W/2+1.8,z+ROAD_W/2+1.8,Math.PI]);
    spots.push([x-ROAD_W/2-1.8,z-ROAD_W/2-1.8,0]);
  }));
  const poleParts=[];
  const pole=new THREE.CylinderGeometry(0.09,0.12,4.6,7);pole.translate(0,2.3,0);poleParts.push(pole);
  const arm=new THREE.CylinderGeometry(0.06,0.06,3.4,6);
  arm.rotateZ(Math.PI/2);arm.translate(-1.6,4.55,0);poleParts.push(arm);
  const box=new THREE.BoxGeometry(0.42,1.15,0.42);box.translate(-3.1,3.95,0);poleParts.push(box);
  // mergeGeos se define más abajo; aquí se fusiona a mano con grupos de matrices
  const poleInst=new THREE.InstancedMesh(poleParts[0],
    new THREE.MeshStandardMaterial({color:0x2e343b,roughness:0.6,metalness:0.5}),spots.length);
  const armInst=new THREE.InstancedMesh(poleParts[1],poleInst.material,spots.length);
  const boxInst=new THREE.InstancedMesh(poleParts[2],
    new THREE.MeshStandardMaterial({color:0x1c2026,roughness:0.7}),spots.length);
  const lampGeo=new THREE.CircleGeometry(0.13,12);
  const lampInst={};
  for(const k of ["red","amber","green"])
    lampInst[k]=new THREE.InstancedMesh(lampGeo,trafficLightMats[k],spots.length*2);
  const dm=new THREE.Object3D();
  spots.forEach(([px,pz,ry],i)=>{
    dm.position.set(px,0,pz);dm.rotation.set(0,ry,0);dm.scale.setScalar(1);
    dm.updateMatrix();
    poleInst.setMatrixAt(i,dm.matrix);armInst.setMatrixAt(i,dm.matrix);boxInst.setMatrixAt(i,dm.matrix);
    const cos=Math.cos(ry),sin=Math.sin(ry);
    [["red",0.36],["amber",0],["green",-0.36]].forEach(([k,oy])=>{
      for(let side=0;side<2;side++){
        const lx=-3.1,lz=side? -0.22:0.22;
        dm.position.set(px+lx*cos+lz*sin,3.95+oy,pz-lx*sin+lz*cos);
        dm.rotation.set(0,ry+(side?Math.PI:0),0);dm.updateMatrix();
        lampInst[k].setMatrixAt(i*2+side,dm.matrix);
      }
    });
  });
  poleInst.castShadow=true;
  scene.add(poleInst);scene.add(armInst);scene.add(boxInst);
  for(const k in lampInst)scene.add(lampInst[k]);
}
function updateTrafficLights(now){
  const ph=(now/1000)%14;
  const state=ph<6?"green":ph<7.4?"amber":"red";
  trafficLightMats.red.color.setHex(state==="red"?0xff2a2a:0x4a1010);
  trafficLightMats.amber.color.setHex(state==="amber"?0xffb02a:0x4a3410);
  trafficLightMats.green.color.setHex(state==="green"?0x2aff66:0x0f3d1e);
}

/* ============================================================
   CIUDAD — edificios instanciados + detalle por sectores
   ============================================================ */
const colliders=[];   // {x1,x2,z1,z2,h}
/* Edificios enterables (v0.5): TODOS tienen puerta física en la
   fachada sur e interior procedural en planta baja. Sin botones
   ni pantallas de carga: se entra caminando. */
const enterableBuildings=[];
let buildingSeq=1;
let activeInterior=null;
function buildingTypeFor(zone,style,h,sign){
  if(sign==="LA BRASA")return "restaurante";
  if(sign==="NEÓN")return "discoteca";
  if(sign==="TALLER TURBO SUR")return "taller";
  if(sign==="COMISARÍA")return "comisaria";
  if(sign&&sign.indexOf("HOSPITAL")>=0)return "hospital";
  if(zone==="industrial")return "almacen";
  if(zone==="centro")return h>26?"oficina":(Math.random()<0.5?"tienda":"bar");
  if(zone==="lujo")return Math.random()<0.6?"vivienda":"tienda";
  if(zone==="puerto")return "almacen";
  return Math.random()<0.72?"vivienda":(Math.random()<0.5?"tienda":"bar");
}
function registerBuilding(b){
  b.id=buildingSeq++;
  b.doorX=b.x;b.doorZ=b.z+b.d/2;b.doorW=1.7;
  b.type=b.type||buildingTypeFor(b.zone,b.style,b.h,b.sign);
  if(b.collider)b.collider.building=b;
  enterableBuildings.push(b);
  return b;
}
function playerInsideBuilding(b){
  return Math.abs(player.pos.x-b.x)<b.w/2-0.15&&
    Math.abs(player.pos.z-b.z)<b.d/2-0.15&&player.pos.y<3;
}
// surfaces declarado arriba, junto a las aceras
const grid=new Map(); // hash espacial para colisiones
function addCollider(x,z,w,d,h){
  const c={x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,h:h||8};
  colliders.push(c);
  const cell=40;
  for(let gx=Math.floor(c.x1/cell);gx<=Math.floor(c.x2/cell);gx++)
   for(let gz=Math.floor(c.z1/cell);gz<=Math.floor(c.z2/cell);gz++){
     const k=gx+","+gz; if(!grid.has(k))grid.set(k,[]); grid.get(k).push(c);
   }
  return c;
}
function collidersNear(x,z){
  const cell=40,out=[];
  for(let gx=Math.floor((x-6)/cell);gx<=Math.floor((x+6)/cell);gx++)
   for(let gz=Math.floor((z-6)/cell);gz<=Math.floor((z+6)/cell);gz++){
     const a=grid.get(gx+","+gz); if(a)out.push(...a);
   }
  return out;
}
/* Empuja un círculo (x,z,r) fuera de los AABB. Devuelve impacto. */
function collideCircle(p,r,ignoreH,isPlayer){
  let hit=0;
  for(const c of collidersNear(p.x,p.z)){
    if(ignoreH!==undefined && ignoreH>=c.h-0.4) continue; // estás encima
    if(isPlayer&&c.building&&(ignoreH||0)<3){
      const b=c.building,hw=b.w/2,hd=b.d/2;
      const dx=p.x-b.x,dz=p.z-b.z;
      if(Math.abs(dx)<hw+r&&Math.abs(dz)<hd+r){
        const inDoorX=Math.abs(p.x-b.doorX)<b.doorW/2-0.18;
        if(!inDoorX&&Math.abs(p.x-b.doorX)<b.doorW/2+1.1&&dz>hd-0.6&&dz<hd+r){
          p.x+=clamp(b.doorX-p.x,-0.09,0.09); // embudo hacia la puerta
        }
        if(inDoorX&&dz>hd-1.35){
          // pasillo de la puerta: cruza la fachada sur caminando
          p.x=clamp(p.x,b.doorX-b.doorW/2+0.32,b.doorX+b.doorW/2-0.32);
          continue;
        }
        if(Math.abs(dx)<hw&&Math.abs(dz)<hd){
          // dentro: paredes interiores (salvo el hueco de la puerta)
          p.x=clamp(p.x,b.x-hw+r+0.18,b.x+hw-r-0.18);
          p.z=clamp(p.z,b.z-hd+r+0.18,b.z+hd-r-0.18);
          hit=Math.max(hit,0.4);continue;
        }
      }
    }
    const nx=clamp(p.x,c.x1,c.x2),nz=clamp(p.z,c.z1,c.z2);
    let dx=p.x-nx,dz=p.z-nz; const d2=dx*dx+dz*dz;
    if(d2<r*r){
      if(d2<0.0001){ // dentro: salir por el lado más cercano
        const dl=p.x-c.x1,dr=c.x2-p.x,dn=p.z-c.z1,ds=c.z2-p.z,m=Math.min(dl,dr,dn,ds);
        if(m===dl)p.x=c.x1-r;else if(m===dr)p.x=c.x2+r;else if(m===dn)p.z=c.z1-r;else p.z=c.z2+r;
        hit=1;
      }else{ const d=Math.sqrt(d2); p.x=nx+dx/d*r; p.z=nz+dz/d*r; hit=Math.max(hit,1-d/r); }
    }
  }
  if(isPlayer&&activeInterior&&activeInterior.furniture){
    for(const f of activeInterior.furniture){
      const nx=clamp(p.x,f.x1,f.x2),nz=clamp(p.z,f.z1,f.z2);
      let dx=p.x-nx,dz=p.z-nz;const d2=dx*dx+dz*dz;
      if(d2<r*r){
        if(d2<0.0001){p.z=f.z2+r;}
        else{const d=Math.sqrt(d2);p.x=nx+dx/d*r;p.z=nz+dz/d*r;}
        hit=Math.max(hit,0.5);
      }
    }
  }
  p.x=clamp(p.x,-WORLD,WORLD); p.z=clamp(p.z,-WORLD-18,WORLD+18);
  return hit;
}
function groundHeightAt(x,z,curY){
  let y=0;
  for(const s of surfaces){
    if(x>=s.x1&&x<=s.x2&&z>=s.z1&&z<=s.z2&&s.y<=curY+0.95&&s.y>y)y=s.y;
  }
  return y;
}

await bootPhase(38,"Levantando ciudades y edificios");
/* --- Edificios: un InstancedMesh para todos --- */
const buildingData=[];
const PASTEL=[0xf6e3ce,0xf2c9bb,0xbfe3dd,0xf7d9a8,0xe8b7d4,0xc9d6f2,0xf4f1e6,0xa8d8c8];
const HUMILDE=[0xcbb59a,0xbfae94,0xd6c4a3,0xb8a88e];
const TORRE=[0xdfe8f2,0xcfe0ee,0xf2e4d8,0xd8e6e2];
function zoneOf(x,z){
  if(x>95&&z<-95)return"puerto";
  if(x<-95&&z>60)return"industrial";
  if(x>-70&&x<110&&z>-110&&z<40)return"centro";
  if(x<-95&&z<-40)return"humilde";
  if(x>60)return"lujo";
  return"residencial";
}
function addBuilding(x,z,w,d,h,color){
  const zone=zoneOf(x,z);
  let style="estuco";
  if(zone==="centro")style=h>34?"cristal":(Math.random()<0.5?"hormigon":"estuco");
  else if(zone==="humilde")style=Math.random()<0.55?"ladrillo":"estuco";
  else if(zone==="industrial")style=Math.random()<0.5?"metal":"hormigon";
  else if(zone==="lujo")style="estuco";
  else style=Math.random()<0.45?"ladrillo":"estuco";
  const b={x,z,w,d,h,color,style,zone};
  buildingData.push(b);
  b.collider=addCollider(x,z,w,d,h);
  registerBuilding(b);
  surfaces.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y:h});
  return b;
}
const reservedLots=[
  {x:PLACES.restaurante.x,z:PLACES.restaurante.z,r:26},{x:PLACES.discoteca.x,z:PLACES.discoteca.z,r:28},
  {x:PLACES.taller.x,z:PLACES.taller.z,r:26},{x:PLACES.gasolinera.x,z:PLACES.gasolinera.z,r:24},
  {x:PLACES.puerto.x,z:PLACES.puerto.z,r:44},{x:PLACES.aeropuerto.x,z:PLACES.aeropuerto.z,r:70},
  {x:PLACES.comisaria.x,z:PLACES.comisaria.z,r:24},{x:PLACES.hospital.x,z:PLACES.hospital.z,r:26},
  {x:PLACES.spawn.x,z:PLACES.spawn.z,r:16}
];
let _seed=20261218;
function srand(a,b){_seed=(_seed*1664525+1013904223)>>>0;return a+(_seed/4294967296)*(b-a);}
function srandi(a,b){return Math.floor(srand(a,b+1));}
function spick(arr){return arr[Math.floor(srand(0,arr.length))%arr.length];}
function buildCity(){
  // manzanas entre calles
  const xs=[-195,-130,-70,-10,50,110,158], zs=[-212,-150,-90,-30,30,90,150,212];
  for(const bx of xs)for(const bz of zs){
    if(bx>BEACH_X-14)continue;
    if(reservedLots.some(l=>dist2d(bx,bz,l.x,l.z)<l.r))continue;
    const zone=zoneOf(bx,bz);
    if(zone==="puerto"||zone==="industrial"&&bz>150)continue;
    const n=zone==="centro"?srandi(8,11):srandi(8,12);
    for(let i=0;i<n;i++){
      const x=bx+srand(-12,12),z=bz+srand(-12,12);
      if(AVENUES.some(a=>Math.abs(x-a)<ROAD_W/2+6.5)||STREETS.some(s=>Math.abs(z-s)<ROAD_W/2+6.5))continue;
      if(reservedLots.some(l=>dist2d(x,z,l.x,l.z)<l.r-6))continue;
      let w,d,h,color;
      if(zone==="centro"){w=srand(15,22);d=srand(15,22);h=srand(26,72);color=spick(TORRE);}
      else if(zone==="lujo"){w=srand(13,18);d=srand(12,16);h=srand(7,13);color=spick(PASTEL);}
      else if(zone==="humilde"){w=srand(9,13);d=srand(9,12);h=srand(4.5,9);color=spick(HUMILDE);}
      else if(zone==="industrial"){w=srand(18,26);d=srand(14,20);h=srand(8,13);color=spick([0xb9c0c7,0xa9b4ba,0xc7bfae]);}
      else{w=srand(11,16);d=srand(11,15);h=srand(6,16);color=spick(PASTEL);}
      if(buildingData.some(b=>Math.abs(b.x-x)<(b.w+w)/2+2&&Math.abs(b.z-z)<(b.d+d)/2+2))continue;
      addBuilding(x,z,w,d,h,color);
    }
  }
  const geo=new THREE.BoxGeometry(1,1,1); geo.translate(0,0.5,0);
  const m4=new THREE.Matrix4(),col=new THREE.Color();
  // agrupar por estilo de fachada y altura (repetición de ventanas)
  const groups={};
  buildingData.forEach(b=>{
    const bucket=b.h<11?0:b.h<24?1:b.h<45?2:3;
    const variant=Math.abs(Math.round(b.x*3+b.z*7))%2;
    const key=b.style+"|"+bucket+"|"+variant;
    (groups[key]=groups[key]||[]).push(b);
  });
  for(const key in groups){
    const [style,bucket,variant]=key.split("|");
    const list=groups[key];
    const inst=new THREE.InstancedMesh(geo,facadeMat(style,+bucket,+variant),list.length);
    list.forEach((b,i)=>{
      b.inst=inst;b.instIndex=i;
      m4.makeScale(b.w,b.h,b.d);m4.setPosition(b.x,0,b.z);
      inst.setMatrixAt(i,m4);
      // tinte por instancia: pasteles Miami en estuco, neutro en el resto
      if(style==="estuco")inst.setColorAt(i,col.setHex(b.color).lerp(new THREE.Color(0xffffff),0.45));
      else if(style==="cristal")inst.setColorAt(i,col.setHex(b.color).lerp(new THREE.Color(0xffffff),0.6));
      else inst.setColorAt(i,col.setHex(0xffffff).offsetHSL(0,0,(Math.random()-0.5)*0.08));
    });
    inst.castShadow=true;inst.receiveShadow=true;scene.add(inst);
    inst.userData.origMat=inst.material;
    (window.__buildingInsts=window.__buildingInsts||[]).push(inst);
  }
  window.__flatBuildingMat=new THREE.MeshBasicMaterial({color:0x8f8474});
  // tejados con teja/hormigón + cornisa + zócalo
  const roofMat=pbrMat("roof",{rx:3,ry:3,roughness:0.95,env:0.25});
  const roofInst=new THREE.InstancedMesh(geo,roofMat,buildingData.length);
  const corniceInst=new THREE.InstancedMesh(geo,
    new THREE.MeshStandardMaterial({color:0xe8e2d4,roughness:0.85}),buildingData.length);
  const plinthInst=new THREE.InstancedMesh(geo,
    new THREE.MeshStandardMaterial({color:0x4c4640,roughness:0.95}),buildingData.length);
  buildingData.forEach((b,i)=>{
    b.plinthInst=plinthInst;b.plinthIndex=i;
    m4.makeScale(b.w+0.4,0.55,b.d+0.4);m4.setPosition(b.x,b.h,b.z);roofInst.setMatrixAt(i,m4);
    m4.makeScale(b.w+0.85,0.34,b.d+0.85);m4.setPosition(b.x,b.h-0.42,b.z);corniceInst.setMatrixAt(i,m4);
    m4.makeScale(b.w+0.5,1.15,b.d+0.5);m4.setPosition(b.x,0,b.z);plinthInst.setMatrixAt(i,m4);
  });
  roofInst.castShadow=true;corniceInst.castShadow=true;
  scene.add(roofInst);scene.add(corniceInst);scene.add(plinthInst);
  // locales en planta baja: escaparate con interior en cada edificio
  for(let variant=0;variant<4;variant++){
    const list=buildingData.filter((b,i)=>i%4===variant&&b.h>5);
    if(!list.length)continue;
    const shopInst=new THREE.InstancedMesh(geo,shopfrontMat(variant),list.length);
    list.forEach((b,i)=>{
      b.shopInst=shopInst;b.shopIndex=i;
      m4.makeScale(b.w+0.34,3.1,b.d+0.34);m4.setPosition(b.x,0,b.z);
      shopInst.setMatrixAt(i,m4);
    });
    scene.add(shopInst);PATATA_HIDE.push(shopInst);
  }
  // detalle de azotea: aires acondicionados, depósitos y antenas
  const acList=buildingData.filter(()=>Math.random()<0.75);
  const acInst=new THREE.InstancedMesh(new THREE.BoxGeometry(1.7,1,1.2),
    pbrMat("metal",{rx:1,ry:1,roughness:0.65,metalness:0.55,env:0.6}),acList.length*2);
  let ai=0;
  acList.forEach(b=>{
    for(let k=0;k<2;k++){
      m4.makeRotationY(Math.random()*3);
      m4.scale(new THREE.Vector3(1,1,1));
      m4.setPosition(b.x+rand(-b.w/3,b.w/3),b.h+1.05,b.z+rand(-b.d/3,b.d/3));
      acInst.setMatrixAt(ai++,m4);
    }
  });
  acInst.count=ai;acInst.castShadow=true;scene.add(acInst);
  const tankList=buildingData.filter(b=>b.h>16&&Math.random()<0.4);
  const tankInst=new THREE.InstancedMesh(new THREE.CylinderGeometry(1.5,1.5,2.6,10),
    new THREE.MeshStandardMaterial({color:0x8a6a4a,roughness:0.9}),Math.max(1,tankList.length));
  tankList.forEach((b,i)=>{
    m4.identity();m4.setPosition(b.x+rand(-b.w/4,b.w/4),b.h+1.85,b.z+rand(-b.d/4,b.d/4));
    tankInst.setMatrixAt(i,m4);
  });
  tankInst.count=tankList.length;tankInst.castShadow=true;scene.add(tankInst);
  window.__buildingMat=facadeMat("estuco",1);
}
buildCity();

/* --- Edificios especiales con rótulo --- */
const neonMats=[];
const neonGlows=[];
function specialBuilding(x,z,w,d,h,color,sign,signBg,signFg,signY){
  const g=new THREE.Group();
  const style=sign==="NEÓN"?"hormigon":sign==="COMISARÍA"?"cristal":
    sign==="TALLER TURBO SUR"?"metal":"estuco";
  const bodyMat=facadeMat(style,h>13?2:1).clone();
  bodyMat.map=bodyMat.map.clone();bodyMat.emissiveMap=bodyMat.emissiveMap.clone();
  bodyMat.map.repeat.set(Math.max(1,Math.round(w/12)),Math.max(1,Math.round(h/12)));
  bodyMat.emissiveMap.repeat.copy(bodyMat.map.repeat);
  bodyMat.map.needsUpdate=true;bodyMat.emissiveMap.needsUpdate=true;
  bodyMat.color.setHex(color).lerp(new THREE.Color(0xffffff),0.35);
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),bodyMat);
  body.position.set(x,h/2,z);body.castShadow=true;body.receiveShadow=true;g.add(body);
  neonMats.push(bodyMat);
  const roof=new THREE.Mesh(new THREE.BoxGeometry(w+0.7,0.6,d+0.7),
    pbrMat("roof",{rx:4,ry:3,roughness:0.95,env:0.25}));
  roof.position.set(x,h+0.3,z);roof.castShadow=true;g.add(roof);
  const cornice=new THREE.Mesh(new THREE.BoxGeometry(w+1,0.36,d+1),
    new THREE.MeshStandardMaterial({color:0xf0e8da,roughness:0.85}));
  cornice.position.set(x,h-0.45,z);g.add(cornice);
  // escaparate de cristal + toldo + puerta
  const shopGlass=new THREE.Mesh(new THREE.BoxGeometry(w*0.86,2.9,0.24),
    shopfrontMat(sign==="NEÓN"?1:sign==="LA BRASA"?0:2));
  shopGlass.position.set(x,1.55,z+d/2+0.1);g.add(shopGlass);neonMats.push(shopGlass.material);
  const awnCol=sign==="NEÓN"?0xff409f:sign==="LA BRASA"?0xe2574c:0x19a8b8;
  const awning=new THREE.Mesh(new THREE.BoxGeometry(w*0.9,0.14,2.1),
    new THREE.MeshStandardMaterial({color:awnCol,roughness:0.85}));
  awning.position.set(x,3.35,z+d/2+1.05);awning.rotation.x=0.32;awning.castShadow=true;g.add(awning);
  for(let i=0;i<Math.floor(w/3);i++){
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(1.4,0.16,2.12),
      new THREE.MeshStandardMaterial({color:0xf6efe2,roughness:0.85}));
    stripe.position.set(x-w*0.42+i*3+1.4,3.36,z+d/2+1.05);stripe.rotation.x=0.32;g.add(stripe);
  }
  if(sign){
    const sm=new THREE.MeshBasicMaterial({map:signTex(sign,signBg,signFg)});
    const backing=new THREE.Mesh(new THREE.BoxGeometry(Math.min(w*0.98,27),3.9,0.34),
      new THREE.MeshStandardMaterial({color:0x1c1626,roughness:0.7}));
    backing.position.set(x,signY||h-2.2,z+d/2+0.16);g.add(backing);
    const sp=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w*0.96,26),3.4),sm);
    sp.position.set(x,signY||h-2.2,z+d/2+0.36);g.add(sp);neonMats.push(sm);
    const sp2=sp.clone();sp2.rotation.y=Math.PI;sp2.position.z=z-d/2-0.36;g.add(sp2);
    const glow=addGlow(x,signY||h-2.2,z+d/2+1.2,Math.min(w*1.15,30),
      new THREE.Color(signFg),0.16,g);
    neonGlows.push(glow);
  }
  scene.add(g);
  const b={x,z,w,d,h,color,style,sign,mesh:body,shopGlass,zone:zoneOf(x,z)};
  b.collider=addCollider(x,z,w,d,h);
  registerBuilding(b);
  surfaces.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y:h});
  return g;
}
specialBuilding(PLACES.restaurante.x,PLACES.restaurante.z,24,18,9,0xf2d8b8,"LA BRASA","#2a0f1e","#ffb35c");
specialBuilding(PLACES.discoteca.x,PLACES.discoteca.z,26,20,11,0x3a2a5e,"NEÓN","#12062a","#ff409f");
specialBuilding(PLACES.taller.x,PLACES.taller.z-8,26,16,8,0x8fa3b0,"TALLER TURBO SUR","#0c1c26","#19c8d8");
specialBuilding(PLACES.comisaria.x,PLACES.comisaria.z,26,18,14,0xdfe8f2,"COMISARÍA","#0a1a3a","#9be7ff");
specialBuilding(PLACES.hospital.x,PLACES.hospital.z,28,20,18,0xf4f6f8,"HOSPITAL SANTA CLARA","#123a2a","#7dffb0");
/* Gasolinera: marquesina + surtidores */
{
  const {x,z}=PLACES.gasolinera;
  const canopy=new THREE.Mesh(new THREE.BoxGeometry(22,0.7,15),
    new THREE.MeshStandardMaterial({color:0xff7a45,roughness:0.55,metalness:0.25,envMapIntensity:0.7}));
  canopy.position.set(x,6,z); canopy.castShadow=true; scene.add(canopy);
  const signM=new THREE.MeshBasicMaterial({map:signTex("GASOLINERA SOL","#2a1408","#ffd23f")});
  const sp=new THREE.Mesh(new THREE.PlaneGeometry(20,2.6),signM);
  sp.position.set(x,7.6,z+7.6); scene.add(sp); neonMats.push(signM);
  const poleG=new THREE.CylinderGeometry(0.28,0.28,6,8);
  const poleM=new THREE.MeshStandardMaterial({color:0xd8dde2});
  [[-9,-6],[9,-6],[-9,6],[9,6]].forEach(([ox,oz])=>{
    const p=new THREE.Mesh(poleG,poleM);p.position.set(x+ox,3,z+oz);scene.add(p);
    addCollider(x+ox,z+oz,0.8,0.8,6);});
  const shop=new THREE.Mesh(new THREE.BoxGeometry(16,6,10),
    new THREE.MeshStandardMaterial({color:0xf6e3ce,map:windowTex,emissive:0xffbe62,emissiveMap:windowEmissive,emissiveIntensity:0}));
  shop.position.set(x,3,z-14); shop.castShadow=true; scene.add(shop); neonMats.push(shop.material);
  {const b={x,z:z-14,w:16,d:10,h:6,style:"estuco",type:"tienda",mesh:shop,zone:"residencial"};
   b.collider=addCollider(x,z-14,16,10,6);registerBuilding(b);}
  for(let i=-1;i<=1;i++){
    const pump=new THREE.Mesh(new THREE.BoxGeometry(1,1.7,0.7),
      new THREE.MeshStandardMaterial({color:0xe23b3b}));
    pump.position.set(x+i*6,0.85,z); pump.castShadow=true; scene.add(pump);
    addCollider(x+i*6,z,1.2,1,1.7);
  }
}
/* Puerto: contenedores, grúa, barco */
{
  const contCols=[0xe2574c,0x2a9db8,0xf2a541,0x4caf7d,0x7a5fd0,0xd8dde2];
  const contGeo=new THREE.BoxGeometry(12,2.8,2.6);
  for(let i=0;i<26;i++){
    const x=rand(848,890),z=rand(136,200);
    if(Math.abs(z-198)<10||Math.abs(x-862)<10)continue;
    const lvl=randi(0,2);
    for(let l=0;l<=lvl;l++){
      const c=new THREE.Mesh(contGeo,pbrMat("metal",{rx:3,ry:1,roughness:0.62,metalness:0.5,env:0.6,color:pick(contCols)}));
      c.position.set(x,1.4+l*2.85,z); c.rotation.y=Math.random()<.5?0:Math.PI/2;
      c.castShadow=true; scene.add(c);
    }
    addCollider(x,z,12,3,3+lvl*2.85);
    surfaces.push({x1:x-6,x2:x+6,z1:z-1.5,z2:z+1.5,y:2.8+lvl*2.85});
  }
  // grúa
  const craneM=new THREE.MeshStandardMaterial({color:0xf2a541});
  const leg=new THREE.Mesh(new THREE.BoxGeometry(1.6,30,1.6),craneM);
  leg.position.set(894,15,168); scene.add(leg); addCollider(894,168,2,2,30);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(34,1.6,1.6),craneM);
  arm.position.set(894,30,168); scene.add(arm);
  // barco de carga
  const hull=new THREE.Mesh(new THREE.BoxGeometry(16,6,64),
    new THREE.MeshStandardMaterial({color:0x28455e}));
  hull.position.set(936,2,168); scene.add(hull);
  for(let i=0;i<8;i++){
    const c=new THREE.Mesh(contGeo,new THREE.MeshStandardMaterial({color:pick(contCols)}));
    c.position.set(936,6.4,142+i*7.4); c.rotation.y=Math.PI/2; scene.add(c);
  }
  const bridge=new THREE.Mesh(new THREE.BoxGeometry(12,10,8),
    new THREE.MeshStandardMaterial({color:0xf4f6f8}));
  bridge.position.set(936,10,196); scene.add(bridge);
}
/* Aeródromo: hangar, torre, avioneta */
{
  const hangar=new THREE.Mesh(new THREE.CylinderGeometry(11,11,26,14,1,false,0,Math.PI),
    new THREE.MeshStandardMaterial({color:0x9fb4c0,side:THREE.DoubleSide}));
  hangar.rotation.z=Math.PI/2; hangar.rotation.y=Math.PI/2;
  hangar.position.set(118,0,-632); hangar.castShadow=true; scene.add(hangar);
  {const b={x:118,z:-632,w:26,d:20,h:11,style:"metal",type:"hangar",mesh:hangar,keepExterior:true,zone:"industrial"};
   b.collider=addCollider(118,-632,26,20,11);registerBuilding(b);}
  const tower=new THREE.Mesh(new THREE.CylinderGeometry(2.2,3,17,10),
    new THREE.MeshStandardMaterial({color:0xe8e2d4}));
  tower.position.set(160,8.5,-632); tower.castShadow=true; scene.add(tower);
  {const b={x:160,z:-632,w:5,d:5,h:17,style:"hormigon",type:"oficina",mesh:tower,keepExterior:true,zone:"industrial"};
   b.collider=addCollider(160,-632,5,5,17);registerBuilding(b);}
  const cab=new THREE.Mesh(new THREE.CylinderGeometry(3.6,3.6,3,10),
    new THREE.MeshStandardMaterial({color:0x22384a}));
  cab.position.set(160,18.5,-632); scene.add(cab);
  // avioneta original
  const plane=new THREE.Group();
  const white=new THREE.MeshStandardMaterial({color:0xf4f6f8});
  const fus=new THREE.Mesh(new THREE.CylinderGeometry(1.1,0.7,11,10),white);
  fus.rotation.z=Math.PI/2; fus.position.y=1.8; plane.add(fus);
  const wing=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.18,15),white);
  wing.position.set(0.6,2.9,0); plane.add(wing);
  const tail=new THREE.Mesh(new THREE.BoxGeometry(1.6,2.4,0.18),
    new THREE.MeshStandardMaterial({color:0xff409f}));
  tail.position.set(-5.2,3,0); plane.add(tail);
  const prop=new THREE.Mesh(new THREE.BoxGeometry(0.12,3.4,0.4),
    new THREE.MeshStandardMaterial({color:0x333}));
  prop.position.set(5.7,1.8,0); plane.add(prop);
  plane.position.set(128,0,-614); plane.rotation.y=0.4;
  plane.traverse(o=>{o.castShadow=true;});
  scene.add(plane); addCollider(128,-614,11,13,4);
}
/* Zona industrial: chimeneas */
for(let i=0;i<4;i++){
  const x=-178+i*17,z=96+((i%2)*22);
  const ch=new THREE.Mesh(new THREE.CylinderGeometry(2,2.8,30,10),
    new THREE.MeshStandardMaterial({color:0xb08968}));
  ch.position.set(x,15,z); ch.castShadow=true; scene.add(ch);
  addCollider(x,z,5,5,30);
}

/* --- Detalle por sectores (streaming/culling por distancia) ---
   Palmeras, farolas y bancos viven en grupos por sector de 110 m;
   cada frame solo se muestran los sectores dentro de la distancia
   de detalle de la calidad elegida. */
const sectors=[];
function sectorGroup(x,z){
  const key=Math.floor((x+WORLD)/110)+":"+Math.floor((z+WORLD)/110);
  let s=sectors.find(s=>s.key===key);
  if(!s){ s={key,x:Math.floor((x+WORLD)/110)*110-WORLD+55,z:Math.floor((z+WORLD)/110)*110-WORLD+55,
             group:new THREE.Group(),palms:[],lamps:[],benches:[]};
    scene.add(s.group); sectors.push(s); }
  return s;
}
const palmSpots=[],lampSpots=[],benchSpots=[];
AVENUES.forEach(x=>{for(let z=-225;z<=225;z+=26){
  if(STREETS.some(s=>Math.abs(z-s)<11))continue;
  lampSpots.push([x-ROAD_W/2-1.6,z],[x+ROAD_W/2+1.6,z+13]);
  if(Math.random()<0.75)palmSpots.push([x+ROAD_W/2+3.4,z+rand(-6,6)]);
}});
STREETS.forEach(z=>{for(let x=-225;x<=150;x+=30){
  if(AVENUES.some(a=>Math.abs(x-a)<11))continue;
  if(Math.random()<0.6)palmSpots.push([x,z+ROAD_W/2+3.4]);
  if(Math.random()<0.35)benchSpots.push([x+4,z-ROAD_W/2-2.6]);
}});
for(let z=-230;z<=230;z+=15){ palmSpots.push([BEACH_X-3.5+rand(-1,1),z+rand(-4,4)]);
  if(Math.random()<0.5)benchSpots.push([BEACH_X-6,z+6]); }
for(let i=0;i<46;i++)palmSpots.push([rand(-225,155),rand(-225,225)]);
palmSpots.forEach(([x,z])=>{ if(AVENUES.some(a=>Math.abs(x-a)<ROAD_W/2+1.4))return;
  if(STREETS.some(s=>Math.abs(z-s)<ROAD_W/2+1.4))return; sectorGroup(x,z).palms.push([x,z]); });
lampSpots.forEach(([x,z])=>sectorGroup(x,z).lamps.push([x,z]));
benchSpots.forEach(([x,z])=>sectorGroup(x,z).benches.push([x,z]));

const trunkMat=pbrMat("stucco",{rx:1,ry:3,roughness:1,env:0.15,color:0x9a7a58});
const frondMat=new THREE.MeshStandardMaterial({color:0x2f8f4e,roughness:0.9,
  side:THREE.DoubleSide,envMapIntensity:0.25});
const lampPoleMat=new THREE.MeshStandardMaterial({color:0x333a42,roughness:0.55,metalness:0.6});
const lampHeadMat=new THREE.MeshBasicMaterial({color:0x554d3a});
const benchMat=new THREE.MeshStandardMaterial({color:0x7a4a32,roughness:0.9});
const dummy=new THREE.Object3D();
/* geometrías de palmera realista: tronco curvado + copa de hojas */
function mergeGeos(list){
  let pos=[],nor=[],uv=[];
  for(const g0 of list){
    const g=g0.index?g0.toNonIndexed():g0;
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
    if(g.attributes.uv)uv.push(...g.attributes.uv.array);
    else for(let i=0;i<g.attributes.position.count;i++)uv.push(0,0);
  }
  const out=new THREE.BufferGeometry();
  out.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  out.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));
  out.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  return out;
}
/* Fusiona meshes estáticos hijos directos por material: un coche
   pasa de ~45 draw calls a ~8. Clave para la Intel UHD. */
function mergeStatic(group,keep){
  const byMat=new Map(),remove=[];
  for(const child of [...group.children]){
    if(!child.isMesh)continue;
    if(keep&&keep(child))continue;
    child.updateMatrix();
    const geo=child.geometry.clone().applyMatrix4(child.matrix);
    if(!byMat.has(child.material))byMat.set(child.material,[]);
    byMat.get(child.material).push(geo);
    remove.push(child);
  }
  for(const child of remove)group.remove(child);
  for(const [mat,geos] of byMat){
    const merged=new THREE.Mesh(mergeGeos(geos),mat);
    merged.castShadow=true;merged.receiveShadow=true;
    group.add(merged);
  }
  return group;
}
const palmTrunkGeo=(()=>{
  const curve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,0),new THREE.Vector3(0.12,2.2,0),
    new THREE.Vector3(0.42,4.4,0),new THREE.Vector3(0.95,6.3,0)]);
  return new THREE.TubeGeometry(curve,9,0.17,7,false);
})();
const palmFrondGeo=(()=>{
  const leafTexC=document.createElement("canvas");leafTexC.width=256;leafTexC.height=64;
  const g=leafTexC.getContext("2d");g.clearRect(0,0,256,64);
  g.strokeStyle="#1e6e38";g.lineWidth=7;
  g.beginPath();g.moveTo(0,32);g.lineTo(256,32);g.stroke();
  for(let i=0;i<44;i++){const x=8+i*5.6,len=29*(1-i/70);
    g.strokeStyle=i%2?"#2f9e52":"#257d40";g.lineWidth=4.6;g.lineCap="round";
    g.beginPath();g.moveTo(x,32);g.quadraticCurveTo(x+9,32-len*0.72,x+21,32-len);g.stroke();
    g.beginPath();g.moveTo(x,32);g.quadraticCurveTo(x+9,32+len*0.72,x+21,32+len);g.stroke();}
  const leafTex=new THREE.CanvasTexture(leafTexC);leafTex.colorSpace=THREE.SRGBColorSpace;
  frondMat.map=leafTex;frondMat.alphaTest=0.42;frondMat.color.setHex(0xffffff);
  const parts=[];
  for(let i=0;i<13;i++){
    const frond=new THREE.PlaneGeometry(3.6,0.95,6,1);
    const posA=frond.attributes.position;
    for(let v=0;v<posA.count;v++){
      const x=posA.getX(v);
      posA.setZ(v,-Math.pow((x+1.8)/3.6,2)*1.25); // caída de la hoja
    }
    frond.computeVertexNormals();
    frond.translate(1.8,0,0);
    const m=new THREE.Matrix4()
      .makeRotationY(i/13*Math.PI*2+(i%2)*0.24)
      .multiply(new THREE.Matrix4().makeRotationZ(0.5-(i%3)*0.16));
    frond.applyMatrix4(m);
    frond.translate(0.95,6.35,0);
    parts.push(frond);
  }
  for(let i=0;i<5;i++){ // cocos
    const coco=new THREE.SphereGeometry(0.15,6,5);
    coco.translate(0.95+rand(-0.24,0.24),6.12,rand(-0.24,0.24));
    parts.push(coco);
  }
  return mergeGeos(parts);
})();
const lampGlowPts=[];
for(const s of sectors){
  if(s.palms.length){
    const trunks=new THREE.InstancedMesh(palmTrunkGeo,trunkMat,s.palms.length);
    const fronds=new THREE.InstancedMesh(palmFrondGeo,frondMat,s.palms.length);
    const blobs=new THREE.InstancedMesh(new THREE.PlaneGeometry(4.6,4.6),blobMat,s.palms.length);
    s.palms.forEach(([x,z],i)=>{
      const sc=rand(0.85,1.35);
      dummy.position.set(x,0,z);dummy.rotation.set(0,rand(0,6.28),0);dummy.scale.setScalar(sc);
      dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);fronds.setMatrixAt(i,dummy.matrix);
      dummy.position.set(x+0.5,0.04,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.setScalar(sc);
      dummy.updateMatrix();blobs.setMatrixAt(i,dummy.matrix);
      addCollider(x,z,0.7,0.7,6);
    });
    trunks.castShadow=true;fronds.castShadow=true;
    s.group.add(trunks);s.group.add(fronds);s.group.add(blobs);
  }
  if(s.lamps.length){
    const poleParts=[];
    const pole=new THREE.CylinderGeometry(0.07,0.12,5.8,7);pole.translate(0,2.9,0);poleParts.push(pole);
    const arm=new THREE.CylinderGeometry(0.05,0.05,1.9,6);
    arm.rotateZ(Math.PI/2-0.18);arm.translate(0.9,5.85,0);poleParts.push(arm);
    const poleG=mergeGeos(poleParts);
    const headG=new THREE.BoxGeometry(0.95,0.14,0.34);headG.translate(1.75,5.98,0);
    const poles=new THREE.InstancedMesh(poleG,lampPoleMat,s.lamps.length);
    const heads=new THREE.InstancedMesh(headG,lampHeadMat,s.lamps.length);
    s.lamps.forEach(([x,z],i)=>{
      // brazo hacia la calzada más cercana
      const nearAve=nearest(x,AVENUES),nearSt=nearest(z,STREETS);
      const ry=Math.abs(x-nearAve)<Math.abs(z-nearSt)
        ?(nearAve>x?0:Math.PI):(nearSt>z?-Math.PI/2:Math.PI/2);
      dummy.position.set(x,0,z);dummy.rotation.set(0,ry,0);dummy.scale.setScalar(1);
      dummy.updateMatrix();poles.setMatrixAt(i,dummy.matrix);heads.setMatrixAt(i,dummy.matrix);
      lampGlowPts.push(x+Math.cos(ry)*1.75,5.9,z-Math.sin(ry)*1.75);
    });
    poles.castShadow=true;
    s.group.add(poles);s.group.add(heads);
  }
  if(s.benches.length){
    const parts=[];
    for(let i=0;i<3;i++){const slat=new THREE.BoxGeometry(2.1,0.07,0.16);
      slat.translate(0,0.48,-0.2+i*0.2);parts.push(slat);}
    for(let i=0;i<2;i++){const back=new THREE.BoxGeometry(2.1,0.16,0.06);
      back.translate(0,0.78+i*0.26,-0.32);parts.push(back);}
    [-0.9,0.9].forEach(x=>{const leg=new THREE.BoxGeometry(0.09,0.48,0.55);
      leg.translate(x,0.24,0);parts.push(leg);});
    const benches=new THREE.InstancedMesh(mergeGeos(parts),benchMat,s.benches.length);
    s.benches.forEach(([x,z],i)=>{
      dummy.position.set(x,0.16,z);dummy.rotation.set(0,rand(0,6.28),0);dummy.scale.setScalar(1);
      dummy.updateMatrix();benches.setMatrixAt(i,dummy.matrix);
    });
    benches.castShadow=true;
    s.group.add(benches);
  }
}
/* halos de farolas de noche (puntos aditivos, baratísimo) */
const lampGlowGeo=new THREE.BufferGeometry();
lampGlowGeo.setAttribute("position",new THREE.Float32BufferAttribute(lampGlowPts,3));
const lampGlowMat=new THREE.PointsMaterial({map:glowTexture,color:0xffc98a,size:7.5,
  sizeAttenuation:true,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
const lampGlowPtsObj=new THREE.Points(lampGlowGeo,lampGlowMat);scene.add(lampGlowPtsObj);PATATA_HIDE.push(lampGlowPtsObj);
/* atrezo urbano: setos, contenedores, hidrantes, carteles */
{
  const hedgeMat=new THREE.MeshStandardMaterial({color:0x2c6e3e,roughness:1});
  const hedgeInst=new THREE.InstancedMesh(new THREE.BoxGeometry(3.2,0.85,0.9),hedgeMat,90);
  let hi=0;
  for(let i=0;i<90;i++){
    const x=rand(-225,155),z=rand(-225,225);
    if(AVENUES.some(a=>Math.abs(x-a)<ROAD_W/2+3)||STREETS.some(s2=>Math.abs(z-s2)<ROAD_W/2+3))continue;
    dummy.position.set(x,0.43,z);dummy.rotation.set(0,rand(0,3.14),0);
    dummy.scale.set(rand(0.8,1.7),1,1);dummy.updateMatrix();
    hedgeInst.setMatrixAt(hi++,dummy.matrix);
  }
  hedgeInst.count=hi;hedgeInst.castShadow=true;scene.add(hedgeInst);PATATA_HIDE.push(hedgeInst);
  const dumpMat=pbrMat("metal",{rx:1,ry:1,roughness:0.7,metalness:0.4,color:0x3f7d5a});
  for(let i=0;i<16;i++){
    const x=rand(-215,150),z=rand(-215,215);
    if(AVENUES.some(a=>Math.abs(x-a)<ROAD_W/2+2.4)||STREETS.some(s2=>Math.abs(z-s2)<ROAD_W/2+2.4))continue;
    const dump=new THREE.Group();
    const bin=new THREE.Mesh(new THREE.BoxGeometry(2.1,1.25,1.15),dumpMat);
    bin.position.y=0.72;bin.castShadow=true;dump.add(bin);
    const lid=new THREE.Mesh(new THREE.BoxGeometry(2.14,0.1,1.2),
      new THREE.MeshStandardMaterial({color:0x2c5c40,roughness:0.8}));
    lid.position.y=1.4;lid.rotation.x=rand(-0.06,0.06);dump.add(lid);
    dump.position.set(x,0,z);dump.rotation.y=rand(0,3.14);scene.add(dump);
    addCollider(x,z,2.2,1.4,1.4);
  }
  const hydMat=new THREE.MeshStandardMaterial({color:0xd83a2e,roughness:0.5,metalness:0.3});
  for(let i=0;i<18;i++){
    const x=pick(AVENUES)+(Math.random()<.5?-1:1)*(ROAD_W/2+1.9),z=rand(-220,220);
    const hyd=new THREE.Group();
    const bod=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.2,0.72,9),hydMat);
    bod.position.y=0.36;bod.castShadow=true;hyd.add(bod);
    const cap=new THREE.Mesh(new THREE.SphereGeometry(0.18,9,7),hydMat);
    cap.position.y=0.78;hyd.add(cap);
    hyd.position.set(x,0.16,z);scene.add(hyd);
  }
  // vallas publicitarias propias
  const ads=[["MADRID FM 98.1","#2a0f3e","#ff9ecb"],["UMBRA DRIVE","#0c1c26","#19c8d8"],
             ["LA BRASA · MARISCO","#2a1408","#ffb35c"],["TURBO SUR · TALLER","#0a2a1c","#7dffb0"],
             ["VISITA PUERTO SOLANA","#123a5e","#ffe9a8"],["NEÓN · ESTA NOCHE","#1c0630","#ff409f"]];
  const adSpots=[[-32,-52,0.4],[88,-98,-0.3],[-102,44,1.2],[52,128,0],[-142,-88,0.8],[112,20,-1.1]];
  adSpots.forEach(([x,z,ry],i)=>{
    const [text,bg,fg]=ads[i%ads.length];
    const grp=new THREE.Group();grp.position.set(x,0,z);grp.rotation.y=ry;
    [-3.4,3.4].forEach(ox=>{
      const post=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.2,6.4,8),lampPoleMat);
      post.position.set(ox,3.2,0);post.castShadow=true;grp.add(post);});
    const board=new THREE.Mesh(new THREE.BoxGeometry(11,3.6,0.3),
      new THREE.MeshStandardMaterial({color:0x22262c,roughness:0.8}));
    board.position.y=8;board.castShadow=true;grp.add(board);
    const face=new THREE.Mesh(new THREE.PlaneGeometry(10.6,3.3),
      new THREE.MeshBasicMaterial({map:signTex(text,bg,fg)}));
    face.position.set(0,8,0.18);grp.add(face);neonMats.push(face.material);
    const face2=face.clone();face2.rotation.y=Math.PI;face2.position.z=-0.18;grp.add(face2);
    scene.add(grp);addCollider(x,z,2,2,6);
  });
}
/* ---------- Detalle urbano v0.3 (instanciado, barato) ----------
   Bordillos, pavimento táctil, alcantarillas, desgaste de asfalto,
   papeleras, bolardos, árboles urbanos, paradas de bus y terrazas.
   Todo instanciado o en pocos grupos; en PC PATATA desaparece. */
{
  const dm=new THREE.Object3D();
  const inst=(geo,mat,list,shadow)=>{
    if(!list.length)return null;
    const m=new THREE.InstancedMesh(geo,mat,list.length);
    list.forEach((it,i)=>{dm.position.set(it[0],it[1],it[2]);
      dm.rotation.set(it[3]||0,it[4]||0,it[5]||0);
      dm.scale.set(it[6]||1,it[7]||1,it[8]||1);dm.updateMatrix();
      m.setMatrixAt(i,dm.matrix);});
    if(shadow)m.castShadow=true;
    m.receiveShadow=true;scene.add(m);PATATA_HIDE.push(m);return m;
  };
  // bordillos a lo largo de las aceras (segmentos entre cruces)
  const curbs=[];
  AVENUES.forEach(x=>[-1,1].forEach(sd=>{
    let z=-238;
    for(const cz of STREETS){
      const g0=cz-ROAD_W/2-2.6;
      if(g0-z>6)curbs.push([x+sd*(ROAD_W/2+0.18),0.09,(z+g0)/2,0,0,0,0.36,0.18,g0-z]);
      z=Math.max(z,cz+ROAD_W/2+2.6);
    }
    if(238-z>6)curbs.push([x+sd*(ROAD_W/2+0.18),0.09,(z+238)/2,0,0,0,0.36,0.18,238-z]);
  }));
  STREETS.forEach(z=>[-1,1].forEach(sd=>{
    let x=-238;
    for(const cx of AVENUES){
      const g0=cx-ROAD_W/2-2.6;
      if(g0-x>6&&x<160)curbs.push([(x+Math.min(g0,162))/2,0.09,z+sd*(ROAD_W/2+0.18),
        0,0,0,Math.min(g0,162)-x,0.18,0.36]);
      x=Math.max(x,cx+ROAD_W/2+2.6);
    }
    if(x<160)curbs.push([(x+162)/2,0.09,z+sd*(ROAD_W/2+0.18),0,0,0,162-x,0.18,0.36]);
  }));
  inst(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshStandardMaterial({color:0xb9b2a4,roughness:0.95}),curbs);
  // pavimento táctil amarillo en las esquinas de los pasos de cebra
  const tactile=[];
  AVENUES.forEach(x=>STREETS.forEach(z=>{
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sz])=>
      tactile.push([x+sx*(ROAD_W/2+1.15),0.175,z+sz*(ROAD_W/2+1.15),0,0,0,1.5,0.03,1.5]));
  }));
  inst(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshStandardMaterial({color:0xd8a928,roughness:0.9}),tactile);
  // alcantarillas y desgaste/parches del asfalto
  const manholes=[],wear=[];
  AVENUES.forEach(x=>{for(let z=-228;z<232;z+=37)
    manholes.push([x+rand(-4,4),0.04,z+rand(-6,6),-Math.PI/2,0,0,1,1,1]);});
  STREETS.forEach(z=>{for(let x=-228;x<155;x+=41)
    manholes.push([x+rand(-6,6),0.041,z+rand(-4,4),-Math.PI/2,0,0,1,1,1]);});
  for(let i=0;i<130;i++){
    const onAve=Math.random()<0.5;
    wear.push([onAve?pick(AVENUES)+rand(-5,5):rand(-228,152),0.032,
      onAve?rand(-232,232):pick(STREETS)+rand(-5,5),
      -Math.PI/2,0,rand(0,3.14),rand(0.8,2.2),rand(0.6,1.6),1]);
  }
  inst(new THREE.CircleGeometry(0.55,14),
    new THREE.MeshStandardMaterial({color:0x2c3036,roughness:0.6,metalness:0.55}),manholes);
  inst(new THREE.CircleGeometry(1,20),
    new THREE.MeshBasicMaterial({color:0x14161a,transparent:true,opacity:0.16,depthWrite:false}),wear);
  // papeleras y bolardos en las aceras
  const bins=[],bollards=[];
  AVENUES.forEach(x=>{for(let z=-220;z<228;z+=44){
    if(STREETS.some(s=>Math.abs(z-s)<12))continue;
    bins.push([x+(Math.random()<.5?-1:1)*(ROAD_W/2+1.9),0.16,z+rand(-5,5),0,rand(0,3),0,1,1,1]);
  }});
  AVENUES.forEach(x=>STREETS.forEach(z=>{
    [[-1,-1],[1,1]].forEach(([sx,sz])=>
      bollards.push([x+sx*(ROAD_W/2+1.1),0.16,z+sz*(ROAD_W/2+2.2),0,0,0,1,1,1]));
  }));
  const binBody=new THREE.CylinderGeometry(0.34,0.3,0.85,10);binBody.translate(0,0.43,0);
  const binRim=new THREE.CylinderGeometry(0.38,0.38,0.09,10);binRim.translate(0,0.89,0);
  inst(mergeGeos([binBody,binRim]),
    new THREE.MeshStandardMaterial({color:0x2e6e4e,roughness:0.55,metalness:0.45}),bins,true);
  const bolBody=new THREE.CylinderGeometry(0.11,0.13,0.78,8);bolBody.translate(0,0.39,0);
  const bolBand=new THREE.CylinderGeometry(0.125,0.125,0.14,8);bolBand.translate(0,0.62,0);
  inst(mergeGeos([bolBody]),lampPoleMat,bollards,true);
  inst(mergeGeos([bolBand]),
    new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:0.6}),bollards);
  // árboles urbanos (tronco + copa) en las avenidas
  const treeSpots=[];
  AVENUES.forEach(x=>{for(let z=-224;z<230;z+=29){
    if(STREETS.some(s=>Math.abs(z-s)<13))continue;
    treeSpots.push([x+(z%58<29?-1:1)*(ROAD_W/2+2.35),0.16,z+rand(-4,4),
      0,rand(0,6.28),0,rand(0.85,1.25),rand(0.9,1.3),rand(0.85,1.25)]);
  }});
  STREETS.forEach(z=>{for(let x=-224;x<150;x+=33){
    if(AVENUES.some(a=>Math.abs(x-a)<13))continue;
    if(Math.random()<0.55)treeSpots.push([x+rand(-4,4),0.16,
      z+(x%66<33?-1:1)*(ROAD_W/2+2.35),0,rand(0,6.28),0,
      rand(0.85,1.2),rand(0.9,1.25),rand(0.85,1.2)]);
  }});
  const uTrunk=new THREE.CylinderGeometry(0.14,0.22,2.6,7);uTrunk.translate(0,1.3,0);
  const uCanopy=new THREE.IcosahedronGeometry(1.55,1);
  uCanopy.scale(1,0.88,1);uCanopy.translate(0,3.6,0);
  const uCanopy2=new THREE.IcosahedronGeometry(1.05,1);
  uCanopy2.translate(0.85,3.05,0.4);
  inst(uTrunk,new THREE.MeshStandardMaterial({color:0x6b4a32,roughness:1}),treeSpots,true);
  const canopyInst=inst(mergeGeos([uCanopy,uCanopy2]),
    new THREE.MeshStandardMaterial({color:0x3f7d3a,roughness:0.95,flatShading:true}),
    treeSpots,true);
  if(canopyInst)treeSpots.forEach((_,i)=>
    canopyInst.setColorAt(i,new THREE.Color().setHSL(0.3+((i*29)%10)*0.008,0.45,0.3+((i*41)%10)*0.02)));
  // paradas de bus con cristal, banco y cartel
  const busGlass=new THREE.MeshStandardMaterial({color:0x9fd0e8,roughness:0.1,
    metalness:0.4,envMapIntensity:1.4,transparent:true,opacity:0.45,envMap:window.__envTex});
  [[31.5,-88,0],[31.5,32,0],[-49.5,-28,Math.PI],[91.5,-148,0],[-109.5,68,Math.PI],[11.5,128,0]]
  .forEach(([x,z,ry])=>{
    const g=new THREE.Group();g.position.set(x,0.16,z);g.rotation.y=ry;
    const back=new THREE.Mesh(new THREE.BoxGeometry(4.6,2.3,0.08),busGlass);
    back.position.set(0,1.35,-0.85);g.add(back);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(5,0.12,2),
      new THREE.MeshStandardMaterial({color:0x2e343b,roughness:0.6,metalness:0.5}));
    roof.position.set(0,2.62,0);roof.castShadow=true;g.add(roof);
    [-2.2,2.2].forEach(ox=>{
      const post=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.6,7),lampPoleMat);
      post.position.set(ox,1.3,-0.85);g.add(post);});
    const bench=new THREE.Mesh(new THREE.BoxGeometry(3.8,0.1,0.5),benchMat);
    bench.position.set(0,0.62,-0.45);g.add(bench);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,3.1,7),lampPoleMat);
    pole.position.set(3.1,1.55,0.4);g.add(pole);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.15,0.85),
      new THREE.MeshBasicMaterial({map:signTex("BUS","#0a3a5e","#ffffff"),side:THREE.DoubleSide}));
    sign.position.set(3.1,2.95,0.4);g.add(sign);
    mergeStatic(g,c=>c.material===busGlass||c.material&&c.material.map&&c.material.isMeshBasicMaterial);
    scene.add(g);PATATA_HIDE.push(g);
  });
  // terrazas de café junto a La Brasa y el Neón
  const terrace=(cx,cz)=>{
    const g=new THREE.Group();
    for(let i=0;i<5;i++){
      const x=cx+(i-2)*3.4,z=cz+((i%2)*2.2);
      const top=new THREE.Mesh(new THREE.CylinderGeometry(0.75,0.75,0.07,12),
        new THREE.MeshStandardMaterial({color:0xf6efe2,roughness:0.7}));
      top.position.set(x,0.78,z);top.castShadow=true;g.add(top);
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.78,6),lampPoleMat);
      leg.position.set(x,0.39,z);g.add(leg);
      const um=new THREE.Mesh(new THREE.ConeGeometry(1.7,0.55,9),
        new THREE.MeshStandardMaterial({color:i%2?0xe2574c:0xf2e8d8,roughness:0.9}));
      um.position.set(x,2.35,z);um.castShadow=true;g.add(um);
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,2.3,6),lampPoleMat);
      pole.position.set(x,1.15,z);g.add(pole);
    }
    mergeStatic(g);
    scene.add(g);PATATA_HIDE.push(g);
  };
  terrace(PLACES.restaurante.x-2,PLACES.restaurante.z+14.5);
  terrace(PLACES.discoteca.x,PLACES.discoteca.z+14);
}
await bootPhase(50,"Costa, campo y montañas");
/* ---------- Costa y campo v0.3 ----------
   Arena mojada brillante + franjas de espuma animadas en Valencia,
   Málaga y Palma; parcelas de cultivo con surcos, caminos de tierra,
   balas de paja y postes de cerca en el campo entre ciudades. */
window.__foamStrips=[];
{
  const wetSandMat=new THREE.MeshStandardMaterial({color:0xc9ae84,roughness:0.28,
    metalness:0.05,envMapIntensity:1.15,envMap:window.__envTex});
  const foamStripMat=()=>new THREE.MeshBasicMaterial({color:0xffffff,
    transparent:true,opacity:0.4,depthWrite:false});
  const coast=(x,z,len,ry)=>{
    const wet=new THREE.Mesh(new THREE.PlaneGeometry(5.5,len),wetSandMat);
    wet.rotation.order="YXZ";wet.rotation.y=ry;wet.rotation.x=-Math.PI/2;
    wet.position.set(x,0.028,z);wet.receiveShadow=true;scene.add(wet);
    PATATA_HIDE.push(wet);
    for(let i=0;i<3;i++){
      const f=new THREE.Mesh(new THREE.PlaneGeometry(1.6+i*0.9,len*(0.92-i*0.07)),
        foamStripMat());
      f.rotation.order="YXZ";f.rotation.y=ry;f.rotation.x=-Math.PI/2;
      const off=4.6+i*2.6;
      f.position.set(x+Math.cos(ry)*off,0.045+i*0.006,z-Math.sin(ry)*off);
      f.renderOrder=2;scene.add(f);PATATA_HIDE.push(f);
      window.__foamStrips.push({mesh:f,baseX:f.position.x,baseZ:f.position.z,
        ry,phase:i*1.35});
    }
  };
  coast(894,40,430,0);            // Valencia
  coast(-280,786,360,Math.PI/2);  // Málaga
  coast(1104,230,220,0);          // Palma
  // parcelas con surcos
  const cropTex=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle="#8a9a5b";g.fillRect(0,0,w,h);
    for(let x=0;x<w;x+=16){
      g.fillStyle="rgba(60,80,40,.55)";g.fillRect(x,0,7,h);
      g.fillStyle="rgba(220,230,170,.35)";g.fillRect(x+8,0,3,h);
    }
    for(let i=0;i<500;i++){g.fillStyle=`rgba(40,60,30,${Math.random()*0.25})`;
      g.fillRect(Math.random()*w,Math.random()*h,3,3);}
  },true);
  cropTex.repeat.set(6,6);
  const parcelMat=new THREE.MeshStandardMaterial({map:cropTex,roughness:1});
  const parcels=[],dirtPaths=[],bales=[],fencePosts=[];
  const nearHighway=(x,z,d)=>{
    for(const [a,b] of HIGHWAYS){const A=ROAD_NODES[a],B=ROAD_NODES[b];
      const vx=B.x-A.x,vz=B.z-A.z,L2=vx*vx+vz*vz;
      const t=clamp(((x-A.x)*vx+(z-A.z)*vz)/L2,0,1);
      if(dist2d(x,z,A.x+vx*t,A.z+vz*t)<d)return true;}
    return false;
  };
  let guard=0;
  while(parcels.length<110&&guard++<6000){
    const x=rand(-980,980),z=rand(-760,800);
    if(!inSpain(x,z))continue;
    if(dist2d(x,z,0,0)<330)continue;
    if(CITIES.some(c=>dist2d(x,z,c.x,c.z)<c.r+36))continue;
    if(TOWNS.some(t=>dist2d(x,z,t.x,t.z)<70))continue;
    if(nearHighway(x,z,34))continue;
    const w=rand(55,125),d=rand(45,105),ry=(Math.random()<0.7?0:rand(-0.5,0.5));
    parcels.push([x,0.016,z,-Math.PI/2,0,ry,w,d,1]);
    if(Math.random()<0.5)dirtPaths.push([x+w/2+3,0.02,z,-Math.PI/2,0,ry+Math.PI/2,3.2,d,1]);
    if(Math.random()<0.65)for(let k=0;k<3;k++)
      bales.push([x+rand(-w/3,w/3),0.75,z+rand(-d/3,d/3),Math.PI/2,0,rand(0,3.14),1,1,1]);
    if(Math.random()<0.6)for(let fx=-w/2;fx<w/2;fx+=7)
      fencePosts.push([x+fx,0,z-d/2,0,0,0,1,1,1]);
  }
  const dm2=new THREE.Object3D();
  const inst2=(geo,mat,list,shadow)=>{
    if(!list.length)return null;
    const m=new THREE.InstancedMesh(geo,mat,list.length);
    list.forEach((it,i)=>{dm2.position.set(it[0],it[1],it[2]);
      dm2.rotation.set(it[3]||0,it[4]||0,it[5]||0);
      dm2.scale.set(it[6]||1,it[7]||1,it[8]||1);dm2.updateMatrix();
      m.setMatrixAt(i,dm2.matrix);});
    if(shadow)m.castShadow=true;
    m.receiveShadow=true;scene.add(m);PATATA_HIDE.push(m);return m;
  };
  const parcelInst=inst2(new THREE.PlaneGeometry(1,1),parcelMat,parcels);
  if(parcelInst)parcels.forEach((_,i)=>parcelInst.setColorAt(i,
    new THREE.Color().setHSL(0.16+((i*37)%10)*0.016,0.42,0.42+((i*53)%10)*0.03)));
  inst2(new THREE.PlaneGeometry(1,1),
    new THREE.MeshStandardMaterial({color:0x9a7a52,roughness:1}),dirtPaths);
  inst2(new THREE.CylinderGeometry(0.75,0.75,1.15,11),
    new THREE.MeshStandardMaterial({color:0xd8b25a,roughness:1}),bales,true);
  const postGeo=new THREE.BoxGeometry(0.14,1.05,0.14);postGeo.translate(0,0.52,0);
  inst2(postGeo,new THREE.MeshStandardMaterial({color:0x7a5a3a,roughness:1}),fencePosts);
}
function updateSectors(cx,cz){
  const d=q().detail;
  for(const s of sectors) s.group.visible=dist2d(cx,cz,s.x,s.z)<d+80;
}

/* Huellas de edificios sobre el mapa (minimapa y mapa completo) */
{
  const g=madCanvas.getContext("2d");
  for(const b of buildingData){
    g.fillStyle="rgba(52,46,58,.88)";
    g.fillRect(mdx(b.x-b.w/2),mdx(b.z-b.d/2),b.w*mdScale,b.d*mdScale);
  }
  groundTex.needsUpdate=true;
}
/* Sombrillas de playa */
{
  const cols=[0xff5d73,0x19c8d8,0xffd23f,0xff409f];
  for(let i=0;i<16;i++){
    const bx2=Math.random()<0.5?892:-280+rand(-90,90),x=bx2+rand(-8,8),z=(bx2>0?rand(-60,180):792+rand(-16,16));
    const um=new THREE.Mesh(new THREE.ConeGeometry(2.1,0.8,8),
      new THREE.MeshStandardMaterial({color:pick(cols)}));
    um.position.set(x,2.3,z); um.castShadow=true; scene.add(um);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,2.3,5),lampPoleMat);
    pole.position.set(x,1.15,z); scene.add(pole);
  }
}
/* Cajas escalonadas para subir a un tejado bajo (misión 4) */
const ROOF_SPOT={x:-70,z:-30};
{
  // edificio bajo propio con escalera de cajas detrás
  const roofB=addBuilding(ROOF_SPOT.x,ROOF_SPOT.z,16,14,5.4,0xf2c9bb);
  const roofMesh=new THREE.Mesh(new THREE.BoxGeometry(16,5.4,14),facadeMat("estuco",0));
  roofMesh.position.set(ROOF_SPOT.x,2.7,ROOF_SPOT.z);roofMesh.castShadow=true;
  scene.add(roofMesh);roofB.mesh=roofMesh;roofB.type="vivienda";
  const crateM=new THREE.MeshStandardMaterial({color:0xa9743f});
  const crateM2=new THREE.MeshStandardMaterial({color:0x8a5a30});
  for(let i=0;i<6;i++){
    const top=0.9*(i+1), z=ROOF_SPOT.z+11-i*1.55;
    const c=new THREE.Mesh(new THREE.BoxGeometry(2.2,top,1.7),i%2?crateM:crateM2);
    c.position.set(ROOF_SPOT.x,top/2,z); c.castShadow=true; scene.add(c);
    surfaces.push({x1:ROOF_SPOT.x-1.1,x2:ROOF_SPOT.x+1.1,z1:z-0.85,z2:z+0.85,y:top});
    addCollider(ROOF_SPOT.x,z,2.2,1.7,top);
  }
}
/* ============================================================
   RESTO DE ESPAÑA: ciudades, pueblos, autovías, relieve
   ============================================================ */
const cityGroups=[];
function citySign(x,z,name,ry){
  const grp=new THREE.Group();grp.position.set(x,0,z);grp.rotation.y=ry||0;
  [-4.6,4.6].forEach(ox=>{
    const post=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.18,6.2,8),lampPoleMat);
    post.position.set(ox,3.1,0);post.castShadow=true;grp.add(post);});
  const board=new THREE.Mesh(new THREE.BoxGeometry(11.5,2.5,0.28),
    new THREE.MeshStandardMaterial({color:0x14532d,roughness:0.6}));
  board.position.y=6.4;board.castShadow=true;grp.add(board);
  const face=new THREE.Mesh(new THREE.PlaneGeometry(11.1,2.2),
    new THREE.MeshBasicMaterial({map:signTex(name,"#14532d","#ffffff")}));
  face.position.set(0,6.4,0.17);grp.add(face);
  const face2=face.clone();face2.rotation.y=Math.PI;face2.position.z=-0.17;grp.add(face2);
  scene.add(grp);return grp;
}
function buildCityCluster(city){
  const grp=new THREE.Group();scene.add(grp);
  const R=city.r,size=city.size;
  // retícula local de calles
  const offs=[-0.62,-0.31,0,0.31,0.62].map(f=>f*R);
  { // suelo urbano propio: sin esto, fuera de Madrid todo era tierra marrón
    const baseM=pbrMat("sidewalk",{rx:26,ry:26,roughness:0.96,env:0.22,
      color:city.name==="SEVILLA"||city.name==="MÁLAGA"?0xcbb59a:0xb4b0a4});
    const base=new THREE.Mesh(new THREE.CircleGeometry(R*0.88,40),baseM);
    base.rotation.x=-Math.PI/2;base.position.set(city.x,0.008,city.z);
    base.receiveShadow=true;grp.add(base);
    const plazaM=pbrMat("concrete",{rx:8,ry:8,roughness:0.9,env:0.3,color:0xd8c8ae});
    const plaza=new THREE.Mesh(new THREE.CircleGeometry(26*size+10,28),plazaM);
    plaza.rotation.x=-Math.PI/2;plaza.position.set(city.x,0.014,city.z);
    plaza.receiveShadow=true;grp.add(plaza);
  }
  const roadM=pbrMat("asphalt",{rx:2,ry:26,roughness:0.94,env:0.4});
  roadM.color.setRGB(1.7,1.7,1.75);
  const roadMH=pbrMat("asphalt",{rx:26,ry:2,roughness:0.94,env:0.4});
  roadMH.color.setRGB(1.7,1.7,1.75);
  const walkM=pbrMat("sidewalk",{rx:2,ry:30,roughness:0.95,env:0.25,color:0xa99a86});
  const walkMH=pbrMat("sidewalk",{rx:30,ry:2,roughness:0.95,env:0.25,color:0xa99a86});
  offs.forEach(o=>{
    const sv=new THREE.Mesh(new THREE.PlaneGeometry(17.5,R*1.5),walkM);
    sv.rotation.x=-Math.PI/2;sv.position.set(city.x+o,0.012,city.z);sv.receiveShadow=true;grp.add(sv);
    const sh=new THREE.Mesh(new THREE.PlaneGeometry(R*1.5,17.5),walkMH);
    sh.rotation.x=-Math.PI/2;sh.position.set(city.x,0.013,city.z+o);sh.receiveShadow=true;grp.add(sh);
    const v=new THREE.Mesh(new THREE.PlaneGeometry(13,R*1.5),roadM);
    v.rotation.x=-Math.PI/2;v.position.set(city.x+o,0.02,city.z);v.receiveShadow=true;grp.add(v);
    const h=new THREE.Mesh(new THREE.PlaneGeometry(R*1.5,13),roadMH);
    h.rotation.x=-Math.PI/2;h.position.set(city.x,0.021,city.z+o);h.receiveShadow=true;grp.add(h);
  });
  { // guiones centrales y pasos de cebra locales instanciados
    const marks=[];
    offs.forEach(o=>{
      for(let d=-R*0.72;d<R*0.72;d+=11){
        if(offs.some(o2=>Math.abs(d-o2)<10))continue;
        marks.push([city.x+o,city.z+d,0]);marks.push([city.x+d,city.z+o,1]);
      }
    });
    const markInst=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.32,3.6),
      new THREE.MeshStandardMaterial({color:0xf2c94c,roughness:0.75,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),marks.length);
    marks.forEach(([x,z,horiz],i)=>{
      dummy.position.set(x,0.04,z);dummy.rotation.set(-Math.PI/2,0,horiz?Math.PI/2:0);
      dummy.scale.setScalar(1);dummy.updateMatrix();markInst.setMatrixAt(i,dummy.matrix);
    });
    grp.add(markInst);
  }
  // edificios instanciados por estilo
  const list=[];
  let seed=city.x*31+city.z*17+999;
  const srnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const n=Math.round(95*size);
  for(let i=0;i<n;i++){
    const a=srnd()*Math.PI*2,rr=Math.sqrt(srnd())*R*0.78;
    const x=city.x+Math.cos(a)*rr,z=city.z+Math.sin(a)*rr*0.82;
    if(offs.some(o=>Math.abs(x-(city.x+o))<11||Math.abs(z-(city.z+o))<11))continue;
    if(list.some(b=>Math.abs(b.x-x)<17&&Math.abs(b.z-z)<17))continue;
    const central=1-rr/(R*0.85);
    const h=(6+srnd()*16+central*central*46*size);
    const style=city.name==="BARCELONA"?(srnd()<0.4?"cristal":"estuco"):
      city.name==="SEVILLA"?(srnd()<0.6?"estuco":"ladrillo"):
      srnd()<0.35?"ladrillo":srnd()<0.6?"estuco":"hormigon";
    const bb={x,z,w:11+srnd()*10,d:11+srnd()*10,h,style,zone:"residencial",color:0xf2e4d8};
    list.push(bb);
    bb.collider=addCollider(x,z,bb.w,bb.d,h);
    registerBuilding(bb);
  }
  const geo=new THREE.BoxGeometry(1,1,1);geo.translate(0,0.5,0);
  const groups={};
  list.forEach(b=>{const bucket=b.h<11?0:b.h<24?1:b.h<45?2:3;
    const variant=Math.abs(Math.round(b.x+b.z))%2;
    (groups[b.style+"|"+bucket+"|"+variant]=groups[b.style+"|"+bucket+"|"+variant]||[]).push(b);});
  const m4=new THREE.Matrix4(),col=new THREE.Color();
  for(const key in groups){
    const [style,bucket,variant]=key.split("|"),l=groups[key];
    const inst=new THREE.InstancedMesh(geo,facadeMat(style,+bucket,+variant),l.length);
    l.forEach((b,i)=>{b.inst=inst;b.instIndex=i;
      m4.makeScale(b.w,b.h,b.d);m4.setPosition(b.x,0,b.z);
      inst.setMatrixAt(i,m4);
      inst.setColorAt(i,col.setHSL(0.05+srnd()*0.09,0.28+srnd()*0.25,0.78+srnd()*0.2));});
    inst.castShadow=true;inst.receiveShadow=true;grp.add(inst);
    inst.userData.origMat=inst.material;
    (window.__buildingInsts=window.__buildingInsts||[]).push(inst);
  }
  const roofInst=new THREE.InstancedMesh(geo,
    pbrMat("roof",{rx:3,ry:3,roughness:0.95,env:0.25}),Math.max(1,list.length));
  list.forEach((b,i)=>{m4.makeScale(b.w+0.4,0.55,b.d+0.4);m4.setPosition(b.x,b.h,b.z);
    roofInst.setMatrixAt(i,m4);});
  roofInst.count=list.length;grp.add(roofInst);
  // palmeras y farolas locales
  const palmN=["BILBAO","A CORUÑA"].includes(city.name)?Math.round(8*size):Math.round(46*size);
  const trunks=new THREE.InstancedMesh(palmTrunkGeo,trunkMat,palmN);
  const fronds=new THREE.InstancedMesh(palmFrondGeo,frondMat,palmN);
  for(let i=0;i<palmN;i++){
    const o=offs[i%offs.length],along=rand(-R*0.7,R*0.7);
    const x=city.x+o+9,z=city.z+along;
    dummy.position.set(x,0,z);dummy.rotation.set(0,rand(0,6.28),0);
    dummy.scale.setScalar(rand(0.85,1.3));dummy.updateMatrix();
    trunks.setMatrixAt(i,dummy.matrix);fronds.setMatrixAt(i,dummy.matrix);
  }
  trunks.castShadow=true;fronds.castShadow=true;grp.add(trunks);grp.add(fronds);
  citySign(city.x-R*0.85,city.z+R*0.55,city.name,0.5);
  cityGroups.push({city,group:grp});
  return grp;
}
CITIES.filter(c=>c.name!=="MADRID").forEach(buildCityCluster);
/* pueblos: puñado de casas y cartel */
for(const t of TOWNS){
  const grp=new THREE.Group();scene.add(grp);
  for(let i=0;i<16;i++){
    const x=t.x+rand(-52,52),z=t.z+rand(-42,42);
    if(Math.abs(x-t.x)<10&&Math.abs(z-t.z)<10)continue;
    const h=rand(5,11),w=rand(9,15),d=rand(9,14);
    const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
      facadeMat(Math.random()<0.5?"estuco":"ladrillo",0));
    b.position.set(x,h/2,z);b.castShadow=true;grp.add(b);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(w+0.5,0.5,d+0.5),
      pbrMat("roof",{rx:3,ry:3,roughness:0.95,env:0.25}));
    roof.position.set(x,h+0.25,z);grp.add(roof);
    {const bb={x,z,w,d,h,style:"estuco",zone:"residencial",color:0xf2e4d8,mesh:b};
     bb.collider=addCollider(x,z,w,d,h);registerBuilding(bb);}
  }
  citySign(t.x-58,t.z+38,t.name.toUpperCase(),0.4);
  cityGroups.push({city:{name:t.name,x:t.x,z:t.z,r:90},group:grp});
}
/* hitos originales por ciudad */
{
  // Barcelona: torres cónicas tipo Sagrada (original, sin copiar)
  const sagrada=new THREE.Group();sagrada.position.set(812,0,-585);
  for(let i=0;i<6;i++){
    const tw=new THREE.Mesh(new THREE.CylinderGeometry(1.6,3.4,44+((i*13)%22),9),
      pbrMat("stucco",{rx:2,ry:6,roughness:0.95,color:0xd8c4a0}));
    tw.position.set((i%3-1)*8,(44+((i*13)%22))/2,Math.floor(i/3)*9-4);
    tw.castShadow=true;sagrada.add(tw);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(1.9,6,9),
      new THREE.MeshStandardMaterial({color:0x7a4a32,roughness:0.85}));
    tip.position.set(tw.position.x,44+((i*13)%22)+3,tw.position.z);sagrada.add(tip);
  }
  scene.add(sagrada);
  {const b={x:812,z:-585,w:26,d:20,h:50,style:"estuco",type:"iglesia",mesh:sagrada,keepExterior:true,zone:"centro"};
   b.collider=addCollider(812,-585,26,20,50);registerBuilding(b);}
  // Sevilla: torre campanario
  const giralda=new THREE.Group();giralda.position.set(-575,0,545);
  const gt=new THREE.Mesh(new THREE.BoxGeometry(11,52,11),
    pbrMat("brick",{rx:2,ry:7,roughness:0.95,color:0xe0c8a8}));
  gt.position.y=26;gt.castShadow=true;giralda.add(gt);
  const gtop=new THREE.Mesh(new THREE.ConeGeometry(6.5,13,4),
    pbrMat("roof",{rx:3,ry:3,roughness:0.95}));
  gtop.position.y=58.5;gtop.rotation.y=Math.PI/4;giralda.add(gtop);
  scene.add(giralda);
  {const b={x:-575,z:545,w:13,d:13,h:52,style:"ladrillo",type:"iglesia",mesh:giralda,keepExterior:true,zone:"centro"};
   b.collider=addCollider(-575,545,13,13,52);registerBuilding(b);}
  // Bilbao: museo metálico ondulado (original)
  const museo=new THREE.Mesh(new THREE.SphereGeometry(17,20,14),
    pbrMat("metal",{rx:4,ry:2,roughness:0.32,metalness:0.85,env:1.2,color:0xd8dde2}));
  museo.scale.set(1.5,0.62,1);museo.position.set(238,7,-668);
  museo.castShadow=true;scene.add(museo);
  {const b={x:238,z:-668,w:44,d:30,h:16,style:"metal",type:"museo",mesh:museo,keepExterior:true,zone:"centro"};
   b.collider=addCollider(238,-668,44,30,16);registerBuilding(b);}
  // A Coruña: faro
  const faro=new THREE.Group();faro.position.set(-985,0,-700);
  const ft=new THREE.Mesh(new THREE.CylinderGeometry(3.2,4.6,34,12),
    new THREE.MeshStandardMaterial({color:0xf2ead8,roughness:0.9}));
  ft.position.y=17;ft.castShadow=true;faro.add(ft);
  const flamp=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.4,3.4,10),
    new THREE.MeshBasicMaterial({color:0xffe9a8}));
  flamp.position.y=36;faro.add(flamp);
  addGlow(0,36,0,26,0xffe9a8,0.35,faro);
  scene.add(faro);
  {const b={x:-985,z:-700,w:9,d:9,h:34,style:"estuco",type:"oficina",mesh:faro,keepExterior:true,zone:"residencial"};
   b.collider=addCollider(-985,-700,9,9,34);registerBuilding(b);}
  // Madrid: torres de la Castellana
  [[-190,-150,86],[-168,-128,72],[-212,-118,64]].forEach(([x,z,h])=>{
    const tw=new THREE.Mesh(new THREE.BoxGeometry(24,h,24),facadeMat("cristal",3));
    tw.position.set(x,h/2,z);tw.castShadow=true;scene.add(tw);
    const b={x,z,w:24,d:24,h,style:"cristal",type:"oficina",mesh:tw,zone:"centro",color:0xdfe8f2};
    b.collider=addCollider(x,z,24,24,h);registerBuilding(b);
  });
}
/* autovías 3D entre ciudades */
{
  const hwMat=pbrMat("asphalt",{rx:2,ry:60,roughness:0.94,env:0.4,roughMap:true});
  hwMat.color.setRGB(1.7,1.7,1.75);wetMats.push(hwMat);
  const dashList=[],postList=[];
  const railMat=new THREE.MeshStandardMaterial({color:0xb8c0c6,roughness:0.42,metalness:0.72,envMapIntensity:0.8});
  const edgeMat=new THREE.MeshStandardMaterial({color:0xe8ecee,roughness:0.8});
  const nodeTrim=name=>{
    const c=CITIES.find(c=>c.name===name);
    return c?c.r*0.58:48;
  };
  for(const [a,b] of HIGHWAYS){
    const A0=ROAD_NODES[a],B0=ROAD_NODES[b];
    const fullLen=dist2d(A0.x,A0.z,B0.x,B0.z);
    const ux=(B0.x-A0.x)/fullLen,uz=(B0.z-A0.z)/fullLen;
    const A={x:A0.x+ux*nodeTrim(a),z:A0.z+uz*nodeTrim(a)};
    const B={x:B0.x-ux*nodeTrim(b),z:B0.z-uz*nodeTrim(b)};
    const len=dist2d(A.x,A.z,B.x,B.z);
    const ang=Math.atan2(B.x-A.x,B.z-A.z);
    const seg=new THREE.Mesh(new THREE.PlaneGeometry(16,len),hwMat);
    seg.rotation.order="YXZ";seg.rotation.y=ang;seg.rotation.x=-Math.PI/2;
    seg.position.set((A.x+B.x)/2,0.025,(A.z+B.z)/2);
    seg.receiveShadow=true;scene.add(seg);
    // arcenes
    [-8.4,8.4].forEach(off=>{
      const edge=new THREE.Mesh(new THREE.PlaneGeometry(0.42,len),edgeMat);
      edge.rotation.order="YXZ";edge.rotation.y=ang;edge.rotation.x=-Math.PI/2;
      edge.position.set((A.x+B.x)/2+Math.cos(ang)*off,0.045,(A.z+B.z)/2-Math.sin(ang)*off);
      scene.add(edge);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.42,len),railMat);
      rail.rotation.y=ang;
      rail.position.set((A.x+B.x)/2+Math.cos(ang)*(off+(off>0?1.15:-1.15)),0.72,
        (A.z+B.z)/2-Math.sin(ang)*(off+(off>0?1.15:-1.15)));
      rail.castShadow=true;scene.add(rail);
    });
    for(let d=14;d<len-10;d+=16){
      const t=d/len;
      dashList.push([A.x+(B.x-A.x)*t,A.z+(B.z-A.z)*t,ang]);
    }
    for(let d=10;d<len-6;d+=24){
      const t=d/len,x=A.x+(B.x-A.x)*t,z=A.z+(B.z-A.z)*t;
      postList.push([x+Math.cos(ang)*9.55,z-Math.sin(ang)*9.55,ang]);
      postList.push([x-Math.cos(ang)*9.55,z+Math.sin(ang)*9.55,ang]);
    }
    // carteles de salida
    const mid={x:(A.x+B.x)/2,z:(A.z+B.z)/2};
    if(len>260)citySign(mid.x+14,mid.z,b,ang+Math.PI/2);
  }
  const postInst=new THREE.InstancedMesh(new THREE.BoxGeometry(0.16,0.78,0.16),railMat,postList.length);
  postList.forEach(([x,z,ang],i)=>{
    dummy.position.set(x,0.39,z);dummy.rotation.set(0,ang,0);
    dummy.scale.setScalar(1);dummy.updateMatrix();postInst.setMatrixAt(i,dummy.matrix);
  });
  scene.add(postInst);
  const dashInst=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3,5),
    new THREE.MeshStandardMaterial({color:0xf2f2f2,roughness:0.7}),dashList.length);
  dashList.forEach(([x,z,ang],i)=>{
    dummy.position.set(x,0.055,z);dummy.rotation.order="YXZ";
    dummy.rotation.set(-Math.PI/2,ang,0);
    dummy.scale.setScalar(1);dummy.updateMatrix();dashInst.setMatrixAt(i,dummy.matrix);
  });
  scene.add(dashInst);
}
/* relieve: cordilleras y olivares */
window.__natureCull=[];
{
  const rockMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true});
  const snowMat=new THREE.MeshStandardMaterial({color:0xf4f6f8,roughness:0.85,flatShading:true});
  const ranges=[
    {pts:[[360,-745],[560,-705],[820,-650]],h:64,snow:true},     // Pirineos
    {pts:[[-800,-705],[-420,-720],[40,-750]],h:44,snow:false},   // Cantábrica
    {pts:[[-520,-360],[-160,-330],[260,-360]],h:27,snow:false},  // Sistema Central
    {pts:[[-400,565],[-140,645],[160,705]],h:52,snow:true},      // Sierra Nevada/Béticas
    {pts:[[625,-410],[700,-70],[655,290]],h:34,snow:false}       // Ibérica
  ];
  const rockGeo=new THREE.ConeGeometry(1,1,11,3);
  {const pa=rockGeo.attributes.position;
   for(let i=0;i<pa.count;i++){const y=pa.getY(i);
     if(y>-0.49&&y<0.49){pa.setX(i,pa.getX(i)*(1+Math.sin(i*12.9898)*0.16));
       pa.setZ(i,pa.getZ(i)*(1+Math.cos(i*7.233)*0.16));}}
   rockGeo.computeVertexNormals();
   const cols=[],cLow=new THREE.Color(0x5d7350),cMid=new THREE.Color(0x7a7268),
     cHigh=new THREE.Color(0x9aa0a4),cSnow=new THREE.Color(0xf4f6f8),cc=new THREE.Color();
   for(let i=0;i<pa.count;i++){
     const t=pa.getY(i)+0.5;
     if(t<0.42)cc.copy(cLow).lerp(cMid,t/0.42);
     else if(t<0.78)cc.copy(cMid).lerp(cHigh,(t-0.42)/0.36);
     else cc.copy(cHigh).lerp(cSnow,(t-0.78)/0.22);
     cols.push(cc.r,cc.g,cc.b);
   }
   rockGeo.setAttribute("color",new THREE.Float32BufferAttribute(cols,3));}
  const snowGeo=new THREE.ConeGeometry(0.42,0.4,11);
  for(const r of ranges){
    const cones=[];
    for(let i=0;i<r.pts.length-1;i++){
      const [x0,z0]=r.pts[i],[x1,z1]=r.pts[i+1];
      const len=dist2d(x0,z0,x1,z1),n=Math.floor(len/42);
      for(let k=0;k<=n;k++){
        const t=k/Math.max(1,n);
        const cx2=x0+(x1-x0)*t+rand(-26,26),cz2=z0+(z1-z0)*t+rand(-26,26);
        if(CITIES.some(c=>dist2d(cx2,cz2,c.x,c.z)<c.r+70))continue;
        if(TOWNS.some(c=>dist2d(cx2,cz2,c.x,c.z)<150))continue;
        cones.push({x:cx2,z:cz2,
          h:r.h*rand(0.55,1.15),snow:r.snow&&Math.random()<0.6});
      }
    }
    const rockInst=new THREE.InstancedMesh(rockGeo,rockMat,cones.length);
    const snowInst=new THREE.InstancedMesh(snowGeo,snowMat,cones.length);
    let si=0;
    cones.forEach((c,i)=>{
      dummy.position.set(c.x,c.h/2-4,c.z);dummy.rotation.set(0,rand(0,3.14),0);
      dummy.scale.set(c.h*1.35,c.h*0.68,c.h*1.0);dummy.updateMatrix();
      rockInst.setMatrixAt(i,dummy.matrix);
      if(c.snow){
        dummy.position.y=c.h*0.66-4;dummy.updateMatrix();
        snowInst.setMatrixAt(si++,dummy.matrix);
      }
    });
    snowInst.count=si;rockInst.castShadow=true;
    scene.add(rockInst);scene.add(snowInst);PATATA_HIDE.push(snowInst);
    const cx=r.pts.reduce((a,pt)=>a+pt[0],0)/r.pts.length;
    const cz=r.pts.reduce((a,pt)=>a+pt[1],0)/r.pts.length;
    window.__natureCull.push({obj:rockInst,x:cx,z:cz,r:520},
      {obj:snowInst,x:cx,z:cz,r:520});
  }
  // olivares de Andalucía
  const oliveInst=new THREE.InstancedMesh(new THREE.SphereGeometry(1.7,8,7),
    new THREE.MeshStandardMaterial({color:0x4a6e3e,roughness:1}),420);
  let oi=0;
  for(let row=0;row<28&&oi<420;row++)for(let k=0;k<15&&oi<420;k++){
    const x=-780+row*46+rand(-6,6),z=430+k*26+rand(-5,5);
    if(!inSpain(x,z))continue;
    if(CITIES.some(c=>dist2d(x,z,c.x,c.z)<c.r+30))continue;
    dummy.position.set(x,1.7,z);dummy.rotation.set(0,rand(0,3),0);
    dummy.scale.set(1,0.82,1);dummy.updateMatrix();
    oliveInst.setMatrixAt(oi++,dummy.matrix);
  }
  oliveInst.count=oi;oliveInst.castShadow=true;scene.add(oliveInst);
  PATATA_HIDE.push(oliveInst);
  window.__natureCull.push({obj:oliveInst,x:-160,z:590,r:620});
  // árboles de campo repartidos por España (evitan ciudades y autovías aprox.)
  const treeTop=new THREE.SphereGeometry(1.65,8,6);treeTop.scale(1,0.82,1);treeTop.translate(0,3.1,0);
  const treeTrunk=new THREE.CylinderGeometry(0.16,0.24,2.4,6);treeTrunk.translate(0,1.2,0);
  const treeMat=new THREE.MeshStandardMaterial({color:0x496f3d,roughness:1});
  const trunkMat2=new THREE.MeshStandardMaterial({color:0x6b4a32,roughness:1});
  const quadrants=[[],[],[],[]];
  let ti=0,guard=0;
  while(ti<760&&guard++<9000){
    const x=rand(-1020,1020),z=rand(-790,830);
    if(!inSpain(x,z))continue;
    if(CITIES.some(c=>dist2d(x,z,c.x,c.z)<c.r+24))continue;
    if(TOWNS.some(t=>dist2d(x,z,t.x,t.z)<62))continue;
    let nearRoad=false;
    for(const [a,b] of HIGHWAYS){const A=ROAD_NODES[a],B=ROAD_NODES[b];
      const vx=B.x-A.x,vz=B.z-A.z,L2=vx*vx+vz*vz;
      const t=clamp(((x-A.x)*vx+(z-A.z)*vz)/L2,0,1);
      if(dist2d(x,z,A.x+vx*t,A.z+vz*t)<17){nearRoad=true;break;}}
    if(nearRoad)continue;
    dummy.position.set(x,0,z);dummy.rotation.set(0,rand(0,6.28),0);
    dummy.scale.setScalar(rand(0.75,1.55));dummy.updateMatrix();
    quadrants[(x>=0?1:0)+(z>=0?2:0)].push(dummy.matrix.clone());ti++;
  }
  quadrants.forEach((mats,qi)=>{
    if(!mats.length)return;
    const treeInst=new THREE.InstancedMesh(mergeGeos([treeTop]),treeMat,mats.length);
    const trunkInst=new THREE.InstancedMesh(treeTrunk,trunkMat2,mats.length);
    mats.forEach((m,i)=>{treeInst.setMatrixAt(i,m);trunkInst.setMatrixAt(i,m);
      treeInst.setColorAt(i,new THREE.Color().setHSL(0.29+((i*37)%10)*0.008,0.42,0.3+((i*53)%10)*0.018));});
    treeInst.castShadow=true;scene.add(treeInst);scene.add(trunkInst);
    PATATA_HIDE.push(treeInst,trunkInst);
    const cx=qi%2?510:-510,cz=qi>=2?415:-395;
    window.__natureCull.push({obj:treeInst,x:cx,z:cz,r:760},
      {obj:trunkInst,x:cx,z:cz,r:760});
  });
}
/* culling de ciudades lejanas (siluetas en el mapa, detalle al acercarse) */
function updateCityCulling(cx,cz){
  const d=q().draw+40;
  for(const cg of cityGroups)
    cg.group.visible=dist2d(cx,cz,cg.city.x,cg.city.z)<d+cg.city.r;
}

/* Marcador de objetivo: haz de luz + anillo */
const beacon=new THREE.Group();
const beaconMat=new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:0.17,
  blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const beaconCyl=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.62,42,14,1,true),beaconMat);
beaconCyl.position.y=21; beacon.add(beaconCyl);
const beaconRing=new THREE.Mesh(new THREE.TorusGeometry(1.85,0.12,8,28),
  new THREE.MeshBasicMaterial({color:0xffd23f}));
beaconRing.rotation.x=Math.PI/2; beaconRing.position.y=0.25; beacon.add(beaconRing);
beacon.visible=false; scene.add(beacon);

/* Lluvia: puntos alrededor de la cámara */
const RAIN_N=900, rainPos=new Float32Array(RAIN_N*3);
for(let i=0;i<RAIN_N;i++){rainPos[i*3]=rand(-45,45);rainPos[i*3+1]=rand(0,38);rainPos[i*3+2]=rand(-45,45);}
const rainGeo=new THREE.BufferGeometry();
rainGeo.setAttribute("position",new THREE.BufferAttribute(rainPos,3));
const rain=new THREE.Points(rainGeo,new THREE.PointsMaterial({color:0xbfe0ff,size:0.24,transparent:true,opacity:0.85,depthWrite:false}));
rain.visible=false; scene.add(rain);
/* Charcos brillantes cuando llueve */
const puddleMat=new THREE.MeshStandardMaterial({color:0x8fb8cc,roughness:0.05,metalness:0.55,envMapIntensity:1.8,transparent:true,opacity:0,envMap:window.__envTex});
{
  const puddles=new THREE.InstancedMesh(new THREE.CircleGeometry(1,14),puddleMat,40);
  const pd=new THREE.Object3D();
  for(let i=0;i<40;i++){
    const onAve=Math.random()<0.5;
    const x=onAve?pick(AVENUES)+rand(-4,4):rand(-210,150);
    const z=onAve?rand(-220,220):pick(STREETS)+rand(-4,4);
    pd.position.set(x,0.03,z);pd.rotation.set(-Math.PI/2,0,rand(0,3.14));
    const r=rand(1.6,3.6);pd.scale.set(r,r*rand(0.55,0.9),1);pd.updateMatrix();
    puddles.setMatrixAt(i,pd.matrix);
  }
  puddles.visible=false;window.__puddles=puddles;scene.add(puddles);
}

/* Interior del restaurante (bajo el mapa, se entra por la puerta) */
const INTERIOR={x:0,z:0,y:-60,w:26,d:18};
{
  const g=new THREE.Group(); const {x,z,y,w,d}=INTERIOR;
  const floor=new THREE.Mesh(new THREE.BoxGeometry(w,0.3,d),
    new THREE.MeshStandardMaterial({color:0x8a5a3a}));
  floor.position.set(x,y-0.15,z); g.add(floor);
  const wallM=new THREE.MeshStandardMaterial({color:0xf2ddc0});
  const mkWall=(wx,wz,ww,wd)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(ww,5,wd),wallM);
    m.position.set(wx,y+2.5,wz);g.add(m);};
  mkWall(x,z-d/2,w,0.4); mkWall(x,z+d/2,w,0.4); mkWall(x-w/2,z,0.4,d); mkWall(x+w/2,z,0.4,d);
  const ceil=new THREE.Mesh(new THREE.BoxGeometry(w,0.3,d),
    new THREE.MeshStandardMaterial({color:0xe8d8bc}));
  ceil.position.set(x,y+5,z); g.add(ceil);
  const counter=new THREE.Mesh(new THREE.BoxGeometry(12,1.25,1.4),
    new THREE.MeshStandardMaterial({color:0x6e4530}));
  counter.position.set(x-3,y+0.62,z-d/2+2.4); g.add(counter);
  const shelf=new THREE.Mesh(new THREE.BoxGeometry(12,2.6,0.5),
    new THREE.MeshStandardMaterial({color:0x54331f}));
  shelf.position.set(x-3,y+2,z-d/2+0.8); g.add(shelf);
  const bottleCols=[0x2e9e5b,0xe2574c,0xf2a541,0x19c8d8];
  for(let i=0;i<22;i++){
    const b=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.11,0.55,6),
      new THREE.MeshStandardMaterial({color:pick(bottleCols)}));
    b.position.set(x-8.4+i*0.5,y+2.5,z-d/2+0.8); g.add(b);
  }
  for(let i=0;i<6;i++){
    const tx=x-8+(i%3)*8, tz=z-1+Math.floor(i/3)*6;
    const top=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,0.12,12),
      new THREE.MeshStandardMaterial({color:0xf6efe2}));
    top.position.set(tx,y+0.95,tz); g.add(top);
    const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,0.95,6),lampPoleMat);
    leg.position.set(tx,y+0.47,tz); g.add(leg);
    for(let s2=0;s2<3;s2++){
      const a=s2/3*Math.PI*2+i;
      const chair=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.95,0.55),
        new THREE.MeshStandardMaterial({color:0xb8542e}));
      chair.position.set(tx+Math.cos(a)*1.7,y+0.47,tz+Math.sin(a)*1.7); g.add(chair);
    }
  }
  const signM=new THREE.MeshBasicMaterial({map:signTex("LA BRASA · COCINA DE MAR","#2a0f1e","#ffb35c")});
  const sp=new THREE.Mesh(new THREE.PlaneGeometry(11,2.4),signM);
  sp.position.set(x-3,y+3.9,z-d/2+0.45); g.add(sp);
  const lola=makePerson({skin:0xe8b48c,shirt:0xf4f6f8,pants:0x24304a,hair:0x222222,longHair:true}); // Nora, camarera
  lola.group.position.set(x-3,y,z-d/2+1.7); lola.group.rotation.y=0; g.add(lola.group);
  window.__lola=lola;
  const light=new THREE.PointLight(0xffd9a0,60,42,1.6);
  light.position.set(x,y+4.4,z); g.add(light);
  g.visible=false;window.__interiorGroup=g;
  scene.add(g);
}


/* ============================================================
   INTERIORES FÍSICOS (v0.5): todos los edificios se pueden
   entrar caminando por una puerta articulada, sin botones ni
   pantallas de carga. Solo el edificio cercano tiene interior
   activo (streaming ligero); el resto muestra su puerta.
   Planta baja/lobby por tipo: vivienda, tienda, bar,
   restaurante, oficina, taller, comisaría, hospital,
   discoteca, almacén, hangar, museo e iglesia.
   ============================================================ */
const interiorGroup=new THREE.Group();scene.add(interiorGroup);
const _unitBox=new THREE.BoxGeometry(1,1,1);
const _intMats={};
function intMat(color,rough,emissive){
  const key=color+"|"+(rough||0.9)+"|"+(emissive||0);
  if(!_intMats[key])_intMats[key]=new THREE.MeshStandardMaterial({color,
    roughness:rough===undefined?0.9:rough,envMapIntensity:0.35,
    emissive:emissive||0x000000,emissiveIntensity:emissive?0.85:0});
  return _intMats[key];
}
function intBox(parent,x,y,z,w,h,d,mat,ry){
  const m=new THREE.Mesh(_unitBox,mat);
  m.position.set(x,y,z);m.scale.set(w,h,d);
  if(ry)m.rotation.y=ry;
  m.castShadow=false;m.receiveShadow=true;
  parent.add(m);return m;
}
/* Puertas visibles en TODOS los edificios (instanciadas) */
let doorInst=null,doorFrameInst=null;
{
  const n=enterableBuildings.length;
  doorInst=new THREE.InstancedMesh(new THREE.BoxGeometry(1.7,2.6,0.1),
    new THREE.MeshStandardMaterial({color:0x4a2c1c,roughness:0.75,envMapIntensity:0.4}),n);
  doorFrameInst=new THREE.InstancedMesh(new THREE.BoxGeometry(2.05,2.95,0.14),
    new THREE.MeshStandardMaterial({color:0x241a12,roughness:0.85}),n);
  const m4=new THREE.Matrix4();
  enterableBuildings.forEach((b,i)=>{
    b.doorIndex=i;
    m4.identity();m4.setPosition(b.doorX,1.47,b.doorZ+0.03);
    doorFrameInst.setMatrixAt(i,m4);
    m4.identity();m4.setPosition(b.doorX,1.3,b.doorZ+0.1);
    doorInst.setMatrixAt(i,m4);
  });
  scene.add(doorFrameInst);scene.add(doorInst);
}
function setInstVisible(inst,index,visible,restore){
  if(!inst||index===undefined)return;
  const m4=new THREE.Matrix4();
  if(visible&&restore){m4.makeScale(restore.w,restore.h,restore.d);
    m4.setPosition(restore.x,restore.y||0,restore.z);}
  else{m4.makeScale(0.0001,0.0001,0.0001);m4.setPosition(0,-50,0);}
  inst.setMatrixAt(index,m4);inst.instanceMatrix.needsUpdate=true;
}
function setBuildingExterior(b,visible){
  if(b.inst)setInstVisible(b.inst,b.instIndex,visible,{x:b.x,z:b.z,w:b.w,h:b.h,d:b.d});
  if(b.shopInst)setInstVisible(b.shopInst,b.shopIndex,visible,
    {x:b.x,z:b.z,w:b.w+0.34,h:3.1,d:b.d+0.34});
  if(b.plinthInst)setInstVisible(b.plinthInst,b.plinthIndex,visible,
    {x:b.x,z:b.z,w:b.w+0.5,h:1.15,d:b.d+0.5});
  if(b.mesh)b.mesh.visible=visible; // también hitos: si no, la malla tapa la puerta
  if(b.shopGlass)b.shopGlass.visible=visible;
  // puerta instanciada: se oculta cuando el shell pone la suya articulada
  setInstVisible(doorInst,b.doorIndex,visible,{x:b.doorX,z:b.doorZ+0.1,w:1,h:1,d:1,y:1.3});
  setInstVisible(doorFrameInst,b.doorIndex,visible,{x:b.doorX,z:b.doorZ+0.03,w:1,h:1,d:1,y:1.47});
}
const INTERIOR_STYLE={
  vivienda:{wall:0xf2e3ce,floor:0x9a6a44,accent:0x2a7fd8,npc:"ciudadano",label:"VIVIENDA"},
  tienda:{wall:0xeef2f4,floor:0xb8c0c6,accent:0xff409f,npc:"comerciante",label:"TIENDA"},
  bar:{wall:0x4a2c3a,floor:0x6e4530,accent:0xffb35c,npc:"comerciante",label:"BAR"},
  restaurante:{wall:0xf2ddc0,floor:0x8a5a3a,accent:0xe2574c,npc:"comerciante",label:"LA BRASA"},
  oficina:{wall:0xdfe8f2,floor:0x7a8894,accent:0x19c8d8,npc:"ciudadano",label:"OFICINA"},
  taller:{wall:0xb8c0c6,floor:0x5a6068,accent:0xffd23f,npc:"comerciante",label:"TALLER"},
  comisaria:{wall:0xd8e4f2,floor:0x6a7a8a,accent:0x1a3a8f,npc:"comerciante",label:"COMISARÍA"},
  hospital:{wall:0xf4fbf6,floor:0xcfe4da,accent:0x2e9e5b,npc:"comerciante",label:"HOSPITAL"},
  discoteca:{wall:0x2a1440,floor:0x1c1030,accent:0xff409f,npc:"banda",label:"NEÓN"},
  almacen:{wall:0xc7bfae,floor:0x8a8478,accent:0xf2a541,npc:"ciudadano",label:"ALMACÉN"},
  hangar:{wall:0xb9c8d2,floor:0x7a8894,accent:0x19c8d8,npc:"ciudadano",label:"HANGAR"},
  museo:{wall:0xf6efe2,floor:0xd8cbb2,accent:0x9b59d0,npc:"comerciante",label:"MUSEO"},
  iglesia:{wall:0xf2ead8,floor:0xa89880,accent:0xd8b25a,npc:"ciudadano",label:"IGLESIA"}
};
let interiorNPCMesh=null;
function buildInterior(b){
  while(interiorGroup.children.length)interiorGroup.remove(interiorGroup.children[0]);
  const st=INTERIOR_STYLE[b.type]||INTERIOR_STYLE.vivienda;
  const patata=S.settings.patata;
  const hw=b.w/2,hd=b.d/2,H=Math.max(b.h,3.6),ceilY=Math.min(3.6,H-0.25);
  const furniture=[];
  const addF=(x,z,w,d)=>furniture.push({x1:b.x+x-w/2,x2:b.x+x+w/2,z1:b.z+z-d/2,z2:b.z+z+d/2});
  const bucket=b.h<11?0:b.h<24?1:b.h<45?2:3;
  const facade=facadeMat(b.style||"estuco",bucket);
  const wallM=intMat(st.wall,0.95);
  const floorM=patata?intMat(st.floor,0.8):
    pbrMat(b.type==="tienda"||b.type==="hospital"?"sidewalk":"concrete",
      {rx:Math.max(2,b.w/4),ry:Math.max(2,b.d/4),roughness:0.72,env:0.4,color:st.floor});
  const accentM=intMat(st.accent,0.7),darkM=intMat(0x2c2620,0.9),
        whiteM=intMat(0xf6efe2,0.85),woodM=intMat(0x7a4a32,0.9);
  // paredes exteriores con hueco de puerta real en la fachada sur
  const t=0.32,doorW=b.doorW,doorH=2.6;
  intBox(interiorGroup,b.x,H/2,b.z-hd+t/2,b.w,H,t,facade);              // norte
  intBox(interiorGroup,b.x-hw+t/2,H/2,b.z,t,H,b.d,facade);              // oeste
  intBox(interiorGroup,b.x+hw-t/2,H/2,b.z,t,H,b.d,facade);              // este
  const sideW=(b.w-doorW)/2;
  intBox(interiorGroup,b.x-hw+sideW/2,H/2,b.z+hd-t/2,sideW,H,t,facade); // sur izq
  intBox(interiorGroup,b.x+hw-sideW/2,H/2,b.z+hd-t/2,sideW,H,t,facade); // sur der
  intBox(interiorGroup,b.doorX,doorH+(H-doorH)/2,b.z+hd-t/2,doorW,H-doorH,t,facade); // dintel
  // revestimiento interior planta baja
  const lt=0.09;
  intBox(interiorGroup,b.x,ceilY/2,b.z-hd+t+lt/2,b.w-0.5,ceilY,lt,wallM);
  intBox(interiorGroup,b.x-hw+t+lt/2,ceilY/2,b.z,lt,ceilY,b.d-0.5,wallM);
  intBox(interiorGroup,b.x+hw-t-lt/2,ceilY/2,b.z,lt,ceilY,b.d-0.5,wallM);
  intBox(interiorGroup,b.x-hw+sideW/2,ceilY/2,b.z+hd-t-lt/2,sideW,ceilY,lt,wallM);
  intBox(interiorGroup,b.x+hw-sideW/2,ceilY/2,b.z+hd-t-lt/2,sideW,ceilY,lt,wallM);
  // suelo, techo de planta baja y luz
  intBox(interiorGroup,b.x,0.03,b.z,b.w-0.4,0.06,b.d-0.4,floorM);
  intBox(interiorGroup,b.x,ceilY+0.12,b.z,b.w-0.4,0.24,b.d-0.4,whiteM);
  const lampCount=patata?1:3;
  for(let i=0;i<lampCount;i++){
    const lx=b.x+(i-(lampCount-1)/2)*Math.min(5,b.w/3);
    intBox(interiorGroup,lx,ceilY-0.03,b.z,1.35,0.07,0.5,darkM);
    intBox(interiorGroup,lx,ceilY-0.09,b.z,1.22,0.06,0.4,intMat(0xfff2d8,0.4,0xffdf9a));
  }
  const light=new THREE.PointLight(0xffe2b8,patata?0:55,Math.max(b.w,b.d)*1.5,1.7);
  light.position.set(b.x,ceilY-0.5,b.z);interiorGroup.add(light);
  // ventanas interiores emisivas en paredes laterales
  if(!patata)for(const sd of[-1,1])for(let i=0;i<3;i++){
    intBox(interiorGroup,b.x+sd*(hw-t-lt-0.03),2.05,b.z-hd+2.6+i*Math.max(2.4,(b.d-5)/2),
      0.06,1.5,1.5,intMat(0x9fc4d4,0.18,0x3a5a6a));
    intBox(interiorGroup,b.x+sd*(hw-t-lt-0.06),2.05,b.z-hd+2.6+i*Math.max(2.4,(b.d-5)/2),0.05,1.62,0.09,darkM);
  }
  // puerta articulada + marco + cartel de tipo
  const frameM=intMat(0x241a12,0.85);
  intBox(interiorGroup,b.doorX-doorW/2-0.09,doorH/2,b.doorZ+0.02,0.18,doorH+0.18,0.3,frameM);
  intBox(interiorGroup,b.doorX+doorW/2+0.09,doorH/2,b.doorZ+0.02,0.18,doorH+0.18,0.3,frameM);
  intBox(interiorGroup,b.doorX,doorH+0.09,b.doorZ+0.02,doorW+0.36,0.18,0.3,frameM);
  const doorPivot=new THREE.Group();
  doorPivot.position.set(b.doorX-doorW/2,0,b.doorZ-0.05);
  const panel=intBox(doorPivot,doorW/2,doorH/2,0,doorW,doorH,0.09,intMat(0x5a3620,0.72));
  intBox(doorPivot,doorW/2,1.78,0.06,doorW*0.62,0.85,0.04,intMat(0x9fc8d8,0.2,0x2a4a5a));
  const handle=new THREE.Mesh(new THREE.SphereGeometry(0.07,9,8),
    intMat(0xd8b25a,0.35));
  handle.position.set(doorW-0.22,1.08,0.12);doorPivot.add(handle);
  interiorGroup.add(doorPivot);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(5.4,b.w*0.7),0.85),
    new THREE.MeshBasicMaterial({map:signTex(b.sign||st.label,"#160b24","#ffd9ec")}));
  sign.position.set(b.doorX,doorH+0.72,b.doorZ+0.24);interiorGroup.add(sign);
  // mobiliario por tipo (pasillo central de la puerta libre)
  const bx=off=>b.x+off,bz=off=>b.z+off;
  const chair=(x,z,ry,mat)=>{
    const g=new THREE.Group();g.position.set(bx(x),0,bz(z));g.rotation.y=ry||0;
    intBox(g,0,0.47,0,0.52,0.09,0.5,mat||woodM);
    intBox(g,0,0.82,-0.24,0.52,0.72,0.08,mat||woodM);
    intBox(g,0,0.86,-0.19,0.42,0.5,0.05,accentM);
    for(const [lx,lz] of [[-0.21,-0.2],[0.21,-0.2],[-0.21,0.2],[0.21,0.2]])
      intBox(g,lx,0.23,lz,0.06,0.46,0.06,darkM);
    interiorGroup.add(g);addF(x,z,0.6,0.6);};
  const table=(x,z,w,d,mat)=>{
    intBox(interiorGroup,bx(x),0.76,bz(z),w,0.09,d,mat||woodM);
    intBox(interiorGroup,bx(x),0.68,bz(z),w*0.92,0.07,d*0.92,darkM);
    for(const [lx,lz] of [[-1,-1],[1,-1],[-1,1],[1,1]])
      intBox(interiorGroup,bx(x)+lx*(w/2-0.12),0.36,bz(z)+lz*(d/2-0.12),0.09,0.72,0.09,darkM);
    addF(x,z,w,d);};
  const shelf=(x,z,w,ry)=>{
    const g=new THREE.Group();g.position.set(bx(x),0,bz(z));g.rotation.y=ry||0;
    intBox(g,-w/2+0.05,1.15,0,0.1,2.3,0.46,woodM);
    intBox(g,w/2-0.05,1.15,0,0.1,2.3,0.46,woodM);
    intBox(g,0,2.32,0,w,0.09,0.48,woodM);
    intBox(g,0,1.15,-0.2,w,2.3,0.05,darkM);
    for(let sh=0;sh<4;sh++){
      const y=0.28+sh*0.56;intBox(g,0,y,0,w-0.08,0.06,0.44,woodM);
      const n=patata?4:9;
      for(let i=0;i<n;i++){
        const bw=0.09+((i*29+sh*7)%5)*0.025,bh=0.3+((i*17+sh)%4)*0.06;
        intBox(g,-w/2+0.35+i*(w-0.7)/Math.max(n-1,1),y+bh/2+0.03,0.02,bw,bh,0.26,
          intMat(pick([0xb8543f,0x3f6ea8,0xd8b25a,0x4a7a5a,0x8a5a7a,0xe8e0d0]),0.85));
      }
    }
    interiorGroup.add(g);addF(x,z,w,0.7);};
  const sofa=(x,z,ry)=>{
    const g=new THREE.Group();g.position.set(bx(x),0,bz(z));g.rotation.y=ry||0;
    intBox(g,0,0.32,0,2.7,0.5,1.05,darkM);
    intBox(g,-0.66,0.62,0.06,1.22,0.22,0.92,accentM);
    intBox(g,0.66,0.62,0.06,1.22,0.22,0.92,accentM);
    intBox(g,-0.66,0.95,-0.4,1.22,0.62,0.24,accentM);
    intBox(g,0.66,0.95,-0.4,1.22,0.62,0.24,accentM);
    intBox(g,-1.42,0.62,0,0.28,0.85,1.05,accentM);
    intBox(g,1.42,0.62,0,0.28,0.85,1.05,accentM);
    intBox(g,-0.9,0.78,0.18,0.42,0.42,0.14,intMat(0xf2ddc0,0.95));
    interiorGroup.add(g);addF(x,z,3.0,1.15);};
  const counter=(x,z,w)=>{
    intBox(interiorGroup,bx(x),0.55,bz(z),w,1.1,1.05,woodM);
    intBox(interiorGroup,bx(x),1.14,bz(z),w+0.3,0.09,1.3,intMat(0x3a2c22,0.45));
    for(let i=0;i<Math.max(2,Math.floor(w/1.4));i++)
      intBox(interiorGroup,bx(x)-w/2+0.7+i*1.4,0.55,bz(z)+0.55,1.05,0.82,0.05,darkM);
    // botellas/vasos sobre la barra
    if(!patata)for(let i=0;i<Math.min(10,Math.floor(w));i++)
      intBox(interiorGroup,bx(x)-w/2+0.5+i*(w-1)/9,1.36,bz(z)-0.32,0.11,0.36,0.11,
        intMat(pick([0x2e7a4a,0x8a2a3a,0xd8a03a,0x3a6a8a]),0.25));
    addF(x,z,w,1.25);};
  const plant=(x,z)=>{
    const pot=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.24,0.5,10),intMat(0xa85a3a,0.9));
    pot.position.set(bx(x),0.25,bz(z));interiorGroup.add(pot);
    intBox(interiorGroup,bx(x),0.85,bz(z),0.09,0.8,0.09,intMat(0x4a3626,0.95));
    for(let i=0;i<(patata?2:5);i++){
      const leaf=new THREE.Mesh(new THREE.SphereGeometry(0.42,8,7),intMat(0x2e7a3a,0.95));
      leaf.position.set(bx(x)+Math.sin(i*2.4)*0.34,1.35+ (i%3)*0.28,bz(z)+Math.cos(i*2.4)*0.34);
      leaf.scale.y=1.25;interiorGroup.add(leaf);}
    addF(x,z,0.7,0.7);};
  const painting=(x,z,ry,w)=>{
    const g=new THREE.Group();g.position.set(bx(x),1.95,bz(z));g.rotation.y=ry||0;
    intBox(g,0,0,0,w||1.5,1.05,0.07,intMat(0x8a6a2a,0.5));
    intBox(g,0,0,0.045,(w||1.5)-0.18,0.87,0.03,
      intMat(pick([0x3a6a9a,0xc86a4a,0x5a8a6a,0x7a5a9a]),0.85));
    interiorGroup.add(g);};
  const rug=(x,z,w,d,col)=>{intBox(interiorGroup,bx(x),0.075,bz(z),w,0.03,d,intMat(col||0x8a3a4a,0.98));
    intBox(interiorGroup,bx(x),0.085,bz(z),w*0.86,0.03,d*0.86,intMat(0xe8d8c0,0.98));};
  const pendant=(x,z)=>{
    intBox(interiorGroup,bx(x),ceilY-0.35,bz(z),0.04,0.7,0.04,darkM);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(0.42,0.4,12,1,true),intMat(0x2c2620,0.6));
    shade.position.set(bx(x),ceilY-0.82,bz(z));interiorGroup.add(shade);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(0.13,10,8),
      intMat(0xfff2d8,0.3,0xffdf9a));
    bulb.position.set(bx(x),ceilY-0.98,bz(z));interiorGroup.add(bulb);};
  const backZ=-hd+2.1,leftX=-hw+2.2,rightX=hw-2.2;
  if(b.type==="vivienda"){
    sofa(-hw*0.42,-hd*0.25);table(-hw*0.42,0.6,1.7,0.9);
    intBox(interiorGroup,bx(rightX),0.42,bz(-hd*0.3),2.1,0.62,3.1,whiteM);addF(rightX,-hd*0.3,2.1,3.1);
    intBox(interiorGroup,bx(rightX),0.82,bz(-hd*0.3-0.8),1.7,0.22,0.8,intMat(0xff9ecb,0.95));
    shelf(leftX,backZ+0.4,3.4);table(hw*0.38,hd*0.42,2.2,1.2);
    intBox(interiorGroup,bx(-hw*0.42),1.55,bz(-hd+0.75),2.5,1.45,0.1,intMat(0x101418,0.3,0x1a3a4a));
  }else if(b.type==="tienda"||b.type==="museo"){
    counter(0,backZ,Math.min(7,b.w*0.55));
    shelf(leftX,-0.5,Math.min(5,b.d*0.42));shelf(rightX,-0.5,Math.min(5,b.d*0.42));
    table(-hw*0.4,hd*0.38,2.6,1.3,whiteM);table(hw*0.4,hd*0.38,2.6,1.3,whiteM);
  }else if(b.type==="bar"||b.type==="restaurante"){
    counter(-hw*0.25,backZ,Math.min(8,b.w*0.6));shelf(-hw*0.25,backZ-1.15,Math.min(8,b.w*0.6));
    for(const [tx,tz] of [[-hw*0.45,0.2],[hw*0.45,0.2],[-hw*0.45,hd*0.5],[hw*0.45,hd*0.5]]){
      table(tx,tz,1.55,1.55,whiteM);
      chair(tx-1.25,tz,Math.PI/2);chair(tx+1.25,tz,-Math.PI/2);
      chair(tx,tz+1.25,Math.PI);
      if(!patata){const cup=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.07,0.12,9),whiteM);
        cup.position.set(bx(tx)+0.3,0.87,bz(tz)+0.2);interiorGroup.add(cup);}
    }
  }else if(b.type==="oficina"){
    for(const [tx,tz] of [[-hw*0.45,-hd*0.3],[hw*0.45,-hd*0.3],[-hw*0.45,hd*0.35],[hw*0.45,hd*0.35]]){
      table(tx,tz,2.7,1.35,whiteM);
      intBox(interiorGroup,bx(tx),1.12,bz(tz-0.25),0.95,0.62,0.08,intMat(0x101418,0.3,0x2a6a8a));
      chair(tx,tz+1.15,Math.PI,darkM);
    }
    shelf(leftX,backZ+0.4,3.6);
  }else if(b.type==="taller"||b.type==="hangar"||b.type==="almacen"){
    table(leftX,-hd*0.25,3.2,1.2,darkM);shelf(rightX,-hd*0.25,Math.min(5,b.d*0.4));
    for(let i=0;i<(patata?3:7);i++){
      const cx=(i%2?hw*0.48:-hw*0.48),cz=-hd*0.45+Math.floor(i/2)*2.3;
      intBox(interiorGroup,bx(cx),0.62,bz(cz),1.5,1.24,1.5,intMat(i%2?0xa9743f:0x8a5a30,0.95));
      addF(cx,cz,1.5,1.5);
    }
    if(b.type==="taller"){
      intBox(interiorGroup,bx(-2.1),1.5,bz(hd*0.32),0.35,3.0,0.35,accentM);
      intBox(interiorGroup,bx(2.1),1.5,bz(hd*0.32),0.35,3.0,0.35,accentM);
      addF(-2.1,hd*0.32,0.5,0.5);addF(2.1,hd*0.32,0.5,0.5);
    }
  }else if(b.type==="comisaria"){
    counter(0,backZ,Math.min(8,b.w*0.6));
    for(const sd of[-1,1]){
      table(sd*hw*0.48,-hd*0.05,2.7,1.35,whiteM);
      // celda con barrotes al fondo lateral
      const cx=sd*(hw-2.0);
      for(let i=0;i<7;i++)
        intBox(interiorGroup,bx(cx-1.35+i*0.45),1.35,bz(-hd+1.15),0.07,2.7,0.07,darkM);
      addF(cx,-hd+1.15,3.1,0.4);
    }
  }else if(b.type==="hospital"){
    counter(0,backZ,Math.min(8,b.w*0.6));
    for(const sd of[-1,1])for(let i=0;i<2;i++){
      const bx2=sd*hw*0.5,bz2=-hd*0.18+i*3.4;
      intBox(interiorGroup,bx(bx2),0.55,bz(bz2),1.25,0.65,2.9,whiteM);addF(bx2,bz2,1.25,2.9);
      intBox(interiorGroup,bx(bx2),0.95,bz(bz2-1.05),1.0,0.2,0.65,accentM);
    }
  }else if(b.type==="discoteca"){
    intBox(interiorGroup,b.x,0.09,b.z-hd*0.15,Math.min(9,b.w*0.55),0.08,Math.min(8,b.d*0.5),
      intMat(0x3a1a5e,0.35,0x5e1a7a));
    counter(-hw*0.35,backZ,Math.min(7,b.w*0.5));
    table(hw*0.45,backZ,3.2,1.4,darkM);
    const disco=new THREE.Mesh(new THREE.SphereGeometry(0.55,12,10),
      intMat(0xd8e2ea,0.15,0x8a5aa8));
    disco.position.set(b.x,ceilY-0.75,b.z-hd*0.15);interiorGroup.add(disco);
    sofa(-hw*0.5,hd*0.45);sofa(hw*0.5,hd*0.45);
  }else if(b.type==="iglesia"){
    for(let r2=0;r2<4;r2++)for(const sd of[-1,1]){
      table(sd*hw*0.42,-hd*0.35+r2*2.1,Math.min(4.2,b.w*0.34),0.85,woodM);
    }
    counter(0,backZ,3.4);
  }
  // decoración y densidad: que no parezca una nave vacía
  rug(0,hd*0.08,Math.min(9,b.w*0.5),Math.min(7,b.d*0.42),st.accent);
  painting(-hw*0.45,-hd+0.62,0,Math.min(2.4,b.w*0.22));
  painting(hw*0.45,-hd+0.62,0,Math.min(2.0,b.w*0.18));
  painting(-hw+0.62,0,Math.PI/2,1.7);painting(hw-0.62,hd*0.3,-Math.PI/2,1.7);
  plant(-hw+1.1,hd-1.4);plant(hw-1.1,hd-1.4);
  if(!patata){pendant(-b.w*0.22,0);pendant(b.w*0.22,0);pendant(0,hd*0.42);}
  // rodapié y friso
  intBox(interiorGroup,b.x,0.14,b.z-hd+0.48,b.w-0.6,0.28,0.06,darkM);
  intBox(interiorGroup,b.x,ceilY-0.22,b.z-hd+0.48,b.w-0.6,0.16,0.06,woodM);
  // mesas extra si el local es grande
  if(b.w>20&&!patata&&(b.type==="bar"||b.type==="restaurante"||b.type==="tienda")){
    for(const [tx,tz] of [[-hw*0.72,hd*0.18],[hw*0.72,hd*0.18],[0,hd*0.55]]){
      table(tx,tz,1.5,1.5,whiteM);chair(tx-1.2,tz,Math.PI/2);chair(tx+1.2,tz,-Math.PI/2);}
  }
  // NPC dentro con quien hablar
  if(!interiorNPCMesh){
    interiorNPCMesh=makePerson({skin:0xc98a5e,shirt:0xf4f6f8,pants:0x24304a,
      hair:0x222222,longHair:true});
    interiorNPCMesh.baseY=0;
  }
  if(charLib.ready&&!interiorNPCMesh.mixer){
    interiorNPCMesh=swapPersonMesh(interiorNPCMesh,"ped-f3",null,1.68);
    interiorNPCMesh.baseY=0;
  }
  const npcName=b.sign==="LA BRASA"?"Nora":pick(NPC_NAMES);
  const npcPos=new THREE.Vector3(b.x+(b.type==="bar"||b.type==="restaurante"?-hw*0.25:hw*0.32),
    0,b.z+backZ+1.55);
  interiorNPCMesh.group.position.copy(npcPos);
  interiorNPCMesh.group.rotation.y=0;
  interiorNPCMesh.group.visible=true;
  interiorGroup.add(interiorNPCMesh.group);
  activeInterior={building:b,doorPivot,doorOpen:0,furniture,light,
    npc:{name:npcName,archetype:st.npc,pos:npcPos,mesh:interiorNPCMesh,ped:null},
    inside:false};
  setBuildingExterior(b,false);
}
function deactivateInterior(){
  if(!activeInterior)return;
  setBuildingExterior(activeInterior.building,true);
  if(interiorNPCMesh)interiorNPCMesh.group.visible=false;
  while(interiorGroup.children.length)interiorGroup.remove(interiorGroup.children[0]);
  activeInterior=null;
}
let _intScanT=0,_intNearest=null,_intNd=1e9;
function updateInteriors(dt){
  if(S.mode==="menu")return;
  _intScanT-=dt;
  if(_intScanT<=0){ // escanear cientos de puertas a 5 Hz, no cada frame
    _intScanT=0.2;_intNearest=null;_intNd=1e9;
    for(const b of enterableBuildings){
      const dx=b.doorX-player.pos.x,dz=b.doorZ-player.pos.z,d2=dx*dx+dz*dz;
      if(d2<_intNd){_intNd=d2;_intNearest=b;}
    }
    _intNd=Math.sqrt(_intNd);
  }
  const nearest=_intNearest,nd=_intNd;
  const insideActive=activeInterior&&playerInsideBuilding(activeInterior.building);
  if(activeInterior&&!insideActive&&(nd>24||(nearest&&nearest!==activeInterior.building&&nd<17)))
    deactivateInterior();
  if(!activeInterior&&nearest&&nd<19)buildInterior(nearest);
  if(!activeInterior)return;
  const b=activeInterior.building;
  activeInterior.inside=playerInsideBuilding(b);
  const doorD=dist2d(b.doorX,b.doorZ,player.pos.x,player.pos.z);
  const target=(doorD<3.6||(activeInterior.inside&&doorD<4.2))?1:0;
  activeInterior.doorOpen+=(target-activeInterior.doorOpen)*clamp(dt*5.5,0,1);
  activeInterior.doorPivot.rotation.y=activeInterior.doorOpen*1.88;
  // NPC interior: mira y gesticula si estás cerca
  const npc=activeInterior.npc;
  if(npc&&npc.mesh){
    const d=dist2d(npc.pos.x,npc.pos.z,player.pos.x,player.pos.z);
    if(d<6)npc.mesh.group.rotation.y=angleLerp(npc.mesh.group.rotation.y,
      Math.atan2(player.pos.x-npc.pos.x,player.pos.z-npc.pos.z),clamp(dt*5,0,1));
    npc.mesh.animState=d<4.5?"chat":"idle";
    npc.mesh.baseY=0;
    animatePerson(npc.mesh,0,dt);
  }
}

/* ============================================================
   PERSONAJES — muñecos low-poly con extremidades animadas
   ============================================================ */
function makePerson(opt){
  const g=new THREE.Group();
  const skin=new THREE.MeshStandardMaterial({color:opt.skin,roughness:0.65,envMapIntensity:0.35});
  const shirt=new THREE.MeshStandardMaterial({color:opt.shirt,roughness:0.92,envMapIntensity:0.25});
  const pants=new THREE.MeshStandardMaterial({color:opt.pants,roughness:0.95,envMapIntensity:0.2});
  const hairM=new THREE.MeshStandardMaterial({color:opt.hair,roughness:0.9});
  const scale=opt.scale||rand(0.94,1.04);
  // torso con forma (cápsula aplastada) + cintura
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.21,0.42,4,10),shirt);
  torso.scale.set(1.18,1,0.72);torso.position.y=1.22;torso.castShadow=true;g.add(torso);
  const hips=new THREE.Mesh(new THREE.CapsuleGeometry(0.19,0.16,4,10),pants);
  hips.scale.set(1.1,1,0.75);hips.position.y=0.92;g.add(hips);
  if(opt.dress){
    const skirt=new THREE.Mesh(new THREE.ConeGeometry(0.34,0.62,12,1,true),shirt);
    skirt.position.y=0.82;skirt.castShadow=true;g.add(skirt);
  }
  // cuello y cabeza esférica con pelo
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.07,0.14,8),skin);
  neck.position.y=1.56;g.add(neck);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.145,16,13),skin);
  head.scale.set(0.92,1.08,0.98);head.position.y=1.72;head.castShadow=true;g.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(0.152,16,11,0,Math.PI*2,0,Math.PI*0.58),hairM);
  hair.scale.set(0.95,1.05,1);hair.position.set(0,1.745,-0.012);hair.rotation.x=-0.16;g.add(hair);
  if(opt.longHair){
    const back=new THREE.Mesh(new THREE.CapsuleGeometry(0.13,0.34,4,9),hairM);
    back.scale.set(1.05,1,0.55);back.position.set(0,1.5,-0.13);g.add(back);
  }
  // gafas de sol (muy Vice)
  if(opt.shades){
    const shades=new THREE.Mesh(new THREE.BoxGeometry(0.24,0.055,0.03),
      new THREE.MeshStandardMaterial({color:0x101418,roughness:0.15,metalness:0.4,envMapIntensity:1.2}));
    shades.position.set(0,1.74,0.135);g.add(shades);
  }
  if(opt.cap){
    const capTop=new THREE.Mesh(new THREE.SphereGeometry(0.155,14,8,0,Math.PI*2,0,Math.PI*0.5),
      new THREE.MeshStandardMaterial({color:opt.cap,roughness:0.85}));
    capTop.position.y=1.76;g.add(capTop);
    const brim=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.17,0.025,14,1,false,-0.7,1.4),
      capTop.material);
    brim.position.set(0,1.755,0.1);brim.rotation.x=0.1;g.add(brim);
  }
  if(opt.backpack){
    const pack=new THREE.Mesh(new THREE.CapsuleGeometry(0.16,0.26,4,9),
      new THREE.MeshStandardMaterial({color:opt.backpack,roughness:0.9}));
    pack.scale.set(1.05,1,0.62);pack.position.set(0,1.24,-0.24);pack.castShadow=true;g.add(pack);
  }
  // brazos con codo y manos; piernas con rodilla y zapatillas
  function arm(side){
    const sh=new THREE.Group();sh.position.set(side*0.27,1.44,0);
    const upper=new THREE.Mesh(new THREE.CapsuleGeometry(0.062,0.2,4,8),shirt);
    upper.position.y=-0.15;upper.castShadow=true;sh.add(upper);
    const el=new THREE.Group();el.position.y=-0.31;sh.add(el);
    const fore=new THREE.Mesh(new THREE.CapsuleGeometry(0.052,0.18,4,8),skin);
    fore.position.y=-0.13;fore.castShadow=true;el.add(fore);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(0.058,9,8),skin);
    hand.scale.set(0.85,1.15,0.9);hand.position.y=-0.3;el.add(hand);
    mergeStatic(el);mergeStatic(sh,c=>c===el);
    g.add(sh);return {sh,el};
  }
  function leg(side){
    const hip=new THREE.Group();hip.position.set(side*0.115,0.9,0);
    const thigh=new THREE.Mesh(new THREE.CapsuleGeometry(0.085,0.26,4,9),pants);
    thigh.position.y=-0.2;thigh.castShadow=true;hip.add(thigh);
    const knee=new THREE.Group();knee.position.y=-0.44;hip.add(knee);
    const shin=new THREE.Mesh(new THREE.CapsuleGeometry(0.064,0.24,4,9),
      opt.dress||opt.shorts?skin:pants);
    shin.position.y=-0.19;shin.castShadow=true;knee.add(shin);
    const shoe=new THREE.Mesh(new THREE.BoxGeometry(0.11,0.075,0.27),
      new THREE.MeshStandardMaterial({color:opt.shoes||0xf4f6f8,roughness:0.7}));
    shoe.position.set(0,-0.415,0.05);shoe.castShadow=true;knee.add(shoe);
    const sole=new THREE.Mesh(new THREE.BoxGeometry(0.12,0.035,0.29),
      new THREE.MeshStandardMaterial({color:0x2c3036,roughness:0.9}));
    sole.position.set(0,-0.455,0.05);knee.add(sole);
    mergeStatic(knee);mergeStatic(hip,c=>c===knee);
    g.add(hip);return {hip,knee};
  }
  const aL=arm(-1),aR=arm(1),lL=leg(-1),lR=leg(1);
  const phone=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.17,0.02),
    new THREE.MeshStandardMaterial({color:0x14181e,roughness:0.3,metalness:0.4,
      emissive:0x9be7ff,emissiveIntensity:0.55}));
  phone.position.set(0.3,1.52,0.42);phone.rotation.x=-0.25;phone.visible=false;g.add(phone);
  mergeStatic(g,c=>c===torso||c.material===blobMat);
  g.scale.setScalar(scale);
  addBlob(g,0.95,0.95,0.025);
  return {group:g,phone,armL:aL.sh,armR:aR.sh,elL:aL.el,elR:aR.el,
          legL:lL.hip,legR:lR.hip,kneeL:lL.knee,kneeR:lR.knee,
          head,torso,phase:rand(0,6),baseY:0};
}
function animatePerson(p,speed,dt){
  // velocidad suavizada: la mezcla idle/walk/run sigue la aceleración real
  p.smoothSpeed=p.smoothSpeed===undefined?speed:
    p.smoothSpeed+clamp(speed-p.smoothSpeed,-dt*14,dt*10);
  const sp=p.smoothSpeed;
  const heading=p.group.rotation.y;
  let dh=heading-(p.lastHeading===undefined?heading:p.lastHeading);
  while(dh>Math.PI)dh-=Math.PI*2; while(dh<-Math.PI)dh+=Math.PI*2;
  p.lastHeading=heading;
  const turnLean=dt>0?clamp(-dh/Math.max(dt,0.001)*0.055,-0.32,0.32):0;
  p.leanZ=(p.leanZ||0)+(turnLean-(p.leanZ||0))*clamp(dt*8,0,1);
  const accel=dt>0?clamp((speed-(p.prevSpeed||0))/dt,-9,9):0;
  p.prevSpeed=speed;
  const leanX=clamp(sp/7.6,0,1)*0.17+clamp(accel*0.012,-0.06,0.1);
  if(p.phone)p.phone.visible=p.animState==="film";
  if(p.mixer){
    // Clips Rocketbox: idle/walk/talk/phone_text. Correr = walk rápido
    // con inclinación; agacharse = idle hundido e inclinado (procedural).
    let action="idle",ts=1;
    const crouching=p.animState==="crouch"&&sp<3.2;
    p.crouchAmt=lerp(p.crouchAmt||0,crouching?1:0,0.34);
    if(crouching){action=sp>0.35?"walk":"idle";ts=0.8;}
    else if(p.animState==="film"){action="phone_text";ts=0.55;} // grabando con el móvil
    else if(p.animState==="flee"||p.animState==="run"||sp>4.7){
      action="walk";ts=clamp(sp/3.1,1.45,2.35);}
    else if(sp>0.35){action="walk";ts=clamp(sp/2.6,0.62,1.5);}
    else if(p.animState==="chat"){action="talk";ts=1;}
    p.crouching=crouching;
    setPersonAction(p,action,0.26);
    const act=p.actions[p.current];
    if(act)act.timeScale=ts;
    p.mixer.update(dt);
    // gestos procedurales sobre huesos (tras el clip, aditivos)
    const t=performance.now()/1000+(p.phase||0)*7; p._tiltX=0;p._tiltZ=0;
    if(p.bones){
      const act2=p.animState;
      if(act2==="fear"||act2==="surrender"){
        if(p.bones.RightArm)p.bones.RightArm.rotateX(-2.85+Math.sin(t*9)*0.08);
        if(p.bones.LeftArm)p.bones.LeftArm.rotateX(-2.85-Math.sin(t*9)*0.08);
        if(p.bones.RightForeArm)p.bones.RightForeArm.rotateX(-0.25);
        if(p.bones.LeftForeArm)p.bones.LeftForeArm.rotateX(-0.25);
        if(p.bones.Head)p.bones.Head.rotateX(0.18);
      }else if(act2==="punch"||act2==="push"||act2==="pull"){
        const k=Math.sin(clamp((p.actionT||0)/0.38,0,1)*Math.PI);
        if(p.bones.RightArm)p.bones.RightArm.rotateX(-1.65*k);
        if(p.bones.RightForeArm)p.bones.RightForeArm.rotateX(-0.15-1.1*(1-k));
        if(p.bones.LeftArm)p.bones.LeftArm.rotateX(-0.7*k);
        if(p.bones.Head)p.bones.Head.rotateY(0.25*k);
        p._tiltX=0.22*k;
      }else if(act2==="aim"||act2==="shoot"){
        const recoil=act2==="shoot"?Math.sin(clamp((p.actionT||0)/0.22,0,1)*Math.PI)*0.22:0;
        if(p.bones.RightArm)p.bones.RightArm.rotateX(-1.5+recoil);
        if(p.bones.RightForeArm)p.bones.RightForeArm.rotateX(-0.08);
        if(p.bones.LeftArm)p.bones.LeftArm.rotateX(-1.25+recoil*0.6);
        if(p.bones.LeftForeArm)p.bones.LeftForeArm.rotateX(-0.55);
        if(p.bones.Head)p.bones.Head.rotateX(0.06);
        if(p.tilt)p.tilt.rotation.y=0.32;
      }else if(act2==="hit"){
        const k=Math.sin(clamp((p.actionT||0)/0.35,0,1)*Math.PI);
        p._tiltX=-0.3*k;p._tiltZ=0.18*k;
        if(p.bones.RightArm)p.bones.RightArm.rotateX(-0.9*k);
        if(p.bones.LeftArm)p.bones.LeftArm.rotateX(-0.9*k);
      }else if(p.animState==="chat"&&sp<0.4){
        if(p.bones.RightArm)p.bones.RightArm.rotateX(-0.55+Math.sin(t*2.6)*0.34);
        if(p.bones.RightForeArm)p.bones.RightForeArm.rotateX(-0.5+Math.cos(t*2.2)*0.3);
        if(p.bones.LeftArm)p.bones.LeftArm.rotateX(-0.3+Math.cos(t*2.1)*0.24);
        if(p.bones.Head){p.bones.Head.rotateY(Math.sin(t*1.15)*0.3);
          p.bones.Head.rotateX(Math.sin(t*1.7)*0.08);}
      }else if(p.animState==="watch"||p.animState==="film"){
        if(p.bones.Head)p.bones.Head.rotateY(Math.sin(t*0.7)*0.1);
      }else if(sp<0.35&&p.animState==="idle"){
        if(p.bones.Head)p.bones.Head.rotateY(Math.sin(t*0.45)*0.34); // mira alrededor
      }
    }
    if(p.tilt){p.tilt.rotation.x=leanX+(p.crouchAmt||0)*0.42+(p._tiltX||0);p.tilt.rotation.z=p.leanZ+(p._tiltZ||0);if(p.animState!=="aim"&&p.animState!=="shoot")p.tilt.rotation.y*=0.7;}
    p.group.position.y=p.baseY-(p.crouchAmt||0)*0.38; // baja el cuerpo entero
    return;
  }
  const flee=p.animState==="flee", chat=p.animState==="chat";
  const film=p.animState==="film", watch=p.animState==="watch";
  p.crouchAmt=lerp(p.crouchAmt||0,p.animState==="crouch"?1:0,0.34);
  const crouch=p.crouchAmt>0.5,ca=p.crouchAmt;
  p.phase+=dt*(2.4+sp*1.5);
  const amp=clamp(sp/4.5,0,1);
  const sw=Math.sin(p.phase)*amp*0.82;
  p.legL.rotation.x=lerp(sw,-1.05,ca);p.legR.rotation.x=lerp(-sw,-0.7,ca);
  p.kneeL.rotation.x=lerp(Math.max(0,-Math.cos(p.phase))*amp*1.05+amp*0.05,1.55,ca);
  p.kneeR.rotation.x=lerp(Math.max(0,Math.cos(p.phase))*amp*1.05+amp*0.05,1.3,ca);
  if(p.animState==="fear"||p.animState==="surrender"){
    p.armL.rotation.x=-2.9;p.armR.rotation.x=-2.9;p.armL.rotation.z=0.45;p.armR.rotation.z=-0.45;
    p.elL.rotation.x=-0.2;p.elR.rotation.x=-0.2;p.head.rotation.x=0.16;
  }else if(p.animState==="punch"||p.animState==="push"||p.animState==="pull"){
    const k=Math.sin(clamp((p.actionT||0)/0.38,0,1)*Math.PI);
    p.armR.rotation.x=-1.7*k;p.elR.rotation.x=-0.1-1.2*(1-k);
    p.armL.rotation.x=-0.7*k;p.torso.rotation.y=0.45*k;p.torso.rotation.x=0.22*k;
  }else if(p.animState==="aim"||p.animState==="shoot"){
    p.armR.rotation.x=-1.5;p.elR.rotation.x=-0.08;p.armL.rotation.x=-1.25;p.elL.rotation.x=-0.55;
    p.torso.rotation.y=0.32;
  }else if(p.animState==="hit"){
    const k=Math.sin(clamp((p.actionT||0)/0.35,0,1)*Math.PI);
    p.armL.rotation.x=-0.9*k;p.armR.rotation.x=-0.9*k;p.torso.rotation.x=-0.3*k;
  }else if(flee){
    p.armL.rotation.x=-2.7+Math.sin(p.phase*2.2)*0.5;
    p.armR.rotation.x=-2.7-Math.sin(p.phase*2.2)*0.5;
    p.armL.rotation.z=0.5;p.armR.rotation.z=-0.5;
    p.elL.rotation.x=-0.4;p.elR.rotation.x=-0.4;
  }else if(film){ // brazo levantado grabando con el móvil
    p.armR.rotation.x=-1.45;p.armR.rotation.z=-0.12;p.elR.rotation.x=-0.25;
    p.armL.rotation.x=-0.85;p.elL.rotation.x=-1.15;
    p.head.rotation.x=-0.06;
  }else if(chat){
    const g1=Math.sin(performance.now()/420+p.phase*7);
    p.armL.rotation.x=-0.55+g1*0.38;p.armR.rotation.x=-0.4-g1*0.3;
    p.armL.rotation.z=0.22;p.armR.rotation.z=-0.22;
    p.elL.rotation.x=-0.9+g1*0.4;p.elR.rotation.x=-0.7-g1*0.35;
    p.head.rotation.y=Math.sin(performance.now()/900+p.phase*5)*0.32;
    p.head.rotation.x=Math.sin(performance.now()/610+p.phase*3)*0.09;
  }else{
    p.armL.rotation.x=-sw*0.85;p.armR.rotation.x=sw*0.85;
    p.armL.rotation.z=0.09+amp*0.05;p.armR.rotation.z=-0.09-amp*0.05;
    p.elL.rotation.x=-0.32-amp*0.62+Math.sin(p.phase)*amp*0.32;
    p.elR.rotation.x=-0.32-amp*0.62-Math.sin(p.phase)*amp*0.32;
    p.head.rotation.y=amp<0.05&&!watch?Math.sin(performance.now()/1700+p.phase*9)*0.4:0;
    p.head.rotation.x=amp*0.05;
  }
  p.group.rotation.z=p.leanZ+Math.sin(p.phase)*amp*0.045;
  p.torso.rotation.y=Math.sin(p.phase)*amp*0.13;
  p.torso.rotation.x=lerp(leanX,0.48,ca)+(flee?0.2:0);
  const breathe=amp<0.05?1+Math.sin(performance.now()/640+p.phase*11)*0.018:1;
  p.torso.scale.set(1.18*breathe,1,0.72*breathe);
  p.group.position.y=p.baseY-ca*0.4+(1-ca)*Math.abs(Math.cos(p.phase))*0.045*amp;
}
const player={
  pos:new THREE.Vector3(PLACES.spawn.x,0,PLACES.spawn.z),
  velY:0,heading:Math.PI*0.75,onGround:true,car:null,speed:0,
  vel:{x:0,z:0},crouch:false,enterAnim:0,enterFrom:null,
  mesh:makePerson({skin:0xc98a5e,shirt:0x0fb5ba,pants:0x24304a,hair:0x1c1410,cap:0xff409f,shades:true,scale:1})
};
scene.add(player.mesh.group);
await bootPhase(62,"Marco y Lola");
/* ---------- DOBLE PROTAGONISTA (v0.3) ----------
   Marco Vidal y Lola Ferrer, originales. Cada uno conserva su
   posición, su coche cercano, su salud y su chaleco; el dinero
   (S.money) es COMPARTIDO: son pareja y comparten la bolsa.
   `player` es el proxy del activo; HEROES guarda el estado de
   ambos y el no activo sigue en el mundo como NPC en su zona. */
function heroLabel(text,color){
  const tex=canvasTex(256,64,(g,w,h)=>{
    g.fillStyle="rgba(10,6,24,.72)";g.beginPath();g.roundRect(28,8,200,48,14);g.fill();
    g.strokeStyle=color;g.lineWidth=4;g.stroke();
    g.fillStyle="#fff";g.font="900 30px 'Segoe UI',Arial";g.textAlign="center";
    g.textBaseline="middle";g.fillText(text,w/2,h/2+1);
  });
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  sp.scale.set(1.7,0.42,1);sp.position.y=2.25;sp.visible=false;
  return sp;
}
const HEROES={
  marco:{id:"marco",name:"Marco Vidal",short:"MARCO",color:"#19c8d8",
    body:"marco",skin:"marco",height:1.8,health:100,armor:50,
    pos:player.pos,heading:Math.PI*0.75,car:null,mesh:player.mesh,
    home:{x:PLACES.spawn.x,z:PLACES.spawn.z},label:heroLabel("MARCO","#19c8d8")},
  lola:{id:"lola",name:"Lola Ferrer",short:"LOLA",color:"#ff409f",
    body:"lola",skin:"lola",height:1.7,health:100,armor:30,
    pos:new THREE.Vector3(PLACES.restaurante.x-3,0,PLACES.restaurante.z+13),
    heading:Math.PI,car:null,
    mesh:makePerson({skin:0xf2c49b,shirt:0xd62478,pants:0x2a1c3a,hair:0x4a2c14,
      longHair:true,shoes:0x19c8d8,scale:0.96}),
    home:{x:PLACES.restaurante.x-3,z:PLACES.restaurante.z+13},
    label:heroLabel("LOLA","#ff409f")}
};
scene.add(HEROES.lola.mesh.group);
HEROES.lola.mesh.group.position.copy(HEROES.lola.pos);
HEROES.lola.mesh.group.rotation.y=HEROES.lola.heading;
function activeHero(){return HEROES[S.hero];}
function otherHero(){return HEROES[S.hero==="marco"?"lola":"marco"];}
function syncHeroFromPlayer(){
  const h=activeHero();
  h.pos=player.pos;h.heading=player.heading;h.car=player.car;
  h.health=S.health;h.armor=S.armor;h.mesh=player.mesh;
}
let switchAnim=null; // {t,from:{x,z},to:{x,z},name}
function switchHero(toId,opts){
  opts=opts||{};
  if(NET.phase==="playing"&&!opts.coop){toast("👥 En cooperativo eres "+activeHero().name+": tu compañero es "+otherHero().name);return false;}
  if(S.mode==="menu"||!HEROES[toId]||toId===S.hero)return false;
  if(!opts.instant&&(S.dialogueOpen||S.invOpen||S.mapOpen||S.choiceOpen||carjack||player.carAnim))return false;
  syncHeroFromPlayer();
  const from=activeHero(),to=HEROES[toId];
  // si el que dejas estaba dentro de un edificio, queda fuera, en su puerta
  if(activeInterior&&activeInterior.inside){
    const b=activeInterior.building;
    from.pos.set(b.doorX,0,b.doorZ+3.4);
    from.heading=0;
    deactivateInterior();
  }
  from.mesh.group.position.copy(from.pos);
  from.mesh.group.rotation.y=from.heading;
  from.mesh.group.visible=!from.car||from.car.type==="moto";
  if(to.label)to.label.visible=false;
  S.hero=toId;
  player.pos=to.pos;player.heading=to.heading;player.car=to.car;
  player.mesh=to.mesh;player.speed=0;player.vel={x:0,z:0};player.velY=0;
  player.crouch=false;player.onGround=true;
  S.health=to.health;S.armor=to.armor;
  S.mode=to.car?"car":"foot";
  to.mesh.group.visible=!to.car||to.car.type==="moto";
  to.mesh.group.position.copy(to.pos);
  to.mesh.group.rotation.y=to.heading;
  camYaw=to.heading;
  if(!opts.instant){
    switchAnim={t:0,from:{x:from.pos.x,z:from.pos.z},to:{x:to.pos.x,z:to.pos.z}};
    const lbl=$("switchLabel");lbl.textContent=to.name;lbl.style.opacity=1;
    setTimeout(()=>{lbl.style.opacity=0;},1250);
    beep(520,0.14,"triangle",0.16);beep(780,0.18,"triangle",0.16,0.1);
  }
  if(opts.say)subtitle(opts.say[0],opts.say[1],4.6);
  else if(!opts.instant)toast("Ahora eres "+to.name);
  updateHUD();updateRadioTag();updateMissionBox();
  return true;
}
function updateInactiveHero(dt){
  if(NET.phase==="playing")return; // el compañero lo mueve la red
  const h=otherHero();
  if(activeHero().label)activeHero().label.visible=false;
  if(h.label&&h.label.parent!==h.mesh.group)h.mesh.group.add(h.label);
  const d=dist2d(h.pos.x,h.pos.z,player.pos.x,player.pos.z);
  if(h.label)h.label.visible=S.mode!=="menu"&&d<70&&!h.car;
  if(h.car){h.mesh.group.visible=h.car.type==="moto";
    if(h.car.type==="moto"){h.mesh.group.position.set(h.car.pos.x,0.42,h.car.pos.z);
      h.mesh.group.rotation.y=h.car.heading;}
    h.pos.copy(h.car.pos);return;}
  h.mesh.group.visible=true;
  h.mesh.group.position.copy(h.pos);
  if(d<5&&S.mode!=="interior"){ // te mira y gesticula: es tu pareja, no un mueble
    h.heading=angleLerp(h.heading,
      Math.atan2(player.pos.x-h.pos.x,player.pos.z-h.pos.z),clamp(dt*5,0,1));
    h.mesh.animState="chat";
  }else h.mesh.animState="idle";
  h.mesh.group.rotation.y=h.heading;
  h.mesh.baseY=h.pos.y||0;
  animatePerson(h.mesh,0,dt);
}

/* ============================================================
   PERSONAJES RIGGEADOS Microsoft Rocketbox (MIT, Bip01)
   Clips: idle/walk/talk/phone_text (correr y agacharse procedurales). Sustituyen al muñeco
   procedural en cuanto cargan; si algo falla, queda el procedural.
   ============================================================ */
const PED_MODELS_M=["ped-m1","ped-m2","ped-m4","security"];
const PED_MODELS_F=["ped-f1","ped-f2","ped-f3"];
const charLib={ready:false,bodies:{},anims:{}};
function loadCharacters(){
  if(window.__viceSafe){window.__charsReady=false;return;}
  if(typeof CHAR_DATA==="undefined"||typeof GLTFLoader==="undefined")return;
  const loader=new GLTFLoader();
  try{if(typeof MeshoptDecoder!=="undefined")loader.setMeshoptDecoder(MeshoptDecoder);}catch(e){console.warn("meshopt no disponible",e);}
  const keys=Object.keys(CHAR_DATA.models);
  let pending=keys.length+2,finished=false;
  const finish=()=>{if(finished)return;finished=true;
    if(Object.keys(charLib.bodies).length){charLib.ready=true;
      try{swapAllCharacters();}catch(e){console.warn("swap personajes",e);}}
    window.__charsReady=charLib.ready;};
  setTimeout(finish,25000); // un modelo colgado no bloquea el juego
  const doneOne=()=>{if(--pending<=0)finish();};
  for(const g of ["male","female"]){
    try{loader.parse(dataUriToBuffer(CHAR_DATA.anims[g]),"",gltf=>{
      for(const clip of gltf.animations){
        for(const track of clip.tracks){
          if(/pelvis|bip01$/i.test(track.name.split(".")[0])&&track.name.endsWith(".position")){
            const v=track.values;
            for(let i=0;i<v.length;i+=3){v[i]=v[0];v[i+2]=v[2];}
          }
        }
      }
      charLib.anims[g]=gltf.animations;doneOne();
    },err=>{console.warn("animaciones no cargadas",g,err);doneOne();});
    }catch(e){console.warn("animaciones no cargadas",g,e);doneOne();}
  }
  keys.forEach((key,ki)=>{setTimeout(()=>{ // troceado: no bloquear el menú
    try{loader.parse(dataUriToBuffer(CHAR_DATA.models[key]),"",gltf=>{
      const box=new THREE.Box3().setFromObject(gltf.scene);
      charLib.bodies[key]={scene:gltf.scene,gender:CHAR_DATA.gender[key],
        height:box.max.y-box.min.y,minY:box.min.y};
      doneOne();
    },err=>{console.warn("personaje no cargado",key,err);doneOne();});
    }catch(e){console.warn("personaje no cargado",key,e);doneOne();}
  },ki*30);});
}
function dataUriToBuffer(uri){
  const b64=uri.split(",")[1];
  const bin=atob(b64),buf=new ArrayBuffer(bin.length),view=new Uint8Array(buf);
  for(let i=0;i<bin.length;i++)view[i]=bin.charCodeAt(i);
  return buf;
}
function makeRiggedPerson(bodyKey,skinName,height,tint){
  const body=charLib.bodies[bodyKey]||charLib.bodies.marco;
  if(!body)return null;
  const clone=SkeletonUtils.clone(body.scene);
  const scale=(height||1.76)/body.height;
  clone.scale.setScalar(scale);
  clone.position.y=-body.minY*scale;
  clone.traverse(o=>{
    if(o.isMesh||o.isSkinnedMesh){
      o.castShadow=true;o.frustumCulled=false;
      if(o.material){o.material=o.material.clone();
        o.material.roughness=Math.max(o.material.roughness||0.8,0.58);
        o.material.envMapIntensity=0.55;
        if(tint)o.material.color.multiply(new THREE.Color(tint));}
    }
  });
  const group=new THREE.Group();
  const tilt=new THREE.Group();tilt.add(clone);group.add(tilt);
  addBlob(group,0.95,0.95,0.025);
  const phone=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.17,0.02),
    new THREE.MeshStandardMaterial({color:0x14181e,roughness:0.3,metalness:0.4,
      emissive:0x9be7ff,emissiveIntensity:0.55}));
  phone.position.set(0.28,1.48,0.48);phone.rotation.x=-0.25;phone.visible=false;
  group.add(phone);
  const bones={};
  clone.traverse(o=>{if(o.isBone)bones[o.name]=o;});
  // alias para los gestos procedurales (nombres Bip01 de Rocketbox)
  bones.RightArm=bones["Bip01 R UpperArm"];bones.RightForeArm=bones["Bip01 R Forearm"];
  bones.LeftArm=bones["Bip01 L UpperArm"];bones.LeftForeArm=bones["Bip01 L Forearm"];
  bones.Head=bones["Bip01 Head"];
  const mixer=new THREE.AnimationMixer(clone);
  const actions={};
  for(const clip of (charLib.anims[body.gender]||[])){
    const a=mixer.clipAction(clip);
    a.enabled=true;actions[clip.name.toLowerCase()]=a;
  }
  const dummyLimb=()=>({rotation:{x:0,y:0,z:0}});
  const person={group,tilt,phone,bones,mixer,actions,current:null,phase:rand(0,6),baseY:0,animState:"idle",
    armL:dummyLimb(),armR:dummyLimb(),elL:dummyLimb(),elR:dummyLimb(),
    legL:dummyLimb(),legR:dummyLimb(),kneeL:dummyLimb(),kneeR:dummyLimb(),
    head:dummyLimb(),torso:{rotation:{x:0,y:0,z:0},scale:{set(){}}}};
  setPersonAction(person,"idle",0);
  return person;
}
function setPersonAction(p,name,fade){
  if(!p.actions||p.current===name)return;
  const next=p.actions[name]||p.actions.idle;
  if(!next)return;
  const prev=p.current?p.actions[p.current]:null;
  next.reset();next.setLoop(THREE.LoopRepeat,Infinity);next.play();
  if(prev&&prev!==next)next.crossFadeFrom(prev,fade===undefined?0.22:fade,false);
  p.current=name;
}
function swapPersonMesh(holder,bodyKey,skinName,height,tint){
  const rigged=makeRiggedPerson(bodyKey,skinName,height,tint);
  if(!rigged)return holder;
  rigged.group.position.copy(holder.group.position);
  rigged.group.rotation.copy(holder.group.rotation);
  rigged.baseY=holder.baseY||0;
  rigged.animState=holder.animState||"idle";
  const parent=holder.group.parent;
  if(parent){parent.remove(holder.group);parent.add(rigged.group);}
  return rigged;
}
function swapAllCharacters(){
  // protagonistas realistas v0.4 (Rocketbox MIT): Marco y Lola
  for(const id of ["marco","lola"]){
    const h=HEROES[id];
    h.mesh=swapPersonMesh(h.mesh,h.body,h.skin,h.height);
    h.mesh.group.position.copy(h.pos);
    h.mesh.group.rotation.y=h.heading;
    h.mesh.group.visible=!h.car||h.car.type==="moto";
    if(id===S.hero)player.mesh=h.mesh;
  }
  // peatones variados con tinte de ropa
  const tints=[null,null,0xd8e2ea,0xf2d8b8,0xcfe8d8,0xe8d8f2];
  for(const ped of peds){
    const female=Math.random()<0.45;
    ped.mesh=swapPersonMesh(ped.mesh,
      female?pick(PED_MODELS_F):pick(PED_MODELS_M),null,
      rand(1.62,1.86),pick(tints));
    ped.mesh.baseY=0.16;
    if(ped.archetype)refreshNPCVisual(ped);
  }
  // policía de uniforme y Nora, la camarera de La Brasa
  if(typeof officer==="undefined")return;
  const newOfficer=swapPersonMesh(officer,"police",null,1.82);
  Object.assign(officer,newOfficer);
  officer.group.visible=officerState.active;
  if(window.__lola){
    const nora=swapPersonMesh(window.__lola,"ped-f3",null,1.68);
    nora.group.position.set(-3,INTERIOR.y,-INTERIOR.d/2+1.7);
    window.__lola=nora;
  }
  window.__charsReady=true;
}

/* ============================================================
   VEHÍCULOS — modelos originales con primitivas compuestas
   ============================================================ */
/* Marcas y modelos INVENTADOS de VICE STATE (diseño ficticio compuesto,
   estilo GTA: ningún coche ni logo real). */
const NPC_NAMES=["Lucía","Hugo","Carmen","Diego","Nora","Pablo","Marta","Rubén","Alba","Sergio","Elena","Iván","Rosa","Óscar","Lidia","Marcos","Nerea","Adrián","Paula","Víctor"];
const GANGS=[
  {name:"Los del Neón",color:0xff409f,css:"#ff409f",x:PLACES.discoteca.x,z:PLACES.discoteca.z,r:95},
  {name:"Marea Sur",color:0x19c8a8,css:"#19c8a8",x:PLACES.puerto.x,z:PLACES.puerto.z,r:150},
  {name:"Meseta Crew",color:0xffd23f,css:"#ffd23f",x:-150,z:130,r:105}
];
const CAR_TYPES={
  deportivo:{name:"Velmara Falco GT",brand:"VELMARA",model:"coupe",len:4.4,wid:1.95,h:0.62,cabinH:0.52,top:52,accel:21,brake:30,grip:2.6,price:0},
  berlina:  {name:"Nortea Meseta 300",brand:"NORTEA",model:"sedan",len:4.7,wid:1.9,h:0.72,cabinH:0.6,top:40,accel:14,brake:26,grip:2.2},
  compacto: {name:"Nortea Alba",brand:"NORTEA",model:"hatchback",len:4.3,wid:1.85,h:0.7,cabinH:0.58,top:39,accel:13,brake:25,grip:2.3},
  familiar: {name:"Nortea Meseta Familiar",brand:"NORTEA",model:"wagon",len:4.85,wid:1.92,h:0.74,cabinH:0.6,top:40,accel:13.5,brake:26,grip:2.2},
  suv:      {name:"Korda Brisa 4x4",brand:"KORDA",model:"suv",len:4.8,wid:2.05,h:0.95,cabinH:0.72,top:38,accel:13,brake:24,grip:1.9},
  pickup:   {name:"Korda Campo",brand:"KORDA",model:"pickup",len:5.1,wid:2.0,h:0.9,cabinH:0.66,top:37,accel:12.5,brake:24,grip:2.0},
  furgoneta:{name:"Perea CargaMax",brand:"PEREA",model:"multivan",len:5.2,wid:2.0,h:1.15,cabinH:0.8,top:33,accel:10.5,brake:22,grip:1.7},
  policia:  {name:"Nortea Meseta Patrulla",brand:"NORTEA",model:"wagon",len:4.85,wid:1.95,h:0.74,cabinH:0.6,top:47,accel:18,brake:28,grip:2.4},
  taxi:     {name:"Nortea Meseta Taxi",brand:"NORTEA",model:"sedan",len:4.7,wid:1.9,h:0.72,cabinH:0.6,top:39,accel:13.5,brake:26,grip:2.2},
  moto:     {name:"Solmoto Mareta 125",brand:"SOLMOTO",len:2.1,wid:0.62,h:0.55,cabinH:0,top:44,accel:19,brake:26,grip:3.0}
};
const CAR_COLORS=[0xe23b3b,0x2a7fd8,0xf2f2f2,0x22262c,0xffd23f,0x19c8a8,0xff7a45,0x9b59d0,0xc0c8d0,0x2e9e5b];
const glassMat=new THREE.MeshStandardMaterial({color:0x1a2e3e,roughness:0.08,
  metalness:0.6,envMapIntensity:1.95,transparent:true,opacity:0.88,envMap:window.__envTex});
const tyreMat=new THREE.MeshStandardMaterial({color:0x14161a,roughness:0.94,envMapIntensity:0.2});
const chromeMat=new THREE.MeshStandardMaterial({color:0xd8e2ea,roughness:0.16,metalness:0.95,envMapIntensity:1.7,envMap:window.__envTex});
const darkTrimMat=new THREE.MeshStandardMaterial({color:0x1e2228,roughness:0.75,envMapIntensity:0.4});
const wheelArchMat=new THREE.MeshBasicMaterial({color:0x0c0e11});
const plateMats=[];
let carIdSeq=1;
/* Carrocería por extrusión del perfil lateral con bisel: morro,
   capó, parabrisas y maletero con curvas, no una caja. */
function extrudeProfile(points,width,bevel){
  const shape=new THREE.Shape();
  shape.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i];
    if(points[i].length>2)shape.quadraticCurveTo(points[i][2],points[i][3],x,y);
    else shape.lineTo(x,y);
  }
  shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{
    depth:width-bevel*2,bevelEnabled:true,bevelThickness:bevel,
    bevelSize:bevel*0.85,bevelSegments:2,steps:1,curveSegments:6});
  geo.translate(0,0,-(width-bevel*2)/2);
  geo.rotateY(-Math.PI/2); // perfil X (largo, morro +) -> Z; extrusión -> X
  return geo;
}
function carProfiles(type,t){
  const L=t.len/2,H=t.h;
  if(type==="deportivo")return{
    body:[[-L,0.34],[-L,0.78, -L-0.04,0.62],[-L+0.55,H+0.34],[ -0.4,H+0.4],[0.9,H+0.3],
          [L-0.5,H+0.02, L-0.1,H+0.22],[L,0.52, L+0.05,0.72],[L-0.12,0.3],[L-0.7,0.24],[-L+0.7,0.24]],
    cabin:[[-1.05,H+0.36],[-0.72,H+t.cabinH+0.3, -0.95,H+t.cabinH+0.18],
           [0.28,H+t.cabinH+0.34],[0.95,H+0.32, 0.72,H+t.cabinH+0.28]]};
  if(type==="suv")return{
    body:[[-L,0.4],[-L,H+0.34,-L-0.03,H+0.1],[L-0.72,H+0.36],[L-0.08,H-0.05,L+0.02,H+0.2],
          [L,0.55],[L-0.15,0.32],[-L+0.6,0.3]],
    cabin:[[-L+0.35,H+0.32],[-L+0.5,H+t.cabinH+0.34],[0.75,H+t.cabinH+0.36],
           [1.55,H+0.34, 1.25,H+t.cabinH+0.3]]};
  if(type==="furgoneta")return{
    body:[[-L,0.42],[-L,H+t.cabinH+0.3,-L-0.03,H+0.6],[0.9,H+t.cabinH+0.32],
          [L-0.35,H+0.1, L-0.05,H+t.cabinH-0.1],[L,0.6],[L-0.15,0.34],[-L+0.6,0.32]],
    cabin:[[0.55,H+0.55],[0.95,H+t.cabinH+0.26],[1.62,H+0.42, 1.35,H+t.cabinH+0.1]]};
  // berlina / taxi / policía
  return{
    body:[[-L,0.36],[-L,0.86,-L-0.04,0.66],[-L+0.62,H+0.36],[-0.2,H+0.42],[1.05,H+0.34],
          [L-0.45,H+0.08,L-0.05,H+0.28],[L,0.56,L+0.04,0.78],[L-0.14,0.32],[-L+0.65,0.27]],
    cabin:[[-1.18,H+0.38],[-0.82,H+t.cabinH+0.34,-1.05,H+t.cabinH+0.2],
           [0.42,H+t.cabinH+0.38],[1.12,H+0.36,0.86,H+t.cabinH+0.3]]};
}
function makeWheel(r,wid){
  const wg=new THREE.Group();
  const tyre=new THREE.Mesh(new THREE.TorusGeometry(r-0.105,0.115,8,18),tyreMat);
  tyre.rotation.y=Math.PI/2;tyre.castShadow=true;wg.add(tyre);
  const disc=new THREE.Mesh(new THREE.CylinderGeometry(r*0.52,r*0.52,wid*0.7,12),chromeMat);
  disc.rotation.z=Math.PI/2;wg.add(disc);
  for(let i=0;i<5;i++){
    const spoke=new THREE.Mesh(new THREE.BoxGeometry(wid*0.92,r*0.82,0.075),chromeMat);
    const a=i/5*Math.PI*2;
    spoke.position.set(0,Math.cos(a)*r*0.3,Math.sin(a)*r*0.3);
    spoke.rotation.x=-a+Math.PI/2;
    wg.add(spoke);
  }
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(0.075,0.075,wid*1.02,10),chromeMat);
  hub.rotation.z=Math.PI/2;wg.add(hub);
  mergeStatic(wg);
  return wg;
}
function plateTex(){
  return canvasTex(128,36,(g,w,h)=>{
    g.fillStyle="#f2f4f6";g.fillRect(0,0,w,h);
    g.fillStyle="#1a3a8f";g.fillRect(0,0,16,h);
    g.fillStyle="#16181c";g.font="900 24px Arial";g.textAlign="center";
    g.fillText("SOL-"+Math.floor(100+Math.random()*900),w/2+8,h/2+9);
  });
}
function makeCarMesh(type,color){
  const modelBuilt=makeModelCarMesh(type,color);
  if(modelBuilt)return modelBuilt;
  const t=CAR_TYPES[type],g=new THREE.Group();
  const paint=new THREE.MeshStandardMaterial({color,roughness:0.22,metalness:0.3,
    envMapIntensity:1.85,envMap:window.__envTex});
  const wheels=[];
  const headMat=new THREE.MeshStandardMaterial({color:0xf4ecd2,roughness:0.2,
    emissive:0xffeeb8,emissiveIntensity:0.12,envMapIntensity:1});
  const tailMat=new THREE.MeshStandardMaterial({color:0x8f1226,roughness:0.3,
    emissive:0xff1f3c,emissiveIntensity:0.25});
  if(type==="moto"){
    const body=new THREE.Mesh(extrudeProfile(
      [[-1.0,0.55],[-0.95,0.92],[-0.2,0.98],[0.55,0.9],[0.95,0.62],[0.8,0.42],[-0.7,0.4]],
      0.46,0.09),paint);
    body.castShadow=true;g.add(body);
    const seat=new THREE.Mesh(new THREE.CapsuleGeometry(0.17,0.55,4,9),
      new THREE.MeshStandardMaterial({color:0x2a1c14,roughness:0.85}));
    seat.rotation.x=Math.PI/2;seat.scale.set(1.15,1,0.55);
    seat.position.set(0,1.0,-0.32);g.add(seat);
    const shield=new THREE.Mesh(new THREE.BoxGeometry(0.52,0.72,0.05),glassMat);
    shield.position.set(0,1.22,0.7);shield.rotation.x=-0.38;g.add(shield);
    const fork=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,1.05,7),chromeMat);
    fork.position.set(0,0.72,0.8);fork.rotation.x=0.42;g.add(fork);
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(0.032,0.032,0.7,7),chromeMat);
    bar.rotation.z=Math.PI/2;bar.position.set(0,1.22,0.56);g.add(bar);
    [-1,1].forEach(sd=>{
      const mir=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.1,0.03),darkTrimMat);
      mir.position.set(sd*0.38,1.38,0.54);g.add(mir);});
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.14,12,10),headMat);
    lamp.scale.set(1,1,0.7);lamp.position.set(0,0.98,0.94);g.add(lamp);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.1,0.06),tailMat);
    tail.position.set(0,0.88,-1.02);g.add(tail);
    const exhaust=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.065,0.85,9),chromeMat);
    exhaust.rotation.x=Math.PI/2;exhaust.position.set(0.24,0.42,-0.55);g.add(exhaust);
    [[0,0.8],[0,-0.8]].forEach(([x,z],i)=>{
      const wg=makeWheel(0.35,0.15);wg.position.set(x,0.35,z);
      g.add(wg);wheels.push({group:wg,steer:i===0,r:0.35});
    });
    addBlob(g,1.15,2.5,0.03);
    mergeStatic(g,c=>c.material===blobMat);
    g.userData.headMat=headMat;g.userData.tailMat=tailMat;
    g.userData.lodDetail=wheels.map(w=>w.group);
    g.userData.lodFar=g.children.filter(c=>c.isMesh&&
      ![paint,glassMat,darkTrimMat,chromeMat,blobMat].includes(c.material));
    return {group:g,wheels,paint};
  }
  const prof=carProfiles(type,t);
  const wheelR=type==="suv"?0.43:type==="furgoneta"?0.4:0.36;
  const body=new THREE.Mesh(extrudeProfile(prof.body,t.wid,0.075),paint);
  body.castShadow=true;body.receiveShadow=true;g.add(body);
  if(type!=="furgoneta"){
    const cabin=new THREE.Mesh(extrudeProfile(prof.cabin,t.wid*0.86,0.06),glassMat);
    cabin.castShadow=true;g.add(cabin);
    // techo de pintura sobre la cabina
    const roofY=t.h+t.cabinH+0.37;
    const roof=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.8,0.07,
      type==="suv"?t.len*0.52:t.len*0.34),paint);
    roof.position.set(0,roofY,type==="suv"?-0.35:-0.18);roof.castShadow=true;g.add(roof);
    // pilares
    [-1,1].forEach(sd=>{
      const pillar=new THREE.Mesh(new THREE.BoxGeometry(0.07,t.cabinH+0.3,0.09),paint);
      pillar.position.set(sd*t.wid*0.42,t.h+t.cabinH/2+0.36,-0.15);g.add(pillar);});
    // interior visible: asientos, salpicadero y volante
    const seatM=new THREE.MeshStandardMaterial({color:0x2e2a33,roughness:0.95});
    [-0.42,0.42].forEach(x=>{
      const seat=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.62,0.16),seatM);
      seat.position.set(x,t.h+0.62,-0.42);seat.rotation.x=-0.16;g.add(seat);
      const base=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.14,0.52),seatM);
      base.position.set(x,t.h+0.34,-0.2);g.add(base);});
    const dash=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.8,0.24,0.42),darkTrimMat);
    dash.position.set(0,t.h+0.52,0.78);g.add(dash);
    const wheel=new THREE.Mesh(new THREE.TorusGeometry(0.19,0.028,8,18),darkTrimMat);
    wheel.position.set(-0.42,t.h+0.66,0.55);wheel.rotation.x=-0.5;g.add(wheel);
  }else{
    const cabGlass=new THREE.Mesh(extrudeProfile(prof.cabin,t.wid*0.88,0.05),glassMat);
    g.add(cabGlass);
    // puertas traseras y raíles laterales de la furgoneta
    const rail=new THREE.Mesh(new THREE.BoxGeometry(t.wid+0.02,0.07,t.len*0.8),darkTrimMat);
    rail.position.set(0,t.h+0.28,-0.3);g.add(rail);
  }
  // pasos de rueda oscuros
  const wz=t.len*0.335,wx=t.wid/2-0.04;
  [[-1,wz],[1,wz],[-1,-wz],[1,-wz]].forEach(([sd,z])=>{
    const arch=new THREE.Mesh(new THREE.CircleGeometry(wheelR*1.24,18),wheelArchMat);
    arch.position.set(sd*(t.wid/2+0.012),wheelR,z);
    arch.rotation.y=sd>0?Math.PI/2:-Math.PI/2;g.add(arch);
    const trim=new THREE.Mesh(new THREE.TorusGeometry(wheelR*1.24,0.035,7,18,Math.PI),darkTrimMat);
    trim.position.set(sd*(t.wid/2+0.02),wheelR,z);
    trim.rotation.y=sd>0?Math.PI/2:-Math.PI/2;g.add(trim);
  });
  // frontal: parrilla, faros LED, matrícula
  const grille=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.52,0.3,0.09),darkTrimMat);
  grille.position.set(0,0.62,t.len/2+0.03);g.add(grille);
  for(let i=0;i<3;i++){
    const slat=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.48,0.035,0.03),chromeMat);
    slat.position.set(0,0.53+i*0.1,t.len/2+0.09);g.add(slat);}
  [-1,1].forEach(sd=>{
    const housing=new THREE.Mesh(new THREE.BoxGeometry(0.52,0.2,0.12),darkTrimMat);
    housing.position.set(sd*t.wid*0.33,0.82,t.len/2+0.01);
    housing.rotation.y=-sd*0.18;g.add(housing);
    const lens=new THREE.Mesh(new THREE.BoxGeometry(0.46,0.13,0.06),headMat);
    lens.position.set(sd*t.wid*0.33,0.82,t.len/2+0.08);lens.rotation.y=-sd*0.18;g.add(lens);
    const fog=new THREE.Mesh(new THREE.CircleGeometry(0.09,12),headMat);
    fog.position.set(sd*t.wid*0.38,0.42,t.len/2+0.06);g.add(fog);
    // espejos con brazo
    const stalk=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.05,0.05),paint);
    stalk.position.set(sd*(t.wid/2+0.07),t.h+t.cabinH*0.62,0.62);g.add(stalk);
    const mirror=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.17,0.27),paint);
    mirror.position.set(sd*(t.wid/2+0.17),t.h+t.cabinH*0.62,0.62);g.add(mirror);
    const mGlass=new THREE.Mesh(new THREE.BoxGeometry(0.02,0.14,0.23),chromeMat);
    mGlass.position.set(sd*(t.wid/2+0.21),t.h+t.cabinH*0.62,0.62);g.add(mGlass);
    // manillas y línea de puerta
    [0.28,-0.72].forEach(z=>{
      const handle=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.045,0.24),chromeMat);
      handle.position.set(sd*(t.wid/2+0.03),t.h+0.18,z);g.add(handle);});
    const seam=new THREE.Mesh(new THREE.BoxGeometry(0.015,t.h*0.72,0.03),darkTrimMat);
    seam.position.set(sd*(t.wid/2+0.02),0.72,-0.18);g.add(seam);
    const skirt=new THREE.Mesh(new THREE.BoxGeometry(0.06,0.16,t.len*0.52),darkTrimMat);
    skirt.position.set(sd*(t.wid/2-0.01),0.3,0);g.add(skirt);
  });
  // trasera: piloto continuo, matrícula, escape
  const tailBar=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.82,0.15,0.07),tailMat);
  tailBar.position.set(0,t.h+0.22,-t.len/2-0.02);g.add(tailBar);
  const rearBumper=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.94,0.34,0.16),darkTrimMat);
  rearBumper.position.set(0,0.42,-t.len/2-0.03);g.add(rearBumper);
  const rearTrim=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.72,0.045,0.05),chromeMat);
  rearTrim.position.set(0,t.h+0.36,-t.len/2-0.05);g.add(rearTrim);
  [-1,1].forEach(sd=>{
    const reflector=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.08,0.04),tailMat);
    reflector.position.set(sd*t.wid*0.34,0.5,-t.len/2-0.12);g.add(reflector);});
  if(plateMats.length<8)plateMats.push(new THREE.MeshBasicMaterial({map:plateTex()}));
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.18),pick(plateMats));
  plate.position.set(0,0.58,-t.len/2-0.06);plate.rotation.y=Math.PI;g.add(plate);
  const plateF=plate.clone();plateF.rotation.y=0;plateF.position.set(0,0.4,t.len/2+0.07);g.add(plateF);
  [-0.55,0.55].forEach(x=>{
    const ex=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.06,0.22,10),chromeMat);
    ex.rotation.x=Math.PI/2;ex.position.set(x,0.3,-t.len/2-0.05);g.add(ex);});
  if(type==="deportivo"){
    const spoiler=new THREE.Mesh(new THREE.BoxGeometry(t.wid*0.94,0.06,0.4),darkTrimMat);
    spoiler.position.set(0,t.h+0.62,-t.len/2+0.12);spoiler.rotation.x=0.14;
    spoiler.castShadow=true;g.add(spoiler);
    [-0.62,0.62].forEach(x=>{const post=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.34,0.16),darkTrimMat);
      post.position.set(x,t.h+0.44,-t.len/2+0.12);g.add(post);});
    const fin=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.24,4),paint);
    fin.position.set(0,t.h+t.cabinH+0.5,-0.75);fin.rotation.y=Math.PI/4;g.add(fin);
  }
  if(type==="policia"){
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(t.wid+0.04,0.34,t.len*0.9),
      new THREE.MeshStandardMaterial({color:0x1a3a8f,roughness:0.4,metalness:0.3,envMapIntensity:0.8}));
    stripe.position.y=0.72;g.add(stripe);
    const doorSign=new THREE.Mesh(new THREE.PlaneGeometry(1.7,0.5),
      new THREE.MeshBasicMaterial({map:signTex("POLICÍA","#f4f6f8","#1a3a8f"),transparent:true}));
    [-1,1].forEach(sd=>{
      const ds=doorSign.clone();
      ds.position.set(sd*(t.wid/2+0.045),0.98,-0.15);
      ds.rotation.y=sd>0?Math.PI/2:-Math.PI/2;g.add(ds);});
    const barBase=new THREE.Mesh(new THREE.BoxGeometry(1.35,0.09,0.44),darkTrimMat);
    barBase.position.set(0,t.h+t.cabinH+0.46,-0.15);g.add(barBase);
    const barM1=new THREE.MeshBasicMaterial({color:0x661122});
    const barM2=new THREE.MeshBasicMaterial({color:0x112266});
    const b1=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.17,0.4),barM1);
    b1.position.set(-0.34,t.h+t.cabinH+0.59,-0.15);g.add(b1);
    const b2=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.17,0.4),barM2);
    b2.position.set(0.34,t.h+t.cabinH+0.59,-0.15);g.add(b2);
    g.userData.lightbar=[barM1,barM2];
    const glowR=addGlow(-0.34,t.h+t.cabinH+0.72,-0.15,3.4,0xff2244,0,g);
    const glowB=addGlow(0.34,t.h+t.cabinH+0.72,-0.15,3.4,0x2266ff,0,g);
    g.userData.sirenGlows=[glowR,glowB];
  }
  if(type==="taxi"){
    const sign=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.27,0.32),
      new THREE.MeshBasicMaterial({map:signTex("TAXI","#ffd23f","#16181c")}));
    sign.position.set(0,t.h+t.cabinH+0.58,-0.15);g.add(sign);
    const stripe=new THREE.Mesh(new THREE.BoxGeometry(t.wid+0.03,0.2,t.len*0.9),
      new THREE.MeshStandardMaterial({color:0x16181c,roughness:0.6}));
    stripe.position.y=0.62;g.add(stripe);
  }
  [[-wx,wz,true],[wx,wz,true],[-wx,-wz,false],[wx,-wz,false]].forEach(([x,z,steer])=>{
    const wg=makeWheel(wheelR,0.27);wg.position.set(x,wheelR,z);
    g.add(wg);wheels.push({group:wg,steer,r:wheelR});
  });
  addBlob(g,t.wid+0.7,t.len+0.7,0.03);
  // puerta del conductor articulada (se abre al entrar/salir)
  const doorPivot=new THREE.Group();
  doorPivot.position.set(-t.wid/2-0.02,0.78,0.62);
  const door=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.78,1.12),paint);
  door.position.set(0,-0.08,-0.56);door.castShadow=true;doorPivot.add(door);
  const doorGlass=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.42,1.0),glassMat);
  doorGlass.position.set(0,0.52,-0.56);doorPivot.add(doorGlass);
  const doorHandle=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.05,0.26),chromeMat);
  doorHandle.position.set(-0.06,0.18,-0.95);doorPivot.add(doorHandle);
  g.add(doorPivot);g.userData.doorPivot=doorPivot;
  const keepMats=new Set([blobMat]);
  if(g.userData.lightbar)g.userData.lightbar.forEach(m=>keepMats.add(m));
  mergeStatic(g,c=>keepMats.has(c.material));
  g.userData.headMat=headMat;g.userData.tailMat=tailMat;
  g.userData.lodDetail=[...wheels.map(w=>w.group),doorPivot];
  g.userData.lodFar=g.children.filter(c=>c.isMesh&&
    ![paint,glassMat,darkTrimMat,chromeMat,blobMat].includes(c.material)&&
    !(g.userData.lightbar||[]).includes(c.material));
  return {group:g,wheels,paint};
}

/* ---------- Coches modelo v0.4 (Comrade1280 CC BY, marcas inventadas) ----------
   Sustituyen al procedural cuando cargan; si algo falla queda el procedural.
   Sin puerta separada en el modelo: entrar/salir sin apertura de puerta. */
const carLib={ready:false,models:{}};
const _badgeCache={};
function brandBadge(brand,model){
  const key=brand+"|"+model;
  if(_badgeCache[key])return _badgeCache[key];
  const tex=canvasTex(512,128,(g,w,h)=>{
    g.clearRect(0,0,w,h);
    g.strokeStyle="#e8edf2";g.lineWidth=7;
    g.beginPath();g.arc(64,64,44,0,7);g.stroke();
    g.fillStyle="#e8edf2";g.font="900 58px 'Segoe UI',Arial";g.textAlign="center";
    g.textBaseline="middle";g.fillText(brand[0],64,67);
    g.textAlign="left";g.font="900 44px 'Segoe UI',Arial";
    g.fillText(brand,128,48);
    g.font="700 34px 'Segoe UI',Arial";g.fillStyle="#cfd8e2";
    g.fillText(model,130,92);
  },true);
  const m=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});
  _badgeCache[key]=m;return m;
}
function loadCarModels(){
  if(window.__viceSafe){window.__carsReady=false;return;}
  if(typeof CAR_DATA==="undefined"||typeof GLTFLoader==="undefined")return;
  const loader=new GLTFLoader();
  try{if(typeof MeshoptDecoder!=="undefined")loader.setMeshoptDecoder(MeshoptDecoder);}catch(e){console.warn("meshopt no disponible",e);}
  const keys=Object.keys(CAR_DATA);
  let pending=keys.length,finished=false;
  const finish=()=>{if(finished)return;finished=true;
    if(Object.keys(carLib.models).length){carLib.ready=true;
      try{swapAllCars();}catch(e){console.warn("swap coches",e);}}
    window.__carsReady=carLib.ready;};
  setTimeout(finish,25000);
  const doneOne=()=>{if(--pending<=0)finish();};
  keys.forEach((key,ki)=>{setTimeout(()=>{
    try{loader.parse(dataUriToBuffer(CAR_DATA[key]),"",gltf=>{
      carLib.models[key]=gltf.scene;doneOne();
    },err=>{console.warn("coche no cargado",key,err);doneOne();});
    }catch(e){console.warn("coche no cargado",key,e);doneOne();}
  },ki*30);});
}
function makeModelCarMesh(type,color){
  const t=CAR_TYPES[type];
  if(!t.model||!carLib.models[t.model])return null;
  const inner=carLib.models[t.model].clone(true);
  const wrap=new THREE.Group();wrap.add(inner);
  inner.rotation.y=Math.PI; // el modelo mira a -Z; el juego avanza a +Z
  const box=new THREE.Box3().setFromObject(wrap);
  const size=box.getSize(new THREE.Vector3());
  const scale=t.len/Math.max(size.z,0.001);
  wrap.scale.setScalar(scale);
  const box2=new THREE.Box3().setFromObject(wrap);
  const center=box2.getCenter(new THREE.Vector3());
  inner.position.x-=center.x/scale;inner.position.z-=center.z/scale;
  inner.position.y-=box2.min.y/scale;
  const g=new THREE.Group();g.add(wrap);
  const paintColor=type==="policia"?0xf4f6f8:type==="taxi"?0xffd23f:color;
  let paint=null,optics=null;
  const wheelNodes=[];
  wrap.traverse(o=>{
    if(o.isMesh){
      o.castShadow=true;o.receiveShadow=true;
      if(o.material){
        o.material=o.material.clone();
        const n=(o.material.name||"").toLowerCase();
        if(n.startsWith("body")){paint=o.material;
          o.material.color.setHex(paintColor);
          o.material.roughness=0.3;o.material.metalness=0.45;
          o.material.envMap=window.__envTex;o.material.envMapIntensity=1.5;}
        else if(n.startsWith("glass")){o.material.envMap=window.__envTex;
          o.material.envMapIntensity=1.9;o.material.roughness=0.08;}
        else if(n.startsWith("optics")){optics=o.material;}
        else if(n.startsWith("wheel")||n.startsWith("wheek")){o.material.roughness=0.9;}
      }
    }
    if(/wheel/i.test(o.name||"")&&o.isMesh)wheelNodes.push(o);
  });
  g.updateMatrixWorld(true);
  const wheels=[];
  for(const wn of wheelNodes){
    const wp=new THREE.Vector3();wn.getWorldPosition(wp);
    const pivot=new THREE.Group();pivot.position.copy(wp);g.add(pivot);
    pivot.attach(wn);
    wheels.push({group:pivot,steer:wp.z>0,r:0.36});
  }
  // distintivos de marca inventada: morro y trasera
  const badgeMat=brandBadge(t.brand,t.name.replace(t.brand+" ",""));
  const badgeF=new THREE.Mesh(new THREE.PlaneGeometry(1.15,0.29),badgeMat);
  badgeF.position.set(0,0.66,t.len/2-0.16);g.add(badgeF);
  const badgeR=new THREE.Mesh(new THREE.PlaneGeometry(1.3,0.33),badgeMat);
  badgeR.position.set(0,0.84,-t.len/2+0.14);badgeR.rotation.y=Math.PI;g.add(badgeR);
  if(plateMats.length<8)plateMats.push(new THREE.MeshBasicMaterial({map:plateTex()}));
  const plate=new THREE.Mesh(new THREE.PlaneGeometry(0.62,0.18),pick(plateMats));
  plate.position.set(0,0.52,-t.len/2+0.12);plate.rotation.y=Math.PI;g.add(plate);
  const plateF=plate.clone();plateF.rotation.y=0;
  plateF.position.set(0,0.42,t.len/2-0.14);g.add(plateF);
  if(type==="policia"){
    const stripeM=new THREE.MeshStandardMaterial({color:0x1a3a8f,roughness:0.4,metalness:0.3});
    [-1,1].forEach(sd=>{
      const stripe=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.34,t.len*0.82),stripeM);
      stripe.position.set(sd*(t.wid/2+0.03),0.72,0);g.add(stripe);
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.7,0.5),
        new THREE.MeshBasicMaterial({map:signTex("POLICÍA","#f4f6f8","#1a3a8f"),transparent:true}));
      sign.position.set(sd*(t.wid/2+0.06),1.02,-0.1);
      sign.rotation.y=sd>0?Math.PI/2:-Math.PI/2;g.add(sign);
    });
    const barBase=new THREE.Mesh(new THREE.BoxGeometry(1.35,0.09,0.44),darkTrimMat);
    barBase.position.set(0,1.62,-0.15);g.add(barBase);
    const barM1=new THREE.MeshBasicMaterial({color:0x661122});
    const barM2=new THREE.MeshBasicMaterial({color:0x112266});
    const b1=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.17,0.4),barM1);
    b1.position.set(-0.34,1.75,-0.15);g.add(b1);
    const b2=new THREE.Mesh(new THREE.BoxGeometry(0.6,0.17,0.4),barM2);
    b2.position.set(0.34,1.75,-0.15);g.add(b2);
    g.userData.lightbar=[barM1,barM2];
    g.userData.sirenGlows=[addGlow(-0.34,1.88,-0.15,3.4,0xff2244,0,g),
                           addGlow(0.34,1.88,-0.15,3.4,0x2266ff,0,g)];
  }
  if(type==="taxi"){
    const sign=new THREE.Mesh(new THREE.BoxGeometry(0.85,0.27,0.32),
      new THREE.MeshBasicMaterial({map:signTex("TAXI","#ffd23f","#16181c")}));
    sign.position.set(0,1.62,-0.15);g.add(sign);
  }
  // puerta del conductor articulada (robo de coche v0.5): panel fino sobre el lateral
  const doorPivot=new THREE.Group();
  doorPivot.position.set(-t.wid/2-0.015,0.82,0.68);
  const doorPaint=paint?paint.clone():new THREE.MeshStandardMaterial({color:paintColor,roughness:0.32,metalness:0.45,envMap:window.__envTex,envMapIntensity:1.4});
  const doorPanel=new THREE.Mesh(new THREE.BoxGeometry(0.055,0.74,1.18),doorPaint);
  doorPanel.position.set(0,-0.1,-0.59);doorPanel.castShadow=true;doorPivot.add(doorPanel);
  const doorGlass=new THREE.Mesh(new THREE.BoxGeometry(0.045,0.42,1.02),glassMat);
  doorGlass.position.set(0,0.48,-0.56);doorPivot.add(doorGlass);
  const doorHandle=new THREE.Mesh(new THREE.BoxGeometry(0.05,0.05,0.26),chromeMat);
  doorHandle.position.set(-0.05,0.16,-1.0);doorPivot.add(doorHandle);
  g.add(doorPivot);g.userData.doorPivot=doorPivot;
  addBlob(g,t.wid+0.7,t.len+0.7,0.03);
  if(optics){optics.emissive=new THREE.Color(0xffe9bb);optics.emissiveIntensity=0.25;}
  g.userData.headMat=optics;g.userData.tailMat=optics;
  g.userData.lodDetail=wheels.map(w=>w.group);
  g.userData.lodFar=[badgeF,badgeR,plate,plateF];
  return {group:g,wheels,paint};
}
function swapAllCars(){
  for(const car of cars){
    if(car.type==="moto")continue;
    const built=makeModelCarMesh(car.type,car.color);
    if(!built)continue;
    scene.remove(car.mesh);
    car.mesh=built.group;car.wheels=built.wheels;car.paint=built.paint;
    car.door=built.group.userData.doorPivot||null;car.headMat=built.group.userData.headMat;
    if(car.driverArchetype)addDriverVisual(car);
    car.tailMat=built.group.userData.tailMat;
    car.mesh.position.copy(car.pos);car.mesh.rotation.y=car.heading;
    car.dmgOverlay=null;applyCarDamageVisual(car);
    scene.add(car.mesh);
  }
  window.__carsReady=true;
}
const cars=[];
function spawnCar(type,x,z,heading,color,opts){
  opts=opts||{};
  const built=makeCarMesh(type,color);
  const car={id:carIdSeq++,type,color,pos:new THREE.Vector3(x,0,z),heading:heading||0,
    speed:0,steer:0,health:100,fuel:opts.fuel!==undefined?opts.fuel:rand(38,92),parts:freshCarParts(),dmgOverlay:null,mesh:built.group,wheels:built.wheels,paint:built.paint,
    role:opts.role||"parked",door:built.group.userData.doorPivot||null,doorOpen:0,prevSpeed:0,headMat:built.group.userData.headMat,tailMat:built.group.userData.tailMat,braking:false,
    ai:null,smokeT:0,owned:!!opts.owned,missionTag:opts.missionTag||null,
    driverArchetype:opts.driverArchetype||null,driverName:opts.driverName||null,
    carjacking:false,driverMesh:null};
  if(!car.driverArchetype&&!car.owned&&!car.missionTag&&car.type!=="moto"&&
     (car.role==="traffic"||(car.role==="parked"&&Math.random()<0.3))){
    const roll=Math.random();
    car.driverArchetype=roll<0.58?"ciudadano":roll<0.78?"valiente":roll<0.92?"banda":"comerciante";
    car.driverName=pick(NPC_NAMES);
  }
  if(car.driverArchetype)addDriverVisual(car);
  car.mesh.position.copy(car.pos); car.mesh.rotation.y=car.heading;
  scene.add(car.mesh); cars.push(car);
  return car;
}
function removeCar(car){
  scene.remove(car.mesh);
  const i=cars.indexOf(car); if(i>=0)cars.splice(i,1);
}
function carForward(car){return {x:Math.sin(car.heading),z:Math.cos(car.heading)};}

/* Faro real del coche del jugador (un solo spotlight) */
const headSpot=new THREE.SpotLight(0xffe9bb,0,55,0.62,0.55,1.1);
scene.add(headSpot);scene.add(headSpot.target);
const headConeMat=new THREE.MeshBasicMaterial({color:0xffedb8,transparent:true,opacity:0,
  blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const headCone=new THREE.Mesh(new THREE.ConeGeometry(1.9,10,18,1,true),headConeMat);
headCone.visible=false;scene.add(headCone);
function updateHeadlight(night){
  const car=player.car;
  const on=car&&night>0.3;
  headSpot.intensity=on?185:0;
  headCone.visible=!!on;
  if(!on)return;
  const f=carForward(car);
  headSpot.position.set(car.pos.x+f.x*1.6,0.95,car.pos.z+f.z*1.6);
  headSpot.target.position.set(car.pos.x+f.x*34,0,car.pos.z+f.z*34);
  headConeMat.opacity=0.018+night*0.028;
  headCone.position.set(car.pos.x+f.x*6.4,0.8,car.pos.z+f.z*6.4);
  headCone.rotation.set(Math.PI/2+0.06,0,0);
  headCone.rotateY(0);
  headCone.rotation.order="YXZ";
  headCone.rotation.y=car.heading;
  headCone.rotation.x=-Math.PI/2+0.05;
}

/* Conductor visible sentado (v0.5): torso y cabeza tras el cristal */
function addDriverVisual(car){
  if(car.driverMesh||car.type==="moto")return;
  const g=new THREE.Group();
  const shirtCol=car.driverArchetype==="banda"?0xff409f:pick([0x2a7fd8,0xf4f6f8,0xffd23f,0x2e9e5b,0xff7a45]);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.21,0.34,4,9),
    new THREE.MeshStandardMaterial({color:shirtCol,roughness:0.9}));
  torso.scale.set(1.15,1,0.72);torso.position.y=0.32;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.145,13,11),
    new THREE.MeshStandardMaterial({color:pick([0xf2c49b,0xc98a5e,0x8a5a3a]),roughness:0.65}));
  head.scale.set(0.92,1.08,0.98);head.position.y=0.78;g.add(head);
  const hair=new THREE.Mesh(new THREE.SphereGeometry(0.152,13,9,0,Math.PI*2,0,Math.PI*0.55),
    new THREE.MeshStandardMaterial({color:pick([0x1c1410,0x4a2c14,0xd8b25a]),roughness:0.9}));
  hair.position.set(0,0.8,-0.012);hair.rotation.x=-0.16;g.add(hair);
  if(car.driverArchetype==="banda"){
    const band=new THREE.Mesh(new THREE.TorusGeometry(0.15,0.035,7,16),
      new THREE.MeshStandardMaterial({color:0xff409f,roughness:0.8}));
    band.rotation.x=Math.PI/2-0.25;band.position.y=0.86;g.add(band);
  }
  g.position.set(-0.38,0.62,0.12);
  car.mesh.add(g);car.driverMesh=g;
}
function removeDriverVisual(car){
  if(car.driverMesh){car.mesh.remove(car.driverMesh);car.driverMesh=null;}
}

/* Coches aparcados repartidos por la ciudad */
function spawnParkedCars(){
  const spots=[
    ["deportivo",PLACES.spawn.x+8,PLACES.spawn.z+6,0.2,0xe23b3b],
    ["berlina",68,-16,Math.PI,0x2a7fd8],["suv",-32,44,0,0xf2f2f2],
    ["moto",44,-52,1.2,0xff409f],["furgoneta",-118,80,Math.PI/2,0xc0c8d0],
    ["taxi",28,8,0,0xffd23f],["berlina",-88,-52,Math.PI,0x22262c],
    ["suv",88,44,0,0x2e9e5b],["deportivo",-52,-98,0.3,0xff7a45],
    ["berlina",112,-88,Math.PI,0x9b59d0],["moto",-66,20,2.4,0x19c8a8],
    ["furgoneta",132,-132,0,0xf2f2f2],["suv",-148,150,Math.PI/2,0x8a5a30],
    ["berlina",12,128,0,0x19c8a8],["taxi",-102,128,Math.PI,0xffd23f],
    ["deportivo",148,32,Math.PI,0x22262c],["berlina",-142,-140,0,0xe23b3b],
    ["suv",72,150,Math.PI,0x2a7fd8]
  ];
  spots.forEach(([t,x,z,h,c])=>spawnCar(t,x,z,h,c,{role:"parked"}));
  for(const city of CITIES){
    if(city.name==="MADRID")continue;
    for(let i=0;i<5;i++){
      const offs=[-0.62,-0.31,0,0.31,0.62].map(f=>f*city.r);
      spawnCar(pick(["berlina","compacto","familiar","suv","pickup","taxi","deportivo","moto"]),
        city.x+pick(offs)+5.4,city.z+rand(-city.r*0.6,city.r*0.6),
        Math.random()<0.5?0:Math.PI,pick(CAR_COLORS),{role:"parked"});
    }
  }
}
spawnParkedCars();

await bootPhase(72,"Tráfico y peatones");
/* ---------- Tráfico: circula por carriles del entramado ---------- */
function trafficPath(){
  // ruta: entre nodos cercanos al jugador o vuelta a la manzana local
  const near=nearestNode(player.pos.x,player.pos.z);
  const options=[near,...(ROAD_GRAPH[near]||[])];
  const a=pick(options);
  const dests=ROAD_GRAPH[a]||[near];
  const b=pick(dests);
  const A=ROAD_NODES[a],B=ROAD_NODES[b];
  const dir=Math.random()<0.5?1:-1;
  const from=dir>0?A:B,to=dir>0?B:A;
  const ang=Math.atan2(to.x-from.x,to.z-from.z);
  const lane=3.6;
  const off={x:Math.cos(ang)*lane,z:-Math.sin(ang)*lane};
  const pts=[];
  for(let i=0;i<=6;i++){
    const t=i/6;
    pts.push({x:from.x+(to.x-from.x)*t+off.x,z:from.z+(to.z-from.z)*t+off.z});
  }
  return pts;
}
function makeTrafficCar(){
  const type=pick(["berlina","berlina","compacto","familiar","suv","pickup","taxi","furgoneta","deportivo"]);
  const path=trafficPath();
  const t=rand(0.15,0.85);
  const seg=Math.min(5,Math.floor(t*6)),lt=t*6-seg;
  const x=path[seg].x+(path[seg+1].x-path[seg].x)*lt;
  const z=path[seg].z+(path[seg+1].z-path[seg].z)*lt;
  if(dist2d(x,z,player.pos.x,player.pos.z)<46)
    return makeTrafficCarRetry(type,path);
  const heading=Math.atan2(path[seg+1].x-path[seg].x,path[seg+1].z-path[seg].z);
  const car=spawnCar(type,x,z,heading,pick(CAR_COLORS),{role:"traffic"});
  car.ai={path,wp:seg+1,cruise:rand(15,23)};
  car.speed=car.ai.cruise*0.8;
  return car;
}
function makeTrafficCarRetry(type,path){
  const p=path[0];
  const heading=Math.atan2(path[1].x-path[0].x,path[1].z-path[0].z);
  const car=spawnCar(type,p.x,p.z,heading,pick(CAR_COLORS),{role:"traffic"});
  car.ai={path,wp:1,cruise:rand(15,23)};
  car.speed=car.ai.cruise*0.8;
  return car;
}
function nearest(v,arr){let best=arr[0],bd=1e9;for(const a of arr){const d=Math.abs(a-v);if(d<bd){bd=d;best=a;}}return best;}
const trafficCars=[];
function updateTraffic(dt){
  const want=q().traffic;
  while(trafficCars.length<want)trafficCars.push(makeTrafficCar());
  while(trafficCars.length>want){const c=trafficCars.pop();if(c!==player.car)removeCar(c);}
  for(const car of trafficCars){
    if(car===player.car||car.role!=="traffic"||car.carjacking)continue;
    const dPlayer=dist2d(car.pos.x,car.pos.z,player.pos.x,player.pos.z);
    if(dPlayer>520){ // reciclar cerca del jugador
      const fresh=makeTrafficCar();
      car.pos.copy(fresh.pos);car.heading=fresh.heading;car.ai=fresh.ai;car.speed=fresh.speed;
      removeCar(fresh);
      syncCarMesh(car,dt);continue;
    }
    const target=car.ai.path[car.ai.wp];
    if(!target){car.ai.path=trafficPath();car.ai.wp=1;continue;}
    const desired=Math.atan2(target.x-car.pos.x,target.z-car.pos.z);
    let dh=desired-car.heading;
    while(dh>Math.PI)dh-=Math.PI*2;while(dh<-Math.PI)dh+=Math.PI*2;
    car.heading+=clamp(dh,-dt*1.7,dt*1.7);
    car.steer=clamp(dh*1.8,-1,1);
    if(dist2d(car.pos.x,car.pos.z,target.x,target.z)<13){
      car.ai.wp++;
      if(car.ai.wp>=car.ai.path.length){car.ai.path=trafficPath();car.ai.wp=1;}
    }
    const f=carForward(car);
    let blocked=false;
    const ahead={x:car.pos.x+f.x*11,z:car.pos.z+f.z*11};
    if(dist2d(ahead.x,ahead.z,player.pos.x,player.pos.z)<5.4)blocked=true;
    for(const o of cars){if(o===car)continue;
      if(dist2d(ahead.x,ahead.z,o.pos.x,o.pos.z)<4.8){blocked=true;break;}}
    for(const p of peds){if(dist2d(ahead.x,ahead.z,p.pos.x,p.pos.z)<3.6){blocked=true;break;}}
    // semáforos de Madrid: parar en rojo según el eje de marcha
    if(!blocked&&Math.abs(car.pos.x)<250&&Math.abs(car.pos.z)<250){
      const ph=(performance.now()/1000)%14;
      const vertical=Math.abs(Math.cos(car.heading))>0.7;
      const red=vertical?(ph>=7.4):(ph<6);
      if(red){
        const ax=car.pos.x+f.x*13,az=car.pos.z+f.z*13;
        const nearCross=vertical?STREETS.some(z=>Math.abs(az-z)<9):AVENUES.some(x=>Math.abs(ax-x)<9);
        if(nearCross)blocked=true;
      }
    }
    car.braking=blocked&&car.speed>2;
    const inCity=nearestCity(car.pos.x,car.pos.z).dist<0;
    const cruise=inCity?Math.min(car.ai.cruise,13):car.ai.cruise;
    const tgt=blocked?0:cruise*(Math.abs(dh)>0.7?0.45:1);
    car.speed+=clamp(tgt-car.speed,-17*dt,8*dt);
    car.pos.x+=f.x*car.speed*dt;car.pos.z+=f.z*car.speed*dt;
    collideCircle(car.pos,1.5,0);
    syncCarMesh(car,dt);
  }
}
function syncCarMesh(car,dt){
  car.mesh.position.copy(car.pos);
  car.mesh.rotation.order="YXZ";
  car.mesh.rotation.y=car.heading;
  // suspensión: cabeceo al acelerar/frenar y balanceo al girar
  const accel=dt>0?(car.speed-(car.prevSpeed||0))/dt:0;
  car.prevSpeed=car.speed;
  const pitchT=clamp(-accel*0.0035,-0.045,0.045);
  const rollT=clamp(car.steer*Math.abs(car.speed)*0.0016,-0.05,0.05);
  car.mesh.rotation.x=lerp(car.mesh.rotation.x||0,pitchT,clamp(dt*7,0,1));
  if(car.type!=="moto")car.mesh.rotation.z=lerp(car.mesh.rotation.z||0,rollT,clamp(dt*7,0,1));
  car.mesh.position.y=Math.sin(performance.now()/90+car.id*7)*0.006*clamp(Math.abs(car.speed)/18,0,1);
  // puerta
  if(car.door){
    car.doorOpen=lerp(car.doorOpen,car.doorTarget||0,clamp(dt*9,0,1));
    car.door.rotation.y=-car.doorOpen*1.05;
  }
  const spin=car.speed*dt/0.36;
  for(const w of car.wheels){
    w.group.rotation.x+=spin;
    if(w.steer)w.group.rotation.y=car.steer*0.5;
  }
  // humo si está dañado
  if(car.health<45&&Math.random()<dt*14)spawnSmoke(car.pos.x,1.1,car.pos.z,car.health<22);
  // luces: freno y faros según la noche
  const lightI=Math.max(car.braking?2.4:0,(window.__night||0)>0.3?2.2:0.25);
  if(car.tailMat)car.tailMat.emissiveIntensity=lightI;
  if(car.headMat&&car.headMat!==car.tailMat)
    car.headMat.emissiveIntensity=(window.__night||0)>0.3?2.6:0.12;
  // sirenas
  const lb=car.mesh.userData.lightbar;
  if(lb){
    const on=car.role==="police"&&S.stars>0;
    const phase=Math.floor(performance.now()/180)%2===0;
    lb[0].color.setHex(on&&phase?0xff2244:0x661122);
    lb[1].color.setHex(on&&!phase?0x2266ff:0x112266);
    const sg=car.mesh.userData.sirenGlows;
    if(sg){sg[0].material.opacity=on&&phase?0.55:0;sg[1].material.opacity=on&&!phase?0.55:0;}
  }
}
/* Humo simple con sprites reutilizados */
const smokePool=[];
{
  const tex=canvasTex(64,64,(g)=>{const gr=g.createRadialGradient(32,32,4,32,32,30);
    gr.addColorStop(0,"rgba(200,200,200,.85)");gr.addColorStop(1,"rgba(200,200,200,0)");
    g.fillStyle=gr;g.fillRect(0,0,64,64);});
  for(let i=0;i<40;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,opacity:0,depthWrite:false}));
    sp.visible=false; sp.userData={life:0}; scene.add(sp); smokePool.push(sp);
  }
}
function spawnSmoke(x,y,z,dark){
  const sp=smokePool.find(s=>s.userData.life<=0); if(!sp)return;
  sp.position.set(x+rand(-.3,.3),y,z+rand(-.3,.3));
  sp.scale.setScalar(rand(0.7,1.2)); sp.visible=true;
  sp.material.color.setHex(dark?0x333333:0xbbbbbb);
  sp.userData.life=rand(0.9,1.6);
}
function updateSmoke(dt){
  for(const sp of smokePool){
    if(sp.userData.life<=0)continue;
    sp.userData.life-=dt;
    sp.position.y+=dt*2.2; sp.scale.addScalar(dt*2.4);
    sp.material.opacity=clamp(sp.userData.life,0,0.55);
    if(sp.userData.life<=0)sp.visible=false;
  }
}

/* ---------- Peatones ---------- */
const peds=[];
const PED_SKINS=[0xf2c49b,0xc98a5e,0x8a5a3a,0x6e4530];
let npcSeq=1;
function gangAt(x,z){
  let best=null,bd=1e9;
  for(const g of GANGS){const d=dist2d(x,z,g.x,g.z);if(d<g.r&&d<bd){bd=d;best=g;}}
  return best;
}
function assignNPC(ped,force){
  const gang=gangAt(ped.pos.x,ped.pos.z);
  let arch=force;
  if(!arch){
    const cycle=ped.id%10;
    if(cycle===4||cycle===6)arch=gang?"banda":"valiente";
    else if(cycle===2||cycle===9)arch="valiente";
    else if(cycle===3||cycle===8)arch="comerciante";
    else arch="ciudadano";
    if(gang&&cycle===0)arch="banda";
  }
  ped.archetype=arch;
  ped.gang=arch==="banda"?(gang||GANGS[ped.id%GANGS.length]):null;
  ped.name=ped.name||pick(NPC_NAMES);
  ped.health=100;ped.armed=arch==="banda"&&Math.random()<0.5;
  ped.hostileT=0;ped.fearT=0;ped.callT=0;ped.punchCd=0;ped.shootCd=rand(0.4,1.2);
  ped.looted=false;ped.shots=0;ped.nearMissCd=0;ped.talked=false;
  refreshNPCVisual(ped);
  return ped;
}
function refreshNPCVisual(ped){
  if(!ped.mesh||!ped.mesh.group)return;
  if(ped.marker&&ped.marker.parent)ped.marker.parent.remove(ped.marker);
  const g=new THREE.Group();
  if(ped.archetype==="banda"&&ped.gang){
    const band=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.038,7,18),
      new THREE.MeshStandardMaterial({color:ped.gang.color,roughness:0.8}));
    band.rotation.x=Math.PI/2-0.22;band.position.y=1.82;g.add(band);
    const arm=new THREE.Mesh(new THREE.TorusGeometry(0.085,0.03,6,14),
      band.material);
    arm.position.set(0.31,1.34,0);arm.rotation.z=0.25;g.add(arm);
  }
  if(ped.archetype==="comerciante"){
    const badge=new THREE.Mesh(new THREE.BoxGeometry(0.16,0.1,0.02),
      new THREE.MeshStandardMaterial({color:0xffd23f,roughness:0.5,emissive:0x664d00,emissiveIntensity:0.4}));
    badge.position.set(0.14,1.38,0.24);g.add(badge);
  }
  const gun=new THREE.Group();
  const gunBody=new THREE.Mesh(new THREE.BoxGeometry(0.07,0.13,0.36),
    new THREE.MeshStandardMaterial({color:0x14181e,roughness:0.35,metalness:0.65}));
  gun.add(gunBody);
  const muzzle=addGlow(0,0.02,0.32,0.85,0xffc46b,0,gun);
  gun.position.set(0.34,1.28,0.34);gun.visible=false;g.add(gun);
  ped.gunMesh=gun;ped.muzzle=muzzle;
  ped.marker=g;ped.mesh.group.add(g);
}
function makePed(){
  const mesh=makePerson({skin:pick(PED_SKINS),
    shirt:pick([0xff5d73,0xffd23f,0x19c8d8,0xf4f6f8,0x7dffb0,0xff9ecb,0x2a7fd8,0xff7a45]),
    pants:pick([0x24304a,0x3a3f47,0x6e4530,0xf2e8d8]),hair:pick([0x1c1410,0x4a2c14,0xd8b25a,0x222222]),
    dress:Math.random()<0.22,longHair:Math.random()<0.4,shorts:Math.random()<0.3,
    shades:Math.random()<0.35,cap:Math.random()<0.2?pick([0xff409f,0x19c8d8,0xffd23f]):null,
    backpack:Math.random()<0.22?pick([0xe2574c,0x2a7fd8,0x2e9e5b]):null,
    shoes:pick([0xf4f6f8,0x22262c,0xff5d73,0x19c8d8])});
  mesh.baseY=0.16;scene.add(mesh.group);
  const ped={id:npcSeq++,mesh,pos:new THREE.Vector3(),heading:rand(0,6.28),speed:rand(1.1,1.7),
             state:"walk",timer:rand(2,7),down:0,home:null,name:pick(NPC_NAMES),
             temperament:((peds.length*37)%100)/100};
  respawnPed(ped,true);
  assignNPC(ped);
  if(charLib.ready){
    const female=Math.random()<0.45;
    ped.mesh=swapPersonMesh(ped.mesh,
      female?pick(PED_MODELS_F):pick(PED_MODELS_M),null,rand(1.62,1.86),
      pick([null,null,0xd8e2ea,0xf2d8b8,0xcfe8d8,0xe8d8f2]));
    ped.mesh.baseY=0.16;
    refreshNPCVisual(ped);
  }
  peds.push(ped); return ped;
}
function respawnPed(ped,anywhere){
  const {city}=nearestCity(player.pos.x,player.pos.z);
  for(let tries=0;tries<24;tries++){
    let x,z;
    if(city.name==="MADRID"){
      const vertical=Math.random()<0.5;
      if(vertical){x=pick(AVENUES)+(Math.random()<.5?-1:1)*(ROAD_W/2+2.2);z=rand(-215,215);}
      else{z=pick(STREETS)+(Math.random()<.5?-1:1)*(ROAD_W/2+2.2);x=rand(-215,215);}
    }else{
      const offs=[-0.62,-0.31,0,0.31,0.62].map(f=>f*city.r);
      if(Math.random()<0.5){x=city.x+pick(offs)+8.6;z=city.z+rand(-city.r*0.7,city.r*0.7);}
      else{z=city.z+pick(offs)+8.6;x=city.x+rand(-city.r*0.7,city.r*0.7);}
    }
    const d=dist2d(x,z,player.pos.x,player.pos.z);
    if(anywhere||(d>26&&d<150)){ped.pos.set(x,0,z);ped.down=0;ped.state="walk";
      ped.mesh.animState="walk";ped.mesh.group.rotation.x=0;
      if(ped.archetype&&!ped.keepArchetype)assignNPC(ped);
      return;}
  }
  ped.pos.set(city.x+14,0,city.z+14);
}
/* --- Reacciones y combate NPC (v0.5) --- */
const tracers=[];
function spawnTracer(x1,y1,z1,x2,y2,z2){
  const geo=new THREE.BufferGeometry().setFromPoints(
    [new THREE.Vector3(x1,y1,z1),new THREE.Vector3(x2,y2,z2)]);
  const line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xffd98a,transparent:true,opacity:0.95}));
  scene.add(line);tracers.push({line,life:0.09});
}
function updateTracers(dt){
  for(let i=tracers.length-1;i>=0;i--){
    tracers[i].life-=dt;
    tracers[i].line.material.opacity=Math.max(0,tracers[i].life/0.09);
    if(tracers[i].life<=0){scene.remove(tracers[i].line);tracers[i].line.geometry.dispose();tracers.splice(i,1);}
  }
}
function hasLineOfSight(x1,z1,x2,z2){
  const d=dist2d(x1,z1,x2,z2),steps=Math.max(1,Math.floor(d/3));
  for(let i=1;i<steps;i++){
    const t=i/steps,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
    for(const c of collidersNear(x,z))
      if(c.h>1.6&&x>c.x1&&x<c.x2&&z>c.z1&&z<c.z2)return false;
  }
  return true;
}
function npcShoot(ped){
  ped.shots++;S.shotsFired++;
  ped.state="shoot";ped.mesh.animState="shoot";ped.mesh.actionT=0;
  if(ped.gunMesh)ped.gunMesh.visible=true;
  if(ped.muzzle)ped.muzzle.material.opacity=0.95;
  shotSound();
  const sx=ped.pos.x+Math.sin(ped.heading)*0.55,sz=ped.pos.z+Math.cos(ped.heading)*0.55;
  const tgt=netNearestTarget(ped.pos.x,ped.pos.z);
  const d=dist2d(ped.pos.x,ped.pos.z,tgt.x,tgt.z);
  const hitChance=clamp(0.72-d*0.016-(Math.abs(tgt.speed)>5?0.18:0)-(!tgt.partner&&player.crouch?0.16:0),0.14,0.72);
  const los=hasLineOfSight(ped.pos.x,ped.pos.z,tgt.x,tgt.z);
  const hit=los&&Math.random()<hitChance&&!tgt.inCar;
  const tx=tgt.x+rand(-0.7,0.7),tz=tgt.z+rand(-0.7,0.7);
  spawnTracer(sx,1.42,sz,hit?tgt.x:tx,1.25,hit?tgt.z:tz);
  if(hit){if(tgt.partner)netSend({t:"hurt",n:rand(5,11)});else damagePlayer(rand(5,11));}
  else if(los&&tgt.inCar&&!tgt.partner&&player.car&&Math.random()<0.5)damageCar(player.car,4);
  alarmWitnesses(ped.pos.x,ped.pos.z,"shot",ped);
}
function makeHostile(ped,secs){
  if(ped.down>0)return;
  ped.hostileT=Math.max(ped.hostileT||0,secs||14);
  ped.state=ped.armed?"aim":"fight";
  ped.mesh.animState=ped.armed?"aim":"run";
}
function alarmWitnesses(x,z,kind,victim){
  for(const ped of peds){
    if(ped===victim||ped.down>0)continue;
    const d=dist2d(ped.pos.x,ped.pos.z,x,z);
    const radius=kind==="shot"?58:36;
    if(d>radius)continue;
    if(ped.archetype==="banda"){
      const gangVictim=victim&&victim.archetype==="banda"&&victim.gang&&ped.gang&&victim.gang.name===ped.gang.name;
      const inTerritory=ped.gang&&dist2d(x,z,ped.gang.x,ped.gang.z)<ped.gang.r;
      if((gangVictim||inTerritory)&&(kind==="assault"||kind==="carjack"||kind==="shot")&&S.gangPeaceT<=0)
        makeHostile(ped,16);
      else if(kind==="shot"&&d<18)makeHostile(ped,10);
      continue;
    }
    if(ped.archetype==="valiente"&&d<15&&(kind==="assault"||kind==="carjack")){
      makeHostile(ped,12);continue;
    }
    // ciudadano / comerciante: graba, mira, huye y llama a la policía
    if(kind==="shot"||d<9){ped.state="flee";ped.mesh.animState="flee";ped.fearT=4;
      ped.heading=Math.atan2(ped.pos.x-x,ped.pos.z-z);}
    else if(ped.temperament<0.52){ped.state="film";ped.mesh.animState="film";
      ped.heading=Math.atan2(x-ped.pos.x,z-ped.pos.z);ped.timer=Math.max(ped.timer,3);}
    else if(ped.temperament<0.8){ped.state="watch";ped.mesh.animState="watch";
      ped.heading=Math.atan2(x-ped.pos.x,z-ped.pos.z);ped.timer=Math.max(ped.timer,2.5);}
    else{ped.state="flee";ped.mesh.animState="flee";ped.fearT=3.5;
      ped.heading=Math.atan2(ped.pos.x-x,ped.pos.z-z);}
    if(kind==="assault"||kind==="carjack"||kind==="shot")
      ped.callT=Math.max(ped.callT||0,rand(2.2,4));
  }
}
function damageNPC(ped,n,cause){
  if(!ped||ped.down>0)return;
  ped.health-=n;
  ped.mesh.animState="hit";ped.mesh.actionT=0;
  punchSound();
  const away=Math.atan2(ped.pos.x-player.pos.x,ped.pos.z-player.pos.z);
  ped.pos.x+=Math.sin(away)*0.55;ped.pos.z+=Math.cos(away)*0.55;
  if(ped.health<=0){
    ped.down=ped.archetype==="banda"?9:7;ped.state="down";ped.hostileT=0;
    if(!ped.looted){ped.looted=true;const loot=randi(8,42);S.money+=loot;
      toast(ped.name+" cae · +$"+loot);updateHUD();}
    alarmWitnesses(ped.pos.x,ped.pos.z,"assault",ped);
    return;
  }
  if(ped.archetype==="banda"||ped.archetype==="valiente"){
    makeHostile(ped,16);
    subtitle(ped.name,ped.archetype==="banda"?"¡Te has metido con la banda equivocada!":"¡Eh! ¡Eso no se hace!",2.6);
  }else{
    ped.state="flee";ped.mesh.animState="flee";ped.fearT=5;ped.callT=2.5;
    ped.heading=away;
    subtitle(ped.name,"¡Socorro! ¡Que alguien llame a la policía!",2.6);
  }
  alarmWitnesses(ped.pos.x,ped.pos.z,"assault",ped);
}
function updatePeds(dt){
  const want=q().peds;
  while(peds.length<want)makePed();
  while(peds.length>want){const p=peds.pop();scene.remove(p.mesh.group);}
  S.gangPeaceT=Math.max(0,S.gangPeaceT-dt);
  updateTracers(dt);
  for(const ped of peds){
    if(ped.mesh.actionT!==undefined)ped.mesh.actionT+=dt;
    if(ped.muzzle&&ped.muzzle.material.opacity>0)
      ped.muzzle.material.opacity=Math.max(0,ped.muzzle.material.opacity-dt*9);
    if(ped.down>0){
      ped.down-=dt;
      const k=clamp(1-ped.down/0.7,0,1);
      ped.mesh.group.rotation.x=-Math.PI/2*0.92*Math.min(1,k+0.35);
      ped.mesh.group.position.set(ped.pos.x,0.25,ped.pos.z);
      if(ped.gunMesh)ped.gunMesh.visible=false;
      if(ped.down<=0){ped.mesh.group.rotation.x=0;ped.health=100;respawnPed(ped,false);}
      continue;
    }
    ped.mesh.group.rotation.x=0;
    const dPlayer=dist2d(ped.pos.x,ped.pos.z,player.pos.x,player.pos.z);
    if(dPlayer>175&&ped.hostileT<=0&&(!dialogue||dialogue.ped!==ped)){respawnPed(ped,false);continue;}
    ped.timer-=dt;ped.punchCd-=dt;ped.shootCd-=dt;ped.nearMissCd-=dt;
    ped.fearT=Math.max(0,(ped.fearT||0)-dt);
    if(ped.callT>0){
      ped.callT-=dt;
      if(ped.callT<=0&&S.playTime-S.lastCrime<14&&S.stars<5){
        addStars(1,"Un testigo ha llamado a la policía.");
        ped.state="film";ped.mesh.animState="film";
      }
    }
    // hablando contigo: se queda, te mira y gesticula
    if(dialogue&&dialogue.ped===ped){
      ped.heading=angleLerp(ped.heading,Math.atan2(player.pos.x-ped.pos.x,player.pos.z-ped.pos.z),clamp(dt*6,0,1));
      ped.state="talk";ped.mesh.animState="chat";
      ped.mesh.group.position.copy(ped.pos);ped.mesh.group.rotation.y=ped.heading;
      animatePerson(ped.mesh,0,dt);continue;
    }
    // hostil: pelea a puños o dispara según arquetipo
    if(ped.hostileT>0){
      ped.hostileT-=dt;
      const tgt=netNearestTarget(ped.pos.x,ped.pos.z);
      const dTgt=dist2d(ped.pos.x,ped.pos.z,tgt.x,tgt.z);
      ped.heading=angleLerp(ped.heading,Math.atan2(tgt.x-ped.pos.x,tgt.z-ped.pos.z),clamp(dt*7,0,1));
      let speed=0;
      if(ped.armed&&dTgt>7){
        ped.state=dTgt>26?"fight":"aim";
        ped.mesh.animState=dTgt>26?"run":"aim";
        if(ped.gunMesh)ped.gunMesh.visible=true;
        if(dTgt>24)speed=4.9;
        else if(dTgt<9){ // busca distancia/cobertura lateral
          ped.pos.x+=Math.cos(ped.heading)*dt*1.7;ped.pos.z-=Math.sin(ped.heading)*dt*1.7;
        }
        if(dTgt<30&&ped.shootCd<=0&&S.mode!=="menu"){
          npcShoot(ped);ped.shootCd=rand(0.85,1.6);
        }
      }else{
        ped.state="fight";ped.mesh.animState=dTgt>1.65?"run":"punch";
        if(ped.gunMesh)ped.gunMesh.visible=!!ped.armed;
        if(dTgt>1.55)speed=5.0;
        else if(ped.punchCd<=0&&S.mode!=="menu"){
          ped.mesh.animState="punch";ped.mesh.actionT=0;ped.punchCd=rand(0.85,1.25);
          punchSound();
          if(tgt.partner&&!tgt.inCar){
            netSend({t:"hurt",n:ped.archetype==="banda"?rand(7,12):rand(5,9)});
          }else if(!player.car){
            damagePlayer(ped.archetype==="banda"?rand(7,12):rand(5,9));
            player.vel.x+=Math.sin(ped.heading)*3.2;player.vel.z+=Math.cos(ped.heading)*3.2;
            shake=Math.max(shake,0.28);
          }else damageCar(player.car,3);
        }
      }
      if(speed>0){
        ped.pos.x+=Math.sin(ped.heading)*speed*dt;
        ped.pos.z+=Math.cos(ped.heading)*speed*dt;
        collideCircle(ped.pos,0.42,0);
      }
      ped.mesh.baseY=0.16;ped.mesh.group.position.copy(ped.pos);
      ped.mesh.group.rotation.y=ped.heading;
      animatePerson(ped.mesh,speed,dt);
      if(ped.hostileT<=0){ped.state="walk";ped.timer=rand(2,5);
        if(ped.gunMesh)ped.gunMesh.visible=false;}
      continue;
    }
    if(ped.gunMesh)ped.gunMesh.visible=false;
    // peligro: coche rápido cerca (casi atropello) o policía persiguiendo
    let danger=null;
    for(const c of cars){
      if(Math.abs(c.speed)>7&&dist2d(c.pos.x,c.pos.z,ped.pos.x,ped.pos.z)<8){danger=c;break;}
    }
    let speed=ped.speed;
    const policeNear=policeCars.some(c=>dist2d(c.pos.x,c.pos.z,ped.pos.x,ped.pos.z)<42);
    const drama=(S.stars>=2||(policeNear&&S.stars>=1))&&dPlayer<62;
    if(danger){
      ped.heading=Math.atan2(ped.pos.x-danger.pos.x,ped.pos.z-danger.pos.z);
      speed=4.6; ped.state="flee"; ped.mesh.animState="flee";ped.fearT=2.5;
      if(danger===player.car&&Math.abs(danger.speed)>13&&ped.nearMissCd<=0){
        ped.nearMissCd=7;
        subtitle(ped.name,ped.archetype==="banda"?"¡Cuidado con ese coche, idiota!":"¡Eh! ¡Casi me atropellas!",2.2);
        if(ped.archetype==="banda"&&S.gangPeaceT<=0&&Math.random()<0.45)makeHostile(ped,10);
        else if(ped.temperament<0.45){ped.state="film";ped.mesh.animState="film";ped.callT=3.2;}
      }
    }else if(ped.fearT>0){
      ped.state="flee";ped.mesh.animState="flee";speed=4.5;
    }else if(drama&&dPlayer>7){
      ped.heading=Math.atan2(player.pos.x-ped.pos.x,player.pos.z-ped.pos.z);
      ped.state=ped.temperament<0.42?"film":ped.temperament<0.78?"watch":"flee";
      ped.mesh.animState=ped.state;
      if(ped.state==="flee"){
        ped.heading=Math.atan2(ped.pos.x-player.pos.x,ped.pos.z-player.pos.z);
        speed=4.4;
      }
      ped.timer=Math.max(ped.timer,1.2);
    }else if(ped.timer<=0){
      ped.timer=rand(3,9);
      const r=Math.random();
      if(r<0.18){
        const other=peds.find(o=>o!==ped&&o.state==="walk"&&o.down<=0&&o.hostileT<=0&&
          dist2d(o.pos.x,o.pos.z,ped.pos.x,ped.pos.z)<26);
        if(other){
          ped.state="chat";other.state="chat";
          ped.timer=other.timer=rand(6,13);
          const mx2=(ped.pos.x+other.pos.x)/2,mz2=(ped.pos.z+other.pos.z)/2;
          ped.pos.set(mx2-0.55,0,mz2);other.pos.set(mx2+0.55,0,mz2);
          ped.heading=Math.PI/2;other.heading=-Math.PI/2;
        }else ped.state="idle";
      }
      else if(r<0.32)ped.state="idle";
      else{ped.state="walk";
        ped.heading=Math.round(ped.heading/(Math.PI/2))*(Math.PI/2)+(Math.random()<0.4?(Math.random()<.5?1:-1)*Math.PI/2:0);
      }
    }
    if(ped.state==="chat"||ped.state==="film"||ped.state==="watch"||ped.state==="talk"){
      ped.mesh.group.position.copy(ped.pos);
      ped.mesh.group.rotation.y=ped.heading;
      ped.mesh.animState=ped.state==="talk"?"chat":ped.state;
      animatePerson(ped.mesh,0,dt);
    }else if(ped.state!=="idle"){
      if(ped.state!=="flee")ped.mesh.animState="walk";
      ped.pos.x+=Math.sin(ped.heading)*speed*dt;
      ped.pos.z+=Math.cos(ped.heading)*speed*dt;
      const before={x:ped.pos.x,z:ped.pos.z};
      collideCircle(ped.pos,0.42,0);
      if(Math.abs(before.x-ped.pos.x)+Math.abs(before.z-ped.pos.z)>0.02&&ped.state==="walk")
        ped.heading+=Math.PI/2;
      ped.mesh.baseY=0.16;ped.mesh.group.position.copy(ped.pos);
      ped.mesh.group.rotation.y=ped.heading;
      animatePerson(ped.mesh,speed,dt);
    }else{
      ped.mesh.animState="idle";
      ped.mesh.group.position.copy(ped.pos);
      animatePerson(ped.mesh,0,dt);
    }
    // atropello
    for(const c of cars){
      if(Math.abs(c.speed)>3.5&&dist2d(c.pos.x,c.pos.z,ped.pos.x,ped.pos.z)<1.7){
        ped.down=7;ped.health=0; thud(0.4);
        if(c===player.car){addStars(1,"¡Has atropellado a un peatón!");alarmWitnesses(ped.pos.x,ped.pos.z,"assault",ped);}
        break;
      }
    }
  }
}

await bootPhase(80,"Policía y bandas");
/* ---------- Policía y búsqueda ---------- */
const officer=makePerson({skin:0xc98a5e,shirt:0x1a3a8f,pants:0x14264a,hair:0x1c1410,cap:0x1a3a8f,shades:true,scale:1.02});
officer.group.visible=false;officer.baseY=0;scene.add(officer.group);
const officerState={pos:new THREE.Vector3(),active:false,name:"Agente Ruiz",archetype:"policia",
  health:100,armed:true,shootCd:1.2,coverT:0,shots:0,heading:0};
const policeCars=[];
function addStars(n,reason){
  if(NET.phase==="playing"&&NET.role==="guest"&&!NET.applyingAuth)
    netSend({t:"stars",n,reason});
  const before=S.stars;
  S.stars=clamp(S.stars+n,0,5);
  S.lastCrime=S.playTime; S.loseTimer=0;
  if(S.stars>before&&reason)subtitle("Policía",reason+" Nivel de búsqueda: "+S.stars+"★",3.2);
  updateHUD();
}
function spawnPolice(){
  const a=rand(0,Math.PI*2),d=rand(65,95);
  let x=clamp(player.pos.x+Math.cos(a)*d,-WORLD,WORLD);
  let z=clamp(player.pos.z+Math.sin(a)*d,-960,960);
  const car=spawnCar("policia",x,z,Math.atan2(player.pos.x-x,player.pos.z-z),0xf4f6f8,{role:"police"});
  car.speed=10;
  policeCars.push(car);
  return car;
}
function updatePolice(dt){
  const want=S.stars===0?0:Math.min(1+S.stars,5);
  while(policeCars.length<want)spawnPolice();
  while(policeCars.length>want){const c=policeCars.pop();removeCar(c);}
  let nearestD=1e9;
  for(const car of policeCars){
    const d=dist2d(car.pos.x,car.pos.z,player.pos.x,player.pos.z);
    nearestD=Math.min(nearestD,d);
    if(d>260){ // reciclar lejos
      const a=rand(0,Math.PI*2);
      car.pos.x=clamp(player.pos.x+Math.cos(a)*85,-WORLD,WORLD);
      car.pos.z=clamp(player.pos.z+Math.sin(a)*85,-960,960);
      car.speed=14;
    }
    // persecución: al jugador más cercano de los dos (coop)
    const tgt=netNearestTarget(car.pos.x,car.pos.z);
    const pv=tgt.speed;
    const pf={x:Math.sin(tgt.heading),z:Math.cos(tgt.heading)};
    const tx=tgt.x+pf.x*pv*0.55, tz=tgt.z+pf.z*pv*0.55;
    const desired=Math.atan2(tx-car.pos.x,tz-car.pos.z);
    let dh=desired-car.heading;
    while(dh>Math.PI)dh-=Math.PI*2; while(dh<-Math.PI)dh+=Math.PI*2;
    const turnRate=clamp(2.4-Math.abs(car.speed)*0.022,0.75,2.4);
    car.heading+=clamp(dh,-turnRate*dt,turnRate*dt);
    car.steer=clamp(dh*1.6,-1,1);
    const top=CAR_TYPES.policia.top*(0.82+S.stars*0.05);
    let target=top;
    if(d<7&&Math.abs(pv)<3)target=0;                    // te bloquea
    else if(Math.abs(dh)>1.9)target=6;                  // girando
    car.speed+=clamp(target-car.speed,-22*dt,13*dt);
    const f=carForward(car);
    car.pos.x+=f.x*car.speed*dt; car.pos.z+=f.z*car.speed*dt;
    const hit=collideCircle(car.pos,1.55,0);
    if(hit>0.25&&Math.abs(car.speed)>9){car.speed*=0.45;car.health-=6;}
    // choque con el jugador
    car._hitCd=Math.max(0,(car._hitCd||0)-dt);
    if(d<3.6&&Math.abs(car.speed)>4&&car._hitCd<=0){
      car._hitCd=0.4; // daño por golpe, no por frame
      if(player.car){damageCar(player.car,7);player.car.speed*=0.72;thud(0.5);shake=0.5;}
      else damagePlayer(9);
      car.speed*=0.55;
    }
    syncCarMesh(car,dt);
  }
  // perder la búsqueda: lejos de toda patrulla un rato
  if(S.stars>0){
    if(nearestD>78){
      S.loseTimer+=dt;
      if(S.loseTimer>7){
        S.stars--;S.loseTimer=0;updateHUD();
        if(S.stars===0){toast("Has despistado a la policía");jingle(true);}
        else subtitle("Policía","Te están perdiendo la pista… "+S.stars+"★",2.4);
      }
    }else S.loseTimer=Math.max(0,S.loseTimer-dt*2);
    // detención: patrulla encima y tú parado
    const mySpeed=player.car?Math.abs(player.car.speed):player.speed;
    const wrecked=player.car&&player.car.health<=2;
    if(nearestD<8.5&&(mySpeed<2.2||wrecked)&&!(dialogue&&dialogue.kind==="policia")){
      S.bustTimer+=dt;
      showPrompt("¡La policía te está deteniendo! ¡Muévete!");
      if(S.bustTimer>2.6)busted();
    }else S.bustTimer=Math.max(0,S.bustTimer-dt*2);
  }else S.bustTimer=0;
  // agente a pie: baja de la patrulla cuando te está deteniendo
  const officerNear=officerState.active&&
    dist2d(officerState.pos.x,officerState.pos.z,player.pos.x,player.pos.z)<24;
  if(S.stars>0&&(nearestD<16||officerNear)&&policeCars.length){
    const pc=policeCars[0];
    if(!officerState.active){
      officerState.active=true;officer.group.visible=true;
      officerState.pos.set(pc.pos.x+2.2,0,pc.pos.z);
      if(pc.door){pc.doorTarget=1;setTimeout(()=>{pc.doorTarget=0;},900);}
    }
    const od=dist2d(officerState.pos.x,officerState.pos.z,player.pos.x,player.pos.z);
    const oh=Math.atan2(player.pos.x-officerState.pos.x,player.pos.z-officerState.pos.z);
    officerState.heading=oh;officerState.shootCd-=dt;officerState.coverT-=dt;
    const playerSpeed=player.car?Math.abs(player.car.speed):player.speed;
    if(dialogue&&dialogue.kind==="policia"){
      officer.animState="chat";
    }else if(S.stars>=3&&od>8&&od<34){
      // cobertura: se agacha y se desplaza lateral entre disparos
      if(officerState.coverT<-1.6)officerState.coverT=rand(1.2,2.2);
      officer.animState=officerState.coverT>0?"crouch":"aim";
      officerState.pos.x+=Math.cos(oh)*dt*(officerState.coverT>0?0.7:1.5);
      officerState.pos.z-=Math.sin(oh)*dt*(officerState.coverT>0?0.7:1.5);
      if(officerState.shootCd<=0&&playerSpeed>2.5){
        officerState.shootCd=rand(1.1,1.9);officerState.shots++;S.shotsFired++;
        officer.animState="shoot";officer.actionT=0;shotSound();
        const hit=hasLineOfSight(officerState.pos.x,officerState.pos.z,player.pos.x,player.pos.z)&&
          Math.random()<clamp(0.55-od*0.011-(player.crouch?0.15:0),0.12,0.55)&&!player.car;
        spawnTracer(officerState.pos.x+Math.sin(oh)*0.55,1.42,officerState.pos.z+Math.cos(oh)*0.55,
          player.pos.x+rand(-0.8,0.8),1.25,player.pos.z+rand(-0.8,0.8));
        if(hit)damagePlayer(rand(5,10));
        alarmWitnesses(officerState.pos.x,officerState.pos.z,"shot",null);
      }
    }else if(od>2.4){
      officerState.pos.x+=Math.sin(oh)*5.7*dt;
      officerState.pos.z+=Math.cos(oh)*5.7*dt;
      collideCircle(officerState.pos,0.45,0,false);
      officer.animState="run";
    }else officer.animState=S.stars>=2?"aim":"chat"; // «¡manos donde las vea!»
    officer.group.position.copy(officerState.pos);
    officer.group.rotation.y=oh;
    animatePerson(officer,od>2.4?5.7:0,dt);
  }else if(officerState.active){
    officerState.active=false;officer.group.visible=false;
  }
  // sirena según distancia
  if(AU.ctx){
    const vol=S.stars>0?clamp(1-nearestD/130,0,1)*0.16:0;
    AU.sirenGain.gain.value+=(vol-AU.sirenGain.gain.value)*0.1;
    AU.sirenOsc.frequency.value=720+Math.sin(performance.now()/260)*190;
  }
}
function forceExitCar(){
  // Detenido/muerto: sin animación (la animación reescribía player.pos
  // cada frame y deshacía el teletransporte a comisaría/hospital).
  const car=player.car;
  player.carAnim=null;player.carCooldown=0;player.carToggleQueued=false;
  if(car){car.speed=0;car.doorTarget=0;if(car.role==="player")car.role="parked";}
  player.car=null;player.passenger=false;S.mode="foot";player.vel.x=0;player.vel.z=0;player.velY=0;
  player.mesh.group.visible=true;player.mesh.group.scale.set(1,1,1);
  player.mesh.group.rotation.x=0;player.mesh.group.rotation.z=0;
}
function busted(){
  if(S.dialogueOpen)closeDialogue();
  const fine=Math.min(S.money,150+S.stars*120);
  S.money-=fine; S.stars=0; S.bustTimer=0;
  forceExitCar();
  player.pos.set(PLACES.comisaria.x,0,PLACES.comisaria.z+16);
  S.health=Math.max(S.health,60);syncHeroFromPlayer();
  subtitle("Policía","Detenido. Multa de $"+fine+". La próxima no saldrás tan fácil.",4.5);
  jingle(false); updateHUD(); saveGame(true);
}
function damagePlayer(n){
  if(n<=0)return;
  S.lastDamageT=S.playTime;
  if(S.armor>0){const absorbed=Math.min(S.armor,n*0.7);S.armor-=absorbed;n-=absorbed;}
  S.health=clamp(S.health-n,0,100);
  $("damageFlash").style.opacity=1;
  setTimeout(()=>$("damageFlash").style.opacity=0,180);
  if(S.health<=0){
    const bill=Math.min(S.money,200);
    S.money-=bill;S.health=100;S.armor=50;S.stars=0;
    forceExitCar();
    player.pos.set(PLACES.hospital.x,0,PLACES.hospital.z+17);
    syncHeroFromPlayer();
    subtitle("Hospital Santa Clara","Te han curado. Factura: $"+bill+".",4);
    jingle(false);saveGame(true);
  }
  updateHUD();
}

/* ---------- DAÑO POR PIEZAS + GASOLINA (v0.7) ---------- */
function freshCarParts(){return {front:0,rear:0,left:0,right:0,hood:0,glass:0,engine:0,wheels:[0,0,0,0]};}
const _dmgMat=new THREE.MeshStandardMaterial({color:0x1c1a18,roughness:0.95,metalness:0.15});
const _crackMat=new THREE.MeshBasicMaterial({color:0xdfeaf2,transparent:true,opacity:0.55,side:THREE.DoubleSide});
function buildDamageOverlay(car){
  const t=CAR_TYPES[car.type];if(!t||car.type==="moto")return null;
  const g=new THREE.Group();g.name="damageOverlay";
  const mk=(name,w,h,d,x,y,z,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat||_dmgMat);
    m.position.set(x,y,z);m.visible=false;m.name=name;g.add(m);return m;};
  // abolladuras oscuras por zona (escala según daño)
  mk("front",t.wid*0.86,0.5,0.14,0,0.58,t.len/2-0.02);
  mk("rear",t.wid*0.86,0.5,0.14,0,0.58,-t.len/2+0.02);
  mk("left",0.12,0.55,t.len*0.5,-t.wid/2-0.01,0.68,0);
  mk("right",0.12,0.55,t.len*0.5,t.wid/2+0.01,0.68,0);
  const hood=mk("hood",t.wid*0.8,0.07,t.len*0.3,0,t.h+0.42,t.len*0.3);
  hood.geometry.translate(0,0,-t.len*0.15);
  // cristal agrietado: plano con textura de grietas dibujada
  if(!window.__crackTex)window.__crackTex=canvasTex(256,160,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.strokeStyle="rgba(230,242,250,.9)";c.lineWidth=2;
    const cx=w*0.62,cy=h*0.45;
    for(let i=0;i<14;i++){const a=i/14*Math.PI*2;c.beginPath();c.moveTo(cx,cy);
      c.lineTo(cx+Math.cos(a)*(40+((i*37)%70)),cy+Math.sin(a)*(26+((i*29)%44)));c.stroke();}
    for(const r of[18,34,54]){c.beginPath();c.arc(cx,cy,r,0,7);c.stroke();}
  },true);
  const crack=new THREE.Mesh(new THREE.PlaneGeometry(t.wid*0.72,0.62),
    new THREE.MeshBasicMaterial({map:window.__crackTex,transparent:true,depthWrite:false}));
  crack.position.set(0,t.h+t.cabinH*0.72,0.86);crack.rotation.x=-0.42;
  crack.visible=false;crack.name="glass";g.add(crack);
  car.mesh.add(g);return g;
}
function applyCarDamageVisual(car){
  if(!car.parts)car.parts=freshCarParts();
  if(!car.dmgOverlay||car.dmgOverlay.parent!==car.mesh)car.dmgOverlay=buildDamageOverlay(car);
  const g=car.dmgOverlay;if(!g)return;
  for(const m of g.children){
    const v=car.parts[m.name]||0;
    m.visible=v>12;
    if(m.name==="hood")m.rotation.x=-clamp(v/100,0,1)*0.55; // capó levantado/doblado
    else if(m.name!=="glass")m.scale.set(1,0.4+clamp(v/100,0,1)*0.9,1);
    if(m.name==="glass")m.material.opacity=clamp(v/100,0.25,0.95);
  }
  // ruedas pinchadas: se aplastan
  car.wheels.forEach((w,i)=>{const flat=(car.parts.wheels[i]||0)>55;
    w.group.scale.y=flat?0.62:1;});
  if(car.paint&&car.color!==undefined){
    const dark=1-clamp((100-car.health)/100,0,0.45);
    car.paint.color.setHex(car.color).multiplyScalar(dark);}
}

function damageCar(car,n,zone){
  car.health=clamp(car.health-n,0,100);
  if(!car.parts)car.parts=freshCarParts();
  // zona del golpe: explícita, o según sentido de marcha
  let z=zone;
  if(!z)z=car.speed<-2?"rear":(Math.random()<0.62?"front":(Math.random()<0.5?"left":"right"));
  if(car.parts[z]!==undefined&&typeof car.parts[z]==="number")
    car.parts[z]=clamp(car.parts[z]+n*1.5,0,100);
  if(z==="front"){car.parts.hood=clamp(car.parts.hood+n*0.9,0,100);
    car.parts.engine=clamp(car.parts.engine+n*0.8,0,100);
    if(n>7)car.parts.glass=clamp(car.parts.glass+n*1.1,0,100);}
  if(n>13&&Math.random()<0.55){ // pinchazo en golpe fuerte
    const wi=Math.floor(Math.random()*4);
    car.parts.wheels[wi]=clamp(car.parts.wheels[wi]+70,0,100);
    if(car===player.car)toast("🛞 ¡Rueda pinchada!");}
  applyCarDamageVisual(car);
}

/* ============================================================
   ENTRADA — teclado, ratón con pointer lock, flechas/QE
   ============================================================ */
const keys={};
let camYaw=Math.PI*0.78,camPitch=0.24,shake=0,camDist=null,camDistSmooth=null,camPitchSmooth=0.24;
/* Ctrl = agacharse, sin abrir nada fuera: preventDefault en Ctrl
   y en cualquier combinación con WASD/juego mientras el juego
   tiene el foco. En navegador sin pantalla completa Ctrl+W no
   siempre se puede bloquear (límite del navegador); en pantalla
   completa entra Keyboard Lock y en el .exe Electron lo intercepta. */
function lockKeyboard(){
  try{
    if(navigator.keyboard&&navigator.keyboard.lock&&document.fullscreenElement)
      navigator.keyboard.lock(["KeyW","KeyA","KeyS","KeyD","ControlLeft","ControlRight","Tab","Escape"]).catch(()=>{});
  }catch(err){}
}
document.addEventListener("fullscreenchange",()=>{
  if(document.fullscreenElement)lockKeyboard();
  else try{navigator.keyboard&&navigator.keyboard.unlock&&navigator.keyboard.unlock();}catch(err){}
});
addEventListener("keydown",e=>{
  if(e.target&&(e.target.tagName==="INPUT"||e.target.tagName==="TEXTAREA"))return;
  const gameKey=["Space","Tab","ArrowUp","ArrowDown","ArrowLeft","ArrowRight",
    "KeyW","KeyA","KeyS","KeyD","KeyC","KeyE","KeyF","KeyM","KeyN","KeyP","KeyQ","KeyR","KeyV",
    "ControlLeft","ControlRight"].includes(e.code);
  if(gameKey||e.ctrlKey||e.metaKey)e.preventDefault();
  if(e.metaKey||e.altKey){if(!e.ctrlKey)keys[e.code]=false;return;}
  if(e.repeat){keys[e.code]=true;return;}
  keys[e.code]=true;
  if(e.code==="ControlLeft"||e.code==="ControlRight")return; // solo agacharse
  handleKey(e.code);
});
addEventListener("keyup",e=>{
  if(e.code==="ControlLeft"||e.code==="ControlRight"||e.ctrlKey)e.preventDefault();
  keys[e.code]=false;
});
addEventListener("blur",()=>{for(const k in keys)keys[k]=false;});
addEventListener("mousemove",e=>{
  if(document.pointerLockElement!==renderer.domElement)return;
  if(S.mode==="menu"||S.paused||S.mapOpen||S.choiceOpen||S.invOpen||S.dialogueOpen)return;
  camYaw-=e.movementX*0.0026;
  camPitch=clamp(camPitch+e.movementY*0.0022,-0.12,1.15);
});
renderer.domElement.addEventListener("click",()=>{
  audioInit();
  if(S.mode!=="menu"&&!S.paused&&!S.mapOpen&&!S.choiceOpen&&!S.invOpen&&document.pointerLockElement!==renderer.domElement)
    renderer.domElement.requestPointerLock();
});
renderer.domElement.addEventListener("mousedown",e=>{
  if(e.button!==0)return;
  if(S.mode==="menu"||S.paused||S.mapOpen||S.choiceOpen||S.invOpen||S.dialogueOpen)return;
  if(document.pointerLockElement===renderer.domElement&&!player.car)playerPunch();
});

/* ---------- INVENTARIO (Tab) v0.7 ---------- */
const INV_ITEMS=[
 {id:"bocadillo",icon:"🥪",name:"Bocadillo",desc:"Comida de La Brasa. Restaura 35 de salud.",use:()=>{if(S.health>=100){toast("Salud al máximo");return false;}S.health=clamp(S.health+35,0,100);toast("🥪 +35 salud");}},
 {id:"botiquin",icon:"🩹",name:"Botiquín",desc:"Cura completa y quita la cojera.",use:()=>{if(S.health>=100){toast("Salud al máximo");return false;}S.health=100;toast("🩹 Salud al máximo");}},
 {id:"llaveInglesa",icon:"🔧",name:"Llave inglesa",desc:"Repara tu coche un 30% donde estés (no se gasta).",keep:true,
  use:()=>{const c=player.car||nearestCar(4.5);if(!c){toast("Acércate a un coche");return false;}
    c.health=clamp(c.health+30,0,100);for(const k in c.parts)if(typeof c.parts[k]==="number")c.parts[k]*=0.55;
    c.parts.wheels=c.parts.wheels.map(w=>w*0.4);applyCarDamageVisual(c);toast("🔧 Coche apañado: "+Math.round(c.health)+"%");}},
 {id:"bidon",icon:"⛽",name:"Bidón de gasolina",desc:"25% de depósito para tu coche.",use:()=>{const c=player.car||nearestCar(4.5);
   if(!c){toast("Acércate a un coche");return false;}
   if(c.fuel>=100){toast("Depósito lleno");return false;}c.fuel=clamp(c.fuel+25,0,100);toast("⛽ Depósito: "+Math.round(c.fuel)+"%");updateHUD();}},
 {id:"chaleco",icon:"🦺",name:"Chaleco",desc:"+50 de chaleco antibalas.",use:()=>{if(S.armor>=100){toast("Chaleco al máximo");return false;}S.armor=clamp(S.armor+50,0,100);toast("🦺 Chaleco +50");}},
 {id:"llaves",icon:"🔑",name:"Llaves",desc:"Las de casa y las del coche. No se gastan.",keep:true,use:()=>{toast("🔑 Marco y Lola, España entera");return false;}}
];
function renderInventory(){
  $("invSummary").textContent=activeHero().name+" · $"+S.money.toLocaleString("es-ES")+
    " · Salud "+Math.round(S.health)+" · Chaleco "+Math.round(S.armor)+
    (player.car?" · "+CAR_TYPES[player.car.type].name+" ⛽"+Math.round(player.car.fuel)+"% estado "+Math.round(player.car.health)+"%":"");
  const grid=$("invGrid");grid.innerHTML="";
  for(const it of INV_ITEMS){
    const n=S.inventory[it.id]||0;
    const div=document.createElement("div");div.className="invItem";
    div.innerHTML="<b>"+it.icon+" "+it.name+" ×"+n+"</b><span>"+it.desc+"</span>";
    const b=document.createElement("button");b.textContent="Usar";b.disabled=n<=0;
    b.addEventListener("click",()=>useInventoryItem(it.id));
    div.appendChild(b);grid.appendChild(div);
  }
}
function useInventoryItem(id){
  const it=INV_ITEMS.find(i=>i.id===id);if(!it||(S.inventory[id]||0)<=0)return false;
  const r=it.use();if(r===false){renderInventory();return false;}
  if(!it.keep)S.inventory[id]--;
  syncHeroFromPlayer();updateHUD();renderInventory();saveGame(true);jingle(true);return true;
}
function toggleInventory(force){
  if(S.paused||S.mapOpen||S.choiceOpen||S.dialogueOpen)return;
  S.invOpen=force!==undefined?force:!S.invOpen;
  if(S.invOpen){renderInventory();showMenu("inventoryMenu");
    if(document.exitPointerLock)document.exitPointerLock();}
  else showMenu(null);
}

function handleKey(code){
  if(code==="F3"){S.showFps=!S.showFps;$("fps").classList.toggle("hidden",!S.showFps);
    S.settings.showFps=S.showFps;return;}
  if(S.mode==="menu")return;
  if(code==="KeyM"&&!S.choiceOpen&&!S.paused&&!S.invOpen&&!S.dialogueOpen){toggleMap();return;}
  if((code==="KeyP"||code==="Escape")){
    if(S.invOpen){toggleInventory(false);return;}
    if(S.dialogueOpen){closeDialogue();return;}
    if(S.mapOpen){toggleMap(false);return;}
    if(S.choiceOpen)return;
    togglePause();return;
  }
  if(code==="Tab"&&!S.paused&&!S.mapOpen&&!S.choiceOpen&&!S.dialogueOpen){toggleInventory();return;}
  if(S.invOpen)return;
  if(S.paused||S.mapOpen||S.choiceOpen)return;
  if(S.dialogueOpen){
    if(code==="Digit1")chooseDialogue(0);
    else if(code==="Digit2")chooseDialogue(1);
    else if(code==="Digit3")chooseDialogue(2);
    else if(code==="Digit4")chooseDialogue(3);
    else if(code==="KeyE"||code==="Escape")closeDialogue();
    return;
  }
  if(code==="Enter"&&NET.phase==="playing"){netToggleChat(true);return;}
  if(code==="KeyN"){switchHero(otherHero().id);return;}
  if(code==="KeyF"){if(carjack)cancelCarjack();else toggleCar();}
  if(code==="KeyE")interact();
  if(code==="KeyQ")playerPunch();
  if(code==="KeyV"){
    if(switchAnim){switchAnim=null;$("switchFade").style.opacity=0;}
    const views=player.car?4:3;
    S.camView=(S.camView+1)%views;
    S.camMode=S.camView===2?1:S.camView===3?2:0;
    camDist=S.camView===1?(player.car?6.2:3.1):null;
    camDistSmooth=null;
    toast(["📷 Cámara: tercera persona lejos","📷 Cámara: tercera persona cerca",
      player.car?"📷 Cámara: capó / primera persona":"📷 Cámara: primera persona",
      "📷 Cámara: cinematográfica"][S.camView]);
  }
  if(code==="KeyH"&&player.car){hornSound();alarmWitnesses(player.pos.x,player.pos.z,"horn",null);}
  if(code==="KeyR"&&player.car){
    S.radio=(S.radio+1)%4; radioStep=0; radioNext=0;
    toast(S.radio===0?"Radio apagada":"📻 "+RADIO[S.radio].name);
    updateRadioTag();
  }
}
function updateRadioTag(){
  const el=$("radioTag");
  if(player.car&&S.radio>0){el.textContent="📻 "+RADIO[S.radio].name;el.classList.remove("hidden");}
  else el.classList.add("hidden");
}

/* ============================================================
   JUGADOR a pie y conduciendo
   ============================================================ */
function nearestCar(maxD){
  let best=null,bd=maxD;
  for(const c of cars){
    if(c.role==="police")continue;
    const d=dist2d(c.pos.x,c.pos.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best=c;}
  }
  return best;
}
function toggleCar(){
  if(player.carAnim||player.carCooldown>0){player.carToggleQueued=true;return;} // sin bucles F
  if(player.car){
    const v=Math.abs(player.car.speed);
    exitCar(false);
    if(v>7){ // saltar en marcha duele y el coche sigue rodando
      damagePlayer(Math.min(34,v*0.9));
      subtitle("Marco Vidal","¡Ay! Saltar en marcha no era el plan…",2.6);
    }
    return;
  }
  const car=nearestCar(4.2);
  if(!car)return;
  if(NET.phase==="playing"&&car===NET.remoteCar&&NET.partner&&NET.partner.car&&!NET.partner.car.passenger){
    // subir de pasajero al coche que conduce tu compañero
    player.car=car;player.passenger=true;S.mode="car";
    player.pos.copy(car.pos);player.heading=car.heading;
    player.mesh.group.visible=false;car.doorTarget=1;doorSound();
    camYaw=car.heading;syncHeroFromPlayer();updateRadioTag();updateHUD();
    toast("👥 De pasajero con "+otherHero().name+" · F para bajar");
    return;
  }
  if(activeInterior&&activeInterior.inside&&
     !playerInsideBuilding({x:car.pos.x,z:car.pos.z,w:0.1,d:0.1})&&
     dist2d(car.pos.x,car.pos.z,activeInterior.building.x,activeInterior.building.z)>
       Math.max(activeInterior.building.w,activeInterior.building.d)/2)
    return; // no subir a un coche a través de la pared
  if(car.driverArchetype&&!car.owned)startCarjack(car);
  else enterCar(car);
}
function enterCar(car,opts){
  opts=opts||{};
  player.car=car; S.mode="car";
  const wasTraffic=car.role==="traffic";
  if(car.role!=="player"){
    if(car.missionTag==="robar")addStars(2,"¡Están robando el Falco GT de Rocco!");
    else if(wasTraffic&&!opts.carjack)addStars(1,"¡Robo de vehículo en curso!");
    else if(!car.owned&&S.stars===0&&Math.random()<0.35){
      subtitle("Vecina","¡Eh! ¡Ese coche no es tuyo! ¡Policía!",2.6);
      addStars(1,"¡Robo de vehículo denunciado por una vecina!");
    }
  }
  car.role="player"; car.owned=true;
  if(!opts.carjack&&car.driverArchetype){car.driverArchetype=null;removeDriverVisual(car);}
  car.doorTarget=1;doorSound();
  player.carAnim={phase:"enter",t:0,dur:0.85,car,from:{x:player.pos.x,z:player.pos.z}};
  player.enterAnim=0.85;
  player.enterFrom={x:player.pos.x,z:player.pos.z};
  syncHeroFromPlayer();
  const ti=trafficCars.indexOf(car); if(ti>=0)trafficCars.splice(ti,1);
  player.mesh.group.visible=true; // se ve entrando mientras la puerta está abierta
  if(car.type==="moto"&&player.mesh.mixer)setPersonAction(player.mesh,"crouch");
  camYaw=car.heading;
  updateRadioTag(); updateHUD();
  toast(CAR_TYPES[car.type].name);
}
function exitCar(forced){
  const car=player.car; if(!car||player.carAnim)return;
  if(player.passenger){
    player.passenger=false;player.car=null;S.mode="foot";
    const side={x:Math.cos(car.heading),z:-Math.sin(car.heading)};
    player.pos.set(car.pos.x+side.x*2.15,0,car.pos.z+side.z*2.15);
    collideCircle(player.pos,0.45,0,true);
    player.mesh.group.visible=true;player.mesh.group.position.copy(player.pos);
    player.heading=car.heading;doorSound();syncHeroFromPlayer();
    updateRadioTag();updateHUD();return;
  }
  const side={x:Math.cos(car.heading),z:-Math.sin(car.heading)};
  // lado de la puerta del conductor, en el suelo, sin atravesar nada
  const out={x:car.pos.x-side.x*2.15,z:car.pos.z-side.z*2.15};
  const probe={x:out.x,z:out.z};collideCircle(probe,0.45,0,true);
  out.x=probe.x;out.z=probe.z;
  if(Math.abs(car.speed)<=7)car.speed=0; // si saltas en marcha, sigue rodando
  player.car=null; S.mode="foot";doorSound();
  car.doorTarget=1;
  player.carAnim={phase:"exit",t:0,dur:0.8,car,from:{x:car.pos.x,z:car.pos.z},to:out};
  player.enterAnim=0.8;player.enterFrom={x:car.pos.x,z:car.pos.z};
  player.pos.set(out.x,0,out.z);player.vel.x=0;player.vel.z=0;player.velY=0;
  player.mesh.group.rotation.set(0,car.heading,0);player.mesh.group.scale.set(1,1,1);
  player.mesh.group.visible=true;
  syncHeroFromPlayer();
  player.heading=car.heading;
  updateRadioTag(); updateHUD();
}
const PAINTS=[0xe23b3b,0x2a7fd8,0xffd23f,0x19c8a8,0xff409f,0xf2f2f2,0x22262c,0x9b59d0,0xff7a45,0x2e9e5b];

/* ============================================================
   HABLAR CON TODOS, COMBATE Y ROBO DE COCHE (v0.5)
   ============================================================ */
let dialogue=null; // {kind,ped,name,archetype,options}
let carjack=null;  // {car,driver,t,phase,resist,witnessed}
function nearestNPC(maxD){
  if(officerState.active&&
     dist2d(officerState.pos.x,officerState.pos.z,player.pos.x,player.pos.z)<(maxD||3.4))
    return {kind:"policia",ped:null,name:officerState.name,archetype:"policia"};
  let best=null,bd=maxD||3.4;
  for(const ped of peds){
    if(ped.down>0||ped.hostileT>0)continue;
    const d=dist2d(ped.pos.x,ped.pos.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best={kind:"ped",ped,name:ped.name,archetype:ped.archetype};}
  }
  if(officerState.active){
    const d=dist2d(officerState.pos.x,officerState.pos.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best={kind:"policia",ped:null,name:officerState.name,archetype:"policia"};}
  }
  if(activeInterior&&activeInterior.npc){
    const n=activeInterior.npc;
    const d=dist2d(n.pos.x,n.pos.z,player.pos.x,player.pos.z);
    if(d<bd)best={kind:"interior",ped:n.ped||null,name:n.name,archetype:n.archetype,interiorNpc:n};
  }
  return best;
}
function zoneLabel(){
  const {city,dist}=nearestCity(player.pos.x,player.pos.z);
  return dist<0?city.name:city.region;
}
function nearestPlaceInfo(){
  let best=null,bd=1e9;
  for(const k in PLACES){const pl=PLACES[k];
    const d=dist2d(pl.x,pl.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best=pl;}}
  const dir=Math.atan2(best.x-player.pos.x,best.z-player.pos.z);
  const dirs=["sur","suroeste","oeste","noroeste","norte","noreste","este","sureste"];
  const label=dirs[Math.round(((dir+Math.PI)/(Math.PI/4)))%8];
  return best.name+" está a "+Math.round(bd)+" m hacia el "+label+".";
}
function renderDialogue(text,options){
  if(!dialogue)return;
  dialogue.options=options;
  $("dialogueName").textContent=dialogue.name+" · "+
    (dialogue.archetype==="banda"&&dialogue.ped&&dialogue.ped.gang?dialogue.ped.gang.name:dialogue.archetype);
  $("dialogueText").textContent=text;
  const box=$("dialogueOptions");box.innerHTML="";
  options.forEach((opt,i)=>{
    const b=document.createElement("button");b.className="dlgBtn";
    b.innerHTML='<span class="key">'+(i+1)+"</span>"+opt.label;
    b.addEventListener("click",()=>chooseDialogue(i));
    box.appendChild(b);
  });
  $("dialogue").classList.remove("hidden");
}
function closeDialogue(){
  if(dialogue&&negotiatePed&&dialogue.ped===negotiatePed)negotiateDismissed=true;
  dialogue=null;S.dialogueOpen=false;
  $("dialogue").classList.add("hidden");
}
function dialogueOptions(){
  const arch=dialogue.archetype,ped=dialogue.ped;
  const bye={label:"Despedirse",fn:()=>{closeDialogue();
    subtitle(dialogue?dialogue.name:"",arch==="banda"?"Anda con ojo por aquí.":"¡Nos vemos!",2.2);}};
  if(arch==="policia"){
    return [
      {label:"¿Cómo va mi búsqueda?",fn:()=>{
        renderDialogue(S.stars===0?"Estás limpio. Que siga así, ¿vale?":
          "Tienes "+S.stars+" estrella"+(S.stars>1?"s":"")+". Si te entregas ahora, multa y a casa. Si corres, peor.",
          dialogueOptions());}},
      {label:S.stars>0?"Entregarme":"Preguntar por la comisaría",fn:()=>{
        if(S.stars>0){closeDialogue();busted();}
        else renderDialogue(nearestPlaceInfo()+" Y la comisaría está en Madrid, junto a Gran Vía.",dialogueOptions());}},
      {label:"Ofrecer $200 de soborno",fn:()=>{
        if(S.money<200){renderDialogue("No llevas ni para el café. Largo de aquí.",dialogueOptions());return;}
        if(S.stars<=2&&Math.random()<0.55){S.money-=200;S.stars=Math.max(0,S.stars-1);updateHUD();
          renderDialogue("…No he visto nada. Piérdete antes de que me arrepienta. (-$200)",dialogueOptions());}
        else{S.money-=200;addStars(1,"¡Intento de soborno a un agente!");
          renderDialogue("Sobornar a un agente. Muy listo. (-$200 y una estrella más)",dialogueOptions());}}},
      bye];
  }
  if(arch==="banda"){
    const gangName=ped&&ped.gang?ped.gang.name:"la banda";
    return [
      {label:"¿De quién es esta zona?",fn:()=>{
        renderDialogue("Esta esquina es de "+gangName+". Aquí se respeta o se paga. Tú verás.",
          dialogueOptions());}},
      {label:"Pagar $50 por pasar tranquilo",fn:()=>{
        if(S.money<50){renderDialogue("Sin pasta no hay trato. Vete antes de que me enfade.",dialogueOptions());return;}
        S.money-=50;S.gangPeaceT=180;updateHUD();
        for(const o of peds)if(o.archetype==="banda")o.hostileT=0;
        renderDialogue("Trato hecho. "+gangName+" te deja en paz un rato. (-$50)",dialogueOptions());}},
      {label:"Provocar",fn:()=>{
        closeDialogue();
        if(ped)makeHostile(ped,16);
        alarmWitnesses(player.pos.x,player.pos.z,"assault",ped);
        subtitle(dialogue?dialogue.name:gangName,"¡Has venido a buscar problemas!",2.6);}},
      bye];
  }
  if(arch==="comerciante"){
    return [
      {label:"Comprar algo de comer ($15)",fn:()=>{
        if(S.money<15){renderDialogue("Son 15. Sin dinero no hay comida, lo siento.",dialogueOptions());return;}
        S.money-=15;S.health=clamp(S.health+35,0,100);updateHUD();jingle(true);
        renderDialogue("Marchando. Come bien, que "+zoneLabel()+" desgasta. (+35 salud, -$15)",dialogueOptions());}},
      {label:"¿Algún rumor por aquí?",fn:()=>{
        if(!S.sideErrand){
          S.sideErrand={x:PLACES.discoteca.x,z:PLACES.discoteca.z+16,reward:180,
            label:"Lleva el paquete a la puerta del Neón (Madrid)"};
          renderDialogue("Tengo un paquete para la puerta del Neón. Llévalo y te pago $180 al llegar. Sin preguntas.",
            dialogueOptions());
          toast("Encargo: "+S.sideErrand.label);
        }else renderDialogue(nearestPlaceInfo()+" Y ojo con las bandas de noche.",dialogueOptions());}},
      {label:"Preguntar por la zona",fn:()=>renderDialogue(nearestPlaceInfo(),dialogueOptions())},
      bye];
  }
  // ciudadano / valiente
  return [
    {label:"Preguntar por la zona",fn:()=>{
      let extra="";
      if(ped&&!ped.talked&&Math.random()<0.4){ped.talked=true;const tip=randi(5,18);
        S.money+=tip;updateHUD();extra=" Toma, por la conversación: $"+tip+".";}
      renderDialogue(nearestPlaceInfo()+extra,dialogueOptions());}},
    {label:"Pedir dinero",fn:()=>{
      if(arch==="valiente"){
        renderDialogue("¿Perdona? Trabajo todo el día para que vengas tú a pedirme. Ni un dólar.",dialogueOptions());
      }else if(ped&&ped.gaveMoney){
        renderDialogue("Ya te di antes. No abuses, anda.",dialogueOptions());
      }else if(Math.random()<0.45){if(ped)ped.gaveMoney=true;const gift=randi(8,30);S.money+=gift;updateHUD();
        renderDialogue("Vale, toma $"+gift+". Pero no se lo digas a nadie, ¿eh?",dialogueOptions());}
      else{closeDialogue();if(ped){ped.state="flee";ped.mesh.animState="flee";ped.fearT=4;
        ped.heading=Math.atan2(ped.pos.x-player.pos.x,ped.pos.z-player.pos.z);}
        subtitle(ped?ped.name:"Vecino","¡Déjame en paz!",2.2);}}},
    {label:"Amenazar",fn:()=>{
      closeDialogue();
      if(arch==="valiente"&&ped){makeHostile(ped,14);
        subtitle(ped.name,"¿Amenazándome a mí? ¡Ven aquí!",2.6);}
      else if(ped){ped.state="fear";ped.mesh.animState="fear";ped.fearT=2.2;ped.callT=2.6;
        ped.timer=2.2;subtitle(ped.name,"¡Vale, vale! ¡No me hagas nada!",2.6);
        setTimeout(()=>{if(ped.down<=0&&ped.hostileT<=0){ped.state="flee";ped.mesh.animState="flee";ped.fearT=4;}},900);}
      alarmWitnesses(player.pos.x,player.pos.z,"assault",ped);}},
    bye];
}
function openDialogue(npc){
  dialogue=npc;S.dialogueOpen=true;
  if(document.exitPointerLock)document.exitPointerLock();
  const arch=npc.archetype;
  const hour=S.timeH;
  const greet=arch==="policia"?(S.stars>0?"¡Alto! Manos donde las vea. ¿Qué quieres?":"Buenas. ¿Necesitas algo?"):
    arch==="banda"?"¿Qué miras? Esta zona tiene dueño.":
    arch==="comerciante"?"¡Buenas! Pasa, pasa. ¿Qué te pongo?":
    arch==="valiente"?"¿Qué pasa? Habla rápido, que tengo prisa.":
    (hour>=21||hour<6?"Es tarde para andar preguntando… pero dime.":"¡Hola! ¿Buscas algo por "+zoneLabel()+"?");
  if(npc.ped){npc.ped.state="talk";npc.ped.mesh.animState="chat";
    npc.ped.heading=Math.atan2(player.pos.x-npc.ped.pos.x,player.pos.z-npc.ped.pos.z);}
  const npcPos=npc.ped?npc.ped.pos:(npc.interiorNpc?npc.interiorNpc.pos:officerState.pos);
  player.heading=Math.atan2(npcPos.x-player.pos.x,npcPos.z-player.pos.z);
  renderDialogue(greet,dialogueOptions());
}
function chooseDialogue(i){
  if(!dialogue||!dialogue.options||!dialogue.options[i])return;
  dialogue.options[i].fn();
}
function playerPunch(){
  if(player.car||S.mode==="menu"||S.dialogueOpen||carjack)return;
  if(player.punchCd>0)return;
  player.punchCd=0.42;player.mesh.animState="punch";player.mesh.actionT=0;
  punchSound();
  let best=null,bd=2.15;
  for(const ped of peds){
    if(ped.down>0)continue;
    const d=dist2d(ped.pos.x,ped.pos.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best=ped;}
  }
  if(best){
    player.heading=Math.atan2(best.pos.x-player.pos.x,best.pos.z-player.pos.z);
    S.lastCrime=S.playTime;
    damageNPC(best,34,"puñetazo");
    if(officerState.active&&dist2d(officerState.pos.x,officerState.pos.z,player.pos.x,player.pos.z)<26)
      addStars(1,"¡Agresión delante de un agente!");
  }
}
/* --- Robo de coche animado --- */
function doorSidePos(car){
  const side={x:Math.cos(car.heading),z:-Math.sin(car.heading)};
  // puerta del conductor: lateral izquierdo según el modelo
  return {x:car.pos.x-side.x*1.75,z:car.pos.z-side.z*1.75,side};
}
function startCarjack(car,forceArchetype){
  if(carjack||player.car)return false;
  if(forceArchetype){car.driverArchetype=forceArchetype;car.driverName=pick(NPC_NAMES);
    if(!car.driverMesh)addDriverVisual(car);}
  if(!car.driverArchetype||car.owned||car.missionTag==="robar"){
    enterCar(car);return true;
  }
  const arch=car.driverArchetype;
  const resist=arch==="banda"||arch==="valiente"||Math.random()<0.22;
  carjack={car,t:0,phase:"pull",resist,driver:null,arch,
    witnessed:policeCars.some(c=>dist2d(c.pos.x,c.pos.z,car.pos.x,car.pos.z)<34)||
      peds.some(pd=>pd.down<=0&&dist2d(pd.pos.x,pd.pos.z,car.pos.x,car.pos.z)<24)};
  car.carjacking=true;
  S.lastCrime=S.playTime;
  subtitle(car.driverName||"Conductor",resist?"¡Eh! ¡Ni se te ocurra tocar mi coche!":"¡No, por favor, el coche no!",2.8);
  return true;
}
function cancelCarjack(){
  if(!carjack)return;
  const {car,driver}=carjack;
  car.carjacking=false;car.doorTarget=0;
  if(driver&&driver.down<=0){driver.state="flee";driver.mesh.animState="flee";driver.fearT=4;
    driver.heading=Math.atan2(driver.pos.x-car.pos.x,driver.pos.z-car.pos.z);}
  carjack=null;
  toast("Robo cancelado");
}
function finishCarjack(){
  const {car,driver,witnessed,arch}=carjack;
  car.carjacking=false;
  const driverName=car.driverName;
  car.driverArchetype=null;removeDriverVisual(car);
  carjack=null;
  if(witnessed)addStars(1,"¡Robo de vehículo presenciado!");
  else if(Math.random()<0.3)subtitle("Vecina","¡Eh! ¡Ese coche no es tuyo!",2.4);
  enterCar(car,{carjack:true});
  if(driver&&driver.down<=0&&driver.hostileT<=0){
    if(arch==="ciudadano"||arch==="comerciante"){
      driver.state=driver.temperament<0.5?"film":"flee";
      driver.mesh.animState=driver.state;driver.fearT=5;driver.callT=witnessed?0:3;
      driver.heading=driver.state==="film"
        ?Math.atan2(car.pos.x-driver.pos.x,car.pos.z-driver.pos.z)
        :Math.atan2(driver.pos.x-car.pos.x,driver.pos.z-car.pos.z);
    }
  }
  alarmWitnesses(car.pos.x,car.pos.z,"carjack",driver);
  toast("Has robado el "+CAR_TYPES[car.type].name+(driverName?" de "+driverName:""));
}
function updateCarjack(dt){
  if(!carjack)return;
  const cj=carjack,car=cj.car;
  // cancelable moviéndose (antes del forcejeo)
  if(cj.phase!=="struggle"&&(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD)&&cj.t>0.25){
    cancelCarjack();return;
  }
  cj.t+=dt;
  car.speed+=clamp(0-car.speed,-22*dt,22*dt);
  syncCarMesh(car,dt);
  const door=doorSidePos(car);
  if(cj.phase==="pull"){
    // acercarse a la puerta y tirar de ella
    const k=clamp(dt*5.5,0,1);
    player.pos.x+=(door.x-player.pos.x)*k;
    player.pos.z+=(door.z-player.pos.z)*k;
    player.heading=angleLerp(player.heading,
      Math.atan2(car.pos.x-player.pos.x,car.pos.z-player.pos.z),clamp(dt*8,0,1));
    player.mesh.animState="pull";player.mesh.actionT=cj.t%0.38;
    player.mesh.group.position.copy(player.pos);
    player.mesh.group.rotation.y=player.heading;
    animatePerson(player.mesh,1.2,dt);
    if(cj.t>0.55)car.doorTarget=1;
    if(cj.t>=0.95){
      cj.phase="exit";cj.t=0;
      // el conductor sale: reutiliza un peatón lejano como conductor
      let driver=peds.reduce((a,pd)=>dist2d(pd.pos.x,pd.pos.z,player.pos.x,player.pos.z)>
        dist2d(a.pos.x,a.pos.z,player.pos.x,player.pos.z)?pd:a,peds[0]);
      if(driver){
        driver.keepArchetype=true;
        driver.pos.set(car.pos.x-door.side.x*0.7,0,car.pos.z-door.side.z*0.7);
        driver.name=car.driverName||driver.name;
        assignNPC(driver,cj.arch);
        driver.armed=cj.arch==="banda"&&Math.random()<0.55;
        refreshNPCVisual(driver);
        driver.state=cj.resist?"fight":"fear";
        driver.mesh.animState=cj.resist?"push":"fear";
        driver.heading=Math.atan2(player.pos.x-driver.pos.x,player.pos.z-driver.pos.z);
        cj.driver=driver;
      }
      removeDriverVisual(car);
      beep(180,0.12,"square",0.14);
    }
  }else if(cj.phase==="exit"){
    const driver=cj.driver;
    if(driver){
      const out={x:door.x-door.side.x*0.4,z:door.z-door.side.z*0.4};
      const k=clamp(dt*4.5,0,1);
      driver.pos.x+=(out.x-driver.pos.x)*k;
      driver.pos.z+=(out.z-driver.pos.z)*k;
      driver.heading=Math.atan2(player.pos.x-driver.pos.x,player.pos.z-driver.pos.z);
      driver.mesh.animState=cj.resist?"push":"fear";
      driver.mesh.actionT=cj.t%0.38;
      driver.mesh.group.position.copy(driver.pos);
      driver.mesh.group.rotation.y=driver.heading;
      animatePerson(driver.mesh,0.8,dt);
    }
    player.mesh.animState="pull";player.mesh.actionT=cj.t%0.38;
    animatePerson(player.mesh,0.4,dt);
    if(cj.t>=0.75){cj.phase=cj.resist?"struggle":"enter";cj.t=0;
      if(cj.resist&&driver){subtitle(driver.name,"¡Suelta mi coche!",2.4);}}
  }else if(cj.phase==="struggle"){
    const driver=cj.driver;
    player.mesh.animState="punch";player.mesh.actionT=cj.t%0.38;
    animatePerson(player.mesh,0.6,dt);
    if(driver){
      driver.mesh.animState="punch";driver.mesh.actionT=(cj.t+0.19)%0.38;
      driver.heading=Math.atan2(player.pos.x-driver.pos.x,player.pos.z-driver.pos.z);
      driver.mesh.group.position.copy(driver.pos);
      driver.mesh.group.rotation.y=driver.heading;
      animatePerson(driver.mesh,0.6,dt);
    }
    shake=Math.max(shake,0.16);
    if(cj.t>=0.95){
      if(driver){
        driver.health-=42;
        if(driver.health<=0){driver.down=8;driver.state="down";}
        else if(cj.arch==="banda"||cj.arch==="valiente")makeHostile(driver,16);
        else{driver.state="flee";driver.mesh.animState="flee";driver.fearT=5;}
      }
      damagePlayer(cj.arch==="banda"?8:5);
      cj.phase="enter";cj.t=0;
    }
  }else if(cj.phase==="enter"){
    finishCarjack();
  }
}
function updateSideErrand(){
  if(!S.sideErrand||player.car&&false)return;
  const e=S.sideErrand;
  if(dist2d(player.pos.x,player.pos.z,e.x,e.z)<5){
    S.money+=e.reward;S.sideErrand=null;updateHUD();jingle(true);
    toast("Encargo entregado · +$"+e.reward);
  }
}

function interact(){
  if(S.dialogueOpen){closeDialogue();return;}
  if(S.mode==="foot"&&!player.car){
    const npc=nearestNPC(3.6);
    if(npc){openDialogue(npc);return;}
  }
  if(player.car){
    const dT=dist2d(player.pos.x,player.pos.z,PLACES.taller.x,PLACES.taller.z+8);
    if(dT<13){ // taller: pintar + reparar
      const cost=180;
      if(S.money<cost){toast("Pintar y reparar cuesta $"+cost);jingle(false);return;}
      S.money-=cost;
      const car=player.car;
      let nc=pick(PAINTS); if(nc===car.color)nc=pick(PAINTS);
      car.color=nc; car.health=100; car.parts=freshCarParts(); applyCarDamageVisual(car);
      toast("Coche pintado y reparado · -$"+cost); jingle(true);
      missionEvent("paint"); updateHUD(); saveGame(true); return;
    }
    const dG=dist2d(player.pos.x,player.pos.z,PLACES.gasolinera.x,PLACES.gasolinera.z);
    if(dG<12){ // gasolinera: repostar pagando por litro
      const car=player.car,missing=100-car.fuel;
      if(missing<2){toast("⛽ Depósito lleno");return;}
      const cost=Math.max(5,Math.round(missing*0.9));
      if(S.money<cost){toast("Repostar cuesta $"+cost+" y no te llega");jingle(false);return;}
      S.money-=cost;car.fuel=100;
      toast("⛽ Depósito lleno · -$"+cost);jingle(true);updateHUD();saveGame(true);return;
    }
  }
}
function enterInterior(){
  S.mode="interior";
  player.pos.set(0,INTERIOR.y,INTERIOR.d/2-2.4);
  player.heading=Math.PI; camYaw=Math.PI;
  subtitle("La Brasa",S.hero==="lola"?"Tu mesa de siempre, Lola. Nora ya te ha visto entrar.":"Huele a marisco a la plancha. Nora, la camarera, está en la barra.",3.6);
}
function exitInterior(){
  S.mode="foot";
  player.pos.set(PLACES.restaurante.x,0,PLACES.restaurante.z+12.5);
  player.heading=0; camYaw=0;
}
function updatePlayerFoot(dt){
  player.punchCd=Math.max(0,(player.punchCd||0)-dt);
  player.carCooldown=Math.max(0,(player.carCooldown||0)-dt);
  if(player.carToggleQueued&&!player.carAnim&&player.carCooldown<=0){
    player.carToggleQueued=false;toggleCar();return;}
  if(player.carAnim&&player.carAnim.phase==="exit"){
    const a=player.carAnim;a.t+=dt;
    const k=clamp(a.t/a.dur,0,1),e=k*k*(3-2*k);
    const car=a.car,side={x:Math.cos(car.heading),z:-Math.sin(car.heading)};
    const seat={x:car.pos.x-side.x*0.42,z:car.pos.z-side.z*0.42};
    const door={x:car.pos.x-side.x*1.55,z:car.pos.z-side.z*1.55};
    const px=k<0.5?lerp(seat.x,door.x,k/0.5):lerp(door.x,a.to.x,(k-0.5)/0.5);
    const pz=k<0.5?lerp(seat.z,door.z,k/0.5):lerp(door.z,a.to.z,(k-0.5)/0.5);
    player.mesh.group.visible=true;
    player.mesh.group.position.set(px,0,pz);
    player.mesh.group.rotation.set(0,car.heading,0);
    player.mesh.group.scale.set(1,1-Math.sin(k*Math.PI)*0.12,1);
    car.doorTarget=k<0.75?1:0;
    player.pos.set(a.to.x,0,a.to.z);player.speed=0;
    if(k>=1){player.carAnim=null;player.enterAnim=0;player.carCooldown=0.45;
      car.doorTarget=0;player.mesh.group.position.set(a.to.x,0,a.to.z);
      player.mesh.group.rotation.set(0,player.heading,0);
      player.mesh.group.scale.set(1,1,1);
      if(player.carToggleQueued){player.carToggleQueued=false;setTimeout(()=>toggleCar(),60);}}
    syncHeroFromPlayer();return;
  }
  if(carjack){updateCarjack(dt);syncHeroFromPlayer();return;}
  if(S.dialogueOpen){
    player.speed=0;player.vel.x=0;player.vel.z=0;
    player.mesh.group.position.copy(player.pos);
    player.mesh.group.rotation.y=player.heading;
    player.mesh.animState="chat";player.mesh.baseY=player.pos.y;
    animatePerson(player.mesh,0,dt);
    syncHeroFromPlayer();return;
  }
  const run=(keys.ShiftLeft||keys.ShiftRight)&&!player.crouch;
  player.crouch=!!(keys.KeyC||keys.ControlLeft||keys.ControlRight)&&S.mode!=="interior"; // C o Ctrl
  player.crouchAmt=lerp(player.crouchAmt||0,player.crouch?1:0,clamp(dt*9,0,1));
  let ix=0,iz=0;
  if(keys.KeyW)iz+=1;
  if(keys.KeyS)iz-=1;
  if(keys.KeyA)ix+=1;
  if(keys.KeyD)ix-=1;
  const moving=(ix!==0||iz!==0);
  const limp=S.health<35?0.62:S.health<60?0.85:1; // cojera con salud baja
  const topSpeed=(player.crouch?2.1:run?7.6:4.1)*limp;
  let tx=0,tz=0;
  if(moving){
    const moveYaw=camYaw+Math.atan2(ix,iz);
    player.heading=angleLerp(player.heading,moveYaw,clamp(dt*13,0,1));
    tx=Math.sin(moveYaw)*topSpeed;tz=Math.cos(moveYaw)*topSpeed;
  }
  // aceleración/frenada suaves: la animación sigue la velocidad real
  const accel=moving?20:26;
  player.vel.x+=clamp(tx-player.vel.x,-accel*dt,accel*dt);
  player.vel.z+=clamp(tz-player.vel.z,-accel*dt,accel*dt);
  player.pos.x+=player.vel.x*dt;
  player.pos.z+=player.vel.z*dt;
  player.speed=Math.hypot(player.vel.x,player.vel.z);
  if(player.onGround&&player.speed>1.2){ // pasos al ritmo de la zancada
    player._stepAcc=(player._stepAcc||0)+player.speed*dt;
    const stride=run?3.1:2.2;
    if(player._stepAcc>stride){player._stepAcc=0;stepSound(run);}
  }
  if(S.mode==="interior"){
    player.pos.x=clamp(player.pos.x,-INTERIOR.w/2+0.8,INTERIOR.w/2-0.8);
    player.pos.z=clamp(player.pos.z,-INTERIOR.d/2+0.8,INTERIOR.d/2-0.8);
    if(player.pos.z<-INTERIOR.d/2+3.6&&player.pos.x<3.4)player.pos.z=-INTERIOR.d/2+3.6;
    player.pos.y=INTERIOR.y;
  }else{
    const groundY=groundHeightAt(player.pos.x,player.pos.z,player.pos.y);
    if(keys.Space&&player.onGround&&!player.crouch){player.velY=6.4;player.onGround=false;stepSound(true);}
    const wasAir=!player.onGround,fallV=player.velY;
    player.velY-=19*dt;
    player.pos.y+=player.velY*dt;
    if(player.pos.y<=groundY){player.pos.y=groundY;player.velY=0;player.onGround=true;
      if(wasAir&&fallV<-3)stepSound(true);}
    else if(player.pos.y>groundY+0.05)player.onGround=false;
    collideCircle(player.pos,0.45,player.pos.y,true);
    player.pos.x=clamp(player.pos.x,-WORLD,WORLD);player.pos.z=clamp(player.pos.z,-980,980);
  }
  player.mesh.group.position.copy(player.pos);
  player.mesh.baseY=player.pos.y;
  if(player.enterAnim>0){player.enterAnim-=dt;
    player.mesh.group.scale.y=1-Math.sin(clamp(player.enterAnim/0.45,0,1)*Math.PI)*0.2;
  }else player.mesh.group.scale.y=1;
  player.mesh.group.rotation.y=player.heading;
  if(player.punchCd>0.04)player.mesh.animState="punch";
  else player.mesh.animState=player.crouch?"crouch":"idle";
  if(player.mesh.actionT!==undefined)player.mesh.actionT+=dt;
  if(player.onGround||S.mode==="interior")animatePerson(player.mesh,player.speed,dt);
  else if(player.mesh.mixer){setPersonAction(player.mesh,"jump",0.12);
    if(player.mesh.tilt)player.mesh.tilt.rotation.x=clamp(-player.velY*0.03,-0.25,0.3);
    player.mesh.mixer.update(dt);}
  else{player.mesh.legL.rotation.x=0.5;player.mesh.legR.rotation.x=-0.35;
       player.mesh.armL.rotation.x=-2.4;player.mesh.armR.rotation.x=-2.4;}
  // regeneración lenta solo tras 8 s sin daño (los consumibles importan)
  if(S.health<100&&S.stars===0&&S.playTime-(S.lastDamageT||-99)>8){
    S.health=clamp(S.health+dt*1.1,0,100);
    if((player._hudT=(player._hudT||0)+dt)>0.25){player._hudT=0;updateHUD();}
  }
  syncHeroFromPlayer();
}
function updateDriving(dt){
  player.carCooldown=Math.max(0,(player.carCooldown||0)-dt);
  if(player.passenger){
    if(player.carToggleQueued&&player.carCooldown<=0){
      player.carToggleQueued=false;exitCar(false);}
    if(player.car){player.pos.copy(player.car.pos);player.heading=player.car.heading;}
    syncHeroFromPlayer();return;
  }
  if(player.carToggleQueued&&!player.carAnim&&player.carCooldown<=0){
    player.carToggleQueued=false;exitCar(false);return;}
  const car=player.car,t=CAR_TYPES[car.type];
  const up=keys.KeyW,down=keys.KeyS;
  const left=keys.KeyA,right=keys.KeyD;
  const hand=keys.Space;
  if(hand&&Math.abs(car.speed)>11&&(car._skidCd=(car._skidCd||0)-dt)<=0){
    car._skidCd=0.3;skidSound(Math.abs(car.speed)/160);}
  const flatWheels=car.parts?car.parts.wheels.filter(w=>w>55).length:0;
  const engineBad=car.parts?car.parts.engine:0;
  let damageFactor=(car.health<25?0.5:car.health<55?0.78:1)*(1-engineBad/100*0.45)*(1-flatWheels*0.13);
  const noFuel=car.fuel<=0;
  if(noFuel)damageFactor=0;
  // consumo: más a fondo y con el motor tocado
  if(Math.abs(car.speed)>0.5||up)
    car.fuel=clamp(car.fuel-dt*(0.14+Math.abs(car.speed)*0.016+(up?0.12:0))*(1+engineBad/120),0,100);
  if(noFuel&&up&&(car._fuelWarnT=(car._fuelWarnT||0)-dt)<=0){
    car._fuelWarnT=4;toast("⛽ Sin gasolina: reposta en una gasolinera o usa un bidón (Tab)");}
  if(up&&!noFuel)car.speed+=t.accel*damageFactor*dt*(1-Math.max(0,car.speed)/t.top*0.75);
  else car.braking=!!down&&car.speed>0.6;
  if(down){
    if(car.speed>0.6)car.speed-=t.brake*dt;
    else car.speed-=t.accel*0.55*dt;
  }
  // rozamiento y límite
  car.speed-=car.speed*(hand?0.9:0.32)*dt;
  if(!up&&!down&&Math.abs(car.speed)<0.25)car.speed=0;
  car.speed=clamp(car.speed,-13,(noFuel?Math.abs(car.speed):t.top*Math.max(damageFactor,0.22)+4));
  const steerTarget=(left?1:0)-(right?1:0);
  car.steer+=clamp(steerTarget-car.steer,-dt*7,dt*7);
  const speedFactor=clamp(Math.abs(car.speed)/9,0,1);
  const turn=car.steer*t.grip*0.62*speedFactor*(hand?1.55:1);
  car.heading+=turn*dt*Math.sign(car.speed||1);
  const f=carForward(car);
  const prevX=car.pos.x,prevZ=car.pos.z;
  car.pos.x+=f.x*car.speed*dt;
  car.pos.z+=f.z*car.speed*dt;
  car.pos.x=clamp(car.pos.x,-WORLD,WORLD);car.pos.z=clamp(car.pos.z,-980,980);
  const hit=collideCircle(car.pos,car.type==="moto"?0.75:1.5,0);
  if(hit>0.12&&Math.abs(car.speed)>5){
    const impact=Math.abs(car.speed);
    damageCar(car,impact*0.55); thud(clamp(impact/26,0.15,0.7)); shake=clamp(impact/40,0.1,0.7);
    car.speed*=impact>18?-0.18:0.42;
    if(impact>16)damagePlayer(6);
  }
  // choques con otros coches
  for(const o of cars){
    if(o===car)continue;
    const d=dist2d(car.pos.x,car.pos.z,o.pos.x,o.pos.z);
    if(d<3.4&&d>0.01){
      const push=(3.4-d)/2,dx=(car.pos.x-o.pos.x)/d,dz=(car.pos.z-o.pos.z)/d;
      car.pos.x+=dx*push;car.pos.z+=dz*push;
      o.pos.x-=dx*push;o.pos.z-=dz*push;
      if(Math.abs(car.speed)>6&&(car._crashCd=(car._crashCd||0)-0.016)<=0){
        car._crashCd=0.4;
        damageCar(car,Math.abs(car.speed)*0.4);damageCar(o,Math.abs(car.speed)*0.5);
        thud(0.45);shake=0.45;
        if(o.role==="police")addStars(1,"¡Has embestido una patrulla!");
        car.speed*=0.55;
      }
      syncCarMesh(o,0);
    }
  }
  player.pos.copy(car.pos);
  player.heading=car.heading;
  syncCarMesh(car,dt);
  syncHeroFromPlayer();
  if(player.carAnim&&player.carAnim.phase==="enter"&&car.type!=="moto"){
    const a=player.carAnim;a.t+=dt;
    const k=clamp(a.t/a.dur,0,1),e=k*k*(3-2*k);
    const side={x:Math.cos(car.heading),z:-Math.sin(car.heading)};
    const door={x:car.pos.x-side.x*1.55,z:car.pos.z-side.z*1.55};
    const seat={x:car.pos.x-side.x*0.42,z:car.pos.z-side.z*0.42};
    // tramo 1: hasta la puerta abierta; tramo 2: se sienta
    const px=k<0.45?lerp(a.from.x,door.x,e/0.45*0.45+ (k/0.45)*0):lerp(door.x,seat.x,(k-0.45)/0.55);
    const pz=k<0.45?lerp(a.from.z,door.z,k/0.45):lerp(door.z,seat.z,(k-0.45)/0.55);
    player.mesh.group.visible=true;
    player.mesh.group.position.set(k<0.45?lerp(a.from.x,door.x,k/0.45):px,
      Math.sin(clamp((k-0.45)/0.55,0,1)*Math.PI)*0.12,pz);
    player.mesh.group.rotation.set(0,car.heading,0);
    player.mesh.group.scale.y=1-Math.sin(k*Math.PI)*0.14;
    car.doorTarget=k<0.8?1:0;
    if(k>=1){player.carAnim=null;player.enterAnim=0;player.carCooldown=0.45;
      car.doorTarget=0;player.mesh.group.visible=false;player.mesh.group.scale.set(1,1,1);
      if(player.carToggleQueued){player.carToggleQueued=false;setTimeout(()=>toggleCar(),60);}}
  }
  if(car.type==="moto"){
    player.mesh.group.position.set(car.pos.x,0.42,car.pos.z);
    player.mesh.group.rotation.y=car.heading;
    player.mesh.group.rotation.z=-car.steer*speedFactor*0.4;
    car.mesh.rotation.z=-car.steer*speedFactor*0.4;
    player.mesh.legL.rotation.x=-0.9;player.mesh.legR.rotation.x=-0.9;
    player.mesh.armL.rotation.x=-0.85;player.mesh.armR.rotation.x=-0.85;
  }
  // sonido motor
  if(AU.ctx){
    const rpm=clamp(Math.abs(car.speed)/t.top,0,1);
    AU.engOsc.frequency.value=52+rpm*215+(up?14:0);
    AU.engOsc2.frequency.value=26+rpm*108;
    AU.engFilter.frequency.value=380+rpm*1500;
    AU.engGain.gain.value=0.05+rpm*0.075;
  }
}
function updateCamera(dt){
  // flechas / QE giran la cámara sin pointer lock
  if(keys.ArrowLeft)camYaw+=dt*2.1;
  if(keys.ArrowRight)camYaw-=dt*2.1;
  if(keys.ArrowUp&&player.car)camPitch=clamp(camPitch-dt*1.2,-0.12,1.15);
  if(keys.ArrowDown&&player.car)camPitch=clamp(camPitch+dt*1.2,-0.12,1.15);
  shake=Math.max(0,shake-dt*2.2);
  const shX=rand(-1,1)*shake*0.14,shY=rand(-1,1)*shake*0.11;
  if(S.mode==="menu"){
    const t=performance.now()/1000*0.045;
    camera.position.set(Math.sin(t)*125+25,58+Math.sin(t*0.7)*9,Math.cos(t)*125-5);
    camera.lookAt(35,4,-25);
    return;
  }
  if(switchAnim){
    switchAnim.t+=dt/1.15;
    const t=clamp(switchAnim.t,0,1);
    const fade=Math.sin(t*Math.PI);
    $("switchFade").style.opacity=fade*0.85;
    const mxp=lerp(switchAnim.from.x,switchAnim.to.x,t);
    const mzp=lerp(switchAnim.from.z,switchAnim.to.z,t);
    const dist2dHero=dist2d(switchAnim.from.x,switchAnim.from.z,switchAnim.to.x,switchAnim.to.z);
    const hgt=8+fade*clamp(60+dist2dHero*0.55,70,330);
    camera.position.set(mxp-Math.sin(camYaw)*hgt*0.32,hgt,mzp-Math.cos(camYaw)*hgt*0.32);
    camera.lookAt(mxp,0,mzp);
    if(t>=1){switchAnim=null;$("switchFade").style.opacity=0;
      camera.position.set(player.pos.x-Math.sin(camYaw)*6,3.2,player.pos.z-Math.cos(camYaw)*6);}
    return;
  }
  const target=player.pos;
  if(!player.car&&S.camView===2){ // primera persona a pie
    player.mesh.group.visible=false;
    const eyeY=target.y+1.66-(player.crouchAmt||0)*0.45;
    camera.position.set(target.x,eyeY,target.z);
    camera.lookAt(target.x+Math.sin(camYaw)*Math.cos(camPitch)*10,
      eyeY-Math.sin(camPitch)*10,target.z+Math.cos(camYaw)*Math.cos(camPitch)*10);
    return;
  }
  if(!player.car&&!player.carAnim)player.mesh.group.visible=true;
  if(player.car&&S.camMode===1){ // capó
    const f=carForward(player.car);
    camera.position.set(target.x+f.x*0.4,1.32,target.z+f.z*0.4);
    camera.lookAt(target.x+f.x*30,1.05,target.z+f.z*30);
    return;
  }
  if(player.car&&S.camMode===2){ // cinematográfica: órbita lenta
    const t=performance.now()/1000*0.16;
    const r=11+Math.sin(t*0.6)*3;
    camera.position.set(target.x+Math.sin(t)*r,3.4+Math.sin(t*1.7)*1.1,target.z+Math.cos(t)*r);
    camera.lookAt(target.x,1.1,target.z);
    return;
  }
  // en coche, la cámara tiende a ponerse detrás
  if(player.car&&Math.abs(player.car.speed)>6&&document.pointerLockElement!==renderer.domElement)
    camYaw=angleLerp(camYaw,player.car.heading,dt*1.6);
  const insideNow=activeInterior&&activeInterior.inside;
  const wantDist=insideNow?Math.min(camDist||3.2,3.4):
    (camDist||(player.car?9.2:5.8));
  // pitch y distancia suavizados: al cruzar la puerta no hay salto
  camPitchSmooth=lerp(camPitchSmooth,insideNow?Math.min(camPitch,0.16):camPitch,clamp(dt*5,0,1));
  const effPitch=camPitchSmooth;
  const headY=target.y+(player.car?1.35:1.72-(player.crouchAmt||0)*0.45);
  const dirX=-Math.sin(camYaw)*Math.cos(effPitch),
        dirZ=-Math.cos(camYaw)*Math.cos(effPitch),
        dirY=Math.sin(effPitch);
  // colisión de cámara: marcha de rayo cabeza->cámara contra
  // edificios (AABB), muebles del interior y suelo. La distancia
  // se acorta antes de atravesar nada (pies, paredes, techo).
  let maxDist=wantDist;
  const steps=26;
  for(let i=2;i<=steps;i++){
    const d=wantDist*i/steps;
    const px=target.x+dirX*d,py=headY+dirY*d,pz=target.z+dirZ*d;
    let blocked=py<groundHeightAt(px,pz,py)+0.35;
    if(!blocked&&py<14)for(const c of collidersNear(px,pz)){
      if(py<c.h&&px>c.x1-0.32&&px<c.x2+0.32&&pz>c.z1-0.32&&pz<c.z2+0.32){
        // dentro del edificio activo: la pared interior manda, no el AABB entero
        if(activeInterior&&c.building===activeInterior.building&&activeInterior.inside){
          const b=c.building;
          if(Math.abs(px-b.x)>b.w/2-0.45||Math.abs(pz-b.z)>b.d/2-0.45)blocked=true;
        }else blocked=true;
        if(blocked)break;
      }
    }
    if(!blocked&&activeInterior&&activeInterior.inside&&activeInterior.furniture)
      for(const f of activeInterior.furniture)
        if(py<2.1&&px>f.x1-0.25&&px<f.x2+0.25&&pz>f.z1-0.25&&pz<f.z2+0.25){blocked=true;break;}
    if(blocked){maxDist=Math.max(0.55,wantDist*(i-1)/steps-0.18);break;}
  }
  // acorta rápido, recupera despacio: sin tirones
  camDistSmooth=camDistSmooth===null?maxDist:
    lerp(camDistSmooth,maxDist,clamp(dt*(maxDist<camDistSmooth?16:3.2),0,1));
  const dist=Math.min(camDistSmooth,maxDist+0.001);
  const cx=target.x+dirX*dist,cz=target.z+dirZ*dist;
  let cy=headY+dirY*dist;
  cy=Math.max(cy,groundHeightAt(cx,cz,cy)+0.45,0.55);
  if(activeInterior&&activeInterior.inside)cy=Math.min(cy,3.25);
  camera.position.lerp(new THREE.Vector3(cx+shX,cy+shY,cz),clamp(dt*18,0,1));
  if(activeInterior&&activeInterior.inside){
    const b=activeInterior.building;
    camera.position.x=clamp(camera.position.x,b.x-b.w/2+0.42,b.x+b.w/2-0.42);
    camera.position.z=clamp(camera.position.z,b.z-b.d/2+0.42,b.z+b.d/2-0.42);
    camera.position.y=clamp(camera.position.y,0.55,3.25);
  }
  if(!player.car&&!player.carAnim)player.mesh.group.visible=dist>1.05;
  camera.lookAt(target.x+shX,headY+0.03,target.z);
}

/* ============================================================
   HISTORIA — Marco Vidal y Lola Ferrer recorriendo España
   ============================================================ */
let missionTimer=0,raceCheckpoints=null,choicePending=false;
const MISSIONS=[
 {title:"Misión 1 · Marco: Madrid → Valencia",hero:"marco",reward:500,steps:[
   {text:"Marco: ve a La Brasa, Lola te espera con un encargo (Madrid)",x:PLACES.restaurante.x,z:PLACES.restaurante.z+11,r:4,
    say:["Lola Ferrer","Marco, por fin. Un paquete para el puerto de Valencia. Tú conduces, yo muevo los hilos. Sigue la ruta morada."]},
   {text:"Consigue un coche y recoge el paquete en la puerta trasera",x:PLACES.restaurante.x+14,z:PLACES.restaurante.z+4,r:6,needCar:true,
    say:["Marco Vidal","Paquete recogido. Autovía a Valencia, allá voy."]},
   {text:"Entrega el paquete en el Puerto de Valencia",x:PLACES.puerto.x,z:PLACES.puerto.z+14,r:10,needCar:true,timer:300,
    say:["Lola Ferrer","Perfecto, Marco. Ni un arañazo. Te he ingresado 500 en nuestra bolsa común."]}]},
 {title:"Misión 2 · Lola: el coche de Rocco",hero:"lola",reward:800,steps:[
   {text:"Lola: roba el Falco GT rojo junto a la discoteca Neón (Madrid)",x:PLACES.discoteca.x-18,z:PLACES.discoteca.z,r:7,needCar:true,spawnTagged:true,
    say:["Marco Vidal","Lola, ahora te toca a ti: Rocco te debe dinero y su Falco duerme junto al Neón. La policía vigila."]},
   {text:"Despista a la policía (pierde todas las estrellas)",escape:true,
    say:["Lola Ferrer","Limpia. Nadie me sigue, Marco."]},
   {text:"Lleva el Falco al Taller Turbo Sur (Madrid)",x:PLACES.taller.x,z:PLACES.taller.z+8,r:9,needCar:true,
    say:["Marco Vidal","El taller lo dejará irreconocible. Buen trabajo, Lola."]}]},
 {title:"Misión 3 · Marco: pintura y a Barcelona",hero:"marco",reward:900,steps:[
   {text:"Marco: en el taller, pulsa E en el coche para pintarlo (la misión cubre el gasto)",paint:true,
    say:["Marco Vidal","Nuevo color, nueva vida. Rumbo a Barcelona."]},
   {text:"Entrega el coche en Barcelona, junto a las torres",x:812,z:-548,r:12,needCar:true,timer:420,
    say:["Lola Ferrer","Ni Rocco lo reconocería. Aquí tienes tus 900, a la bolsa común."]}]},
 {title:"Misión 4 · Lola: paquetes por España",hero:"lola",reward:1200,steps:[
   {text:"Lola: recoge el paquete del tejado en Madrid (sube por las cajas)",x:ROOF_SPOT.x,z:ROOF_SPOT.z,r:4.5,onRoof:true,
    say:["Lola Ferrer","Uno. Esto huele a café y a problemas. Marco, vigila la calle."]},
   {text:"Recoge el paquete del muelle del Puerto de Valencia",x:PLACES.puerto.x+12,z:PLACES.puerto.z,r:6,
    say:["Lola Ferrer","Dos. Queda el de la gasolinera."]},
   {text:"Recoge el paquete de la Gasolinera Sol (Valencia)",x:PLACES.gasolinera.x+8,z:PLACES.gasolinera.z-6,r:6,
    say:["Marco Vidal","Los tres paquetes a salvo. Eres la mejor mensajera de España, Lola."]}]},
 {title:"Misión 5 · Marco: carrera Madrid–Valencia",hero:"marco",reward:1500,steps:[
   {text:"Marco: ve a la salida de la autovía, a las afueras de Madrid",x:150,z:16,r:10,needCar:true,
    say:["Lola Ferrer","Carrera ilegal Madrid–Valencia. Tú corres, yo cobro las apuestas. Gana."]},
   {text:"Pasa por todos los puntos de control hasta Valencia",race:true,timer:300,
    say:["Marco Vidal","¡Primero en Valencia! España tiene nuevo rey de la autovía."]}]},
 {title:"Misión 6 · Lola: el maletín de Bilbao",hero:"lola",reward:0,steps:[
   {text:"Lola: recoge el maletín en el aeródromo de Bilbao",x:PLACES.aeropuerto.x+10,z:PLACES.aeropuerto.z+18,r:8,
    say:["Marco Vidal","Ese maletín vale más que todo el puerto, Lola. Tráemelo a Madrid. Solo a mí."]},
   {text:"Decide qué hacer con el maletín",choice:true,
    say:["Lola Ferrer","Marco paga limpio en Madrid. Rocco paga más en Valencia… y la policía ya viene."]},
   {text:"Entrega el maletín",deliver:true,
    say:["Marco Vidal","Fin del trato, Lola. España entera es nuestra."]}]},
];

/* ============================================================
   HISTORIA COMPLETA v0.6: 91 misiones principales, 5 capítulos
   originales. Las 6 primeras y la final (91) son autorales; las
   84 restantes se generan por plantillas variadas (tipo, ciudad,
   protagonista, contacto, carga, complicación y diálogo cambian
   en cada una; no son copias con otro nombre). Nada copiado de
   GTA VI: trama, capítulos y objetivos inventados para Marco,
   Lola y Rocco recorriendo España en miniatura.
   ============================================================ */
const CHAPTERS=[
 {name:"Capítulo 1 · La bolsa común",from:0,to:17,theme:"Marco y Lola montan su red de entregas y Rocco empieza a cobrar favores."},
 {name:"Capítulo 2 · Rutas del norte",from:18,to:35,theme:"Bilbao, Pamplona y A Coruña: puertos, lluvia y la Marea Sur pisando los talones."},
 {name:"Capítulo 3 · Neón y meseta",from:36,to:53,theme:"Madrid y Barcelona se disputan la ruta; Los del Neón quieren su parte."},
 {name:"Capítulo 4 · Sur caliente",from:54,to:71,theme:"Sevilla, Granada y Málaga: carreras, golpes y la Meseta Crew en guerra abierta."},
 {name:"Capítulo 5 · España entera",from:72,to:90,theme:"El golpe final contra Rocco: todas las rutas, todas las bandas, una última entrega."}
];
const MISSION_LOCS=[
 {name:"Madrid",x:34,z:-28},{name:"Barcelona",x:812,z:-548},{name:"Valencia",x:780,z:80},
 {name:"Sevilla",x:-540,z:580},{name:"Málaga",x:-280,z:730},{name:"Bilbao",x:190,z:-700},
 {name:"A Coruña",x:-920,z:-640},{name:"Palma",x:1020,z:230},{name:"Las Palmas",x:-1080,z:810},
 {name:"Zaragoza",x:430,z:-330},{name:"Alicante",x:690,z:340},{name:"Granada",x:-140,z:630},
 {name:"Valladolid",x:-260,z:-330},{name:"Toledo",x:-70,z:300},{name:"Córdoba",x:-380,z:440},
 {name:"Murcia",x:560,z:470},{name:"León",x:-560,z:-520},{name:"Burgos",x:60,z:-480},
 {name:"Pamplona",x:520,z:-640},{name:"el Puerto de Valencia",x:872,z:182},
 {name:"La Brasa",x:52,z:-31},{name:"el Taller Turbo Sur",x:-128,z:96},
 {name:"la Discoteca Neón",x:-72,z:40},{name:"la Gasolinera Sol",x:668,z:128},
 {name:"el aeródromo de Bilbao",x:128,z:-614}
];
const CONTACTS=["Nora","Nerea","Rubén","Marcos","Adrián","Carmen","Iker","Lucía","Pablo","Sofía","Hugo","Alba","Diego","Marta","Raúl","Elena"];
const CARGOS=["un paquete sellado","una caja de repuestos","el maletín de las apuestas","documentos del taller","una mochila con efectivo","piezas de Falco GT","el libro de cuentas de Rocco","una caja de neones","llaves de un almacén","el trofeo de la carrera","medicinas para el barrio","una cámara con fotos comprometedoras"];
const MISSION_TITLES={
 entrega:["Entrega exprés","Paquete sin preguntas","Ruta caliente","Contra el reloj","El recado de {c}","Mercancía delicada"],
 persecucion:["Caza en la autovía","No lo pierdas","El fugitivo de {l}","Pegado a su parachoques","Intercepción"],
 robo:["Coche prestado","Llaves ajenas","El golpe del aparcamiento","Ruido de motor","Robo limpio"],
 escolta:["Escolta hasta {l}","Que llegue entero","Convoy de uno","Protege el cargamento","A su ritmo"],
 carrera:["Carrera ilegal","Rey de la autovía","Puntos de control","Apostado todo","Salida nocturna"],
 infiltracion:["Entra sin hacer ruido","Puerta de atrás","Lo que hay dentro","Visita discreta","Ojos dentro"],
 defensa:["Aguanta la zona","Defiende el punto","No pasarán","Territorio nuestro","Resiste"],
 negociacion:["Hablar antes de pegar","Trato con {c}","Palabras o puños","El precio de la paz","Negociación tensa"],
 huida:["Despista a la policía","Estrellas en el retrovisor","Huida por {l}","Sin sirenas","Desaparece"],
 golpe:["El golpe de {l}","Preparación y golpe","Todo o nada","La caja fuerte","Plan de {c}"],
 reconocimiento:["Vigila el punto","Ojos en {l}","Reconocimiento","Sin que te vean","Informe visual"],
 recogida:["Tres paquetes","Recogida múltiple","La lista de {c}","Puntos sueltos","Cosecha urbana"]
};
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function buildGeneratedMissions(){
  const out=[];
  const typesByChapter=[
    ["entrega","recogida","negociacion","robo","reconocimiento","entrega","huida","infiltracion","carrera","defensa","escolta","golpe"],
    ["persecucion","entrega","infiltracion","negociacion","carrera","robo","defensa","recogida","escolta","huida","reconocimiento","golpe","entrega","persecucion","negociacion","infiltracion","carrera","defensa"],
    ["negociacion","carrera","golpe","entrega","defensa","persecucion","infiltracion","robo","escolta","recogida","huida","reconocimiento","entrega","golpe","carrera","negociacion","defensa","persecucion"],
    ["carrera","golpe","defensa","robo","entrega","persecucion","negociacion","infiltracion","huida","escolta","recogida","reconocimiento","golpe","carrera","defensa","entrega","persecucion","negociacion"],
    ["golpe","persecucion","defensa","entrega","infiltracion","carrera","negociacion","robo","huida","escolta","recogida","reconocimiento","golpe","defensa","persecucion","entrega","carrera","negociacion"]
  ];
  const chapterLocs=[[0,2,20,21,22,13,23,9],[5,18,6,17,12,16,0,9],[0,1,9,2,22,20,13,10],[3,11,4,14,15,10,2,0],[0,1,2,3,4,5,6,7,8,19,24]];
  for(let ch=0;ch<5;ch++){
    const types=typesByChapter[ch];
    for(let i=0;i<types.length;i++){
      const idx=CHAPTERS[ch].from+(ch===0?6:0)+i;
      if(idx>=90)continue; // la 91 es autoral
      const rnd=mulberry(1234+idx*777);
      const pickR=a=>a[Math.floor(rnd()*a.length)];
      const type=types[i];
      const locs=chapterLocs[ch];
      const A=MISSION_LOCS[pickR(locs)];
      let B=MISSION_LOCS[pickR(locs)]; if(B===A)B=MISSION_LOCS[(MISSION_LOCS.indexOf(A)+3)%MISSION_LOCS.length];
      let C=MISSION_LOCS[pickR(locs)]; if(C===A||C===B)C=MISSION_LOCS[(MISSION_LOCS.indexOf(B)+5)%MISSION_LOCS.length];
      const contact=pickR(CONTACTS),cargo=pickR(CARGOS);
      const hero=idx%2===0?"marco":"lola";
      const other=hero==="marco"?"Lola Ferrer":"Marco Vidal";
      const heroName=hero==="marco"?"Marco":"Lola";
      const complication=pickR(["ninguna","timer","ambush","stars","timer","ambush"]);
      const reward=Math.round((400+idx*16+rnd()*300)/50)*50;
      const titleTpl=pickR(MISSION_TITLES[type]);
      const title=titleTpl.replace("{c}",contact).replace("{l}",B.name);
      const jx=()=>Math.round((rnd()-0.5)*36),jz=()=>Math.round((rnd()-0.5)*36);
      const sayStart=[other,{
        entrega:`${heroName}, ${contact} espera ${cargo} en ${B.name}. Recógelo en ${A.name} y ni una parada de más.`,
        persecucion:`Un coche de la banda sale de ${A.name} con ${cargo}. Alcánzalo antes de que llegue a ${B.name}.`,
        robo:`Hay un coche caliente aparcado en ${A.name}. Róbaselo a quien sea y llévalo a ${B.name}.`,
        escolta:`${contact} tiene que llegar de ${A.name} a ${B.name} entero. Quédate cerca de su coche.`,
        carrera:`Carrera de ${A.name} a ${B.name}. Pasa todos los controles y cobra las apuestas.`,
        infiltracion:`Entra en el edificio señalado de ${A.name} sin montar follón y sal con ${cargo}.`,
        defensa:`La banda viene a por el punto de ${A.name}. Aguanta ahí hasta que se cansen.`,
        negociacion:`${contact} quiere hablar en ${A.name}. Negocia bien: palabras primero, puños si hace falta.`,
        huida:`La policía te va a caer encima en ${A.name}. Despístala y llega limpio a ${B.name}.`,
        golpe:`Golpe en ${A.name}: prepara, entra, sal con ${cargo} y entrégalo en ${B.name}.`,
        reconocimiento:`Vigila el punto de ${A.name} unos segundos sin que te vean. Necesito ojos, no ruido.`,
        recogida:`${contact} ha dejado tres paquetes entre ${A.name}, ${B.name} y ${C.name}. Recógelos todos.`
      }[type]];
      const sayEnd=[other,pickR([
        `Hecho, ${heroName}. ${reward} a la bolsa común. Rocco cada vez nos debe más.`,
        `Perfecto. ${contact} paga ${reward} y ni pregunta cómo.`,
        `Eso es. España se nos queda pequeña, ${heroName}. +${reward}.`,
        `Limpio. Te ingreso ${reward}; la próxima ruta ya está en marcha.`
      ])];
      const goto=(loc,text,opts)=>Object.assign({kind:"goto",text,x:loc.x+jx(),z:loc.z+jz(),r:9},opts||{});
      let steps=[];
      if(type==="entrega")steps=[goto(A,`Recoge ${cargo} en ${A.name}`,{say:sayStart}),
        goto(B,`Entrega ${cargo} a ${contact} en ${B.name}`,{needCar:true,timer:complication==="timer"?330:0,ambush:complication==="ambush",say:sayEnd})];
      else if(type==="persecucion")steps=[goto(A,`Ve a ${A.name} y prepárate para la persecución`,{needCar:true,say:sayStart}),
        {kind:"chase",text:`Alcanza el coche fugitivo camino de ${B.name}`,x:A.x,z:A.z,tx:B.x,tz:B.z,needCar:true,say:sayEnd}];
      else if(type==="robo")steps=[{kind:"steal",text:`Roba el coche señalado en ${A.name}`,x:A.x+jx(),z:A.z+jz(),say:sayStart},
        {kind:"escape",text:"Despista a la policía (pierde todas las estrellas)"},
        goto(B,`Lleva el coche robado a ${B.name}`,{needCar:true,say:sayEnd})];
      else if(type==="escolta")steps=[goto(A,`Reúnete con ${contact} en ${A.name}`,{say:sayStart}),
        {kind:"escort",text:`Escolta a ${contact} hasta ${B.name} sin alejarte`,x:A.x,z:A.z,tx:B.x,tz:B.z,say:sayEnd}];
      else if(type==="carrera"){
        const pts=[];for(let k=1;k<=4;k++)pts.push([A.x+(B.x-A.x)*k/4,A.z+(B.z-A.z)*k/4]);
        steps=[goto(A,`Ve a la salida en ${A.name}`,{needCar:true,say:sayStart}),
          {kind:"race",text:`Pasa por todos los puntos de control hasta ${B.name}`,points:pts,timer:360,say:sayEnd}];
      }
      else if(type==="infiltracion")steps=[{kind:"interior",text:`Entra caminando en el edificio señalado de ${A.name}`,x:A.x,z:A.z,say:sayStart},
        goto(B,`Sal y lleva ${cargo} a ${contact} en ${B.name}`,{say:sayEnd})];
      else if(type==="defensa")steps=[goto(A,`Ve al punto de ${A.name}`,{say:sayStart}),
        {kind:"defend",text:`Defiende el punto de ${A.name}: aguanta 25 segundos`,x:A.x,z:A.z,r:42,secs:25,say:sayEnd}];
      else if(type==="negociacion")steps=[goto(A,`Ve a hablar con ${contact} en ${A.name}`,{say:sayStart}),
        {kind:"negotiate",text:`Negocia con ${contact} (acércate y elige respuesta)`,x:A.x,z:A.z,contact,say:sayEnd}];
      else if(type==="huida")steps=[goto(A,`Ve a ${A.name}: la policía está al caer`,{say:sayStart}),
        {kind:"escape",text:"Despista a la policía (pierde todas las estrellas)",stars:2},
        goto(B,`Llega limpio a ${B.name}`,{say:sayEnd})];
      else if(type==="golpe")steps=[goto(A,`Preparación: recoge el equipo en ${A.name}`,{say:sayStart}),
        {kind:"steal",text:`Roba el coche de huida en ${A.name}`,x:A.x+18,z:A.z+10},
        {kind:"defend",text:"Aguanta la salida 18 segundos mientras cargan",x:A.x,z:A.z,r:46,secs:18},
        goto(B,`Entrega ${cargo} en ${B.name}`,{needCar:true,ambush:complication==="ambush",say:sayEnd})];
      else if(type==="reconocimiento")steps=[goto(A,`Acércate al punto de vigilancia en ${A.name}`,{say:sayStart}),
        {kind:"stay",text:`Vigila el punto de ${A.name} durante 5 segundos`,x:A.x,z:A.z,r:16,secs:5,say:sayEnd}];
      else if(type==="recogida")steps=[goto(A,`Recoge el primer paquete en ${A.name}`,{say:sayStart}),
        goto(B,`Recoge el segundo paquete en ${B.name}`,{}),
        goto(C,`Recoge el tercer paquete en ${C.name}`,{say:sayEnd})];
      if(complication==="stars"&&type!=="huida")
        steps.splice(1,0,{kind:"escape",text:"La policía os ha visto: despístala",stars:2});
      out.push({title:`${idx+1}/91 · ${heroName}: ${title}`,hero,reward,chapter:ch,type,generated:true,steps});
    }
  }
  return out;
}
MISSIONS.push(...buildGeneratedMissions());
MISSIONS.push({title:"91/91 · Lola: la última ruta",hero:"lola",reward:0,chapter:4,type:"golpe",authored:true,steps:[
  {kind:"goto",text:"Lola: recoge la caja de cuentas de Rocco en el aeródromo de Bilbao",x:PLACES.aeropuerto.x+10,z:PLACES.aeropuerto.z+18,r:8,
   say:["Marco Vidal","Esta es la última, Lola. Con esa caja, Rocco pierde España entera… o nos pierde a nosotros."]},
  {kind:"defend",text:"Aguanta en el aeródromo 25 segundos: las bandas vienen a por la caja",x:PLACES.aeropuerto.x,z:PLACES.aeropuerto.z,r:50,secs:25},
  {text:"Decide el destino de la caja de Rocco",choice:true,
   say:["Lola Ferrer","Marco quiere quemarla en La Brasa y ser libres. Rocco paga una fortuna en el puerto… con la policía detrás."]},
  {text:"Entrega la caja y cierra la historia",deliver:true,
   say:["Marco Vidal","Fin, Lola. España entera es nuestra: 91 misiones y seguimos de pie."]}]});
MISSIONS.forEach((m,i)=>{m.index=i;if(m.chapter===undefined)m.chapter=CHAPTERS.findIndex(c=>i>=c.from&&i<=c.to);if(!m.type)m.type="entrega";});

let deliverTarget=null,deliverReward=0,deliverStars=0;
function activeMissionIdx(){return S.replay!==null&&S.replay!==undefined?S.replay:S.mission;}
function activeStepIdx(){return S.replay!==null&&S.replay!==undefined?S.replayStep:S.step;}
function activeMission(){return MISSIONS[activeMissionIdx()]||null;}
function currentStep(){
  if(S.replay===null||S.replay===undefined){
    if(S.storyDone||S.mission>=MISSIONS.length)return null;
  }
  const m=activeMission(); if(!m)return null;
  return m.steps[activeStepIdx()]||null;
}
let missionTargetCar=null,escortCar=null,missionStayT=0,missionAmbushDone=false,negotiatePed=null,raceTotal=0,negotiateDismissed=false;
function placeMissionNPC(x,z,archetype,armed,hostile){
  let ped=peds[0],bd=-1;
  for(const pd of peds){const d=dist2d(pd.pos.x,pd.pos.z,player.pos.x,player.pos.z);
    if(d>bd){bd=d;ped=pd;}}
  ped.keepArchetype=true;ped.down=0;ped.hostileT=0;ped.fearT=0;ped.callT=0;
  ped.pos.set(x,0,z);ped.heading=Math.atan2(player.pos.x-x,player.pos.z-z);
  assignNPC(ped,archetype);
  if(armed!==undefined){ped.armed=!!armed;refreshNPCVisual(ped);}
  ped.state="idle";ped.mesh.animState="idle";ped.timer=40;
  ped.mesh.group.position.copy(ped.pos);ped.mesh.group.rotation.y=ped.heading;
  if(hostile)makeHostile(ped,30);
  return ped;
}
let _suppressHeroForce=false;
function startMissionStep(){
  const step=currentStep();
  const suppressForce=_suppressHeroForce;_suppressHeroForce=false;
  const missionHero=activeMission()?activeMission().hero:null;
  if(step&&activeStepIdx()===0&&!suppressForce&&NET.phase!=="playing"&&missionHero&&missionHero!==S.hero&&S.mode!=="menu"){ // solo al empezar la misión: luego puedes cambiar libre con N
    const to=HEROES[missionHero],from=activeHero();
    switchHero(missionHero,{say:[from.name,
      missionHero==="lola"
        ?"Lola, esta parte es tuya. Yo te cubro desde aquí."
        :"Marco, te toca conducir. Yo muevo los hilos."]});
  }
  if(step&&step.choice){
    $("choiceText").innerHTML="Marco te espera en La Brasa con <b style=\"color:#7dffb0\">$2.000</b> limpios.<br>"+
      "Rocco paga <b style=\"color:#7dffb0\">$3.500</b> en el puerto… pero la policía ya huele el trato.";
    $("btnChoiceLola").textContent="Entregar a Marco · $2.000";
  }
  missionTimer=step&&step.timer?step.timer:0;
  raceCheckpoints=null;missionStayT=0;missionAmbushDone=false;negotiatePed=null;
  if(missionTargetCar&&missionTargetCar!==player.car){removeCar(missionTargetCar);}
  missionTargetCar=null;
  if(escortCar&&escortCar!==player.car){removeCar(escortCar);}
  escortCar=null;
  if(!step){beacon.visible=false;updateMissionBox();return;}
  if(step.spawnTagged&&!cars.some(c=>c.missionTag==="robar")){
    spawnCar("deportivo",PLACES.discoteca.x-18,PLACES.discoteca.z,Math.PI/2,0xe23b3b,
      {role:"parked",missionTag:"robar"});
  }
  if(step.kind==="steal"&&!cars.some(c=>c.missionTag==="robar")){
    spawnCar(pick(["deportivo","suv","berlina","pickup"]),step.x,step.z,Math.PI/2,
      pick(CAR_COLORS),{role:"parked",missionTag:"robar"});
  }
  if(step.kind==="chase"){
    missionTargetCar=spawnCar("deportivo",step.x+26,step.z,Math.atan2(step.tx-step.x,step.tz-step.z),
      0xff409f,{role:"mission",missionTag:"fugitivo"});
    missionTargetCar.speed=13;
  }
  if(step.kind==="escort"){
    escortCar=spawnCar("berlina",step.x+6,step.z,Math.atan2(step.tx-step.x,step.tz-step.z),
      0xf2f2f2,{role:"mission",missionTag:"escolta"});
    escortCar.speed=0;
  }
  if(step.kind==="defend"){
    placeMissionNPC(step.x+14,step.z+6,"banda",true,true);
    placeMissionNPC(step.x-13,step.z-8,"banda",false,true);
  }
  if(step.kind==="negotiate"){
    negotiatePed=placeMissionNPC(step.x+2,step.z,"banda",false,false);
  }
  if(step.stars)addStars(step.stars,"¡La policía os ha localizado!");
  if(step.paint&&S.money<180){S.money+=180;toast("Lola te adelanta $180 para la pintura");}
  if(step.race||step.kind==="race"){
    raceCheckpoints=step.points?step.points.map(p=>[p[0],p[1]])
      :[[300,31],[470,48],[620,65],[740,78],[PLACES.puerto.x-40,PLACES.puerto.z]];
    raceTotal=raceCheckpoints.length;
  }
  if(step.choice)choicePending=true; // updateMission lo abre cuando se pueda
  if(step.say&&S.mode!=="menu")subtitle(step.say[0],step.say[1],4.6);
  updateBeacon(); updateMissionBox();
}
function updateBeacon(){
  const step=currentStep();
  let tx=null,tz=null;
  if(step){
    if((step.race||step.kind==="race")&&raceCheckpoints&&raceCheckpoints.length){[tx,tz]=raceCheckpoints[0];}
    else if(step.kind==="chase"&&missionTargetCar){tx=missionTargetCar.pos.x;tz=missionTargetCar.pos.z;}
    else if(step.kind==="escort"&&escortCar){tx=escortCar.pos.x;tz=escortCar.pos.z;}
    else if(step.deliver&&deliverTarget){tx=deliverTarget.x;tz=deliverTarget.z;}
    else if(step.x!==undefined){tx=step.x;tz=step.z;}
  }
  if(tx===null){beacon.visible=false;return;}
  beacon.visible=true;
  beacon.position.set(tx,step&&step.onRoof?5.4:0,tz);
}
function missionEvent(kind){
  const step=currentStep();
  if(step&&kind==="paint"&&step.paint)completeStep();
}
function completeStep(){
  const step=currentStep(); if(!step)return;
  if(NET.phase==="playing"&&NET.role==="guest"&&!NET.applyingAuth){
    netSend({t:"claim",mission:S.mission,step:S.step});return;
  }
  const mission=activeMission();
  const isReplay=S.replay!==null&&S.replay!==undefined;
  if(isReplay)S.replayStep++; else S.step++;
  if(activeStepIdx()>=mission.steps.length){
    let reward=mission.reward;
    if(mission.steps.some(s=>s.choice))reward=deliverReward;
    if(isReplay){
      toast("Misión repetida completada");
      S.replay=null;S.replayStep=0;
    }else{
      if(reward>0){S.money+=reward;toast("Misión completada · +$"+reward);}
      else toast("Misión completada");
      S.mission++;S.step=0;
      if(S.mission>=MISSIONS.length){
        S.storyDone=true;
        setTimeout(()=>subtitle("VICE STATE","Historia completada: 91 misiones. España entera es vuestra, Marco y Lola.",6),2500);
      }else{
        const next=MISSIONS[S.mission];
        if(next&&next.chapter!==mission.chapter)
          setTimeout(()=>subtitle(CHAPTERS[next.chapter].name,CHAPTERS[next.chapter].theme,6),2200);
      }
    }
    jingle(true);
  }else jingle(true);
  updateHUD(); saveGame(true);
  startMissionStep();
  if(NET.phase==="playing"&&NET.role==="host")netSendAuth(true);
}
function failStep(reason){
  subtitle("Misión fallida",reason+" Inténtalo de nuevo.",4);
  jingle(false);
  S.stars=0;
  startMissionStep();
}
function updateMission(dt){
  const step=currentStep(); if(!step)return;
  if(netPartnerObjectiveCheck())return;
  if(step.choice&&choicePending&&!S.choiceOpen&&!S.paused&&!S.mapOpen&&!S.invOpen&&!S.dialogueOpen){
    choicePending=false;S.choiceOpen=true;
    $("choiceMenu").classList.remove("hidden");
    if(document.exitPointerLock)document.exitPointerLock();
  }
  if(missionTimer>0){
    missionTimer-=dt;
    if(missionTimer<=0){failStep("Se acabó el tiempo.");return;}
  }
  if(step.escape||step.kind==="escape"){
    if(S.stars===0&&S.playTime>4)completeStep();
    else updateMissionBox(player.pos.x,player.pos.z);
    return;
  }
  if(step.paint||step.choice)return;
  if(step.ambush&&!missionAmbushDone&&step.x!==undefined&&
     dist2d(player.pos.x,player.pos.z,step.x,step.z)<34){
    missionAmbushDone=true;
    placeMissionNPC(step.x+12,step.z+5,"banda",true,true);
    placeMissionNPC(step.x-11,step.z-7,"banda",false,true);
    subtitle("Banda","¡Es una emboscada! ¡A por la carga!",3.4);
  }
  if(step.kind==="chase"){
    if(!missionTargetCar){completeStep();return;}
    const c=missionTargetCar;
    const desired=Math.atan2(step.tx-c.pos.x,step.tz-c.pos.z);
    c.heading=angleLerp(c.heading,desired,clamp(dt*1.4,0,1));
    const dPlayer=dist2d(player.pos.x,player.pos.z,c.pos.x,c.pos.z);
    c.speed=clamp(c.speed+(dPlayer<26?16:12.5-c.speed)*dt*0.7,0,19);
    const f=carForward(c);
    c.pos.x+=f.x*c.speed*dt;c.pos.z+=f.z*c.speed*dt;
    collideCircle(c.pos,1.5,0);syncCarMesh(c,dt);
    if(player.car&&dPlayer<9){subtitle("Marco Vidal","¡Te tengo! Baja del coche.",3);completeStep();return;}
    if(dist2d(c.pos.x,c.pos.z,step.tx,step.tz)<16){failStep("El fugitivo se ha escapado.");return;}
    updateBeacon();updateMissionBox(c.pos.x,c.pos.z);return;
  }
  if(step.kind==="escort"){
    if(!escortCar){completeStep();return;}
    const c=escortCar;
    const dPlayer=dist2d(player.pos.x,player.pos.z,c.pos.x,c.pos.z);
    const desired=Math.atan2(step.tx-c.pos.x,step.tz-c.pos.z);
    c.heading=angleLerp(c.heading,desired,clamp(dt*1.2,0,1));
    c.speed=clamp(c.speed+((dPlayer<42?10.5:0)-c.speed)*dt*0.8,0,13);
    const f=carForward(c);
    c.pos.x+=f.x*c.speed*dt;c.pos.z+=f.z*c.speed*dt;
    collideCircle(c.pos,1.5,0);syncCarMesh(c,dt);
    if(dist2d(c.pos.x,c.pos.z,step.tx,step.tz)<15&&dPlayer<48){completeStep();return;}
    updateBeacon();updateMissionBox(c.pos.x,c.pos.z);return;
  }
  if(step.kind==="defend"||step.kind==="stay"){
    const d=dist2d(player.pos.x,player.pos.z,step.x,step.z);
    if(d<(step.r||30)){
      missionStayT+=dt;
      if(missionStayT>=(step.secs||20)){completeStep();return;}
    }else if(step.kind==="defend")missionStayT=Math.max(0,missionStayT-dt*0.5);
    updateMissionBox(step.x,step.z);return;
  }
  if(step.kind==="interior"){
    let best=null,bd=1e9;
    for(const b of enterableBuildings){
      const d=dist2d(b.doorX,b.doorZ,step.x,step.z);
      if(d<bd){bd=d;best=b;}
    }
    if(activeInterior&&activeInterior.inside&&best&&activeInterior.building===best){
      completeStep();return;
    }
    if(best){beacon.visible=true;beacon.position.set(best.doorX,0,best.doorZ);
      updateMissionBox(best.doorX,best.doorZ);}
    return;
  }
  if(step.kind==="negotiate"){
    if(negotiatePed&&dist2d(player.pos.x,player.pos.z,negotiatePed.pos.x,negotiatePed.pos.z)>7)
      negotiateDismissed=false;
    if(negotiatePed&&!S.dialogueOpen&&!negotiateDismissed&&
       dist2d(player.pos.x,player.pos.z,negotiatePed.pos.x,negotiatePed.pos.z)<3.6){
      openDialogue({kind:"ped",ped:negotiatePed,name:step.contact||negotiatePed.name,archetype:"banda"});
      renderDialogue("Vale, hablemos. La ruta pasa por mi zona y eso se paga… o se pelea.",[
        {label:"Pagar $80 y cerrar el trato",fn:()=>{S.money=Math.max(0,S.money-80);closeDialogue();completeStep();}},
        {label:"Ofrecer una ruta compartida",fn:()=>{closeDialogue();subtitle(step.contact||"Contacto","Trato hecho. Nadie dispara hoy.",3.4);completeStep();}},
        {label:"Amenazar y marcharte",fn:()=>{closeDialogue();if(negotiatePed)makeHostile(negotiatePed,14);addStars(1,"¡Disturbio en la negociación!");completeStep();}}
      ]);
    }
    updateMissionBox(step.x,step.z);return;
  }
  if(step.kind==="steal"){
    if(player.car&&player.car.missionTag==="robar"){completeStep();return;}
    updateMissionBox(step.x,step.z);return;
  }
  let tx=step.x,tz=step.z,r=step.r||6;
  if(step.race||step.kind==="race"){
    if(!raceCheckpoints||!raceCheckpoints.length){completeStep();return;}
    [tx,tz]=raceCheckpoints[0]; r=10;
    if(player.car&&dist2d(player.pos.x,player.pos.z,tx,tz)<r){
      raceCheckpoints.shift(); beep(980,0.14,"triangle",0.2);
      toast("Punto de control · quedan "+raceCheckpoints.length);
      if(!raceCheckpoints.length){completeStep();return;}
      updateBeacon();
    }
    updateMissionBox(tx,tz); return;
  }
  if(step.deliver){
    if(!deliverTarget)return;
    tx=deliverTarget.x;tz=deliverTarget.z;r=8;
    if(deliverStars>0&&S.stars>0){updateMissionBox(tx,tz);return;} // primero escapa
  }
  const d=dist2d(player.pos.x,player.pos.z,tx,tz);
  const heightOk=!step.onRoof||player.pos.y>3.5;
  if(d<r&&heightOk&&(!step.needCar||player.car)&&(!step.spawnTagged||(player.car&&player.car.missionTag==="robar")))completeStep();
  else updateMissionBox(tx,tz);
}
function updateMissionBox(tx,tz){
  const box=$("missionBox"),step=currentStep();
  if(!step){box.classList.add("hidden");return;}
  box.classList.remove("hidden");
  $("missionTitle").textContent=activeMission().title+(S.replay!==null&&S.replay!==undefined?" · repetición":"");
  let text=step.text;
  if((step.race||step.kind==="race")&&raceCheckpoints)text+=" ("+(raceTotal-raceCheckpoints.length)+"/"+raceTotal+")";
  if(step.kind==="defend"||step.kind==="stay")text+=" ("+Math.floor(missionStayT)+"/"+(step.secs||20)+" s)";
  if(step.deliver&&deliverStars>0&&S.stars>0)text="Despista a la policía y luego entrega el maletín a Rocco en el puerto";
  $("missionText").textContent=text;
  let info="";
  if(tx!==undefined)info="📍 "+Math.round(dist2d(player.pos.x,player.pos.z,tx,tz))+" m";
  if(missionTimer>0)info+="   ⏱ "+Math.ceil(missionTimer)+" s";
  if(step.needCar&&!player.car)info+="   · necesitas un coche (F)";
  $("missionDist").textContent=info;
}
$("btnChoiceLola").addEventListener("click",()=>chooseEnding(false));
$("btnChoiceRocco").addEventListener("click",()=>chooseEnding(true));
function chooseEnding(rocco){
  if(NET.phase==="playing"&&NET.role==="guest"){
    choicePending=false;S.choiceOpen=false;
    $("choiceMenu").classList.add("hidden");
    netSend({t:"choice",rocco:!!rocco});
    toast("👥 Decisión enviada: el anfitrión la confirma");
    return;
  }
  choicePending=false;S.choiceOpen=false;
  $("choiceMenu").classList.add("hidden");
  if(rocco){
    deliverTarget={x:PLACES.puerto.x,z:PLACES.puerto.z+14};
    deliverReward=3500;deliverStars=3;
    addStars(3,"¡El maletín de Rocco está en movimiento!");
    subtitle("Rocco","Puerto de Valencia, Lola. Y no traigas a la policía… aunque ya viene.",4.5);
  }else{
    deliverTarget={x:PLACES.restaurante.x,z:PLACES.restaurante.z+11};
    deliverReward=2000;deliverStars=0;
    subtitle("Marco Vidal","Sabía que harías lo correcto, Lola. Te espero en La Brasa, Madrid.",4.5);
  }
  completeStep();
}

/* ============================================================
   HUD, minimapa y mensajes
   ============================================================ */
let subtitleTimer=null,toastTimer=null;
function subtitle(who,text,secs){
  if(NET.phase==="playing"&&NET.role==="host"&&!NET.applyingAuth)
    netSend({t:"sub",who,text});
  const el=$("subtitle");
  el.innerHTML="<b>"+who+":</b> "+text;
  el.classList.remove("hidden");
  clearTimeout(subtitleTimer);
  subtitleTimer=setTimeout(()=>el.classList.add("hidden"),(secs||4)*1000);
}
function toast(text){
  const el=$("toast"); el.textContent=text; el.style.opacity=1;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.style.opacity=0,2600);
}
let promptText="";
function showPrompt(text){
  if(text===promptText)return; promptText=text;
  const el=$("prompt");
  if(!text){el.classList.add("hidden");return;}
  el.innerHTML=text.replace(/^([A-Z]) ·/,'<span class="key">$1</span>');
  el.classList.remove("hidden");
}
function updateHUD(){
  $("money").textContent="$"+S.money.toLocaleString("es-ES");
  const hn=$("heroName");if(hn)hn.textContent=activeHero().name;
  const bm=$("btnMarco"),bl=$("btnLola");
  if(bm)bm.classList.toggle("active",S.hero==="marco");
  if(bl)bl.classList.toggle("active",S.hero==="lola");
  $("healthBar").style.width=S.health+"%";
  const ab=$("armorBar");if(ab)ab.style.width=S.armor+"%";
  let stars="";
  for(let i=0;i<5;i++)stars+='<span class="'+(i<S.stars?"on":"")+'">★</span>';
  $("stars").innerHTML=stars;
  const h=Math.floor(S.timeH),m=Math.floor((S.timeH-h)*60);
  $("clock").textContent=String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+(S.raining?" · 🌧":"");
  const speedo=$("speedo");
  if(player.car){
    speedo.classList.remove("hidden");
    $("speedNum").textContent=Math.round(Math.abs(player.car.speed)*3.6);
    $("carInfo").textContent=CAR_TYPES[player.car.type].name+" · estado "+Math.round(player.car.health)+"%";
    const fb=$("fuelBar");if(fb){fb.style.width=clamp(player.car.fuel,0,100)+"%";
      fb.style.background=player.car.fuel<15?"#ff3b30":player.car.fuel<35?"#ffd23f":"linear-gradient(90deg,#ff5c39,#ffd23f,#7dffb0)";}
    const fl=$("fuelLabel");if(fl)fl.textContent="⛽ "+Math.round(player.car.fuel)+"%"+(player.car.fuel<=0?" · SIN GASOLINA":player.car.fuel<15?" · ¡reposta!":"");
  }else speedo.classList.add("hidden");
}
/* ---------- GUI estilo GTA V (inspirada, sin assets copiados) ---------- */
let gpsCache={key:"",route:[],t:0};
function currentGpsRoute(){
  if(!beacon.visible)return [];
  const key=Math.round(player.pos.x/60)+","+Math.round(player.pos.z/60)+">"+
    Math.round(beacon.position.x)+","+Math.round(beacon.position.z);
  if(key!==gpsCache.key||performance.now()-gpsCache.t>4000){
    gpsCache={key,route:gpsRoute(player.pos.x,player.pos.z,beacon.position.x,beacon.position.z),
      t:performance.now()};
  }
  return gpsCache.route;
}
let currentZone="",zoneTimer=null;
function updateZoneBanner(){
  if(S.mode==="menu")return;
  const {city,dist}=nearestCity(player.pos.x,player.pos.z);
  let zone;
  if(dist<0)zone=city.name;
  else if(!inSpain(player.pos.x,player.pos.z))zone="MAR MEDITERRÁNEO";
  else{
    const town=TOWNS.find(t=>dist2d(player.pos.x,player.pos.z,t.x,t.z)<80);
    zone=town?town.name.toUpperCase():city.region.toUpperCase();
  }
  if(zone!==currentZone){
    currentZone=zone;
    const el=$("zoneName");
    if(el){el.textContent=zone;el.classList.remove("hidden");el.style.opacity=1;
      clearTimeout(zoneTimer);
      zoneTimer=setTimeout(()=>{el.style.opacity=0;},3400);}
  }
}
function drawBlip(g,x,y,kind){
  g.save();g.translate(x,y);
  g.lineWidth=1.6;g.strokeStyle="rgba(0,0,0,.75)";
  if(kind==="objetivo"){
    g.fillStyle="#ffd23f";g.beginPath();g.arc(0,0,6.5,0,7);g.fill();g.stroke();
    g.fillStyle="#16181c";g.font="900 9px Arial";g.textAlign="center";g.fillText("★",0,3.2);
  }else if(kind==="taller"){
    g.fillStyle="#2a7fd8";g.beginPath();g.arc(0,0,6.5,0,7);g.fill();g.stroke();
    g.strokeStyle="#fff";g.lineWidth=2.2;
    g.beginPath();g.moveTo(-2.6,2.6);g.lineTo(2.2,-2.2);g.stroke();
    g.beginPath();g.arc(2.8,-2.8,2,0.6,5.2);g.stroke();
  }else if(kind==="gasolinera"){
    g.fillStyle="#e2574c";g.fillRect(-4.5,-6,9,12);g.strokeRect(-4.5,-6,9,12);
    g.fillStyle="#fff";g.fillRect(-2.6,-4.2,5.2,4.4);
  }else if(kind==="restaurante"){
    g.fillStyle="#ff9ecb";g.beginPath();g.arc(0,0,6.5,0,7);g.fill();g.stroke();
    g.strokeStyle="#5e1030";g.lineWidth=1.8;
    g.beginPath();g.moveTo(-2.4,-3.4);g.lineTo(-2.4,3.4);g.moveTo(2.4,-3.4);g.lineTo(2.4,3.4);g.stroke();
  }else if(kind==="policia"){
    const phase=Math.floor(performance.now()/260)%2===0;
    g.fillStyle=phase?"#ff2a3c":"#2a6bff";
    g.beginPath();g.arc(0,0,5.6,0,7);g.fill();g.stroke();
    g.fillStyle="#fff";g.beginPath();g.arc(0,0,2,0,7);g.fill();
  }else if(kind==="marco"||kind==="lola"){
    g.fillStyle=kind==="marco"?"#19c8d8":"#ff409f";
    g.beginPath();g.arc(0,0,7,0,7);g.fill();g.stroke();
    g.fillStyle="#fff";g.font="900 9px Arial";g.textAlign="center";
    g.fillText(kind==="marco"?"M":"L",0,3.2);
  }else if(kind==="ciudad"){
    g.fillStyle="rgba(255,255,255,.9)";g.beginPath();g.arc(0,0,3.4,0,7);g.fill();g.stroke();
  }
  g.restore();
}
function drawMinimap(){
  const cv=$("minimap"),g=cv.getContext("2d"),W=cv.width,H=cv.height;
  const range=player.car?340:230; // metros visibles (ancho)
  const pxPerM=W/range;
  const X=x=>W/2+(x-player.pos.x)*pxPerM;
  const Y=z=>H/2+(z-player.pos.z)*pxPerM;
  g.save();
  g.beginPath();g.rect(0,0,W,H);g.clip();
  // fondo: mar / tierra según posición
  g.fillStyle=inSpain(player.pos.x,player.pos.z)?"#77875a":"#17677e";
  g.fillRect(0,0,W,H);
  // silueta de España si se ve costa
  g.beginPath();
  SPAIN_POLY.forEach(([x,z],i)=>i?g.lineTo(X(x),Y(z)):g.moveTo(X(x),Y(z)));
  g.closePath();
  g.fillStyle="#84965e";g.fill();
  g.strokeStyle="#e3cf9e";g.lineWidth=2;g.stroke();
  // ciudades cercanas como manchas urbanas
  for(const c of CITIES){
    if(Math.abs(X(c.x)-W/2)>W||Math.abs(Y(c.z)-H/2)>H)continue;
    g.fillStyle="rgba(196,202,208,.55)";
    g.beginPath();g.ellipse(X(c.x),Y(c.z),c.r*0.42*pxPerM,c.r*0.34*pxPerM,0.3,0,7);g.fill();
  }
  // autovías
  g.lineCap="round";
  for(const [a,b] of HIGHWAYS){
    const A=ROAD_NODES[a],B=ROAD_NODES[b];
    g.strokeStyle="rgba(245,245,245,.92)";g.lineWidth=Math.max(2.2,13*pxPerM);
    g.beginPath();g.moveTo(X(A.x),Y(A.z));g.lineTo(X(B.x),Y(B.z));g.stroke();
    g.strokeStyle="rgba(120,128,136,.9)";g.lineWidth=1;
    g.beginPath();g.moveTo(X(A.x),Y(A.z));g.lineTo(X(B.x),Y(B.z));g.stroke();
  }
  // calles locales de la ciudad cercana (Madrid y clusters)
  const {city,dist}=nearestCity(player.pos.x,player.pos.z);
  g.strokeStyle="rgba(240,240,240,.95)";
  if(city.name==="MADRID"&&dist<340){
    g.lineWidth=Math.max(2,ROAD_W*pxPerM*0.8);
    AVENUES.forEach(x=>{g.beginPath();g.moveTo(X(x),Y(-250));g.lineTo(X(x),Y(250));g.stroke();});
    STREETS.forEach(z=>{g.beginPath();g.moveTo(X(-250),Y(z));g.lineTo(X(250),Y(z));g.stroke();});
  }else if(dist<city.r+160){
    g.lineWidth=Math.max(2,12*pxPerM*0.8);
    [-0.62,-0.31,0,0.31,0.62].forEach(f=>{
      g.beginPath();g.moveTo(X(city.x+f*city.r),Y(city.z-city.r*0.75));
      g.lineTo(X(city.x+f*city.r),Y(city.z+city.r*0.75));g.stroke();
      g.beginPath();g.moveTo(X(city.x-city.r*0.75),Y(city.z+f*city.r));
      g.lineTo(X(city.x+city.r*0.75),Y(city.z+f*city.r));g.stroke();
    });
  }
  // ruta GPS morada
  const route=currentGpsRoute();
  if(route.length>1){
    g.strokeStyle="#a855f7";g.lineWidth=4.4;g.lineJoin="round";
    g.shadowColor="rgba(168,85,247,.8)";g.shadowBlur=5;
    g.beginPath();
    route.forEach((pt,i)=>i?g.lineTo(X(pt.x),Y(pt.z)):g.moveTo(X(pt.x),Y(pt.z)));
    g.stroke();g.shadowBlur=0;
  }
  // blips
  const blip=(x,z,kind)=>{
    let bx=X(x),by=Y(z);
    if(bx<-14||bx>W+14||by<-14||by>H+14){
      bx=clamp(bx,12,W-12);by=clamp(by,12,H-12); // pegado al borde estilo GTA
    }
    drawBlip(g,bx,by,kind);
  };
  blip(PLACES.taller.x,PLACES.taller.z,"taller");
  blip(PLACES.gasolinera.x,PLACES.gasolinera.z,"gasolinera");
  blip(PLACES.restaurante.x,PLACES.restaurante.z,"restaurante");
  for(const c of policeCars)blip(c.pos.x,c.pos.z,"policia");
  blip(otherHero().pos.x,otherHero().pos.z,otherHero().id);
  if(beacon.visible)blip(beacon.position.x,beacon.position.z,"objetivo");
  // jugador: flecha blanca con borde
  const heading=player.car?player.car.heading:player.heading;
  g.translate(W/2,H/2);g.rotate(Math.PI-heading);
  g.fillStyle="#fff";g.strokeStyle="#111";g.lineWidth=2;
  g.beginPath();g.moveTo(0,-10);g.lineTo(6.5,7.5);g.lineTo(0,3.6);g.lineTo(-6.5,7.5);
  g.closePath();g.fill();g.stroke();
  g.restore();
  // norte
  g.fillStyle="#fff";g.font="900 13px Arial";g.textAlign="center";
  g.shadowColor="#000";g.shadowBlur=4;g.fillText("N",W/2,15);g.shadowBlur=0;
}
const mapView={scale:1,ox:0,oy:0};
function drawBigMap(){
  const cv=$("bigMapCanvas"),g=cv.getContext("2d"),W=cv.width,H=cv.height;
  g.fillStyle="#0d1b26";g.fillRect(0,0,W,H);
  const base=Math.min(W,H)*0.96;
  const size=base*mapView.scale;
  const cx=W/2+mapView.ox,cy=H/2+mapView.oy;
  const X=x=>cx+(x/MAP_SPAN)*size, Y=z=>cy+(z/MAP_SPAN)*size;
  g.drawImage(mapCanvas,cx-size/2,cy-size/2,size,size);
  // ruta GPS
  const route=currentGpsRoute();
  if(route.length>1){
    g.strokeStyle="#a855f7";g.lineWidth=4;g.lineJoin="round";
    g.beginPath();route.forEach((pt,i)=>i?g.lineTo(X(pt.x),Y(pt.z)):g.moveTo(X(pt.x),Y(pt.z)));
    g.stroke();
  }
  // ciudades y pueblos con nombre
  g.textAlign="center";
  for(const c of CITIES){
    drawBlip(g,X(c.x),Y(c.z),"ciudad");
    g.font="800 14px 'Segoe UI',Arial";
    g.fillStyle="rgba(8,12,20,.72)";
    const w=g.measureText(c.name).width+12;
    g.fillRect(X(c.x)-w/2,Y(c.z)-26,w,19);
    g.fillStyle="#fff";g.fillText(c.name,X(c.x),Y(c.z)-12);
  }
  g.font="700 11px 'Segoe UI',Arial";
  for(const t of TOWNS){
    g.fillStyle="rgba(255,255,255,.85)";
    g.beginPath();g.arc(X(t.x),Y(t.z),2.6,0,7);g.fill();
    g.fillText(t.name,X(t.x),Y(t.z)-6);
  }
  drawBlip(g,X(PLACES.taller.x),Y(PLACES.taller.z),"taller");
  drawBlip(g,X(PLACES.gasolinera.x),Y(PLACES.gasolinera.z),"gasolinera");
  drawBlip(g,X(PLACES.restaurante.x),Y(PLACES.restaurante.z),"restaurante");
  for(const c of policeCars)drawBlip(g,X(c.pos.x),Y(c.pos.z),"policia");
  drawBlip(g,X(otherHero().pos.x),Y(otherHero().pos.z),otherHero().id);
  if(beacon.visible)drawBlip(g,X(beacon.position.x),Y(beacon.position.z),"objetivo");
  // jugador
  const heading=player.car?player.car.heading:player.heading;
  g.save();g.translate(X(player.pos.x),Y(player.pos.z));g.rotate(Math.PI-heading);
  g.fillStyle="#fff";g.strokeStyle="#111";g.lineWidth=2;
  g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);
  g.closePath();g.fill();g.stroke();g.restore();
}
function toggleMap(force){
  S.mapOpen=force!==undefined?force:!S.mapOpen;
  if(S.mapOpen)showPrompt("");
  $("bigMap").classList.toggle("hidden",!S.mapOpen);
  if(S.mapOpen){drawBigMap();document.exitPointerLock&&document.exitPointerLock();}
}
addEventListener("wheel",e=>{
  if(S.mode==="menu"||S.paused||S.mapOpen||S.choiceOpen)return;
  camDist=clamp((camDist||(player.car?9.2:5.8))+(e.deltaY>0?1.1:-1.1),3.4,15);
},{passive:true});
{ // zoom y desplazamiento del mapa completo
  const cv=$("bigMapCanvas");let drag=null;
  cv.addEventListener("wheel",e=>{
    if(!S.mapOpen)return;e.preventDefault();
    mapView.scale=clamp(mapView.scale*(e.deltaY<0?1.22:0.82),0.8,7);
    drawBigMap();
  },{passive:false});
  cv.addEventListener("mousedown",e=>{drag={x:e.clientX,y:e.clientY};});
  addEventListener("mousemove",e=>{
    if(!drag||!S.mapOpen)return;
    mapView.ox+=e.clientX-drag.x;mapView.oy+=e.clientY-drag.y;
    drag={x:e.clientX,y:e.clientY};drawBigMap();
  });
  addEventListener("mouseup",()=>drag=null);
  cv.addEventListener("dblclick",()=>{mapView.scale=1;mapView.ox=0;mapView.oy=0;drawBigMap();});
}
function contextualPrompt(){
  if(S.mode==="menu"||S.paused||S.mapOpen||S.choiceOpen){showPrompt("");return;}
  if(S.bustTimer>0.15)return; // lo pone la policía
  if(S.mode==="interior"||player.carAnim){showPrompt("");return;}
  if(player.car){
    if(dist2d(player.pos.x,player.pos.z,PLACES.taller.x,PLACES.taller.z+8)<13)
      showPrompt("E · Pintar y reparar ($180) — F · bajar");
    else if(dist2d(player.pos.x,player.pos.z,PLACES.gasolinera.x,PLACES.gasolinera.z)<12)
      showPrompt("E · Repostar gasolina — F · bajar");
    else showPrompt("");
    return;
  }
  if(S.dialogueOpen){showPrompt("1-4 · Responder — E · Cerrar conversación");return;}
  if(carjack){showPrompt("Robando el coche… muévete o pulsa F para cancelar");return;}
  const npc=nearestNPC(3.6);
  if(npc){showPrompt("E · Hablar con "+npc.name);return;}
  if(activeInterior&&dist2d(activeInterior.building.doorX,activeInterior.building.doorZ,player.pos.x,player.pos.z)<4.2&&!activeInterior.inside){
    showPrompt("Puerta abierta · entra caminando");return;
  }
  const car=nearestCar(4.2);
  if(car&&car.driverArchetype&&!car.owned){
    showPrompt("F · Robar el "+CAR_TYPES[car.type].name+" a "+(car.driverName||"su conductor"));return;
  }
  showPrompt(car?"F · Subir al "+CAR_TYPES[car.type].name:"");
}

/* ============================================================
   DÍA / NOCHE, CLIMA Y CALIDAD
   ============================================================ */
const SKY_KEYS=[ // hora, cielo alto, medio, horizonte, sol, niebla, hemi, solI
  [0.0,0x060a1e,0x101a38,0x1c2a4a,0x8fb4ff,0x101a30,0.34,0.25],
  [5.5,0x0a1230,0x2a2a55,0x6e4460,0xff9a7a,0x2a2440,0.4,0.3],
  [7.0,0x4a7ab8,0xf2a56b,0xffc98a,0xffd9a0,0xe8b48a,0.75,1.7],
  [10.0,0x2f7fd0,0x7fc4e8,0xcfeef5,0xfff2d8,0xbfe0ea,0.95,2.4],
  [16.5,0x3574c4,0x8fc8e0,0xf2dfae,0xffe9c0,0xc4dcd8,0.92,2.3],
  [18.6,0x35507e,0xf28bb4,0xffb37a,0xffd9a0,0xf2a56b,0.8,1.9],
  [19.8,0x1c2450,0x8a4a7e,0xf2764a,0xff8a5c,0x5e3a5e,0.52,0.8],
  [21.0,0x080e26,0x16224a,0x2a3462,0x8fb4ff,0x141c38,0.36,0.28],
  [24.0,0x060a1e,0x101a38,0x1c2a4a,0x8fb4ff,0x101a30,0.34,0.25]
];
const _c1=new THREE.Color(),_c2=new THREE.Color();
function skyLerp(target,idx,t,a,b){
  _c1.setHex(a[idx]);_c2.setHex(b[idx]);target.copy(_c1).lerp(_c2,t);
}
function updateDayNight(dt){
  if(S.mode!=="menu")S.timeH=(S.timeH+dt/20)%24; // 1 hora de juego = 20 s
  else S.timeH=(S.timeH+dt/240)%24;
  const h=S.timeH;
  let a=SKY_KEYS[0],b=SKY_KEYS[SKY_KEYS.length-1];
  for(let i=0;i<SKY_KEYS.length-1;i++)
    if(h>=SKY_KEYS[i][0]&&h<=SKY_KEYS[i+1][0]){a=SKY_KEYS[i];b=SKY_KEYS[i+1];break;}
  const t=(h-a[0])/Math.max(0.001,b[0]-a[0]);
  skyLerp(skyUni.top.value,1,t,a,b);
  skyLerp(skyUni.mid.value,2,t,a,b);
  skyLerp(skyUni.bot.value,3,t,a,b);
  skyLerp(skyUni.sunCol.value,4,t,a,b);
  skyLerp(scene.fog.color,5,t,a,b);
  hemi.intensity=lerp(a[6],b[6],t)*1.45*(1-S.rainAmt*0.35);
  sun.intensity=lerp(a[7],b[7],t)*1.5*(1-S.rainAmt*0.55);
  // sol: sale por el este (océano), se pone por el oeste
  const sunAng=(h-6.5)/13*Math.PI;
  const elev=Math.sin(sunAng), azim=Math.cos(sunAng);
  const focus=S.mode==="menu"?{x:30,z:-30}:player.pos;
  sun.position.set(focus.x+azim*260,Math.max(elev,0.04)*300+18,focus.z-120);
  sun.target.position.set(focus.x,0,focus.z);
  skyUni.sunDir.value.set(azim,Math.max(elev,-0.12),-0.45).normalize();
  sky.position.copy(camera.position);starPts.position.copy(camera.position);
  const night=clamp(1-(elev+0.14)*3.2,0,1);
  starMat.opacity=night*0.9*(1-S.rainAmt);
  lampHeadMat.color.setHex(night>0.35?0xffd98a:0x554d3a);
  window.__night=night;
  setFacadeNight(night);
  for(const m of neonMats){
    if(m.emissiveMap)m.emissiveIntensity=night*1.1;
    else if(m.emissive)m.emissiveIntensity=0.14+night*0.75;
  }
  for(const gl of neonGlows)gl.material.opacity=0.08+night*0.34;
  lampGlowMat.opacity=night*0.5*(1-S.rainAmt*0.4);
  window.__envNight=lerp(1,0.45,night)*(1-S.rainAmt*0.25);
  renderer.toneMappingExposure=lerp(1.22,1.08,night);
  if(typeof fsrUni!=="undefined")fsrUni.exposure.value=renderer.toneMappingExposure;
  updateHeadlight(night);
  updateTrafficLights(performance.now());
  scene.fog.near=q().draw*0.48;
  scene.fog.far=q().draw*1.3*(1-S.rainAmt*0.32);
  return night;
}
function updateWeather(dt){
  const mode=S.settings.weather;
  if(mode==="sol")S.raining=false;
  else if(mode==="lluvia")S.raining=true;
  else{
    S.weatherTimer-=dt;
    if(S.weatherTimer<=0){
      S.raining=!S.raining&&Math.random()<0.42;
      S.weatherTimer=S.raining?rand(35,70):rand(70,150);
      if(S.raining)subtitle("Radio Nacional","Frente de lluvia sobre España. Conduce con cuidado.",3.4);
    }
  }
  S.rainAmt=clamp(S.rainAmt+(S.raining?dt*0.5:-dt*0.4),0,1);
  rain.visible=S.rainAmt>0.03&&!(activeInterior&&activeInterior.inside);
  if(rain.visible){
    rain.position.set(camera.position.x,0,camera.position.z);
    const pos=rainGeo.attributes.position;
    for(let i=0;i<RAIN_N;i++){
      let y=pos.getY(i)-dt*26;
      if(y<0)y=38;
      pos.setY(i,y);
    }
    pos.needsUpdate=true;
    rain.material.opacity=0.75*S.rainAmt;
  }
  puddleMat.opacity=S.rainAmt*0.5;if(window.__puddles)window.__puddles.visible=S.rainAmt>0.04;
  for(const m of wetMats){m.roughness=lerp(0.94,0.28,S.rainAmt);
    m.envMapIntensity=lerp(0.35,1.5,S.rainAmt);}
  groundMat.color.setScalar(1.18*(1-S.rainAmt*0.45));
  if(AU.ctx){
    AU.rainGain.gain.value=S.rainAmt*0.14;
    const seaD=inSpain(player.pos.x,player.pos.z)?0.25:1;
    AU.seaGain.gain.value=(S.mode==="menu"?0.03:seaD*0.085)*(1-S.rainAmt*0.5);
  }
}
function applyQuality(){
  const qual=q();
  const dpr=Math.min(devicePixelRatio||1,1.5);
  canvasW=Math.max(320,Math.round(innerWidth*dpr));
  canvasH=Math.max(240,Math.round(innerHeight*dpr));
  renderer.setPixelRatio(1);
  renderer.setSize(canvasW,canvasH,false);
  renderer.domElement.style.width="100%";
  renderer.domElement.style.height="100%";
  const fs=fsrScale()*S.settings.res*qual.pixel;
  renderW=Math.max(160,Math.round(canvasW*fs));
  renderH=Math.max(90,Math.round(canvasH*fs));
  const samples=(!S.settings.patata&&S.settings.fsr!=="ultra")?2:0;
  const aniso=S.settings.patata?1:S.settings.quality==="baja"?4:8;
  for(const t of _allTex)if(t.anisotropy!==aniso){t.anisotropy=aniso;if(t.userData.loaded)t.needsUpdate=true;}
  if(fsrRT.width!==renderW||fsrRT.height!==renderH||fsrRT.samples!==samples){
    fsrRT.samples=samples;
    fsrRT.setSize(renderW,renderH);
  }
  fsrUni.texel.value.set(1/renderW,1/renderH);
  fsrUni.sharp.value=S.settings.fsr==="ultra"?0.95:S.settings.fsr==="rendimiento"?0.85:S.settings.fsr==="equilibrado"?0.75:0.65;
  camera.aspect=innerWidth/innerHeight;
  camera.far=qual.draw+340;
  camera.updateProjectionMatrix();
  const shadows=qual.shadow>0;
  if(renderer.shadowMap.enabled!==shadows){
    renderer.shadowMap.enabled=shadows;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    scene.traverse(o=>{if(o.material)o.material.needsUpdate=true;});
  }
  sun.castShadow=shadows;
  if(shadows&&sun.shadow.mapSize.x!==qual.shadow){
    sun.shadow.mapSize.set(qual.shadow,qual.shadow);
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  }
  // PC PATATA: deliberadamente feo (sin detalle, colores planos) y rápido
  const pat=S.settings.patata;
  for(const o of PATATA_HIDE)o.visible=!pat;
  renderer.domElement.style.filter=pat?"saturate(.45) contrast(.9) brightness(1.05)":"";
  if(window.__buildingInsts)for(const inst of window.__buildingInsts)
    inst.material=pat?window.__flatBuildingMat:inst.userData.origMat;
  $("perfInfo").textContent=Math.round(S.fps)+" FPS · dibujo "+qual.draw+" m · FSR "+
    (S.settings.fsr==="no"?"no":S.settings.fsr)+" ("+renderW+"×"+renderH+")";
}
addEventListener("resize",()=>applyQuality());

/* ============================================================
   MENÚS
   ============================================================ */
let settingsReturn="main";
function showMenu(id){
  ["mainMenu","pauseMenu","settingsMenu","controlsMenu","missionsMenu","inventoryMenu"].forEach(m=>
    $(m).classList.toggle("hidden",m!==id));
}
function togglePause(force){
  if(S.mode==="menu")return;
  S.paused=force!==undefined?force:!S.paused;
  showMenu(S.paused?"pauseMenu":null);
  if(S.paused)document.exitPointerLock&&document.exitPointerLock();
}
function syncSettingsUI(){
  const s=S.settings;
  $("setQuality").value=s.quality;$("setPatata").checked=s.patata;
  $("setFsr").value=s.fsr||"equilibrado";
  $("setRes").value=String(s.res);$("setWeather").value=s.weather;
  $("volMaster").value=s.volMaster;$("volEngine").value=s.volEngine;
  $("volAmbient").value=s.volAmbient;$("volRadio").value=s.volRadio;
  $("setFps").checked=s.showFps;
}
let _lastQualityKey="";
function readSettingsUI(){
  const s=S.settings;
  s.quality=$("setQuality").value;s.patata=$("setPatata").checked;
  const qk=s.patata?"patata":s.quality;
  if(_lastQualityKey&&qk!==_lastQualityKey&&document.activeElement!==$("setFsr")){
    s.fsr=FSR_DEFAULT[qk]; // cada calidad trae su FSR recomendado
    $("setFsr").value=s.fsr;
  }else{
    s.fsr=$("setFsr").value;
  }
  _lastQualityKey=qk;
  s.res=parseFloat($("setRes").value);s.weather=$("setWeather").value;
  s.volMaster=+$("volMaster").value;s.volEngine=+$("volEngine").value;
  s.volAmbient=+$("volAmbient").value;s.volRadio=+$("volRadio").value;
  s.showFps=$("setFps").checked;S.showFps=s.showFps;
  $("fps").classList.toggle("hidden",!s.showFps);
  applyQuality();applyVolumes();if(S.mode!=="menu")saveGame(true);
}
["setQuality","setPatata","setFsr","setRes","setWeather","volMaster","volEngine","volAmbient","volRadio","setFps"]
  .forEach(id=>$(id).addEventListener("input",readSettingsUI));
$("btnSettings").addEventListener("click",()=>{audioInit();settingsReturn="main";syncSettingsUI();applyQuality();showMenu("settingsMenu");});
$("btnPauseSettings").addEventListener("click",()=>{settingsReturn="pause";syncSettingsUI();applyQuality();showMenu("settingsMenu");});
$("btnSettingsBack").addEventListener("click",()=>showMenu(settingsReturn==="pause"?"pauseMenu":"mainMenu"));
$("btnControls").addEventListener("click",()=>{settingsReturn="main";showMenu("controlsMenu");});
$("btnPauseControls").addEventListener("click",()=>{settingsReturn="pause";showMenu("controlsMenu");});
$("btnControlsBack").addEventListener("click",()=>showMenu(settingsReturn==="pause"?"pauseMenu":"mainMenu"));
$("btnResume").addEventListener("click",()=>togglePause(false));
$("btnSave").addEventListener("click",()=>{saveGame(false);});
$("btnToMenu").addEventListener("click",()=>{
  if(NET.phase==="playing"){netLeave(true);return;}
  saveGame(true);S.paused=false;S.mode="menu";
  $("hud").classList.add("hidden");showMenu("mainMenu");refreshContinue();
});
$("btnRestartStory").addEventListener("click",()=>{
  S.mission=0;S.step=0;S.storyDone=false;S.replay=null;S.replayStep=0;deliverTarget=null;deliverReward=0;deliverStars=0;
  togglePause(false);startMissionStep();
  subtitle("Lola Ferrer","¿Otra vez desde el principio? Me gusta. Empiezas tú, Marco.",3.6);
  saveGame(true);
});
function renderMissionsMenu(){
  const list=$("missionsList");list.innerHTML="";
  $("missionsSummary").textContent="Historia: "+Math.min(S.mission,MISSIONS.length)+"/"+MISSIONS.length+
    " misiones · "+(S.storyDone?"completada":CHAPTERS[MISSIONS[Math.min(S.mission,90)].chapter].name)+
    ". Toca una misión hecha o la actual para repetirla sin perder tu progreso.";
  let lastChapter=-1;
  MISSIONS.forEach((m,i)=>{
    if(m.chapter!==lastChapter){lastChapter=m.chapter;
      const h=document.createElement("h3");
      h.textContent=CHAPTERS[m.chapter].name+" — "+CHAPTERS[m.chapter].theme;
      list.appendChild(h);}
    const b=document.createElement("button");
    b.className="missionBtn"+(i===S.mission&&!S.storyDone?" current":"");
    const done=S.storyDone||i<S.mission,current=i===S.mission&&!S.storyDone;
    b.textContent=(done?"✓ ":current?"▶ ":"🔒 ")+m.title+" · "+m.type+" · $"+(m.reward||"decisión");
    b.disabled=!done&&!current;
    b.addEventListener("click",()=>{
      if(current){showMenu(null);S.paused=false;return;}
      S.replay=i;S.replayStep=0;S.paused=false;showMenu(null);
      subtitle("Repetición",m.title+". Tu progreso de historia no cambia.",3.6);
      startMissionStep();
    });
    list.appendChild(b);
  });
}
$("btnMissions").addEventListener("click",()=>{renderMissionsMenu();showMenu("missionsMenu");});
$("btnMissionsBack").addEventListener("click",()=>showMenu("pauseMenu"));
function refreshContinue(){
  $("btnContinue").disabled=!loadSave();
}
function resetHeroes(){
  for(const id of ["marco","lola"]){
    const h=HEROES[id];
    if(h.car){removeCar(h.car);h.car=null;}
    h.pos.set(h.home.x,0,h.home.z);
    h.heading=id==="marco"?Math.PI*0.75:Math.PI;
    h.health=100;h.armor=id==="marco"?50:30;
    h.mesh.group.position.copy(h.pos);
    h.mesh.group.rotation.y=h.heading;
    h.mesh.group.visible=true;
  }
}
function applyHeroSave(id,data){
  const h=HEROES[id];if(!data)return;
  h.pos.set(data.x,0,data.z);
  h.heading=data.heading!==undefined?data.heading:h.heading;
  h.health=data.health!==undefined?data.health:100;
  h.armor=data.armor!==undefined?data.armor:h.armor;
  if(data.car){
    const car=spawnCar(data.car.type,data.car.x,data.car.z,data.car.heading,
      data.car.color,{role:"parked",owned:true});
    car.health=data.car.health;if(data.car.fuel!==undefined)car.fuel=data.car.fuel;
    if(data.car.parts){car.parts=Object.assign(car.parts,data.car.parts);applyCarDamageVisual(car);}
    if(data.inCar){h.car=car;car.role="player";}
  }
  h.mesh.group.position.copy(h.pos);
  h.mesh.group.rotation.y=h.heading;
  h.mesh.group.visible=!h.car||h.car.type==="moto";
}
function beginPlay(fromSave){
  audioInit();
  // reset de estado transitorio (sesión anterior en la misma página)
  choicePending=false;S.choiceOpen=false;$("choiceMenu").classList.add("hidden");
  if(S.dialogueOpen)closeDialogue();
  carjack=null;deliverTarget=null;deliverReward=0;deliverStars=0;
  negotiateDismissed=false;S.bustTimer=0;S.loseTimer=0;
  for(const ped of peds){ped.hostileT=0;ped.fearT=0;if(ped.state==="hostile")ped.state="walk";}
  for(const c of [...cars])if(c.missionTag&&c!==player.car)removeCar(c);
  const save=fromSave?loadSave():null;
  resetHeroes();
  if(save){
    S.money=save.money;if(save.inventory)S.inventory=Object.assign(S.inventory,save.inventory);
    S.mission=clamp(save.mission,0,MISSIONS.length);
    S.step=clamp(save.step,0,20);
    S.storyDone=save.storyDone&&S.mission>=MISSIONS.length;
    if(S.mission<MISSIONS.length)S.step=Math.min(S.step,MISSIONS[S.mission].steps.length-1);
    S.replay=null;S.replayStep=0;
    S.timeH=save.timeH;S.playTime=save.playTime||0;
    S.stars=save.stars||0;S.radio=save.radio||0;
    if(save.deliver){deliverTarget={x:save.deliver.x,z:save.deliver.z};
      deliverReward=save.deliver.reward;deliverStars=save.deliver.stars;}
    if(save.settings)Object.assign(S.settings,save.settings);
    if(save.heroes){ // guardado v0.3: ambos protagonistas
      applyHeroSave("marco",save.heroes.marco);
      applyHeroSave("lola",save.heroes.lola);
      S.hero=save.active==="lola"?"lola":"marco";
    }else{ // guardado v0.2: solo Marco, Lola empieza en La Brasa
      applyHeroSave("marco",{x:save.pos.x,z:save.pos.z,health:save.health,
        armor:save.armor??50,car:save.car,inCar:false});
      S.hero="marco";
    }
  }else{
    S.inventory={bocadillo:2,botiquin:1,llaveInglesa:1,bidon:1,chaleco:0,llaves:1};
    S.money=250;S.mission=0;S.step=0;S.storyDone=false;S.replay=null;S.replayStep=0;
    S.timeH=18.65;S.playTime=0;S.stars=0;S.hero="marco";
    subtitle("Marco Vidal","Madrid, atardecer. Lola me espera junto a La Brasa… N para cambiar entre nosotros.",5);
  }
  const h=activeHero();
  player.pos=h.pos;player.heading=h.heading;player.car=h.car;player.mesh=h.mesh;
  player.speed=0;player.vel={x:0,z:0};player.velY=0;player.crouch=false;
  S.health=h.health;S.armor=h.armor;
  S.mode=h.car?"car":"foot";
  h.mesh.group.visible=!h.car||h.car.type==="moto";
  S.paused=false;S.mapOpen=false;
  showMenu(null);
  $("hud").classList.remove("hidden");
  syncSettingsUI();applyQuality();applyVolumes();
  S.showFps=S.settings.showFps;
  $("fps").classList.toggle("hidden",!S.showFps);
  camYaw=player.heading;
  camera.position.set(player.pos.x-Math.sin(camYaw)*6,3,player.pos.z-Math.cos(camYaw)*6);
  if(save)_suppressHeroForce=true;
  startMissionStep();updateHUD();updateRadioTag();
}
document.querySelectorAll(".btn,.dlgBtn,.heroBtn").forEach(b=>b.addEventListener("click",()=>{audioInit();uiSound();}));
$("btnInvClose").addEventListener("click",()=>toggleInventory(false));
$("btnMarco").addEventListener("click",()=>switchHero("marco"));
$("btnLola").addEventListener("click",()=>switchHero("lola"));
$("btnNew").addEventListener("click",()=>{if(loadSave()&&!confirm("Ya tienes una partida guardada. ¿Empezar de cero y sobrescribirla?"))return;beginPlay(false);});
$("btnContinue").addEventListener("click",()=>beginPlay(true));

function updateEntityCulling(){
  const cx=camera.position.x,cz=camera.position.z;
  const carD=q().draw+90,pedD=q().detail+55;
  for(const car of cars){
    const d=dist2d(cx,cz,car.pos.x,car.pos.z);
    car.mesh.visible=car===player.car||car.missionTag==="robar"||d<carD;
    if(car.mesh.visible){
      const detail=car===player.car||d<78;
      for(const o of car.mesh.userData.lodDetail||[])o.visible=detail;
      const far=car===player.car||d<165;
      for(const o of car.mesh.userData.lodFar||[])o.visible=far;
    }
  }
  if(window.__natureCull&&!S.settings.patata){
    for(const n of window.__natureCull)
      n.obj.visible=dist2d(cx,cz,n.x,n.z)<n.r+q().draw;
  }
  for(const ped of peds){
    ped.mesh.group.visible=dist2d(cx,cz,ped.pos.x,ped.pos.z)<pedD;
  }
  if(window.__interiorGroup)window.__interiorGroup.visible=S.mode==="interior";
}

/* ============================================================
   BUCLE PRINCIPAL
   ============================================================ */
let lastT=performance.now(),fpsAcc=0,fpsN=0,fpsTimer=0,autoTuneTimer=6;
function frame(){
  requestAnimationFrame(frame);
  const now=performance.now();
  const rawDt=(now-lastT)/1000; lastT=now;
  let dt=Math.min(0.05,rawDt);
  fpsAcc+=rawDt;fpsN++;fpsTimer+=rawDt;
  if(fpsTimer>0.5){S.fps=Math.round(fpsN/fpsAcc);fpsAcc=0;fpsN=0;fpsTimer=0;
    if(S.showFps)$("fps").textContent=S.fps+" FPS · "+(S.settings.patata?"PATATA":S.settings.quality.toUpperCase());
    $("perfInfo").textContent=S.fps+" FPS · dibujo "+q().draw+" m · FSR "+S.settings.fsr+" ("+renderW+"×"+renderH+")";}
  const updateT0=performance.now();
  const playing=S.mode!=="menu"&&!S.paused&&!S.mapOpen&&!S.choiceOpen&&!S.invOpen;
  if(playing){
    S.playTime+=dt;
    if(player.car)updateDriving(dt); else updatePlayerFoot(dt);
    updateTraffic(dt);
    updatePeds(dt);
    updateInactiveHero(dt);
    updatePolice(dt);
    updateInteriors(dt);
    updateSideErrand();
    updateMission(dt);
    contextualPrompt();
    radioTick();
    autosaveTimer-=dt;
    if(autosaveTimer<=0){autosaveTimer=45;saveGame(true);}
    // autoajuste: si va muy justo, baja resolución interna un peldaño
    autoTuneTimer-=dt;
    if(autoTuneTimer<=0){
      autoTuneTimer=6;
      if(S.fps>=57&&S.playTime>15&&(S.settings.fsr==="rendimiento"||S.settings.fsr==="equilibrado")){
        // sobran FPS (p. ej. 59 en Baja): subir nitidez, no quedarse pixelado
        S.settings.fsr=S.settings.fsr==="rendimiento"?"equilibrado":"calidad";
        autoTuneTimer=12;syncSettingsUI();applyQuality();
        toast("FSR subido a "+S.settings.fsr+": sobran FPS, más nitidez");
      }else if(S.fps>0&&S.fps<24&&S.playTime>8){
        const steps=["no","calidad","equilibrado","rendimiento","ultra"];
        const i=steps.indexOf(S.settings.fsr);
        if(i>=0&&i<steps.length-1){
          S.settings.fsr=steps[i+1];
          syncSettingsUI();applyQuality();
          toast("FSR ajustado a "+S.settings.fsr+" para mantener los FPS");
        }else if(S.settings.res>0.6){
          S.settings.res=S.settings.res>0.8?0.8:0.6;
          syncSettingsUI();applyQuality();
          toast("Resolución interna ajustada para mantener los FPS");
        }
      }
    }
  }else if(S.mode==="menu"){
    updateTraffic(dt*0.6);
    updatePeds(dt*0.6);
    updateInactiveHero(dt*0.6);
    animatePerson(player.mesh,0,dt*0.6);
  }
  if(AU.ctx&&(!playing||!player.car)){
    AU.engGain.gain.value*=0.82;
    if(!playing)AU.sirenGain.gain.value*=0.82;
  }
  netTick(dt);
  updateDayNight(playing||S.mode==="menu"?dt:0);
  updateWeather(dt);
  updateSmoke(dt);
  updateCamera(S.paused||S.mapOpen?0:dt);
  if((frame._cull=(frame._cull||0)+1)%6===0||S.mode==="menu"){
    updateSectors(camera.position.x,camera.position.z);
    updateCityCulling(camera.position.x,camera.position.z);
    updateEntityCulling();
  }
  updateZoneBanner();
  if(beacon.visible){
    beaconRing.scale.setScalar(1+Math.sin(now/280)*0.14);
    beaconMat.opacity=(dist2d(camera.position.x,camera.position.z,beacon.position.x,beacon.position.z)<28?0.07:0.15)+Math.sin(now/340)*0.035;
  }
  if(S.mapOpen&&(frame._m=(frame._m||0)+1)%20===0)drawBigMap();
  if(S.mode!=="menu"){
    if((frame._n=(frame._n||0)+1)%4===0)drawMinimap();
    if(Math.floor(now/500)!==frame._lastHud){frame._lastHud=Math.floor(now/500);updateHUD();}
    if(player.car){const kmh=Math.round(Math.abs(player.car.speed)*3.6);
      if(frame._kmh!==kmh){frame._kmh=kmh;$("speedNum").textContent=kmh;}}
  }
  ocean.visible=!inSpain(player.pos.x,player.pos.z)||player.pos.x>620||player.pos.x<-700||
    player.pos.z>560||player.pos.z<-560||S.mode==="menu";
  oceanNorm.offset.x+=dt*0.008;oceanNorm.offset.y+=dt*0.013;
  foam.position.x=905+Math.sin(now/1400)*1.6;
  foamMat.opacity=0.24+Math.sin(now/1400+1)*0.13;
  if(window.__foamStrips)for(const f of window.__foamStrips){
    const k=Math.sin(now/1500+f.phase);
    f.mesh.position.x=f.baseX+Math.cos(f.ry)*k*1.5;
    f.mesh.position.z=f.baseZ-Math.sin(f.ry)*k*1.5;
    f.mesh.material.opacity=0.26+0.2*(0.5+0.5*Math.sin(now/1500+f.phase+1.2));
  }
  for(const c of clouds){c.position.x+=dt*1.6;
    if(c.position.x>camera.position.x+520)c.position.x-=1040;
    if(c.position.x<camera.position.x-520)c.position.x+=1040;
    if(Math.abs(c.position.z-camera.position.z)>520)
      c.position.z=camera.position.z+(c.position.z<camera.position.z?1040:-1040);}
  perfStats.updateMs=perfStats.updateMs*0.85+(performance.now()-updateT0)*0.15;
  renderFrame();
  perfStats.frameMs=perfStats.frameMs*0.85+rawDt*1000*0.15;
  perfStats.frames++;
}

/* ---------- Arranque ---------- */
await bootPhase(92,"Abriendo el menú");
(function init(){
  try{
    const save=loadSave();
    if(save&&save.settings)Object.assign(S.settings,save.settings);
    if(window.__viceSafe){S.settings.quality="baja";S.settings.patata=true;S.settings.fsr="rendimiento";S.settings.res=0.6;}
    else if(window.__softwareGPU){S.settings.quality="baja";S.settings.patata=false;S.settings.fsr="rendimiento";}
    syncSettingsUI();
    applyQuality();
    refreshContinue();
    showMenu("mainMenu");
    updateHUD();
    frame();
    if(window.__viceBoot)window.__viceBoot.finish();
    // Modelos realistas DESPUÉS del menú, troceados: si tardan o
    // fallan, se juega con los procedurales y el loading ya no está.
    setTimeout(()=>{try{loadCharacters();}catch(e){console.warn(e);}},60);
    setTimeout(()=>{try{loadCarModels();}catch(e){console.warn(e);}},120);
    if(window.__viceSafe)toast("Modo seguro: PC PATATA, sin modelos realistas ni guardado");
  }catch(e){
    if(window.__viceBoot)window.__viceBoot.fail(e); else throw e;
  }
})();


/* ============================================================
   COOPERATIVO ONLINE 2 PERSONAS (v0.9)
   Marco y Lola, uno cada jugador, historia compartida.
   Conexión P2P WebRTC directa entre los dos PCs.
   Señalización gratuita sin cuentas ni servidor propio:
   servidor público de PeerJS (0.peerjs.com) hablando su
   protocolo por WebSocket, sin librerías. El código de sala
   es el id del anfitrión: vicestate-XXXXXX.
   STUN público de Google/Twilio. Sin TURN de pago: con NAT
   estricta en ambos lados puede no conectar (mensaje claro).
   Anfitrión autoritativo: misión/paso, dinero e inventario
   compartidos, estrellas, hora y clima. Salud de cada uno.
   ============================================================ */
function netActive(){return NET.phase==="playing"||NET.phase==="lobby";}
function netSend(obj){
  if(NET.dc&&NET.dc.readyState==="open"){
    try{NET.dc.send(JSON.stringify(obj));return true;}catch(e){}
  }
  return false;
}
function netStatus(text){const el=$("onlineStatus");if(el)el.innerHTML=text;}
function netRoomCode(){
  const chars="ABCDEFGHJKMNPQRSTUVWXYZ23456789";let c="";
  for(let i=0;i<6;i++)c+=chars[Math.floor(Math.random()*chars.length)];
  return c;
}
function netSignalSend(obj){
  if(NET.ws&&NET.ws.readyState===1)NET.ws.send(JSON.stringify(obj));
}
function netOpenSignal(myId,onOpen){
  const token=Math.random().toString(36).slice(2)+Date.now().toString(36);
  const ws=new WebSocket("wss://0.peerjs.com/peerjs?key=peerjs&id="+
    encodeURIComponent(myId)+"&token="+encodeURIComponent(token));
  NET.ws=ws;
  ws.onmessage=e=>{
    let m;try{m=JSON.parse(e.data);}catch(err){return;}
    if(m.type==="OPEN"){onOpen&&onOpen();}
    else if(m.type==="ID-TAKEN"){
      netStatus("⚠️ Ese código de sala ya está en uso. Crea otra sala.");
    }else if(m.type==="OFFER"&&NET.role==="host"){
      netAcceptOffer(m);
    }else if(m.type==="ANSWER"&&NET.pc){
      NET.pc.setRemoteDescription(m.payload.sdp).catch(()=>{});
    }else if(m.type==="CANDIDATE"&&NET.pc&&m.payload&&m.payload.candidate){
      NET.pc.addIceCandidate(m.payload.candidate).catch(()=>{});
    }else if(m.type==="EXPIRE"){
      if(NET.role==="guest"&&NET.phase==="lobby")
        netStatus("⚠️ No existe esa sala o el anfitrión se ha ido. Revisa el código.");
    }
  };
  ws.onerror=()=>{};
  ws.onclose=()=>{
    if(NET.ws===ws)NET.ws=null;
    // la señalización solo hace falta para conectar/reconectar
    if(netActive()&&!NET.leaving&&!NET.connected)netScheduleReconnect();
  };
  return ws;
}
function netNewPC(dstId){
  if(NET.pc){try{NET.pc.close();}catch(e){}}
  const pc=new RTCPeerConnection({iceServers:[
    {urls:"stun:stun.l.google.com:19302"},
    {urls:"stun:global.stun.twilio.com:3478"}]});
  NET.pc=pc;
  pc.onicecandidate=e=>{
    if(e.candidate)netSignalSend({type:"CANDIDATE",dst:dstId,
      payload:{candidate:{candidate:e.candidate.candidate,
        sdpMid:e.candidate.sdpMid,sdpMLineIndex:e.candidate.sdpMLineIndex},
        type:"data",connectionId:"vice-coop"}});
  };
  pc.onconnectionstatechange=()=>{
    if(pc.connectionState==="connected"){
      NET.connected=true;NET.reconnectT=0;
      if(NET.phase==="playing")toast("👥 Compañero conectado");
      netRenderLobby();netUpdateHud();
    }else if(["disconnected","failed","closed"].includes(pc.connectionState)){
      if(NET.connected&&NET.phase==="playing")
        toast("👥 Conexión perdida: intentando reconectar…");
      NET.connected=false;netUpdateHud();
      if(netActive()&&!NET.leaving)netScheduleReconnect();
    }
  };
  return pc;
}
function netWireDC(dc){
  NET.dc=dc;
  dc.onopen=()=>{
    NET.connected=true;NET.reconnectT=0;
    netSend({t:"hello",role:NET.role,pick:NET.myPick,
      hero:NET.myHero,phase:NET.phase});
    netRenderLobby();netUpdateHud();
    if(NET.phase==="playing"){
      toast("👥 Reconectado con tu compañero");
      if(NET.role==="host")netSendAuth(true);
    }
  };
  dc.onclose=()=>{
    if(NET.dc===dc)NET.dc=null;
    NET.connected=false;netUpdateHud();
    if(netActive()&&!NET.leaving)netScheduleReconnect();
  };
  dc.onmessage=e=>{
    let m;try{m=JSON.parse(e.data);}catch(err){return;}
    netOnMessage(m);
  };
}
async function netAcceptOffer(m){
  NET.guestId=m.src;
  const pc=netNewPC(m.src);
  pc.ondatachannel=e=>netWireDC(e.channel);
  try{
    await pc.setRemoteDescription(m.payload.sdp);
    const ans=await pc.createAnswer();
    await pc.setLocalDescription(ans);
    netSignalSend({type:"ANSWER",dst:m.src,
      payload:{sdp:pc.localDescription,type:"data",connectionId:"vice-coop"}});
  }catch(e){netStatus("⚠️ Error al aceptar la conexión: "+e.message);}
}
async function netGuestConnect(){
  const hostId="vicestate-"+NET.code;
  const pc=netNewPC(hostId);
  const dc=pc.createDataChannel("vice-coop",{ordered:true});
  netWireDC(dc);
  try{
    const offer=await pc.createOffer();
    await pc.setLocalDescription(offer);
    netSignalSend({type:"OFFER",dst:hostId,
      payload:{sdp:pc.localDescription,type:"data",
        connectionId:"vice-coop",label:"vice-coop",reliable:true,
        serialization:"json",browser:"vice-state"}});
  }catch(e){netStatus("⚠️ Error al conectar: "+e.message);}
  // NAT estricta: si en 20 s no hay canal, decirlo claro
  setTimeout(()=>{
    if(netActive()&&!NET.connected&&NET.role==="guest"&&NET.phase==="lobby")
      netStatus("⚠️ No se ha podido conectar. Suele ser la NAT estricta de algún router: "+
        "sin un servidor TURN de pago no hay paso directo. Probad en la misma wifi, "+
        "o que el otro cree la sala.");
  },20000);
}
function netScheduleReconnect(){
  if(NET.leaving||!netActive()||NET.reconnectT>0)return;
  NET.reconnectT=4; // netTick cuenta atrás y reintenta
}
function netReconnectNow(){
  if(NET.leaving||!netActive()||NET.connected)return;
  if(NET.role==="guest"){
    const myId="vicestate-guest-"+NET.code+"-"+Math.random().toString(36).slice(2,7);
    netOpenSignal(myId,()=>netGuestConnect());
  }else if(NET.role==="host"){
    // el anfitrión vuelve a anunciar su sala y espera al invitado
    netOpenSignal("vicestate-"+NET.code,null);
  }
}
/* ---------- Sala y elección de protagonista ---------- */
function netOpenOnline(){
  audioInit();
  showMenu(null);
  $("onlineMenu").classList.remove("hidden");
  $("onlineHome").classList.remove("hidden");
  $("onlineLobby").classList.add("hidden");
  netStatus("Crea una sala y pasa el código, o únete a la de tu compañero.");
}
function netCloseOnline(){
  $("onlineMenu").classList.add("hidden");
  if(S.mode==="menu")showMenu("mainMenu");
}
function netCreateRoom(){
  NET.role="host";NET.phase="lobby";NET.leaving=false;NET.started=false;
  NET.code=netRoomCode();NET.myPick=null;NET.partnerPick=null;
  NET.myHero=null;NET.partnerHero=null;
  $("onlineHome").classList.add("hidden");
  $("onlineLobby").classList.remove("hidden");
  $("roomCode").textContent=NET.code;
  $("coopStory").disabled=false;
  netStatus("Sala creada. Elige si quieres ser Marco o Lola y espera a tu compañero…");
  netRenderLobby();
  netOpenSignal("vicestate-"+NET.code,()=>{
    netStatus("Sala lista con el código <b>"+NET.code+"</b>. Elige protagonista y espera a tu compañero…");
  });
}
function netJoinRoom(code){
  code=String(code||"").trim().toUpperCase();
  if(code.length!==6){netStatus("⚠️ El código tiene 6 letras/números.");return;}
  NET.role="guest";NET.phase="lobby";NET.leaving=false;NET.started=false;
  NET.code=code;NET.myPick=null;NET.partnerPick=null;
  NET.myHero=null;NET.partnerHero=null;
  $("onlineHome").classList.add("hidden");
  $("onlineLobby").classList.remove("hidden");
  $("roomCode").textContent=code;
  $("coopStory").disabled=true;
  netStatus("Conectando con la sala "+code+"…");
  netRenderLobby();
  const myId="vicestate-guest-"+code+"-"+Math.random().toString(36).slice(2,7);
  netOpenSignal(myId,()=>netGuestConnect());
}
function netPickHero(hero){
  if(NET.phase!=="lobby")return;
  if(NET.partnerPick===hero){
    netStatus("Ese protagonista ya lo ha elegido tu compañero: te toca el otro.");
    return;
  }
  NET.myPick=hero;
  netSend({t:"pick",hero});
  netRenderLobby();
}
function netRenderLobby(){
  const mine=NET.myPick,partner=NET.partnerPick;
  for(const id of ["marco","lola"]){
    const card=$(id==="marco"?"pickMarco":"pickLola");
    const who=$(id==="marco"?"pickMarcoWho":"pickLolaWho");
    if(!card)continue;
    card.classList.toggle("mine",mine===id);
    card.classList.toggle("taken",partner===id&&mine!==id);
    who.textContent=mine===id?"✓ Tú":partner===id?"✓ Tu compañero":"Libre";
  }
  const ready=NET.connected&&mine&&partner&&mine!==partner;
  const btn=$("btnStartCoop");
  if(btn){
    btn.classList.toggle("hidden",NET.role!=="host");
    btn.disabled=!ready;
    btn.textContent=ready?"▶ Empezar juntos":
      !NET.connected?"Esperando a tu compañero…":"Que cada uno elija protagonista";
  }
  if(NET.phase==="lobby"&&NET.connected){
    if(mine&&partner&&mine!==partner)
      netStatus(NET.role==="host"
        ?"¡Listos! Tú eres <b>"+HEROES[mine].name+"</b> y tu compañero <b>"+HEROES[partner].name+"</b>. Pulsa Empezar juntos."
        :"¡Listos! Tú eres <b>"+HEROES[mine].name+"</b>. Esperando a que el anfitrión empiece…");
    else if(mine)
      netStatus("Tú eres <b>"+HEROES[mine].name+"</b>. Tu compañero se queda con el otro protagonista.");
    else if(partner)
      netStatus("Tu compañero ha elegido <b>"+HEROES[partner].name+"</b>: a ti te toca el otro. Tócalo para confirmar.");
    else netStatus("Compañero conectado. Elegid protagonista: uno Marco y el otro Lola.");
  }
}
function netStartCoop(){
  if(NET.role!=="host")return;
  NET.storyMode=$("coopStory").value;
  NET.myHero=NET.myPick;NET.partnerHero=NET.partnerPick;
  const fromSave=NET.storyMode==="continue"&&!!loadSave();
  netBeginPlay(fromSave);
  netSend({t:"start",yourHero:NET.partnerHero,auth:netAuthSnapshot()});
  NET.phase="playing";NET.started=true;
  netUpdateHud();
}
function netBeginPlay(fromSave){
  $("onlineMenu").classList.add("hidden");
  S.hero=NET.myHero||"marco";
  beginPlay(fromSave);
  // empezar juntos: el otro protagonista aparece a tu lado
  const other=otherHero();
  other.pos.set(player.pos.x+2.4,0,player.pos.z+0.6);
  other.heading=player.heading;
  other.mesh.group.position.copy(other.pos);
  other.mesh.group.visible=true;
  if(other.label)other.label.visible=true;
  $("btnLeaveCoop").classList.remove("hidden");
  subtitle("Cooperativo","Eres "+activeHero().name+". Tu compañero es "+
    other.name+": pasad la historia juntos. Enter para chatear.",5);
}
function netLeave(toMenu){
  NET.leaving=true;
  netSend({t:"bye"});
  setTimeout(()=>{
    try{NET.dc&&NET.dc.close();}catch(e){}
    try{NET.pc&&NET.pc.close();}catch(e){}
    try{NET.ws&&NET.ws.close();}catch(e){}
  },120);
  if(NET.remoteCar){removeCar(NET.remoteCar);NET.remoteCar=null;}
  NET.role=null;NET.phase="off";NET.connected=false;NET.partner=null;
  NET.myHero=null;NET.partnerHero=null;NET.started=false;
  $("btnLeaveCoop").classList.add("hidden");
  $("coopHud").classList.add("hidden");
  $("onlineMenu").classList.add("hidden");
  if(toMenu){
    saveGame(true);S.paused=false;S.mode="menu";
    $("hud").classList.add("hidden");showMenu("mainMenu");refreshContinue();
  }else toast("Has salido del cooperativo: sigues en solitario (N para cambiar)");
}
/* ---------- Estado autoritativo del anfitrión ---------- */
function netAuthSnapshot(){
  return {mission:S.mission,step:S.step,storyDone:S.storyDone,
    money:S.money,stars:S.stars,timeH:S.timeH,raining:S.raining,
    inventory:Object.assign({},S.inventory),
    deliver:deliverTarget?{x:deliverTarget.x,z:deliverTarget.z,
      reward:deliverReward,stars:deliverStars}:null};
}
function netSendAuth(force){
  if(NET.role!=="host"||NET.phase!=="playing")return;
  netSend({t:"auth",auth:netAuthSnapshot()});
}
function netApplyAuth(a){
  if(!a)return;
  NET.applyingAuth=true;
  const missionChanged=a.mission!==S.mission||a.step!==S.step||
    a.storyDone!==S.storyDone;
  S.money=a.money;S.stars=a.stars;
  if(Math.abs(a.timeH-S.timeH)>0.08)S.timeH=a.timeH;
  if(S.settings.weather==="auto")S.raining=!!a.raining;
  if(a.inventory)S.inventory=Object.assign(S.inventory,a.inventory);
  NET.guestMoneySeen=a.money;
  if(missionChanged){
    S.mission=a.mission;S.step=a.step;S.storyDone=a.storyDone;
    S.replay=null;S.replayStep=0;
    if(a.deliver){deliverTarget={x:a.deliver.x,z:a.deliver.z};
      deliverReward=a.deliver.reward;deliverStars=a.deliver.stars;}
    else if(!currentStep()||!currentStep().deliver)deliverTarget=null;
    _suppressHeroForce=true;
    startMissionStep();
    jingle(true);
  }
  updateHUD();
  NET.applyingAuth=false;
}
/* ---------- Mensajes ---------- */
function netOnMessage(m){
  if(m.t==="hello"){
    if(m.pick&&m.pick!==NET.myPick)NET.partnerPick=m.pick;
    if(m.hero)NET.partnerHero=m.hero;
    if(NET.phase==="playing"&&NET.role==="host"){
      // reconexión en plena partida: reenviar el estado compartido
      netSend({t:"resume",yourHero:NET.partnerHero,auth:netAuthSnapshot()});
    }
    netRenderLobby();
  }else if(m.t==="pick"){
    if(m.hero===NET.myPick){
      // choque: quien llegó primero se lo queda; el otro cambia
      netSend({t:"pickTaken",hero:m.hero});
      NET.partnerPick=m.hero===NET.myPick?NET.partnerPick:m.hero;
    }else NET.partnerPick=m.hero;
    netRenderLobby();
  }else if(m.t==="pickTaken"){
    if(NET.myPick===m.hero){
      NET.myPick=m.hero==="marco"?"lola":"marco";
      NET.partnerPick=m.hero;
      netSend({t:"pick",hero:NET.myPick});
      netStatus("Tu compañero llegó antes a ese protagonista: tú eres <b>"+
        HEROES[NET.myPick].name+"</b>.");
    }
    netRenderLobby();
  }else if(m.t==="start"&&NET.role==="guest"){
    NET.myHero=m.yourHero;
    NET.partnerHero=m.yourHero==="marco"?"lola":"marco";
    NET.phase="playing";NET.started=true;
    netBeginPlay(false);
    netApplyAuth(m.auth);
    // nacer junto al anfitrión cuando llegue su primer estado
    NET.spawnNearPartner=true;
    netUpdateHud();
  }else if(m.t==="resume"&&NET.role==="guest"){
    if(NET.phase!=="playing"){
      NET.myHero=m.yourHero||NET.myHero||"lola";
      NET.partnerHero=NET.myHero==="marco"?"lola":"marco";
      NET.phase="playing";NET.started=true;
      netBeginPlay(false);
    }
    netApplyAuth(m.auth);
    toast("👥 Reconectado: la historia sigue donde iba");
    netUpdateHud();
  }else if(m.t==="state"){
    NET.partnerPrev=NET.partner;
    NET.partner=m;NET.partnerAt=performance.now();
    if(NET.spawnNearPartner&&m.x!==undefined){
      NET.spawnNearPartner=false;
      player.pos.set(m.x+2.4,0,m.z+0.6);player.heading=m.heading||0;
      camYaw=player.heading;syncHeroFromPlayer();
      camera.position.set(player.pos.x-Math.sin(camYaw)*6,3,player.pos.z-Math.cos(camYaw)*6);
    }
  }else if(m.t==="auth"&&NET.role==="guest"){
    netApplyAuth(m.auth);
  }else if(m.t==="claim"&&NET.role==="host"){
    // el invitado ha completado el objetivo: cuenta para los dos
    if(m.mission===S.mission&&m.step===S.step&&currentStep()){
      toast("👥 Tu compañero ha completado el objetivo");
      completeStep();
      netSendAuth(true);
    }
  }else if(m.t==="choice"&&NET.role==="host"){
    if(currentStep()&&currentStep().choice){chooseEnding(!!m.rocco);netSendAuth(true);}
  }else if(m.t==="stars"&&NET.role==="host"){
    addStars(m.n||1,m.reason||"Tu compañero ha liado una…");
    netSendAuth(true);
  }else if(m.t==="money"&&NET.role==="host"){
    S.money=Math.max(0,S.money+(m.delta||0));updateHUD();netSendAuth(true);
  }else if(m.t==="hurt"){
    damagePlayer(m.n||5);
  }else if(m.t==="sub"){
    subtitle(m.who,m.text,4.6);
  }else if(m.t==="chat"){
    netChatLine(HEROES[NET.partnerHero||"marco"].name,m.text);
  }else if(m.t==="ping"){
    netSend({t:"pong",ts:m.ts});
  }else if(m.t==="pong"){
    NET.ping=Math.round(performance.now()-m.ts);
    netUpdateHud();
  }else if(m.t==="bye"){
    toast("👥 Tu compañero ha salido: sigues en solitario");
    NET.connected=false;NET.partner=null;
    if(NET.remoteCar){removeCar(NET.remoteCar);NET.remoteCar=null;}
    netLeave(false);
  }
}
/* ---------- Sincronización por frame ---------- */
function netLocalState(){
  const car=player.car;
  return {t:"state",x:player.pos.x,y:player.pos.y,z:player.pos.z,
    heading:player.heading,speed:player.speed||0,
    anim:player.mesh.animState||"idle",crouch:!!player.crouch,
    health:Math.round(S.health),armor:Math.round(S.armor),
    mode:S.mode,interior:!!(activeInterior&&activeInterior.inside),
    car:car?{type:car.type,color:car.color,x:car.pos.x,z:car.pos.z,
      heading:car.heading,speed:car.speed,health:Math.round(car.health),
      fuel:Math.round(car.fuel),passenger:!!player.passenger,
      parts:car.parts}:null};
}
function netTick(dt){
  if(!netActive())return;
  if(NET.reconnectT>0){
    NET.reconnectT-=dt;
    if(NET.reconnectT<=0)netReconnectNow();
  }
  if(!NET.connected)return;
  const now=performance.now();
  if(NET.phase==="playing"&&now-NET.lastState>66){ // ~15 Hz
    NET.lastState=now;
    netSend(netLocalState());
  }
  if(now-NET.lastPing>2000){
    NET.lastPing=now;
    netSend({t:"ping",ts:now});
  }
  if(NET.role==="host"&&NET.phase==="playing"&&now-NET.lastAuth>500){
    NET.lastAuth=now;netSendAuth();
  }
  if(NET.role==="guest"&&NET.phase==="playing"&&NET.guestMoneySeen!==null){
    const delta=S.money-NET.guestMoneySeen;
    if(delta!==0){NET.guestMoneySeen=S.money;netSend({t:"money",delta});}
  }
  netUpdatePartner(dt);
}
function netUpdatePartner(dt){
  const p=NET.partner;
  if(NET.phase!=="playing"||!p)return;
  const h=otherHero();
  const stale=performance.now()-NET.partnerAt>2500;
  // interpolación suave hacia el último estado (con extrapolación corta)
  const k=clamp(dt*10,0,1);
  const tx=p.x+Math.sin(p.heading||0)*(p.speed||0)*0.05;
  const tz=p.z+Math.cos(p.heading||0)*(p.speed||0)*0.05;
  if(dist2d(h.pos.x,h.pos.z,tx,tz)>60)h.pos.set(tx,p.y||0,tz); // teletransporte
  else{
    h.pos.x+=(tx-h.pos.x)*k;
    h.pos.z+=(tz-h.pos.z)*k;
    h.pos.y+=((p.y||0)-h.pos.y)*k;
  }
  h.heading=angleLerp(h.heading,p.heading||0,k);
  h.health=p.health!==undefined?p.health:h.health;
  h.armor=p.armor!==undefined?p.armor:h.armor;
  // coche del compañero
  if(p.car&&!p.car.passenger){
    if(!NET.remoteCar||NET.remoteCar.type!==p.car.type){
      if(NET.remoteCar)removeCar(NET.remoteCar);
      NET.remoteCar=spawnCar(p.car.type,p.car.x,p.car.z,p.car.heading,
        p.car.color,{role:"remote",owned:true});
      NET.remoteCar.driverArchetype=null;removeDriverVisual(NET.remoteCar);
    }
    const rc=NET.remoteCar;
    rc.color=p.car.color;
    if(rc.paint)rc.paint.color.setHex(p.car.color);
    const ck=clamp(dt*12,0,1);
    if(dist2d(rc.pos.x,rc.pos.z,p.car.x,p.car.z)>60)rc.pos.set(p.car.x,0,p.car.z);
    else{rc.pos.x+=(p.car.x-rc.pos.x)*ck;rc.pos.z+=(p.car.z-rc.pos.z)*ck;}
    rc.heading=angleLerp(rc.heading,p.car.heading,ck);
    rc.speed=p.car.speed;rc.health=p.car.health;rc.fuel=p.car.fuel;
    if(p.car.parts){rc.parts=p.car.parts;applyCarDamageVisual(rc);}
    syncCarMesh(rc,dt);
    h.car=rc;
    h.pos.copy(rc.pos);
    h.mesh.group.visible=rc.type==="moto";
    if(rc.type==="moto"){
      h.mesh.group.position.set(rc.pos.x,0.42,rc.pos.z);
      h.mesh.group.rotation.y=rc.heading;
    }
  }else{
    if(NET.remoteCar&&player.car!==NET.remoteCar){
      removeCar(NET.remoteCar);NET.remoteCar=null;
    }
    h.car=p.car&&p.car.passenger?player.car:null;
    h.mesh.group.visible=!(p.car&&p.car.passenger);
    h.mesh.group.position.copy(h.pos);
    h.mesh.group.rotation.y=h.heading;
    h.mesh.baseY=h.pos.y;
    h.mesh.animState=p.anim||"idle";
    h.mesh.crouchAmt=p.crouch?1:0;
    if(!stale)animatePerson(h.mesh,p.speed||0,dt);
  }
  if(h.label){
    if(h.label.parent!==h.mesh.group)h.mesh.group.add(h.label);
    const d=dist2d(h.pos.x,h.pos.z,player.pos.x,player.pos.z);
    h.label.visible=d<90&&h.mesh.group.visible;
  }
  // pasajero: mi coche es el del compañero, sigo su transform
  if(player.passenger&&NET.remoteCar&&player.car===NET.remoteCar){
    player.pos.copy(NET.remoteCar.pos);
    player.heading=NET.remoteCar.heading;
    syncHeroFromPlayer();
  }
}
function netNearestTarget(x,z){
  // objetivo de policía/bandas: el jugador más cercano de los dos
  const mine={x:player.pos.x,z:player.pos.z,partner:false,
    speed:player.car?player.car.speed:player.speed,
    heading:player.car?player.car.heading:player.heading,inCar:!!player.car};
  if(NET.phase!=="playing"||!NET.partner)return mine;
  const pp=otherHero().pos;
  const dMine=dist2d(x,z,mine.x,mine.z),dPartner=dist2d(x,z,pp.x,pp.z);
  if(dPartner<dMine)return {x:pp.x,z:pp.z,partner:true,
    speed:NET.partner.car?NET.partner.car.speed:(NET.partner.speed||0),
    heading:NET.partner.heading||0,inCar:!!NET.partner.car};
  return mine;
}
function netPartnerPos(){
  if(NET.phase!=="playing"||!NET.partner)return null;
  return otherHero().pos;
}
/* El anfitrión comprueba también al compañero para los objetivos:
   lo que complete cualquiera cuenta para los dos. */
function netPartnerObjectiveCheck(){
  if(NET.role!=="host"||NET.phase!=="playing")return false;
  const step=currentStep();if(!step)return false;
  const pp=netPartnerPos();if(!pp)return false;
  const p=NET.partner;
  if(step.kind==="defend"||step.kind==="stay"){
    if(dist2d(pp.x,pp.z,step.x,step.z)<(step.r||30)){
      missionStayT+=1/60;
      if(missionStayT>=(step.secs||20)){completeStep();netSendAuth(true);return true;}
    }
    return false;
  }
  if(step.kind==="steal"){
    if(p.car&&dist2d(pp.x,pp.z,step.x,step.z)<26){
      // ha cogido un coche en la zona del objetivo
      completeStep();netSendAuth(true);return true;
    }
    return false;
  }
  if(step.kind==="interior"){
    if(p.interior){completeStep();netSendAuth(true);return true;}
    return false;
  }
  if(step.race||step.kind==="race")return false; // el anfitrión marca los puntos
  if(step.choice||step.paint||step.kind==="negotiate"||
     step.kind==="chase"||step.kind==="escort"||step.escape||step.kind==="escape")
    return false;
  let tx=step.x,tz=step.z,r=step.r||6;
  if(step.deliver){
    if(!deliverTarget||(deliverStars>0&&S.stars>0))return false;
    tx=deliverTarget.x;tz=deliverTarget.z;r=8;
  }
  if(tx===undefined)return false;
  if(step.needCar&&!p.car)return false;
  if(dist2d(pp.x,pp.z,tx,tz)<r){
    toast("👥 Tu compañero ha llegado al objetivo");
    completeStep();netSendAuth(true);return true;
  }
  return false;
}
/* ---------- HUD y chat ---------- */
function netUpdateHud(){
  const el=$("coopHud");if(!el)return;
  if(NET.phase!=="playing"){el.classList.add("hidden");return;}
  el.classList.remove("hidden");
  const partnerName=NET.partnerHero?HEROES[NET.partnerHero].name:"Compañero";
  const pHealth=NET.partner?NET.partner.health:"—";
  el.innerHTML="<span class=\"dot\">●</span> "+partnerName+
    " · ❤ "+pHealth+"<br>"+
    (NET.connected?("Ping "+(NET.ping===null?"—":NET.ping+" ms")+
      " · sala "+NET.code+" · Enter: chat")
      :"Reconectando…");
}
function netChatLine(who,text){
  const log=$("chatLog");if(!log)return;
  const div=document.createElement("div");
  const b=document.createElement("b");b.textContent=who+": ";
  div.appendChild(b);
  div.appendChild(document.createTextNode(String(text).slice(0,140)));
  log.appendChild(div);
  while(log.children.length>6)log.removeChild(log.firstChild);
  setTimeout(()=>{div.style.opacity=0.35;},7000);
  setTimeout(()=>{if(div.parentNode)div.parentNode.removeChild(div);},14000);
}
function netToggleChat(open){
  NET.chatOpen=open;
  $("chatInputWrap").classList.toggle("hidden",!open);
  if(open){
    if(document.exitPointerLock)document.exitPointerLock();
    const inp=$("chatInput");inp.value="";inp.focus();
  }else{
    $("chatInput").blur();
  }
}
$("chatInput").addEventListener("keydown",e=>{
  e.stopPropagation();
  if(e.code==="Enter"){
    const text=$("chatInput").value.trim();
    if(text){
      netChatLine(activeHero().name,text);
      netSend({t:"chat",text});
    }
    netToggleChat(false);
  }else if(e.code==="Escape"){
    netToggleChat(false);
  }
});
$("btnOnline").addEventListener("click",netOpenOnline);
$("btnCreateRoom").addEventListener("click",netCreateRoom);
$("btnJoinRoom").addEventListener("click",()=>netJoinRoom($("joinCode").value));
$("joinCode").addEventListener("keydown",e=>{
  e.stopPropagation();
  if(e.code==="Enter")netJoinRoom($("joinCode").value);
});
$("pickMarco").addEventListener("click",()=>netPickHero("marco"));
$("pickLola").addEventListener("click",()=>netPickHero("lola"));
$("btnStartCoop").addEventListener("click",netStartCoop);
$("btnOnlineBack").addEventListener("click",()=>{
  if(netActive()&&NET.phase==="lobby")netLeave(false);
  netCloseOnline();
});
$("btnLeaveCoop").addEventListener("click",()=>netLeave(true));


/* ============================================================
   Hooks de verificación automatizada (solo para tests)
   ============================================================ */
window.__scene=scene;window.__renderer=renderer;
window.__VICE__={
  state:()=>({mode:S.mode,money:S.money,health:Math.round(S.health),stars:S.stars,
    mission:S.mission,step:S.step,storyDone:S.storyDone,fps:S.fps,
    x:Math.round(player.pos.x*10)/10,z:Math.round(player.pos.z*10)/10,y:Math.round(player.pos.y*10)/10,
    inCar:!!player.car,carType:player.car?player.car.type:null,
    carSpeed:player.car?Math.round(player.car.speed*10)/10:0,
    timeH:Math.round(S.timeH*100)/100,raining:S.raining,
    traffic:trafficCars.length,peds:peds.length,police:policeCars.length,
    buildings:buildingData.length,cars:cars.length,
    objective:beacon.visible?{x:beacon.position.x,z:beacon.position.z}:null,choiceOpen:S.choiceOpen,
    quality:S.settings.quality,patata:S.settings.patata,fsr:S.settings.fsr,fsrScale:fsrScale(),renderW,renderH,canvasW,canvasH,playTime:Math.round(S.playTime*10)/10,
    hero:S.hero,heroName:activeHero().name,crouch:!!player.crouch,
    crouchAmt:Math.round((player.crouchAmt||0)*100)/100,switching:!!switchAnim,
    invOpen:S.invOpen,invVisible:!document.getElementById('inventoryMenu').classList.contains('hidden'),inventory:Object.assign({},S.inventory),
    carAnim:player.carAnim?player.carAnim.phase:null,
    carFuel:player.car?Math.round(player.car.fuel):null,
    carHealth:player.car?Math.round(player.car.health):null,
    carParts:player.car?JSON.parse(JSON.stringify(player.car.parts)):null,
    camView:S.camView,camDist:Math.round((camDistSmooth||0)*100)/100,
    camPos:{x:Math.round(camera.position.x*10)/10,y:Math.round(camera.position.y*10)/10,z:Math.round(camera.position.z*10)/10},
    meshVisible:player.mesh.group.visible,
    meshY:Math.round(player.mesh.group.position.y*100)/100,
    speed:Math.round((player.speed||0)*10)/10,anim:player.mesh.current||player.mesh.animState||"idle",
    heroes:{marco:{x:Math.round(HEROES.marco.pos.x*10)/10,z:Math.round(HEROES.marco.pos.z*10)/10,
        health:Math.round(HEROES.marco.health),armor:Math.round(HEROES.marco.armor),
        inCar:!!HEROES.marco.car,carType:HEROES.marco.car?HEROES.marco.car.type:null},
      lola:{x:Math.round(HEROES.lola.pos.x*10)/10,z:Math.round(HEROES.lola.pos.z*10)/10,
        health:Math.round(HEROES.lola.health),armor:Math.round(HEROES.lola.armor),
        inCar:!!HEROES.lola.car,carType:HEROES.lola.car?HEROES.lola.car.type:null}},
    pedStates:peds.reduce((a,pd)=>(a[pd.state]=(a[pd.state]||0)+1,a),{}),
    npcArchetypes:peds.reduce((a,pd)=>(a[pd.archetype]=(a[pd.archetype]||0)+1,a),{}),
    dialogueOpen:S.dialogueOpen,
    dialogue:dialogue?{name:dialogue.name,archetype:dialogue.archetype,
      text:$("dialogueText").textContent,
      options:(dialogue.options||[]).map(o=>o.label)}:null,
    carjack:carjack?{phase:carjack.phase,arch:carjack.arch,resist:carjack.resist,
      driverState:carjack.driver?carjack.driver.state:null}:null,
    shotsFired:S.shotsFired,gangPeaceT:Math.round(S.gangPeaceT),
    sideErrand:!!S.sideErrand,
    enterable:enterableBuildings.length,
    interior:activeInterior?{type:activeInterior.building.type,inside:activeInterior.inside,
      doorOpen:Math.round(activeInterior.doorOpen*100)/100,
      npc:activeInterior.npc?activeInterior.npc.name:null,
      npcX:activeInterior.npc?Math.round(activeInterior.npc.pos.x*10)/10:null,
      npcZ:activeInterior.npc?Math.round(activeInterior.npc.pos.z*10)/10:null,
      x:activeInterior.building.x,z:activeInterior.building.z,
      doorX:activeInterior.building.doorX,doorZ:activeInterior.building.doorZ}:null,
    officerActive:officerState.active,
    missionHero:activeMission()?activeMission().hero:null,
    totalMissions:MISSIONS.length,chapter:activeMission()?activeMission().chapter:null,
    missionTitle:activeMission()?activeMission().title:null,
    missionType:activeMission()?activeMission().type:null,
    stepKind:currentStep()?(currentStep().kind||"goto"):null,
    replay:S.replay,bootDone:!!(window.__viceBoot&&window.__viceBoot.done),
    safeMode:!!window.__viceSafe,
    drawCalls:perfStats.drawCalls,triangles:perfStats.triangles,
    frameMs:Math.round(perfStats.frameMs),updateMs:Math.round(perfStats.updateMs*10)/10,
    renderMs:Math.round(perfStats.renderMs),frames:perfStats.frames,charsReady:!!window.__charsReady,carsReady:!!window.__carsReady,gpu:window.__gpu||"",zone:currentZone,gpsPoints:currentGpsRoute().length,armor:Math.round(S.armor)}),
  start:(fromSave)=>beginPlay(!!fromSave),
  teleport:(x,z)=>{switchAnim=null;$("switchFade").style.opacity=0;player.pos.set(x,0,z);if(player.car){player.car.pos.set(x,0,z);player.car.speed=0;}
    syncHeroFromPlayer();
    camera.position.set(x-Math.sin(camYaw)*7,3.4,z-Math.cos(camYaw)*7);},
  setCam:(yaw,pitch,dist)=>{camYaw=yaw;camPitch=pitch;camDist=dist||null;},
  setCamera:(x,y,z)=>{camera.position.set(x,y,z);camera.lookAt(player.pos.x,1.25,player.pos.z);},
  enterNearestCar:()=>{const c=nearestCar(30);if(c){player.pos.set(c.pos.x+2,0,c.pos.z);enterCar(c);return c.type;}return null;},
  exitCar:()=>exitCar(false),
  toggleCar:()=>toggleCar(),
  toggleInventory:(f)=>toggleInventory(f),
  useItem:(id)=>useInventoryItem(id),
  damageCar:(n,zone)=>{if(player.car)damageCar(player.car,n,zone);},
  setFuel:(n)=>{if(player.car){player.car.fuel=clamp(n,0,100);updateHUD();}},
  interact:()=>interact(),
  giveItem:(id,n)=>{S.inventory[id]=(S.inventory[id]||0)+(n||1);},
  press:(code,down)=>{keys[code]=down!==false;if(down!==false)handleKey(code);},
  release:(code)=>{keys[code]=false;},
  setStars:(n)=>{S.stars=clamp(n,0,5);S.lastCrime=S.playTime;updateHUD();},
  setTime:(h)=>{S.timeH=h;},
  setWeather:(w)=>{S.settings.weather=w;},
  gotoObjective:function(){
    const stp=currentStep();
    if(stp&&stp.kind==="negotiate"&&negotiatePed){
      player.pos.set(negotiatePed.pos.x+1.6,0,negotiatePed.pos.z);return true;}
    if(stp&&stp.kind==="chase"&&missionTargetCar){
      if(!player.car)window.__VICE__.enterNearestCar();
      player.pos.set(missionTargetCar.pos.x+4,0,missionTargetCar.pos.z);
      if(player.car){player.car.pos.set(missionTargetCar.pos.x+4,0,missionTargetCar.pos.z);player.car.speed=0;}
      return true;}
    if(stp&&stp.kind==="escort"&&escortCar){
      escortCar.pos.set(stp.tx,0,stp.tz);player.pos.set(stp.tx+4,0,stp.tz);return true;}
    if(beacon.visible){
    const step=currentStep();
    if(step&&step.spawnTagged&&!(player.car&&player.car.missionTag==="robar")){
      if(player.car)exitCar(false);
      player.pos.set(beacon.position.x+2.5,0,beacon.position.z);
      window.__VICE__.enterNearestCar();
    }else if(step&&step.needCar&&!player.car)window.__VICE__.enterNearestCar();
    player.pos.set(beacon.position.x,step&&step.onRoof?5.6:0,beacon.position.z);
    if(player.car){player.car.pos.set(beacon.position.x,0,beacon.position.z);player.car.speed=0;}
    return true;}return false;},
  completeObjective:function(){return this.gotoObjective();},
  choose:(rocco)=>chooseEnding(!!rocco),
  save:()=>saveGame(true),
  hasSave:()=>!!loadSave(),
  setQuality:(quality,patata)=>{S.settings.quality=quality;S.settings.patata=!!patata;
    _lastQualityKey=patata?"patata":quality;syncSettingsUI();applyQuality();},
  setFsr:(mode)=>{S.settings.fsr=mode;syncSettingsUI();applyQuality();
    return {fsr:S.settings.fsr,renderW,renderH,canvasW,canvasH};},
  setRes:(res)=>{S.settings.res=res;syncSettingsUI();applyQuality();
    return {res:S.settings.res,renderW,renderH,canvasW,canvasH};},
  interact:()=>interact(),
  switchHero:(id)=>switchHero(id||otherHero().id),
  setHeroVitals:(id,health,armor)=>{const h=HEROES[id];if(!h)return;
    h.health=health;h.armor=armor;
    if(id===S.hero){S.health=health;S.armor=armor;updateHUD();}},
  damage:(n)=>damagePlayer(n),
  giveMoney:(n)=>{S.money+=n;updateHUD();},
  setupNPC:(archetype,x,z,armed)=>{
    let ped=peds[0],bd=-1;
    for(const pd of peds){const d=dist2d(pd.pos.x,pd.pos.z,player.pos.x,player.pos.z);
      if(d>bd){bd=d;ped=pd;}}
    ped.keepArchetype=true;ped.down=0;ped.hostileT=0;ped.fearT=0;ped.callT=0;
    ped.pos.set(x!==undefined?x:player.pos.x+2,0,z!==undefined?z:player.pos.z);
    ped.heading=Math.atan2(player.pos.x-ped.pos.x,player.pos.z-ped.pos.z);
    assignNPC(ped,archetype);
    if(armed!==undefined){ped.armed=!!armed;refreshNPCVisual(ped);}
    for(const o of peds)if(o!==ped&&dist2d(o.pos.x,o.pos.z,ped.pos.x,ped.pos.z)<18){
      o.pos.x+=42;o.pos.z+=42;o.mesh.group.position.copy(o.pos);}
    ped.state="idle";ped.mesh.animState="idle";ped.timer=30;
    ped.mesh.group.position.copy(ped.pos);ped.mesh.group.rotation.y=ped.heading;
    return {name:ped.name,archetype:ped.archetype,armed:ped.armed,
      gang:ped.gang?ped.gang.name:null,x:ped.pos.x,z:ped.pos.z};
  },
  makeHostileNearest:()=>{
    const npc=nearestNPC(30);if(npc&&npc.ped)makeHostile(npc.ped,16);
    return npc?npc.archetype:null;},
  talk:()=>{const npc=nearestNPC(4);if(npc)openDialogue(npc);return npc?npc.name:null;},
  chooseDialogue:(i)=>chooseDialogue(i),
  punch:()=>playerPunch(),
  setupOfficer:(x,z,stars)=>{
    S.stars=clamp(stars||0,0,5);S.lastCrime=S.playTime;updateHUD();
    officerState.active=true;officer.group.visible=true;
    officerState.pos.set(x!==undefined?x:player.pos.x+2,0,z!==undefined?z:player.pos.z);
    officer.group.position.copy(officerState.pos);
    return officerState.name;},
  setupCarjack:(archetype)=>{
    let car=nearestCar(60);
    if(!car)return null;
    if(player.car)exitCar(false);
    car.role="traffic";car.owned=false;car.missionTag=null;car.speed=0;car.carjacking=false;
    const door=doorSidePos(car);
    player.pos.set(door.x,0,door.z);player.heading=Math.atan2(car.pos.x-player.pos.x,car.pos.z-player.pos.z);
    camYaw=player.heading;syncHeroFromPlayer();
    startCarjack(car,archetype||"ciudadano");
    return {type:car.type,arch:carjack?carjack.arch:null,resist:carjack?carjack.resist:null};
  },
  missionList:()=>MISSIONS.map(m=>({index:m.index,title:m.title,chapter:m.chapter,
    type:m.type,hero:m.hero,reward:m.reward,generated:!!m.generated,steps:m.steps.length})),
  gotoMission:(i)=>{i=clamp(Math.floor(i)||0,0,MISSIONS.length-1);
    S.mission=i;S.step=0;S.storyDone=false;S.replay=null;S.replayStep=0;S.stars=0;
    deliverTarget=null;startMissionStep();return MISSIONS[i].title;},
  completeStep:()=>{completeStep();return true;},
  completeCurrentMission:()=>{const m=activeMission();if(!m)return false;
    let guard=0;
    while(activeMission()===m&&guard++<12){
      const stp=currentStep();if(!stp)break;
      if(stp.choice){chooseEnding(false);continue;}
      if(stp.deliver&&!deliverTarget){deliverTarget={x:player.pos.x,z:player.pos.z};deliverReward=2000;deliverStars=0;}
      completeStep();
    }
    return true;},
  completeStory:()=>{let guard=0;
    while(!S.storyDone&&guard++<200)window.__VICE__.completeCurrentMission();
    return {mission:S.mission,storyDone:S.storyDone,money:S.money};},
  buildingDoor:(type)=>{
    let best=null,bd=1e9;
    for(const b of enterableBuildings){
      if(type&&b.type!==type)continue;
      const d=dist2d(b.doorX,b.doorZ,player.pos.x,player.pos.z);
      if(d<bd){bd=d;best=b;}
    }
    return best?{type:best.type,x:best.x,z:best.z,w:best.w,d:best.d,h:best.h,
      doorX:best.doorX,doorZ:best.doorZ,dist:Math.round(bd)}:null;
  },
  net:()=>({role:NET.role,phase:NET.phase,code:NET.code,connected:NET.connected,
    ping:NET.ping,myHero:NET.myHero,partnerHero:NET.partnerHero,
    myPick:NET.myPick,partnerPick:NET.partnerPick,passenger:!!player.passenger,
    partner:NET.partner?{x:Math.round(otherHero().pos.x*10)/10,
      z:Math.round(otherHero().pos.z*10)/10,health:NET.partner.health,
      inCar:!!NET.partner.car,passenger:!!(NET.partner.car&&NET.partner.car.passenger)}:null,
    remoteCar:!!NET.remoteCar}),
  netCreate:()=>{netCreateRoom();return NET.code;},
  netJoin:(code)=>{netJoinRoom(code);return NET.code;},
  netPick:(hero)=>netPickHero(hero),
  netStart:()=>netStartCoop(),
  netChat:(text)=>{netChatLine(activeHero().name,text);netSend({t:"chat",text});},
  netDrop:()=>{ // simula caída de conexión para probar reconexión
    try{NET.dc&&NET.dc.close();}catch(e){}
    try{NET.pc&&NET.pc.close();}catch(e){}
    NET.connected=false;netScheduleReconnect();},
  netLeave:()=>netLeave(true),
  gotoBuildingDoor:(type)=>{
    const info=window.__VICE__.buildingDoor(type);
    if(!info)return null;
    if(player.car)exitCar(false);
    player.pos.set(info.doorX,0,info.doorZ+3.2);
    player.heading=Math.PI;camYaw=Math.PI;camPitch=0.22;
    syncHeroFromPlayer();
    camera.position.set(info.doorX,2.6,info.doorZ+9);
    return info;
  }
};
})().catch(e=>{if(window.__viceBoot)window.__viceBoot.fail(e);console.error(e);});
