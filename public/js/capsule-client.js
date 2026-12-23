import {questions} from "./questions.js";
import {senderKey} from "./letter-identity.js";

// Reference frontend (public tree.js) imported from the user's updated xmas site.
// Keep the real deployed site's own data API and never send personal data to the reference origin.
export async function initCapsule(signal){
const $=i=>document.getElementById(i),app=$('app');
if(!app||signal.aborted)return;
const S={tree:null,missing:false,me:null,owner:false,mine:null,letters:[]};
const kinds=['sheep_p','snow_p','glass','tree_p','sheep_r','snow_b','glass_b','tree'];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function paint(){return Promise.race([new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),wait(250)])}
const store={get:k=>{try{return localStorage.getItem(k)||''}catch{return''}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}};
const validId=v=>/^[a-f0-9]{32}$/.test(v||'');
function makeId(){const b=new Uint8Array(16);crypto.getRandomValues(b);return [...b].map(v=>v.toString(16).padStart(2,'0')).join('')}
const route=new URLSearchParams(location.search),requested=route.get('tree'),demo=route.get('demo')==='1';
const rawOwn=store.get('christmas-own-tree');if(!demo&&validId(rawOwn))S.me={slug:rawOwn};
const current=demo?null:(requested||(!route.has('create')&&S.me?.slug));
function demoLetters(){
 const shuffled=items=>{const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const designs=shuffled([['sheep_p','sheep_r'],['snow_p','snow_b'],['glass','glass_b'],['tree_p','tree']]).slice(0,3).map(pair=>pair[Math.floor(Math.random()*2)]);
 const examples=shuffled([
  {q:'나와 함께 웃었던 가장 기억에 남는 일은?',a:'함께 걷다가 별것 아닌 이야기에도 한참 웃었던 날! 내년에도 즐거운 추억 많이 만들자.'},
  {q:'내가 고마웠던 순간이 있다면?',a:'힘들 때 내 이야기를 들어줘서 고마웠어. 덕분에 큰 힘이 됐어.'},
  {q:'올해 나에게 꼭 전하고 싶었던 말은?',a:'올해도 함께해 줘서 고마워. 따뜻한 크리스마스 보내고 내년에도 행복하자!'}
 ]);
 return designs.map((t,i)=>({id:makeId(),t,q:examples[i].q,a:examples[i].a,n:`테스트 친구 ${i+1}`,createdAt:Date.now()+i}));
}
if(demo){S.tree={id:'demo',slug:'demo',name:'테스트'};S.letters=demoLetters()}
function rawLetter(o){return{id:o.id,t:kinds[o.design],q:o.question,a:o.answer,n:o.sender,createdAt:o.createdAt}}
async function request(data){
 let r,d;try{r=await fetch('/api/tree',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});d=await r.json()}catch{throw new Error('인터넷 연결을 확인해 주세요')}
 if(!r.ok){const e=new Error(d.error||'잠시 후 다시 해 주세요');e.hasWritten=d.hasWritten;throw e}return d;
}
async function getTree(id){const r=await fetch('/api/tree?id='+encodeURIComponent(id),{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error||'트리를 불러오지 못했어요');return d}
function update(d){S.tree={...d.tree,slug:d.tree.id};S.letters=d.letters.map(rawLetter).filter(o=>kinds.includes(o.t));S.owner=S.me?.slug===S.tree.slug;if(d.hasWritten)S.mine={a:true};}
if(current){try{update(await getTree(current))}catch(e){S.missing=true;S.error=e.message}}
if(signal.aborted)return;
function go(id){location.href='/?tree='+encodeURIComponent(id)}
const doneMine=()=>!!S.mine?.a;
async function post(action,body){
 if(action==='draw'){
  if(!S.tree||doneMine())throw Error('이미 이 트리에 편지를 작성했어요.');
  if(demo)return{mine:{id:makeId(),t:kinds[Math.floor(Math.random()*kinds.length)],q:questions[Math.floor(Math.random()*questions.length)]}};
  const key='xmas-capsule-'+S.tree.slug;let draft;try{draft=JSON.parse(store.get(key))}catch{}
  if(!draft||!validId(draft.id)||!kinds.includes(draft.t)||!questions.includes(draft.q)){draft={id:makeId(),t:kinds[Math.floor(Math.random()*kinds.length)],q:questions[Math.floor(Math.random()*questions.length)]};store.set(key,JSON.stringify(draft))}
  return{mine:draft};
 }
 if(action==='write'){
  if(demo){const saved={id:cur.id,t:cur.t,q:cur.q,a:body.text,n:body.name,createdAt:Date.now()};S.letters.push(saved);return{id:saved.id,letters:S.letters}}
  const d=await request({action:'letter',id:cur.id,treeId:S.tree.slug,design:kinds.indexOf(cur.t),question:cur.q,answer:body.text,sender:body.name});
  const saved=rawLetter(d.letter);if(!S.letters.some(o=>o.id===saved.id))S.letters.push(saved);
  store.set('xmas-capsule-'+S.tree.slug,'');
  return{id:saved.id,letters:S.letters};
 }
 throw Error('잘못된 요청이에요');
}
// Preserve the source's transform animation. Older webviews fall back to CSS animation.
const managed=new WeakMap();let seq=0;
function cancelAnimations(el){if(!el)return;for(const a of managed.get(el)||[])a.cancel();managed.delete(el);el.getAnimations?.().forEach(a=>a.cancel());}
function play(el,keys,o){
 const frames=keys.map(({translate,rotate,scale,...k})=>{const [x,y]=(translate||'0px 0px').split(' ');return{...k,transform:`translate(${x==='0'?'0px':x},${!y||y==='0'?'0px':y}) rotate(${rotate||'0deg'}) scale(${scale??1})`}});
 let a;try{a=el.animate(frames,o)}catch{
  const name='capsuleFallback'+(++seq),sheet=document.createElement('style');sheet.textContent='@keyframes '+name+'{'+frames.map((f,i)=>((f.offset??i/(frames.length-1))*100)+'%{'+Object.entries(f).filter(([k])=>k!=='offset').map(([k,v])=>(k==='easing'?'animation-timing-function':k)+':'+v).join(';')+'}').join('')+'}';document.head.append(sheet);
  const prev=el.style.animation;el.style.animation='none';void el.offsetWidth;el.style.animation=`${name} ${o.duration}ms ${o.easing||'ease'} ${o.fill||'none'}`;
  let cancelled=false;let timer=setTimeout(()=>{if(!cancelled){if(o.fill==='forwards')Object.entries(frames.at(-1)).forEach(([k,v])=>{if(k==='transform'||k==='opacity')el.style[k]=v});el.style.animation=prev;sheet.remove();a.onfinish?.()}},o.duration);
  a={cancel(){cancelled=true;clearTimeout(timer);el.style.animation=prev;sheet.remove();el.style.removeProperty('transform');el.style.removeProperty('opacity');a.oncancel?.()},onfinish:null,oncancel:null};
 }
 a.ms=o.duration;const set=managed.get(el)||new Set();set.add(a);managed.set(el,set);return a;
}
/* c: 큰 카드 x,y,w,h / t: 글 영역 비율 / o: 트리 장식 크기 / ox: 고리 위치 */
const SHAPES={
 glass:{c:[38.5,174.5,322,501],t:[.2,.435,.66,.215],o:[58,90],ox:82},
 glass_b:{c:[38.5,174.5,322,495],t:[.2,.435,.66,.215],o:[58,89],ox:81},
 tree_p:{c:[11.2,162,379.6,496],t:[.23,.40,.54,.38],o:[64,84],ox:77},
 tree:{c:[9.7,162,382.6,494],t:[.23,.40,.54,.38],o:[64,83],ox:78.5},
 snow_b:{c:[39,174.5,323,501],t:[.16,.7,.68,.235],o:[60,93],ox:78},
 snow_p:{c:[39,174.5,323,501],t:[.16,.7,.68,.235],o:[60,93],ox:78},
 sheep_r:{c:[15,243,372,348],t:[.38,.32,.5,.5],o:[81,76],ox:69},
 sheep_p:{c:[15,243,372,348],t:[.38,.32,.5,.5],o:[81,76],ox:69}};

/* 트리 윤곽 [y, 왼쪽, 오른쪽] */
const EDGE=[[330,160,242],[342,134,257],[354,140,280],[366,112,294],[378,105,291],[390,111,282],[402,137,302],[414,123,320],[426,80,317],[438,66,315],[450,67,327],[462,74,309],[474,77,339],[486,85,333],[498,51,363],[510,57,357],[522,29,360],[534,16,374],[546,22,367],[558,40,342],[570,43,362],[582,23,375],[594,25,382],[606,2,400]];
const TOP=338,BOT=688;let ownerLift=0,groveScale=1.02;
const ornamentBottom=()=>BOT-(S.owner?ownerLift:0);
const sizeFor=n=>n<=14?1:n<=26?.8:n<=50?.62:.48;
function fits(x,y,w,h){const l=x-w/2-4,r=x+w/2+4,t=y-h/2,b=y+h/2;
  return t>=TOP&&b<=ornamentBottom()&&l>=201-197/groveScale&&r<=201+197/groveScale&&EDGE.every(([ey,a,c])=>ey<t-12||ey>b+12||(l>=a&&r<=c))}

const PAGE_SIZE=24;let pg=0;
const visible=()=>S.letters.slice(pg*PAGE_SIZE,(pg+1)*PAGE_SIZE);
function seed(id){let n=2166136261;for(const c of id)n=Math.imul(n^c.charCodeAt(0),16777619);return()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296}
function positioned(L){const k=sizeFor(L.length),out=[];
 for(const o of L){const random=seed(o.id),[w,h]=SHAPES[o.t].o.map(v=>v*k);let best=null,score=-Infinity;
  for(let i=0,ok=0;i<4000&&ok<150;i++){const x=random()*402,y=TOP+random()*(ornamentBottom()-TOP);if(!fits(x,y,w,h))continue;ok++;
   const d=out.length?Math.min(...out.map(p=>Math.hypot((p.x-x)/((p.w+w)/2),(p.y-y)/((p.h+h)/2)))):1;
   if(d>score){score=d;best={x:Math.round(x),y:Math.round(y)}}}
  out.push({...o,...(best||{x:201,y:600}),w,h});
 }return out;
}

/* Full-bleed app, original 402×874 stage with uniform scaling and safe controls. */
let screen='home',cur=null,mode='write',busy=false,lastW=innerWidth;
const typing=()=>/INPUT|TEXTAREA/.test(document.activeElement?.tagName||'');
function viewportHeight(){const v=window.visualViewport;return Math.max(1,Math.ceil(v&&Math.abs(v.scale-1)<.05?v.height:innerHeight))}
function layout(){
 // VisualViewport follows expanding/collapsing Safari and Chrome browser bars.
 // Freeze its height while typing, and use a separate translation for the keyboard.
 app.style.setProperty('--viewport-height',viewportHeight()+'px');
 const cs=getComputedStyle(app),inset=k=>parseFloat(cs.getPropertyValue(k))||0;
 const H=app.clientHeight,W=app.clientWidth,availableW=Math.max(1,W-inset('--safe-left')-inset('--safe-right'));
 const scale=Math.min(availableW/402,H/874);
 app.style.setProperty('--s',String(scale));
 // Anchor the heading to the actual viewport top instead of the bottom-aligned artboard.
 const gap=Math.max(0,H-874*scale),unit=Math.max(scale,.01);
 app.style.setProperty('--stage-top',gap+'px');
 app.style.setProperty('--header-shift',gap/unit+'px');
 app.style.setProperty('--center-shift',gap/unit/2+'px');
 app.style.setProperty('--header-safe-shift',Math.max(0,(inset('--safe-top')+4)/unit-52)+'px');
 // Scale the tree proportionally about its bottom edge to fill tall mobile viewports.
 const nextGroveScale=1.02+Math.min(.10,gap/(874*unit));
 const lift=Math.max(0,(inset('--safe-bottom')+6)/unit-62);
 const changed=Math.abs(lift-ownerLift)>.5||Math.abs(nextGroveScale-groveScale)>.002;
 groveScale=nextGroveScale;ownerLift=lift;
 app.style.setProperty('--grove-scale',String(groveScale));app.style.setProperty('--owner-lift',ownerLift+'px');
 if(changed&&screen==='tree')render();
}
function keyboard(){const v=window.visualViewport;app.style.setProperty('--keyboard-shift','0px');if(!v||!typing())return;const el=document.activeElement,b=el.getBoundingClientRect(),delta=b.bottom-(v.offsetTop+v.height-12);if(delta>0)app.style.setProperty('--keyboard-shift',-delta+'px')}
let frame=0;
function resize(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(signal.aborted)return;if(typing()&&innerWidth===lastW){keyboard();return}lastW=innerWidth;layout();keyboard()})}
const listen=(el,type,fn)=>el?.addEventListener(type,fn,{signal});
listen(window,'resize',resize);listen(window,'orientationchange',resize);listen(window.visualViewport,'resize',resize);listen(window.visualViewport,'scroll',()=>{if(typing())keyboard()});listen(document,'focusin',()=>setTimeout(keyboard,100));listen(document,'focusout',()=>setTimeout(()=>{if(!typing()){layout();keyboard();scrollTo(0,0)}},250));
layout();
signal.addEventListener('abort',()=>cancelAnimationFrame(frame),{once:true});
function show(id){screen=id;document.querySelectorAll('.sc').forEach(s=>s.classList.toggle('on',s.id===id));if(id==='gacha')resetMachine();if(id==='home')home();if(id==='tree')render();if(id==='letter')requestAnimationFrame(fit)}
let tt;function toast(m,{placement='default',duration=2200}={}){const el=$('toast');clearTimeout(tt);el.textContent=m;el.classList.toggle('at-top',placement==='top');el.classList.add('on');tt=setTimeout(()=>el.classList.remove('on'),duration)}
// New-tree name and visitor signature remain separate fields.
$('name').value=demo?'':store.get('xmas-name');
$('name').oninput=()=>{if(!demo)store.set('xmas-name',$('name').value.trim())};
$('name').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('b1').click()};
const me=()=>[...$('name').value.trim()].slice(0,20).join('');
function home(){const T=S.tree;$('auth').hidden=true;$('menu').hidden=false;$('home').classList.remove('down');$('whose').textContent=T?`${T.name}님의 트리`:S.missing?'트리를 찾을 수 없어요':'';
 $('name').hidden=!T||doneMine();const own=demo?['실제 앱으로 이동',()=>{location.href='/'}]:S.me?['내 트리 보기',()=>go(S.me.slug)]:['트리 만들기',auth];
 const b=T?[doneMine()?['트리 보기',()=>show('tree')]:['캡슐 뽑기',enter],own]:[['트리 만들기',auth],S.me?own:null];
 $('menu').classList.toggle('two-buttons',!!b[1]);
 [['b1',b[0]],['b2',b[1]]].forEach(([i,p])=>{const el=$(i);el.hidden=!p;el.disabled=false;if(p){el.textContent=p[0];el.onclick=p[1]}});
}
function enter(){if(!me()){toast('편지에 적힐 이름을 먼저 적어 주세요');$('name').focus();return}if(!demo&&S.letters.some(o=>senderKey(o.n)===senderKey(me()))){toast('이미 같은 이름으로 작성된 편지가 있어요');return}document.activeElement?.blur();show('gacha')}
function auth(){$('menu').hidden=true;$('auth').hidden=false;$('home').classList.add('down');$('whose').textContent='';$('tname').value='';$('s1').hidden=false;$('asend').textContent='트리 만들기';$('asend').disabled=false}
$('auth').onsubmit=async e=>{e.preventDefault();if(busy)return;const name=$('tname').value.trim();if(!name){toast('트리에 보일 이름을 적어 주세요');$('tname').focus();return}busy=true;$('asend').disabled=true;try{const d=await request({action:'create',name});store.set('christmas-own-tree',d.tree.id);go(d.tree.id)}catch(e){toast(e.message);busy=false;$('asend').disabled=false}};
/* 가챠 */
const COL=['#f2b51d','#bc5b4e','#ee7fa6','#fff3dc'];
$('sparks').innerHTML=Array.from({length:12},(_,i)=>`<i class="spark" style="background:${COL[i%4]}"></i>`).join('');
const anim=(el,k,o)=>play(el,k,{fill:'forwards',easing:'ease-in-out',...o});
// 끝났다는 신호가 안 오는 브라우저에서도 멈추지 않게 시간으로도 넘어간다
const fin=a=>Promise.race([new Promise(r=>{a.onfinish=r;a.oncancel=r}),wait(a.ms+400)]);
const ready=(img,ms)=>Promise.race([(img.decode?img.decode():new Promise((y,n)=>{if(img.complete)y();else{img.onload=y;img.onerror=n}})).catch(()=>{}),wait(ms)]);
// 캡슐 그림을 미리 받아 펼쳐 둔다. 늦게 뜨면 열리는 장면이 비어 보인다
const warm=Promise.all(['#mach>img','#knob img','#chute img','#cap img','#ht','#hb'].map(q=>ready(document.querySelector(q),12000)));
function verifyAssets(){return ['#mach>img','#knob img','#chute img','#cap img','#ht','#hb'].every(q=>document.querySelector(q).naturalWidth>0)}
function resetMachine(){document.querySelectorAll('#cap,#ht,#hb,#dim,#chute img,#knob img,#mach').forEach(e=>cancelAnimations(e));
  $('pop').classList.remove('on');$('hint').textContent='레버를 눌러 돌려 보세요';busy=false}
