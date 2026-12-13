// Moonlit Fishing — a self-contained fishing game for make.fun
// Run: node main.ts (writes the playable game to $MAKEFUN_OUTPUT_DIR/game/index.html)
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>月夜垂钓 Moonlit Fishing</title>
<style>
body{margin:0;background:#07182b;color:#eaf6ff;font-family:system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;min-height:100vh}
h1{font-size:22px;margin:14px 0 4px;letter-spacing:2px}
p{margin:2px 0 10px;color:#9fc7e8;font-size:14px;text-align:center;padding:0 12px}
canvas{background:#0a2a47;border:2px solid #2b6ea6;border-radius:12px;max-width:96vw;height:auto;touch-action:none;cursor:pointer}
button{margin:12px;padding:10px 28px;font-size:16px;border:0;border-radius:999px;background:#ffb703;color:#3a2400;font-weight:700;cursor:pointer}
</style></head><body>
<h1>🌙 月夜垂钓</h1>
<p>按住 空格/鼠标 蓄力抛竿 · 浮标冒出「!」时立刻按下提竿 · 收线时按住/松开，把张力保持在绿色区<br>90 秒内钓得越多越稀有分越高；连钓有加成，脱钩清零。</p>
<canvas id="c" width="960" height="540"></canvas>
<button id="restart">重新开始</button>
<script>
'use strict';
var cv=document.getElementById('c'),ctx=cv.getContext('2d');
var W=960,H=540,WATER=300;
var SPECIES=[{name:'小鲫鱼',pts:10,w:34,color:'#b8d8ea',size:16,rare:0},{name:'鲤鱼',pts:25,w:26,color:'#f4a261',size:22,rare:0},{name:'鲈鱼',pts:45,w:18,color:'#90be6d',size:24,rare:1},{name:'锦鲤',pts:90,w:11,color:'#ef476f',size:26,rare:2},{name:'月光鳗',pts:160,w:7,color:'#cdb4ff',size:30,rare:3},{name:'金龙鱼',pts:300,w:4,color:'#ffd60a',size:34,rare:4}];
var state,score,caught,combo,best,timeLeft,msg,msgT,charge,charging,bobber,fish,biteAt,biteWindow,tension,progress,hooked,ripples,stars,last,shake,down=false;
function rnd(a,b){return a+Math.random()*(b-a);}
function pickSpecies(){var t=0,i;for(i=0;i<SPECIES.length;i++)t+=SPECIES[i].w;var r=Math.random()*t;for(i=0;i<SPECIES.length;i++){r-=SPECIES[i].w;if(r<=0)return SPECIES[i];}return SPECIES[0];}
function newFish(){fish=[];for(var i=0;i<9;i++)fish.push({x:rnd(300,930),y:rnd(WATER+45,H-35),v:rnd(18,55)*(Math.random()<.5?-1:1),s:rnd(10,22),ph:rnd(0,6.28),c:['#7fb3d5','#a9cce3','#f0b27a','#95d5b2'][i%4]});}
function reset(){state='idle';score=0;caught=0;combo=0;best=0;timeLeft=90;msg='按住蓄力，松开抛竿！';msgT=0;charge=0;charging=false;bobber=null;hooked=null;tension=0;progress=0;ripples=[];shake=0;newFish();stars=[];for(var i=0;i<90;i++)stars.push({x:Math.random()*W,y:Math.random()*230,r:rnd(.6,2),ph:rnd(0,6.28)});}
function say(m){msg=m;msgT=2.6;}
function press(){if(state==='over'){reset();return;}if(state==='idle'){charging=true;charge=0;}else if(state==='waiting'){if(performance.now()>=biteAt&&performance.now()<=biteAt+biteWindow){state='reeling';hooked=pickSpecies();tension=45;progress=8;shake=6;say('上钩了！是'+hooked.name+'，稳住张力收线！');}else{state='idle';bobber=null;combo=0;say('提竿太早，鱼吓跑了…');}}else if(state==='reeling'){charging=true;}}
function release(){if(state==='idle'&&charging){charging=false;var power=charge;charge=0;state='flying';bobber={x:205,y:205,vx:180+power*4.6,vy:-190-power*1.7};}else if(state==='reeling'){charging=false;}}
function onDown(e){e.preventDefault();if(!down){down=true;press();}}
function onUp(e){down=false;release();}
cv.addEventListener('pointerdown',onDown);window.addEventListener('pointerup',onUp);
window.addEventListener('keydown',function(e){if(e.code==='Space'){e.preventDefault();if(!down){down=true;press();}}if(e.code==='KeyR')reset();});
window.addEventListener('keyup',function(e){if(e.code==='Space'){down=false;release();}});
document.getElementById('restart').addEventListener('click',reset);
function update(dt,now){if(state!=='over'){timeLeft-=dt;if(timeLeft<=0){timeLeft=0;state='over';charging=false;say('时间到！');}}
if(msgT>0)msgT-=dt;
fish.forEach(function(f){f.x+=f.v*dt;f.ph+=dt*4;if(f.x<285)f.v=Math.abs(f.v);if(f.x>945)f.v=-Math.abs(f.v);});
ripples=ripples.filter(function(r){r.r+=dt*36;r.a-=dt*.7;return r.a>0;});
if(shake>0)shake=Math.max(0,shake-dt*14);
if(state==='idle'&&charging)charge=Math.min(100,charge+dt*85);
if(state==='flying'&&bobber){bobber.vy+=620*dt;bobber.x+=bobber.vx*dt;bobber.y+=bobber.vy*dt;if(bobber.y>=WATER+16){bobber.y=WATER+16;state='waiting';biteAt=now+rnd(900,3400);biteWindow=Math.max(520,950-caught*25);ripples.push({x:bobber.x,y:bobber.y,r:4,a:.9});say('浮标落水，静候鱼儿咬钩…');}}
if(state==='waiting'&&bobber){bobber.y=WATER+16+Math.sin(now/280)*3;if(now>biteAt+biteWindow){state='idle';bobber=null;combo=0;say('鱼儿脱钩了，再抛一竿！');}}
if(state==='reeling'&&hooked){var pull=hooked.rare*4+Math.sin(now/190)*16;tension+=(charging?34+pull:-30+pull)*dt;tension=Math.max(0,Math.min(100,tension));
if(tension>=32&&tension<=78)progress+=dt*(15-hooked.rare*1.6);else if(tension>92||tension<6)progress-=dt*9;
if(bobber){bobber.x+=(215-bobber.x)*dt*(.25+progress/220);bobber.y=WATER+16+Math.sin(now/90)*5;}
if(Math.random()<dt*7&&bobber)ripples.push({x:bobber.x,y:bobber.y,r:3,a:.8});
if(progress>=100){combo++;best=Math.max(best,combo);var gain=hooked.pts+(combo-1)*10;score+=gain;caught++;say('钓到了 '+hooked.name+'！ +'+gain+' 分'+(combo>1?'（'+combo+' 连击）':''));state='idle';bobber=null;hooked=null;charging=false;down=false;}
else if(progress<=-12){combo=0;say(hooked.name+' 挣脱了…');state='idle';bobber=null;hooked=null;charging=false;down=false;}}}
function drawFish(x,y,s,color,dir,ph){ctx.save();ctx.translate(x,y);ctx.scale(dir,1);ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(0,0,s,s*.42,0,0,6.29);ctx.fill();var wag=Math.sin(ph)*s*.28;ctx.beginPath();ctx.moveTo(-s*.85,0);ctx.lineTo(-s*1.45,-s*.5+wag);ctx.lineTo(-s*1.45,s*.5+wag);ctx.closePath();ctx.fill();ctx.fillStyle='#06263f';ctx.beginPath();ctx.arc(s*.55,-s*.12,Math.max(1.6,s*.09),0,6.29);ctx.fill();ctx.restore();}
function draw(now){ctx.save();if(shake)ctx.translate(rnd(-shake,shake),rnd(-shake,shake));
var sky=ctx.createLinearGradient(0,0,0,WATER);sky.addColorStop(0,'#061a33');sky.addColorStop(1,'#164e7e');ctx.fillStyle=sky;ctx.fillRect(-10,-10,W+20,WATER+10);
stars.forEach(function(s){ctx.globalAlpha=.45+.55*Math.abs(Math.sin(now/700+s.ph));ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,6.29);ctx.fill();});ctx.globalAlpha=1;
ctx.fillStyle='#f7e8a0';ctx.beginPath();ctx.arc(845,72,38,0,6.29);ctx.fill();ctx.fillStyle='#0a2a47';ctx.beginPath();ctx.arc(862,60,33,0,6.29);ctx.fill();
ctx.fillStyle='#0d3b5e';ctx.beginPath();ctx.moveTo(0,WATER);ctx.lineTo(180,205);ctx.lineTo(360,WATER);ctx.closePath();ctx.fill();
ctx.fillStyle='#0a304e';ctx.beginPath();ctx.moveTo(560,WATER);ctx.lineTo(760,225);ctx.lineTo(960,WATER);ctx.closePath();ctx.fill();
var sea=ctx.createLinearGradient(0,WATER,0,H);sea.addColorStop(0,'#11608f');sea.addColorStop(1,'#04263f');ctx.fillStyle=sea;ctx.fillRect(-10,WATER,W+20,H-WATER+10);
ctx.strokeStyle='rgba(190,230,255,.35)';ctx.lineWidth=2;for(var i=0;i<7;i++){ctx.beginPath();for(var x=250;x<=W;x+=16){var y=WATER+12+i*32+Math.sin(x/55+now/480+i)*3;if(x===250)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
ctx.fillStyle='rgba(247,232,160,.20)';ctx.fillRect(812,WATER,62,H-WATER);
fish.forEach(function(f){drawFish(f.x,f.y+Math.sin(f.ph)*3,f.s,f.c,f.v>0?1:-1,f.ph);});
ripples.forEach(function(r){ctx.strokeStyle='rgba(220,245,255,'+r.a+')';ctx.beginPath();ctx.ellipse(r.x,r.y,r.r*1.7,r.r*.45,0,0,6.29);ctx.stroke();});
ctx.fillStyle='#5b3a22';ctx.fillRect(0,332,250,18);ctx.fillRect(28,350,16,105);ctx.fillRect(195,350,16,105);
ctx.strokeStyle='#7a4e2c';ctx.lineWidth=3;for(var d=8;d<245;d+=34){ctx.beginPath();ctx.moveTo(d,332);ctx.lineTo(d,350);ctx.stroke();}
ctx.fillStyle='#ffd166';ctx.beginPath();ctx.arc(118,248,17,0,6.29);ctx.fill();
ctx.fillStyle='#e63946';ctx.beginPath();ctx.arc(118,240,18,3.14,6.29);ctx.fill();ctx.fillRect(96,238,48,6);
ctx.strokeStyle='#2a9d8f';ctx.lineWidth=15;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(118,266);ctx.lineTo(124,318);ctx.stroke();
ctx.strokeStyle='#264653';ctx.lineWidth=11;ctx.beginPath();ctx.moveTo(124,316);ctx.lineTo(104,340);ctx.moveTo(124,316);ctx.lineTo(150,340);ctx.stroke();
ctx.strokeStyle='#f4a261';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(120,278);ctx.lineTo(168,262);ctx.stroke();
var bend=state==='reeling'?26:(state==='idle'&&charging?charge*.22:0);
ctx.strokeStyle='#8d5524';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(150,272);ctx.quadraticCurveTo(215,205-bend*.3,268,150+bend);ctx.stroke();
var tipX=268,tipY=150+bend;
if(bobber){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(tipX,tipY);ctx.quadraticCurveTo((tipX+bobber.x)/2,Math.min(tipY,bobber.y)+38,bobber.x,bobber.y);ctx.stroke();
ctx.fillStyle='#e63946';ctx.beginPath();ctx.arc(bobber.x,bobber.y,7,0,6.29);ctx.fill();ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(bobber.x,bobber.y-3,4,0,6.29);ctx.fill();
if(state==='waiting'&&performance.now()>=biteAt){ctx.fillStyle='#ffd60a';ctx.font='bold 44px system-ui';ctx.textAlign='center';ctx.fillText('!',bobber.x,bobber.y-26);}
if(state==='reeling'&&hooked)drawFish(bobber.x-24,bobber.y+22,hooked.size,hooked.color,-1,now/60);}
ctx.fillStyle='rgba(3,22,38,.72)';ctx.fillRect(14,12,430,46);ctx.fillStyle='#fff';ctx.font='bold 21px system-ui';ctx.textAlign='left';
ctx.fillText('得分 '+score+'   钓获 '+caught+'   连击 '+combo,28,42);
ctx.textAlign='right';ctx.fillStyle=timeLeft<11?'#ff6b6b':'#fff';ctx.fillText('⏱ '+Math.ceil(timeLeft)+'s',W-24,42);
if(state==='idle'&&charging){ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillRect(330,H-42,300,20);ctx.fillStyle=charge>82?'#ef476f':'#ffd60a';ctx.fillRect(333,H-39,294*charge/100,14);ctx.fillStyle='#fff';ctx.font='14px system-ui';ctx.textAlign='center';ctx.fillText('抛竿力度',480,H-48);}
if(state==='reeling'){ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(280,H-58,400,24);ctx.fillStyle='#2a9d8f';ctx.fillRect(280+400*.32,H-58,400*.46,24);ctx.fillStyle='#fff';ctx.fillRect(280+400*tension/100-3,H-62,6,32);ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillText('张力（保持在绿色区） 收线 '+Math.max(0,Math.round(progress))+'%',480,H-66);}
if(msg&&(msgT>0||state==='idle'||state==='over')){ctx.font='bold 26px system-ui';ctx.textAlign='center';ctx.fillStyle='rgba(3,22,38,.65)';var mw=ctx.measureText(msg).width+36;ctx.fillRect((W-mw)/2,64,mw,42);ctx.fillStyle='#ffe8a3';ctx.fillText(msg,W/2,94);}
if(state==='over'){ctx.fillStyle='rgba(2,16,30,.78)';ctx.fillRect(0,0,W,H);ctx.fillStyle='#ffd60a';ctx.font='bold 52px system-ui';ctx.textAlign='center';ctx.fillText('🎣 收竿啦！',W/2,205);ctx.fillStyle='#fff';ctx.font='28px system-ui';ctx.fillText('总分 '+score+' · 钓获 '+caught+' 条 · 最高连击 '+best,W/2,262);ctx.font='20px system-ui';ctx.fillStyle='#9fc7e8';ctx.fillText('按空格/点击画面/点重新开始再来一局',W/2,312);}
ctx.restore();}
function frame(now){var dt=Math.min(.05,(now-last)/1000||0);last=now;update(dt,now);draw(now);requestAnimationFrame(frame);}
reset();last=performance.now();requestAnimationFrame(frame);
</script></body></html>`;
const outDir = process.env.MAKEFUN_OUTPUT_DIR || join(process.cwd(), 'output');
const gameDir = join(outDir, 'game');
mkdirSync(gameDir, { recursive: true });
writeFileSync(join(gameDir, 'index.html'), html);
writeFileSync(join(outDir, 'index.html'), html);
writeFileSync(join(outDir, 'dossier.json'), JSON.stringify({ title: 'Moonlit Fishing 月夜垂钓', description: 'A 90-second moonlit fishing game: charge and cast, react to the bite, then reel while keeping line tension in the green zone. Six species from crucian carp to golden arowana, combo bonuses, canvas art, mouse/touch/space controls.', entry: 'game/index.html', controls: ['Hold Space/mouse/touch to charge, release to cast','Press the instant ! appears to hook','Hold/release while reeling to keep tension in the green zone','R restarts'] }, null, 2));
console.log('Moonlit Fishing built to ' + join(gameDir, 'index.html'));
