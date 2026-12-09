'use strict';
// Blockbound: seven small, Minecraft-inspired worlds. All art is drawn with Canvas.
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = 1000, H = 500, T = 25, COLS = W/T, ROWS = H/T;
const realms = [
  {name:'The Overworld', sky:'#89c7f3', far:'#80b689', top:'#78a548', soil:'#876044', stone:'#747c79', foe:'#4b9b50', target:3},
  {name:'The Caves', sky:'#282b3e', far:'#45465a', top:'#77808a', soil:'#555663', stone:'#8b8e9c', foe:'#8c77aa', target:4},
  {name:'The Desert', sky:'#f2c988', far:'#d9a65c', top:'#e2c478', soil:'#c69b58', stone:'#aa8056', foe:'#aeb147', target:4},
  {name:'The Mountains', sky:'#a2c9e5', far:'#8398ad', top:'#e3e9e6', soil:'#7f8c9a', stone:'#606c7d', foe:'#8797bc', target:5},
  {name:'The Jungle', sky:'#89c7b4', far:'#488b61', top:'#45944e', soil:'#74553d', stone:'#687a60', foe:'#9bb741', target:5},
  {name:'The Inferno', sky:'#49232b', far:'#793c31', top:'#a4503b', soil:'#633337', stone:'#985c50', foe:'#e96f3f', target:6},
  {name:'The Void', sky:'#1e1937', far:'#514063', top:'#8874ab', soil:'#55476e', stone:'#a18eb6', foe:'#b37eea', target:7}
];
const keys = new Set(), inv = {wood:0,stone:0,dirt:0,iron:0,food:2};
const items = ['Sword','Pickaxe','Wood','Stone','Dirt','Iron','Food'];
let selected=1, level=0, health=100, mined=0, sword=1, world=[], enemies=[], player, message='', messageUntil=0, state='play', clock=0, pointer=null, buildMode=false;
const slots=[...document.querySelectorAll('#inventory .slot')];
const stages=[...document.querySelectorAll('#progression span')];
const msg=document.createElement('div'); msg.id='game-message'; msg.setAttribute('aria-live','polite'); document.getElementById('hud').after(msg);
const instructions=document.getElementById('controls');
instructions.innerHTML='<p>A / D or arrows: move · Space: jump · 1–7: select item</p><p>Left click: mine with pickaxe / attack with sword · Right click: build with selected block</p><p>C: craft a stronger sword (2 wood + 2 stone) · E: inventory · F: eat food · Creepers chase nearby players. Mine enough blocks, then enter the portal above ground.</p>';
const review=document.createElement('a'); review.href='game-review.html'; review.textContent='Read game analysis'; review.className='review-link'; review.id='review-link'; document.getElementById('restart').after(review);
const touch=document.createElement('div'); touch.id='touch-controls'; instructions.after(touch);
function holdButton(label,key){const b=document.createElement('button');b.textContent=label;touch.append(b);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(key);});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>keys.delete(key));}
holdButton('◀ Left','a');holdButton('Jump',' ');holdButton('Right ▶','d');
function actionButton(label,fn){const b=document.createElement('button');b.textContent=label;touch.append(b);b.addEventListener('click',fn);return b;}
actionButton('Craft',craft);actionButton('Eat',eat);const modeButton=actionButton('Build mode: off',()=>{buildMode=!buildMode;modeButton.textContent='Build mode: '+(buildMode?'on':'off');});
function say(s,seconds=2.6){message=s;messageUntil=clock+seconds;}
function updateHUD(){document.getElementById('health-value').textContent=Math.max(0,Math.ceil(health));document.getElementById('level-value').textContent=level+1;document.getElementById('realm').textContent=realms[level].name;slots.forEach((s,i)=>{s.textContent=(i+1)+'. '+items[i]+(i===0?' Lv.'+sword:i>1?' ×'+inv[items[i].toLowerCase()]:'');s.classList.toggle('selected',i===selected);});stages.forEach((s,i)=>{s.classList.toggle('current',i===level);s.classList.toggle('complete',i<level||state==='won');});msg.textContent=(state==='won'?'All seven realms cleared!':state==='dead'?'You fell! Press Restart Game to try again.':`Mine ${mined}/${realms[level].target} blocks · ${mined>=realms[level].target?'Portal unlocked!':'Portal locked'}${clock<messageUntil?' · '+message:''}`);}
function select(i){selected=i;updateHUD();}slots.forEach((s,i)=>{s.tabIndex=0;s.addEventListener('click',()=>select(i));s.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();select(i);}});});
function makeLevel(){
  world=Array.from({length:ROWS},()=>Array(COLS).fill(''));
  for(let y=16;y<ROWS;y++)for(let x=0;x<COLS;x++)world[y][x]=y>=18||x>=36?'bedrock':y===16?'grass':((x+level)%11===0?'iron':x%3===0?'stone':'dirt');
  // Small ore deposits and trees above ground provide easy-to-reach resources.
  for(const x of [7,17,27,33]){world[15][x]='stone';world[14][x]='stone';if((x+level)%2===0)world[13][x]='iron';}
  for(const x of [4,12,23,31]){for(let y=12;y<=15;y++)world[y][x]='wood';for(let y=10;y<=11;y++)for(let dx=-1;dx<=1;dx++)world[y][x+dx]='leaf';}
  for(const x of [9,20,29]){for(let dx=0;dx<3;dx++)world[10-(x%2)][x+dx]='stone';}
  // Floor remains continuous so every realm is traversable. More enemies appear later.
  enemies=Array.from({length:Math.min(2+Math.floor(level/2),5)},(_,i)=>({x:300+i*145,y:370,w:28,h:30,dir:i%2?1:-1,home:300+i*145,hp:1+Math.floor(level/3),vy:0,onGround:false,chasing:false}));
  for(const e of enemies){const start=e.x;for(let offset=0;offset<=100;offset++){e.x=Math.min(895,start+offset);if(!collide(e).length)break;}e.home=e.x;}
  player={x:45,y:340,w:22,h:35,vx:0,vy:0,onGround:false,face:1,hurt:0};mined=0;state='play';keys.clear();say('Find resources and reach the portal!');updateHUD();
}
function reset(){level=0;health=100;sword=1;selected=1;for(const k in inv)inv[k]=k==='food'?2:0;makeLevel();}
function craft(){if(state!=='play')return;if(inv.wood>=2&&inv.stone>=2){inv.wood-=2;inv.stone-=2;sword++;say('Sword upgraded!');}else say('Need 2 wood and 2 stone.');updateHUD();}
function eat(){if(state!=='play')return;if(inv.food>0&&health<100){inv.food--;health=Math.min(100,health+35);say('Health restored.');}else say(inv.food?'Health is full.':'No food left.');updateHUD();}
function press(k){if(state!=='play')return;const fresh=!keys.has(k);keys.add(k);if(!fresh)return;if(k>='1'&&k<='7')select(Number(k)-1);if(k==='c')craft();if(k==='f')eat();if(k==='e')say(`Wood ${inv.wood} | Stone ${inv.stone} | Dirt ${inv.dirt} | Iron ${inv.iron} | Food ${inv.food}`,5);}
window.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();if(['a','d','arrowleft','arrowright','arrowup','w',' ','1','2','3','4','5','6','7','c','f','e'].includes(k)){e.preventDefault();press(k);}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>keys.clear());
function solid(x,y){return x<0||x>=COLS||y>=ROWS||(y>=0&&world[y][x]&&world[y][x]!=='leaf');}
function overlaps(x,y,w,h,b){return x<b.x+b.w&&x+w>b.x&&y<b.y+b.h&&y+h>b.y;}
function collide(p){const hits=[];for(let y=Math.floor(p.y/T);y<=Math.floor((p.y+p.h-0.01)/T);y++)for(let x=Math.floor(p.x/T);x<=Math.floor((p.x+p.w-0.01)/T);x++)if(solid(x,y))hits.push({x:x*T,y:y*T});return hits;}
function move(p,dx,dy){p.x+=dx;for(const b of collide(p)){if(dx>0)p.x=b.x-p.w;else if(dx<0)p.x=b.x+T;}p.y+=dy;p.onGround=false;for(const b of collide(p)){if(dy>0){p.y=b.y-p.h;p.onGround=true;}else if(dy<0)p.y=b.y+T;p.vy=0;}}
function damage(n){if(player.hurt>0)return;health-=n;player.hurt=1.0;player.vy=-5;if(health<=0){health=0;state='dead';keys.clear();}updateHUD();}
function updateCreeper(e,p){
  const dx=p.x+p.w/2-e.x-e.w/2,dy=p.y+p.h/2-e.y-e.h/2;
  e.chasing=Math.hypot(dx,dy)<=(e.chasing?245:175);
  if(e.chasing){if(Math.abs(dx)>3)e.dir=Math.sign(dx);}
  else if(e.x>=e.home+38)e.dir=-1;else if(e.x<=e.home-38)e.dir=1;
  const speed=e.chasing?2.15+level*.17:.8+level*.12;
  const vx=e.chasing&&Math.abs(dx)<=3?0:e.dir*speed;
  const wasGrounded=e.onGround,oldX=e.x;
  e.vy=Math.min(15,e.vy+.65);move(e,vx,e.vy);
  if(vx&&Math.abs(e.x-oldX)<Math.abs(vx)*.5&&wasGrounded&&e.onGround){if(e.chasing)e.vy=-10;else e.dir*=-1;}
  if(overlaps(p.x,p.y,p.w,p.h,e))damage(9+level*2);
}
function step(dt){clock+=dt;if(state!=='play'){updateHUD();return;}const p=player;const left=keys.has('a')||keys.has('arrowleft'),right=keys.has('d')||keys.has('arrowright');p.vx=(Number(right)-Number(left))*4.2;if(p.vx)p.face=Math.sign(p.vx);if(p.onGround&&(keys.has(' ')||keys.has('w')||keys.has('arrowup')))p.vy=-12.5;p.vy=Math.min(15,p.vy+.65);p.hurt=Math.max(0,p.hurt-dt);move(p,p.vx,p.vy);p.x=Math.max(0,Math.min(W-p.w,p.x));if(p.y>H||p.y>H-p.h-1)damage(100);for(const e of enemies)updateCreeper(e,p);if(state==='play'&&overlaps(p.x,p.y,p.w,p.h,{x:925,y:325,w:52,h:75})&&p.y+p.h<=401&&mined>=realms[level].target){if(level===6){state='won';keys.clear();}else{level++;health=Math.min(100,health+25);inv.food++;makeLevel();}}updateHUD();}
function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
function interact(pos,build){if(state!=='play')return;const p=player;if(Math.hypot(pos.x-p.x-p.w/2,pos.y-p.y-p.h/2)>145){say('Move closer.');return;}const x=Math.floor(pos.x/T),y=Math.floor(pos.y/T);if(x<0||x>=COLS||y<0||y>=ROWS)return;if(build){const type=items[selected].toLowerCase();if(!['wood','stone','dirt','iron'].includes(type)){say('Select a building block (3–6).');return;}if(inv[type]<=0){say('Mine more '+type+'.');return;}if(world[y][x]||overlaps(x*T,y*T,T,T,p)||x>=36&&y>=12||enemies.some(e=>overlaps(x*T,y*T,T,T,e)))return;world[y][x]=type;inv[type]--;say('Placed '+type+'.');}else if(selected===0){const e=enemies.find(e=>pos.x>=e.x-8&&pos.x<=e.x+e.w+8&&pos.y>=e.y-8&&pos.y<=e.y+e.h+8);if(e){e.hp-=sword;if(e.hp<=0){enemies=enemies.filter(f=>f!==e);inv.food++;say('Enemy defeated! +1 food');}else say('Hit!');}else say('Click a nearby enemy with your sword.');}else if(selected===1){const type=world[y][x];if(!type)return;if(type==='bedrock'){say(x>=36?'The portal foundation cannot be mined.':'Bedrock cannot be mined.');return;}world[y][x]='';const resource=type==='grass'?'dirt':type==='leaf'?'wood':type;inv[resource]++;mined++;say('Collected '+resource+'.');}else if(selected===6){eat();}else{say('Select pickaxe (2) to mine.');}updateHUD();}
canvas.addEventListener('pointermove',e=>{pointer=point(e);});canvas.addEventListener('pointerleave',()=>pointer=null);canvas.addEventListener('pointerdown',e=>{e.preventDefault();if(e.button===0||e.button===2)interact(point(e),e.button===2||buildMode);});canvas.addEventListener('contextmenu',e=>e.preventDefault());document.getElementById('restart').addEventListener('click',reset);
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function tile(x,y,type,r){const px=x*T,py=y*T;const colors={grass:r.top,dirt:r.soil,stone:r.stone,wood:'#956237',leaf:level===2?'#7a9748':'#438452',iron:r.stone,bedrock:'#44474c'};rect(px,py,T,T,colors[type]);if(type==='bedrock'){rect(px+2,py+3,10,5,'#666970');rect(px+14,py+11,8,7,'#282b31');rect(px+5,py+19,11,3,'#575b62');}if(type==='grass'){rect(px,py+8,T,17,r.soil);rect(px,py,T,5,r.top);}if(type==='wood'){rect(px+5,py,3,T,'#69472d');rect(px+17,py,3,T,'#b88048');}else{ctx.globalAlpha=.15;rect(px+3,py+4,8,4,'#fff');rect(px+13,py+15,8,5,'#111');ctx.globalAlpha=1;}if(type==='iron'){rect(px+4,py+5,6,5,'#d9a47d');rect(px+15,py+13,6,7,'#d9a47d');}ctx.strokeStyle='rgba(0,0,0,.18)';ctx.strokeRect(px+.5,py+.5,T-1,T-1);}
function draw(){const r=realms[level];rect(0,0,W,H,r.sky);for(let i=0;i<7;i++){const x=i*165-55;rect(x,285-((i*47+level*12)%110),125,220,r.far);rect(x+25,250-((i*47+level*12)%110),75,100,r.far);}if(level===0||level===2||level===3||level===4){rect(810,45,65,65,'#fff0b0');for(let i=0;i<4;i++){rect(35+i*240,70+(i%2)*45,90,16,'#e3ecdf');rect(55+i*240,58+(i%2)*45,45,15,'#e3ecdf');}}else for(let i=0;i<30;i++)rect((i*113+23)%W,(i*59+11)%255,3,3,'#b9a1bc');
for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(world[y][x])tile(x,y,world[y][x],r);
const unlocked=mined>=r.target;rect(925,325,52,75,'#333247');rect(931,331,40,69,unlocked?'#9e70ff':'#555664');for(let i=0;i<5;i++)rect(936+(i%3)*10,335+((i*17+Math.floor(clock*30))%60),5,10,unlocked?'#e1c0ff':'#6a6a73');ctx.font='bold 12px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';ctx.fillText(unlocked?'ENTER':'LOCKED',951,315);
for(const e of enemies){rect(e.x,e.y,e.w,e.h,r.foe);rect(e.x+5,e.y+7,5,5,'#181c22');rect(e.x+18,e.y+7,5,5,'#181c22');rect(e.x+9,e.y+19,10,4,'#182022');if(e.chasing){ctx.fillStyle='#ffce73';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillText('!',e.x+e.w/2,e.y-5);}}
const p=player;if(p.hurt===0||Math.floor(clock*14)%2===0){rect(p.x+4,p.y,14,13,'#bd8b63');rect(p.x+3,p.y,16,4,'#573c2c');rect(p.x+3,p.y+13,16,13,'#48a7ba');rect(p.x+2,p.y+26,8,9,'#33486e');rect(p.x+12,p.y+26,8,9,'#33486e');rect(p.x+(p.face===1?13:6),p.y+6,3,3,'#222');rect(p.x+(p.face===1?19:-4),p.y+15,6,11,'#bd8b63');}
if(pointer){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.strokeRect(Math.floor(pointer.x/T)*T+1,Math.floor(pointer.y/T)*T+1,T-2,T-2);ctx.lineWidth=1;}
if(state!=='play'){rect(0,0,W,H,'rgba(15,19,22,.78)');ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='bold 38px system-ui';ctx.fillText(state==='won'?'YOU CLEARED ALL SEVEN REALMS!':'GAME OVER',W/2,H/2-15);ctx.font='20px system-ui';ctx.fillText('Use Restart Game to play again.',W/2,H/2+30);}}
let last=0, accumulator=0;function frame(now){if(!last)last=now;accumulator+=Math.min((now-last)/1000,.1);last=now;while(accumulator>=1/60){step(1/60);accumulator-=1/60;}draw();requestAnimationFrame(frame);}reset();requestAnimationFrame(frame);