async function draw(){
  if(busy)return;busy=true;$('hint').textContent='캡슐 기계를 준비하고 있어요…';await warm;if(!verifyAssets()){resetMachine();toast('캡슐 이미지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요');return}await paint();$('hint').textContent='드르륵, 드르륵…';
  const got=post('draw',{slug:S.tree.slug}).then(d=>d.mine,e=>e);
  anim($('mach'),['0','-1','1','-1','.8','0'].map(r=>({rotate:r+'deg'})),{duration:1500});
  await fin(anim($('knob').firstElementChild,[{rotate:'0deg'},{rotate:'115deg',offset:.28},{rotate:'105deg',offset:.36},{rotate:'240deg',offset:.64},{rotate:'230deg',offset:.7},{rotate:'360deg'}],{duration:1500}));
  const m=await got;
  if(m instanceof Error){resetMachine();toast(m.message);return}
  S.mine=m;cur={...m,a:demo?'':store.get('xmas-draft-'+m.id)};
  const i=new Image();i.src=`/a/${m.t}.webp`;const paper=ready(i,5000);
  const c=$('chute').firstElementChild;
  await fin(anim(c,[{opacity:1,translate:'0 -80px',rotate:'-200deg'},{opacity:1,translate:'0 0',rotate:'0deg',offset:.55,easing:'ease-out'},{opacity:1,translate:'0 -14px',rotate:'8deg',offset:.75,easing:'ease-in'},{opacity:1,translate:'0 0',rotate:'0deg'}],{duration:750,easing:'ease-in'}));
  await wait(350);
  $('hint').textContent='캡슐이 나왔어요!';$('pop').classList.add('on');
  anim($('dim'),[{opacity:0},{opacity:1}],{duration:600});anim(c,[{opacity:1},{opacity:0}],{duration:120});
  await fin(anim($('cap'),[{opacity:1,translate:'1px 246px',scale:.19},{opacity:1,translate:'0 0',scale:1.06,offset:.8},{opacity:1,translate:'0 0',scale:1}],{duration:800,easing:'ease-out'}));
  await fin(anim($('cap'),[0,-20,20,-20,20,-14,14,0].map(r=>({opacity:1,rotate:r+'deg',translate:r*1.3+'px 0px'})),{duration:2600}));
  // 반으로 열리기
  sparkle();anim($('cap'),[{opacity:1,rotate:'0deg'},{opacity:0,rotate:'0deg'}],{duration:90});
  const o={duration:700,easing:'cubic-bezier(.2,1.5,.5,1)'};
  anim($('ht'),[{opacity:1,translate:'0 50px'},{opacity:1,translate:'14px -30px',rotate:'6deg'}],o);
  await fin(anim($('hb'),[{opacity:1,translate:'0 -42px'},{opacity:1,translate:'0 26px',rotate:'-3deg'}],o));
  await wait(750);await paper;
  mode='write';fill();show('letter');await paint();fit();
  anim($('ht'),[{opacity:1,translate:'14px -30px',rotate:'6deg'},{opacity:0,translate:'90px -330px',rotate:'40deg'}],{duration:500});
  anim($('hb'),[{opacity:1,translate:'0 26px',rotate:'-3deg'},{opacity:0,translate:'-40px 330px',rotate:'-20deg'}],{duration:500});
  await fin(play($('card'),[{scale:.12,rotate:'-25deg',translate:'0 30px'},{scale:1.05,rotate:'3deg',offset:.75},{scale:1,rotate:'0deg'}],{duration:800,easing:'ease-out'}));
  busy=false;
}
function sparkle(){document.querySelectorAll('.spark').forEach((e,i)=>{const a=i/12*6.283+Math.random()*.3,r=170+Math.random()*90;
  play(e,[{opacity:1,translate:'0 0',scale:.4},{opacity:1,translate:`${Math.cos(a)*r*.75}px ${Math.sin(a)*r*.75}px`,scale:1,offset:.6},{opacity:0,translate:`${Math.cos(a)*r}px ${Math.sin(a)*r}px`,scale:1.2,rotate:'160deg'}],{duration:900,easing:'ease-out'})})}
