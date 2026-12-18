
(()=>{
const W=960,H=540,GROUND=467,SPEED=240,GRAVITY=1750;
const MEMBERS=['james','martin','juhoon','seonghyeon','keonho'];
const AREA=[{id:'city',label:'CITY'},{id:'desert',label:'DESERT'},{id:'night',label:'NIGHT'}];
const PATH='assets/characters/';let chosen=(['james','keonho','martin','seonghyeon','juhoon'].includes(localStorage.getItem('cortis_runner'))?localStorage.getItem('cortis_runner'):'james'), currentScene=null, isPlaying=false;
const ui={screen:document.getElementById('screen'),title:document.getElementById('modalTitle'),desc:document.getElementById('modalDesc'),start:document.getElementById('startBtn'),roster:document.getElementById('roster')};
let menuMode='none';
MEMBERS.forEach(m=>{let btn=document.createElement('button');btn.className='person'+(m===chosen?' selected':'');btn.innerHTML=`<img src="${PATH}${m}/${m}_idle.png" alt=""><span>${m.toUpperCase()}</span>`;btn.onclick=()=>{chosen=m;localStorage.setItem('cortis_runner',m);document.querySelectorAll('.person').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected');};ui.roster.appendChild(btn)});
function showMenu(over=false,score=0,coins=0){menuMode=over?'over':'pause';ui.roster.style.display='none';ui.screen.style.display='grid';ui.title.textContent=over?'GAME OVER':'PAUSED';ui.desc.textContent=over?`SCORE ${Number(score).toLocaleString('en-US')} · COINS ${coins} · Score belum masuk leaderboard sampai validasi server tersedia.`:'Game dijeda. Tekan P atau tombol di bawah untuk melanjutkan.';ui.start.textContent=over?'↻ RETRY':'▶ RESUME';}
ui.start.onclick=()=>{if(!currentScene)return;if(menuMode==='over'){ui.screen.style.display='none';isPlaying=true;currentScene.scene.restart({member:chosen});}else{currentScene.paused=false;ui.screen.style.display='none';menuMode='none';}};
function dims(obj){return {x:obj.x,y:obj.y,w:obj.width||0,h:obj.height||0}}
class Runner extends Phaser.Scene{
 constructor(){super('Runner')}
 init(data){this.member=data.member||chosen;}
 preload(){this.load.image('bg-game','assets/backgrounds/bg_game.webp');
 MEMBERS.forEach(m=>{['run','jump','slide'].forEach(a=>this.load.spritesheet(`${m}-${a}`,`${PATH}${m}/${m}_${a}.png`,{frameWidth:256,frameHeight:256}));['idle','hit'].forEach(a=>this.load.image(`${m}-${a}`,`${PATH}${m}/${m}_${a}.png`))});
 ['acai','coin','bonus_bill'].forEach(a=>this.load.image(a,`assets/items/${a}.png`));
 }
 create(){currentScene=this;this.stopped=false;this.paused=false;this.bgIndex=0;this.nextBgX=0;this.bg=[];this.bgCycle=0;this.distance=0;this.score=0;this.coins=0;this.energy=100;this.vy=0;this.isAir=false;this.sliding=false;this.slideTimer=0;this.hitTimer=0;this.invuln=0;this.elapsedSpawn=0;this.pickups=[];this.obstacles=[];
 this.appendBackgrounds();
 const m=this.member;[['run',6,10],['jump',3,7],['slide',3,10]].forEach(([act,count,fps])=>{let key=`${m}-${act}-anim`;if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers(`${m}-${act}`,{start:0,end:count-1}),frameRate:fps,repeat:act==='run'?-1:0})});
 this.player=this.add.sprite(172,GROUND,`${m}-idle`).setOrigin(.5,1).setDisplaySize(146,146).setDepth(8);this.playAction('run');
 const st={fontFamily:'Arial,sans-serif',fontSize:'20px',fontStyle:'bold',color:'#ffffff',stroke:'#1e263b',strokeThickness:5};
 this.hudBack=this.add.graphics().setDepth(19);this.hudBack.fillStyle(0x202124,.9).fillRoundedRect(11,9,238,35,11);this.hudBack.fillRoundedRect(261,9,133,35,11);this.hudBack.fillRoundedRect(815,9,134,35,11);
 this.scoreText=this.add.text(23,16,'SCORE 0',{...st,fontSize:'16px',strokeThickness:0}).setDepth(20);this.coinText=this.add.text(275,16,'🪙 0',{...st,fontSize:'16px',strokeThickness:0}).setDepth(20);this.areaText=this.add.text(W-24,16,'CITY',{...st,fontSize:'16px',strokeThickness:0}).setOrigin(1,0).setDepth(20);
 this.energyBack=this.add.graphics().setDepth(21);this.energyTitle=this.add.text(19,45,'ENERGY', {...st,fontSize:'13px'}).setDepth(21);
 this.keys=this.input.keyboard.addKeys({jump:'SPACE',up:'UP',down:'DOWN',p:'P',r:'R'});
 this.input.keyboard.on('keydown-SPACE',e=>e.preventDefault());
 this.input.on('pointerdown',p=>{if(p.y<510)this.jump()});
 this.spawn(1);this.updateEnergy();ui.screen.style.display='none';isPlaying=true;
 }
 playAction(act){if(this.stopped)return;const m=this.member;if(act==='idle'||act==='hit'){this.player.setTexture(`${m}-${act}`);return}let key=`${m}-${act}-anim`;if(this.player.anims.currentAnim?.key!==key)this.player.play(key,true)}
 appendBackgrounds(){// Use the single complete City → Desert → Night panorama.
 // Match the illustration's original height to 540px so the road stays aligned.
 while(this.nextBgX<W+2){let img=this.add.image(this.nextBgX,0,'bg-game').setOrigin(0,0).setDepth(0);const scale=H/img.height;img.setDisplaySize(img.width*scale,H);this.bg.push({img});this.nextBgX+=img.displayWidth;this.bgIndex++;}}
 jump(){if(this.stopped||this.paused||this.isAir||this.sliding||this.hitTimer>0)return;this.isAir=true;this.vy=-745;this.playAction('jump')}
 slide(){if(this.stopped||this.paused||this.isAir||this.hitTimer>0)return;this.sliding=true;this.slideTimer=.78;this.playAction('slide')}
 updateEnergy(){this.energyBack.clear();this.energyBack.fillStyle(0x202537,.84).fillRoundedRect(92,48,178,15,7);this.energyBack.fillStyle(this.energy>55?0x67dc8e:this.energy>25?0xffca4f:0xff6969,1).fillRoundedRect(95,51,172*Math.max(0,this.energy)/100,9,4)}
 makeCone(){let g=this.add.graphics();g.fillStyle(0x44221c).fillRoundedRect(0,57,56,13,4);g.fillStyle(0xff6b37);g.fillTriangle(9,57,28,3,47,57);g.fillStyle(0xfff3d7);g.fillTriangle(20,36,28,17,36,36);g.fillRoundedRect(10,46,36,7,1);g.generateTexture('cone',56,70);g.destroy()}
 spawn(start=0){if(!this.textures.exists('cone'))this.makeCone();const type=Math.random();const x=W+80+start*120;
 if(type<.45){const o=this.add.image(x,GROUND,'cone').setOrigin(.5,1).setDepth(5).setDisplaySize(56,70);this.obstacles.push(o)}
 else{const kind=type<.7?'coin':type<.9?'acai':'bonus_bill';const size=kind==='bonus_bill'?83:kind==='acai'?52:42;const y=GROUND-(kind==='acai'?116:kind==='coin'?105:148);const o=this.add.image(x,y,kind).setDepth(5).setDisplaySize(size,size);o.itemType=kind;this.pickups.push(o)}
 }
 hitObstacle(o){if(this.invuln>0)return;this.invuln=1.25;this.hitTimer=.48;this.energy=Math.max(0,this.energy-30);this.playAction('hit');this.cameras.main.shake(110,.006);this.updateEnergy();if(this.energy<=0)this.finish()}
 finish(){if(this.stopped)return;this.stopped=true;this.player.setTint(0xffbbbb);showMenu(true,Math.floor(this.distance/32)+this.score,this.coins)}
 update(t,delta){if(!isPlaying||this.stopped)return;
 if(Phaser.Input.Keyboard.JustDown(this.keys.r)){this.scene.restart({member:this.member});return}
 if(Phaser.Input.Keyboard.JustDown(this.keys.p)){this.paused=!this.paused;if(this.paused)showMenu(false);else{ui.screen.style.display='none';menuMode='none';}}
 if(this.paused)return;
 if(Phaser.Input.Keyboard.JustDown(this.keys.jump)||Phaser.Input.Keyboard.JustDown(this.keys.up))this.jump();
 if(Phaser.Input.Keyboard.JustDown(this.keys.down))this.slide();
 let dt=Math.min(delta/1000,.048),dx=SPEED*dt;
 this.nextBgX-=dx;this.bg.forEach(b=>b.img.x-=dx);
 this.bg=this.bg.filter(b=>{if(b.img.x+b.img.displayWidth<-2){b.img.destroy();return false}return true});this.appendBackgrounds();
 // The three zones already appear inside one panorama; measure progress inside it.
 const current=this.bg.find(b=>b.img.x<=this.player.x&&b.img.x+b.img.displayWidth>this.player.x);if(current){let fraction=(this.player.x-current.img.x)/current.img.displayWidth;this.areaText.setText(fraction<.32?'CITY':fraction<.65?'DESERT':'NIGHT');}
 if(this.isAir){this.vy+=GRAVITY*dt;this.player.y+=this.vy*dt;if(this.player.y>=GROUND){this.player.y=GROUND;this.vy=0;this.isAir=false;this.playAction('run')}}
 if(this.sliding){this.slideTimer-=dt;if(this.slideTimer<=0){this.sliding=false;this.playAction('run')}}
 if(this.hitTimer>0){this.hitTimer-=dt;if(this.hitTimer<=0){this.playAction(this.isAir?'jump':this.sliding?'slide':'run')}}
 if(this.invuln>0){this.invuln-=dt;this.player.setAlpha(Math.floor(t/90)%2?.48:1)}else this.player.setAlpha(1);
 this.elapsedSpawn+=dt;if(this.elapsedSpawn>=1.6){this.elapsedSpawn=0;this.spawn()}
 this.obstacles.forEach(o=>o.x-=dx);this.pickups.forEach(o=>o.x-=dx);
 // Game uses deliberately compact approximate character hitboxes, not full transparent PNG rectangle
 let pw=54,ph=this.sliding?57:112,py=this.player.y-ph/2;
 this.obstacles=this.obstacles.filter(o=>{if(o.x<-80){o.destroy();return false}
 const collide=Math.abs(o.x-this.player.x)<(pw/2+19)&&Math.abs((o.y-35)-py)<(ph/2+27);
 if(collide){this.hitObstacle(o);o.destroy();return false}return true});
 this.pickups=this.pickups.filter(o=>{if(o.x<-80){o.destroy();return false}
 const overlap=Math.abs(o.x-this.player.x)<(pw/2+o.displayWidth*.38)&&Math.abs(o.y-py)<(ph/2+o.displayHeight*.38);
 if(overlap){if(o.itemType==='acai'){this.energy=Math.min(100,this.energy+30);this.score+=20;this.updateEnergy()}else{this.score+=o.itemType==='coin'?10:100;if(o.itemType==='coin')this.coins++;}this.coinText.setText('🪙 '+this.coins);
 this.tweens.add({targets:o,y:o.y-40,alpha:0,duration:170,onComplete:()=>o.destroy()});return false}return true});
 this.distance+=dx;this.scoreText.setText('SCORE '+(Math.floor(this.distance/32)+this.score));
 }
}
const config={type:Phaser.AUTO,parent:'game',width:W,height:H,backgroundColor:'#addbf2',scene:[Runner],render:{antialias:true,pixelArt:false},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH}};
let game=new Phaser.Game(config);
// Phaser preload occurs before selection: scene waits at menu by isPlaying flag.
document.getElementById('jumpBtn').addEventListener('pointerdown',e=>{e.preventDefault();currentScene?.jump()});
document.getElementById('slideBtn').addEventListener('pointerdown',e=>{e.preventDefault();currentScene?.slide()});
document.getElementById('pauseBtn').addEventListener('click',()=>{if(currentScene&&!currentScene.stopped){currentScene.paused=!currentScene.paused;if(currentScene.paused)showMenu(false);else{ui.screen.style.display='none';menuMode='none';}}});
})();