$('knob').onclick=()=>{void draw().catch(e=>{resetMachine();toast(e.message||'캡슐을 다시 뽑아 주세요')})};


/* Letter art and text-region geometry from the reference. */
function fit(){const b=$('box'),f=$('fit'),t=$('ta'),w=b.clientWidth,h=b.clientHeight;if(!w||!h)return;
 for(let k=1;k>=.45;k-=.05){f.style.width=w/k+'px';if(!t.hidden){t.style.height='auto';t.style.height=t.scrollHeight+'px'}const H=f.offsetHeight*k;if(H<=h||k<=.5){f.style.transform=`translateY(${Math.max(0,(h-H)/2)}px) scale(${k})`;break}}}
function fill(){const s=SHAPES[cur.t]||SHAPES.glass,[x,y,w,h]=s.c,rd=mode==='read';
 $('card').style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h}px`;$('card').firstElementChild.src=`/a/${cur.t}.webp`;
 $('box').style.cssText=`left:${s.t[0]*w}px;top:${s.t[1]*h}px;width:${s.t[2]*w}px;height:${s.t[3]*h}px`;
 $('q').firstElementChild.textContent=cur.q;$('ta').hidden=rd;$('rd').hidden=!rd;$('by').textContent=mode==='read'?cur.n:me();
 $('ok').textContent=rd?'트리로 돌아가기':'장식하기';$('sub').hidden=rd;
 $('rd').classList.remove('editable');$('rd').tabIndex=-1;$('rd').setAttribute('role','paragraph');$('rd').removeAttribute('aria-label');
 if(rd){$('rd').textContent=cur.a;$('ok').disabled=false;fit()}else{$('ta').value=cur.a||'';typed()}}
function typed(){cur.a=$('ta').value;if(!demo)store.set('xmas-draft-'+cur.id,cur.a);$('ok').disabled=!cur.a.trim();$('sub').textContent=`${cur.a.length}/120`;fit()}
$('ta').oninput=typed;
document.fonts?.ready.then(()=>{if(!signal.aborted&&screen==='letter')fit()});
function edit(){if(mode==='write'&&!busy){$('ta').focus();fit()}}
$('card').onclick=edit;
$('ok').onclick=async()=>{
 if(busy)return;if(mode==='read')return show('tree');if(mode!=='write')return;
 // Save directly from the editable paper, with no preview screen in between.
 cur.a=$('ta').value;if(!cur.a.trim())return;
 $('ta').blur();busy=true;$('ta').disabled=true;$('ok').disabled=true;$('ok').textContent='장식하는 중…';
 try{const d=await post('write',{text:cur.a,name:me()});S.letters=d.letters;S.mine={...S.mine,a:cur.a,n:me()};if(!demo)store.set('xmas-draft-'+cur.id,'');pg=Math.floor((S.letters.length-1)/PAGE_SIZE);layout();show('tree');fly(d.id);toast(`${S.tree.name}님의 트리에 편지를 달았어요`,{placement:'top',duration:2000})}
 catch(e){if(e.hasWritten){S.mine={a:true};try{update(await getTree(S.tree.slug))}catch{}show('tree')}toast(e.message||'편지를 다시 달아 주세요')}
 finally{busy=false;$('ta').disabled=false;$('ok').textContent='장식하기';$('ok').disabled=!cur.a.trim()}
};
function fly(id){const el=[...$('orns').children].find(e=>e.dataset.id===id);if(!el)return;
  const s=SHAPES[S.letters.find(o=>o.id===id).t],[x,y,w,h]=s.c,ox=s.ox/100,W=el.offsetWidth,H=el.offsetHeight;
  const scaledGap=(parseFloat(app.style.getPropertyValue('--header-shift'))||0)/2;
  const dx=201+(x+w*ox-201)/groveScale-(el.offsetLeft+W*ox),dy=874+(y-scaledGap+h*.04-874-6)/groveScale-(el.offsetTop+H*.04);el.style.zIndex=4;el.classList.add('flying');
  const a=play(el,[{translate:`${dx}px ${dy}px`,scale:w/(W*groveScale)},{offset:.6,easing:'ease-out'},{rotate:'18deg',offset:.72},{rotate:'-13deg',offset:.84},{rotate:'6deg',offset:.94},{}],{duration:1900,easing:'cubic-bezier(.5,0,.3,1)'});
  fin(a).then(()=>{el.style.zIndex='';el.classList.remove('flying')})}


/* Tree decorations use the reference silhouette, shape size and sway. */
function render(){const pages=Math.max(1,Math.ceil(S.letters.length/PAGE_SIZE));pg=Math.min(pg,pages-1);const L=positioned(visible()),box=$('orns'),old=new Map([...box.children].map(e=>[e.dataset.id,e]));
 for(const o of L){const s=SHAPES[o.t];let e=old.get(o.id);old.delete(o.id);if(!e){e=document.createElement('button');e.className='orn';e.dataset.id=o.id;e.style.setProperty('--ox',s.ox+'%');e.style.setProperty('--d',-Math.random()*4+'s');const i=new Image();i.src=`/a/${o.t}.webp`;i.alt='';e.append(i);box.append(e)}e.setAttribute('aria-label',`${o.n}의 편지 열기`);Object.assign(e.style,{width:o.w+'px',height:o.h+'px',left:o.x-o.w/2+'px',top:o.y-o.h/2+'px'});e.onclick=()=>{cur=o;mode='read';fill();show('letter');play($('card'),[{scale:.3,opacity:0},{scale:1.03,opacity:1,offset:.7},{scale:1}],{duration:420,easing:'ease-out'})}}
 old.forEach(e=>e.remove());$('pages').hidden=pages<2;$('page-label').textContent=`${pg+1} / ${pages}`;$('prev').disabled=pg===0;$('next').disabled=pg>=pages-1;$('prev').onclick=()=>{pg--;render()};$('next').onclick=()=>{pg++;render()};
 $('whose2').textContent=S.tree?`${S.tree.name}님의 트리`:'';$('none').hidden=S.letters.length>0;$('none').textContent=S.owner?'링크를 공유하면 친구들의 편지가 여기에 달려요':'';$('tree').classList.toggle('down',S.owner);
 $('logout').hidden=!S.owner;$('logout').onclick=logout;
 $('tb').textContent=demo?(doneMine()?'다시 테스트하기':'캡슐 뽑기 테스트'):S.owner?'공유 하기':'내 트리 보기 / 만들기';$('tb').classList.toggle('sub',!S.owner&&!demo);$('tb').onclick=demo?(doneMine()?resetDemo:()=>show('home')):S.owner?share:S.me?()=>go(S.me.slug):()=>{show('home');auth()};}
function resetDemo(){if(!demo)return;S.letters=demoLetters();S.mine=null;cur=null;pg=0;busy=false;mode='write';clearTimeout(tt);$('toast').classList.remove('on');show('home')}

function logout(){
 if(!S.owner)return;
 // Browser-local ownership ends immediately. Leave the server tree, letters and visitor cookie intact.
 try{localStorage.removeItem('christmas-own-tree')}catch{store.set('christmas-own-tree','')}
 S.me=null;S.owner=false;S.tree=null;S.letters=[];S.mine=null;S.missing=false;S.error='';
 cur=null;pg=0;busy=false;mode='write';
 $('logout').hidden=true;$('name').value='';$('tname').value='';
 clearTimeout(tt);$('toast').classList.remove('on');
 try{history.replaceState(history.state,'','/')}catch{}
 show('home');
}
async function share(){const url=location.origin+'/?tree='+S.tree.slug,text=`${S.tree.name}님의 트리에 올해의 추억을 달아 주세요`;if(navigator.share&&matchMedia('(pointer:coarse)').matches){try{await navigator.share({title:`${S.tree.name}님의 트리`,text,url});return}catch(e){if(e.name==='AbortError')return}}try{await navigator.clipboard.writeText(url);toast('링크를 복사했어요. 친구들에게 보내 주세요')}catch{window.prompt('트리 링크를 복사해 공유하세요.',url)}}
async function refresh(){if(demo||!S.tree||screen!=='tree'||document.hidden||busy||signal.aborted)return;const slug=S.tree.slug;try{const d=await getTree(slug);if(signal.aborted||S.tree?.slug!==slug)return;update(d);if(screen==='tree')render()}catch{}}
/* Mobile webviews may preserve an old open page even though the deployment serves new hashed assets.
   Recheck the revision when returning to a safe screen; never interrupt typing or a capsule draw. */
let lastVersionCheck=0,checkingVersion=false;
async function checkLatestLayout(){
 if(document.hidden||busy||typing()||!['home','tree'].includes(screen)||checkingVersion||Date.now()-lastVersionCheck<15000||signal.aborted)return;
 const revision=app.dataset.layoutRevision;if(!revision)return;
 lastVersionCheck=Date.now();checkingVersion=true;
 try{const url=new URL(location.href);url.searchParams.set('v',revision);const response=await fetch(url,{cache:'no-store',signal});if(!response.ok)return;
  const doc=new DOMParser().parseFromString(await response.text(),'text/html'),latest=doc.getElementById('app')?.dataset.layoutRevision;
  if(latest&&latest!==revision&&!busy&&!typing()&&['home','tree'].includes(screen)&&!document.hidden&&!signal.aborted){url.searchParams.set('v',latest);location.replace(url.toString())}
 }catch{}finally{checkingVersion=false}
}
listen(window,'pageshow',checkLatestLayout);listen(document,'visibilitychange',checkLatestLayout);
const refreshTimer=setInterval(refresh,20000);listen(document,'visibilitychange',refresh);signal.addEventListener('abort',()=>{clearInterval(refreshTimer);clearTimeout(tt);document.querySelectorAll('#app *').forEach(e=>cancelAnimations(e))},{once:true});
show(demo||S.owner?'tree':'home');if(!demo&&route.has('create')&&!S.owner)auth();if(S.error)toast(S.error);
}
