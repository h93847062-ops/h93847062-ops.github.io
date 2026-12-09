(() => {
  "use strict";
  const STORAGE_KEY = "duelArena3Save";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const today = () => new Date().toISOString().slice(0,10);
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  const defaultState = () => ({
    version:3, coins:1000, points:0, xp:0, level:1, wins:0, losses:0, draws:0,
    leagueScore:0, totalMatches:0, bestStreak:0, currentStreak:0, dailyStreak:0,
    lastLogin:"", lastSpin:"", lastMissionDate:"", chestKeys:0, claimedMissions:[],
    missionProgress:{matches:0,wins:0,games:[]}, history:[], achievements:[],
    profile:{name:"قهرمان میدان",avatar:"🛡️",frame:"purple",theme:"purple",effects:true,music:false,sfx:true,reduceMotion:false},
    settings:{difficulty:"normal"}
  });
  let state = loadState();
  let activeGame = null, audioCtx = null, musicTimer = null, toastTimer = null;
  const titles = ["تازه‌کار","Rookie","Pro","Master","Legend"];
  const leagues = [{name:"Bronze",min:0},{name:"Silver",min:100},{name:"Gold",min:300},{name:"Platinum",min:650},{name:"Diamond",min:1100},{name:"Master",min:1800},{name:"Legend",min:2800}];
  const missions = [
    {id:"matches",title:"ورزشکار میدان",desc:"۳ مسابقه انجام بده",goal:3,reward:70,xp:25},
    {id:"wins",title:"طعم پیروزی",desc:"۲ مسابقه را ببر",goal:2,reward:100,xp:35},
    {id:"games",title:"همه‌فن‌حریف",desc:"هر سه بازی را امتحان کن",goal:3,reward:90,xp:30}
  ];
  const achievementDefs = [
    {id:"first",icon:"🏅",name:"اولین پیروزی",desc:"اولین برد",test:s=>s.wins>=1},
    {id:"ten",icon:"🥉",name:"۱۰ برد",desc:"۱۰ پیروزی",test:s=>s.wins>=10},
    {id:"fifty",icon:"🏆",name:"۵۰ مسابقه",desc:"۵۰ مسابقه",test:s=>s.totalMatches>=50},
    {id:"streak",icon:"🔥",name:"زنجیره برد",desc:"۵ برد متوالی",test:s=>s.bestStreak>=5},
    {id:"level5",icon:"⭐",name:"سطح ۵",desc:"به سطح ۵ برس",test:s=>s.level>=5},
    {id:"leagueGold",icon:"👑",name:"طلایی",desc:"رسیدن به لیگ Gold",test:s=>leagueFor(s.leagueScore).name==="Gold"||s.leagueScore>300}
  ];
  function loadState(){
    try { const raw=localStorage.getItem(STORAGE_KEY); if(!raw) return defaultState(); const parsed=JSON.parse(raw); return {...defaultState(),...parsed,profile:{...defaultState().profile,...parsed.profile},settings:{...defaultState().settings,...parsed.settings}}; }
    catch(e){ return defaultState(); }
  }
  function save(){ try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(e){toast("ذخیره‌سازی در مرورگر در دسترس نیست.");} }
  function toast(msg){const el=$("#toast");el.textContent=msg;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2600);}
  function leagueFor(score){return [...leagues].reverse().find(x=>score>=x.min)||leagues[0];}
  function playerTitle(){return state.level>=20?titles[4]:state.level>=12?titles[3]:state.level>=6?titles[2]:state.level>=3?titles[1]:titles[0];}
  function xpNeed(){return 100+(state.level-1)*35;}
  function addXP(amount){state.xp+=amount;while(state.xp>=xpNeed()){state.xp-=xpNeed();state.level++;state.coins+=100;toast(`سطح جدید! اکنون سطح ${state.level} هستی؛ ۱۰۰ سکه جایزه گرفتی.`);}}
  function addCoins(n){state.coins=Math.max(0,state.coins+n);}
  function applyTheme(){document.body.classList.remove("theme-ice","theme-fire","theme-gold");if(state.profile.theme!=="purple")document.body.classList.add("theme-"+state.profile.theme);document.body.classList.toggle("reduce-motion",!!state.profile.reduceMotion);}
  function render(){
    const rate=state.totalMatches?Math.round(state.wins/state.totalMatches*100):0, league=leagueFor(state.leagueScore), need=xpNeed();
    $("#coinBalance").textContent=state.coins;$("#levelValue").textContent=state.level;$("#levelTitle").textContent=playerTitle();
    $("#pointsValue").textContent=state.points;$("#winsValue").textContent=state.wins;$("#winRateValue").textContent=`نرخ برد ${rate}%`;
    $("#leagueValue").textContent=league.name;$("#leagueScoreValue").textContent=`${state.leagueScore} امتیاز لیگ`;
    $("#xpText").textContent=`${state.xp} / ${need} XP`;$("#xpBar").style.width=`${Math.min(100,state.xp/need*100)}%`;
    $("#nextLevelText").textContent=`تا سطح بعدی: ${need-state.xp} XP`;$("#streakText").textContent=`🔥 ورود متوالی: ${state.dailyStreak} روز`;
    $("#profileName").textContent=state.profile.name;$("#playerTitle").textContent=playerTitle();$("#profileLeague").textContent=league.name+" League";
    $("#avatarPreview").textContent=state.profile.avatar;$("#avatarPreview").className="avatar-preview frame-"+state.profile.frame;
    $("#profileWins").textContent=state.wins;$("#profileMatches").textContent=state.totalMatches;$("#profilePoints").textContent=state.points;
    $("#nameInput").value=state.profile.name;$("#themeSelect").value=state.profile.theme;
    $("#effectsToggle").checked=state.profile.effects;$("#musicToggle").checked=state.profile.music;$("#sfxToggle").checked=state.profile.sfx;$("#motionToggle").checked=state.profile.reduceMotion;
    $("#statMatches").textContent=state.totalMatches;$("#statRate").textContent=rate+"%";$("#statStreak").textContent=state.bestStreak;$("#statBest").textContent=state.points;
    $("#leaderName").textContent=state.profile.name;$("#leaderLevel").textContent=state.level;$("#leaderPoints").textContent=state.points;
    $("#chestKeys").textContent=state.chestKeys;
    renderMissions();renderAchievements();renderCalendar();renderStore();renderHistory();renderLeagues();renderChoices();applyTheme();
  }
  function renderMissions(){
    const p=state.missionProgress;
    $("#missionsList").innerHTML=missions.map(m=>{
      let value=m.id==="matches"?p.matches:m.id==="wins"?p.wins:p.games.length;
      let done=value>=m.goal, claimed=state.claimedMissions.includes(m.id);
      return `<div class="mission-item"><div><b>${m.title}</b><p>${m.desc} • پاداش ${m.reward} سکه و ${m.xp} XP</p></div><div class="mission-progress"><i style="width:${Math.min(100,value/m.goal*100)}%"></i></div><button class="btn small ${claimed?"ghost":"primary"}" data-claim="${m.id}" ${!done||claimed?"disabled":""}>${claimed?"دریافت شد":done?"دریافت":" "+value+"/"+m.goal}</button></div>`;
    }).join("");
  }
  function renderAchievements(){
    $("#achievementsList").innerHTML=achievementDefs.map(a=>{let unlocked=state.achievements.includes(a.id)||a.test(state);return `<div class="achievement ${unlocked?"unlocked":""}"><b>${a.icon}</b><strong>${a.name}</strong><small>${unlocked?"باز شده":a.desc}</small></div>`;}).join("");
  }
  function renderCalendar(){
    $("#calendarGrid").innerHTML=Array.from({length:7},(_,i)=>`<div class="calendar-day ${i<Math.min(7,state.dailyStreak)?"claimed":""}">${i+1}<br>${["شنبه","یک","دو","سه","چهار","پنج","جمعه"][i]}</div>`).join("");
    $("#calendarReward").textContent=`ورود متوالی فعلی: ${state.dailyStreak} روز • جایزه ورود امروز در صورت اولین بازدید ثبت می‌شود.`;
  }
  function renderStore(){
    const items=[{id:"avatarFox",icon:"🦊",name:"آواتار روباه",price:180,type:"avatar",value:"🦊"},{id:"avatarStar",icon:"🌟",name:"آواتار ستاره",price:220,type:"avatar",value:"🌟"},{id:"frameIce",icon:"❄️",name:"قاب یخی",price:250,type:"frame",value:"ice"},{id:"frameGold",icon:"✨",name:"قاب طلایی",price:350,type:"frame",value:"gold"}];
    $("#storeList").innerHTML=items.map(i=>`<div class="store-item"><b>${i.icon}</b><strong>${i.name}</strong><p>🪙 ${i.price}</p><button class="btn small ghost" data-buy="${i.id}">خرید</button></div>`).join("");
  }
  function renderChoices(){
    const avatars=["🛡️","🥷","🐉","🦊","🌟","🤖","👑"];
    $("#avatarChoices").innerHTML=avatars.map(a=>`<button class="choice ${state.profile.avatar===a?"selected":""}" data-avatar="${a}">${a}</button>`).join("");
    const frames=[["purple","بنفش"],["ice","یخی"],["gold","طلایی"],["fire","آتشین"]];
    $("#frameChoices").innerHTML=frames.map(([v,n])=>`<button class="choice ${state.profile.frame===v?"selected":""}" data-frame="${v}">${n}</button>`).join("");
  }
  function renderHistory(){
    const rows=state.history.slice(0,25);
    $("#historyList").innerHTML=rows.length?rows.map(h=>`<div class="history-item"><div><b>${h.game}</b><small class="muted"> ${new Date(h.date).toLocaleString("fa-IR")}</small></div><span class="${h.result==="برد"?"result-win":h.result==="باخت"?"result-loss":""}">${h.result}</span><b>${h.points>=0?"+":""}${h.points} امتیاز</b></div>`).join(""):'<p class="muted">هنوز مسابقه‌ای ثبت نشده است.</p>';
  }
  function renderLeagues(){
    const current=leagueFor(state.leagueScore);
    $("#leagueTable").innerHTML=leagues.map(l=>`<div class="league-item ${l.name===current.name?"current":""}"><b>${l.name}</b><span>حداقل ${l.min} امتیاز</span><span>${l.name===current.name?"لیگ فعلی":"رتبه"}</span></div>`).join("");
  }
  function registerLogin(){
    const t=today();if(state.lastLogin===t)return;
    const yesterday=new Date(Date.now()-86400000).toISOString().slice(0,10);
    state.dailyStreak=state.lastLogin===yesterday?state.dailyStreak+1:1;state.lastLogin=t;
    const reward=30+Math.min(state.dailyStreak,7)*10;addCoins(reward);addXP(10);
    toast(`پاداش ورود روزانه: ${reward} سکه و ۱۰ XP`);save();
  }
  function checkAchievements(){
    achievementDefs.forEach(a=>{if(!state.achievements.includes(a.id)&&a.test(state)){state.achievements.push(a.id);addCoins(60);addXP(25);toast(`دستاورد جدید: ${a.name} • ۶۰ سکه و ۲۵ XP`);}});
  }
  function claimMission(id){
    const m=missions.find(x=>x.id===id);if(!m||state.claimedMissions.includes(id))return;
    const p=state.missionProgress;const value=id==="matches"?p.matches:id==="wins"?p.wins:p.games.length;
    if(value<m.goal)return toast("هنوز مأموریت کامل نشده است.");
    state.claimedMissions.push(id);addCoins(m.reward);addXP(m.xp);state.chestKeys++;
    toast(`مأموریت تکمیل شد! ${m.reward} سکه، ${m.xp} XP و یک کلید صندوق`);save();render();
  }
  function recordMatch(game,result,points,coinReward,xpReward){
    state.totalMatches++;if(result==="برد"){state.wins++;state.currentStreak++;state.bestStreak=Math.max(state.bestStreak,state.currentStreak);}else if(result==="باخت"){state.losses++;state.currentStreak=0;}else state.draws++;
    state.points=Math.max(0,state.points+points);state.leagueScore=clamp(state.leagueScore+(result==="برد"?25:result==="باخت"?-12:3),0,99999);
    addCoins(coinReward);addXP(xpReward);
    state.history.unshift({game,result,points,date:new Date().toISOString()});state.history=state.history.slice(0,100);
    state.missionProgress.matches++;if(result==="برد")state.missionProgress.wins++;if(!state.missionProgress.games.includes(game))state.missionProgress.games.push(game);
    checkAchievements();save();render();
    if(result==="برد"&&state.profile.effects)showVictory();
  }
  function showVictory(){const o=$("#victoryOverlay");o.classList.add("show");sound(880);setTimeout(()=>o.classList.remove("show"),1400);}
  function startGame(type){
    if(state.coins<50)return toast("سکه کافی نداری. از مأموریت‌ها و پاداش روزانه سکه بگیر.");
    state.coins-=50;save();activeGame={type,round:0,player:0,opponent:0,finished:false,tries:0,target:Math.floor(Math.random()*20)+1,board:Array(9).fill(""),turn:"X"};
    const names={rps:"سنگ، کاغذ، قیچی",ttt:"دوز",guess:"حدس عدد"};$("#gameTitle").textContent=names[type];$("#gameEyebrow").textContent="DUEL IN PROGRESS";openModal("gameModal");renderGame();
  }
  function difficulty(){return state.settings.difficulty;}
  function renderGame(){
    const g=activeGame;if(!g)return;const c=$("#gameContent");
    if(g.type==="rps"){
      c.innerHTML=`<div class="game-message">راند ${g.round+1} از ۱۰ • نتیجه تو: ${g.player} | حریف: ${g.opponent}</div><p class="muted" style="text-align:center">انتخاب کن:</p><div class="game-options">${[["rock","✊","سنگ"],["paper","✋","کاغذ"],["scissors","✌️","قیچی"]].map(([v,e,n])=>`<button class="game-choice" data-rps="${v}">${e}<small>${n}</small></button>`).join("")}</div><div id="roundMessage" class="game-message">هر برد ۱ امتیاز راندی دارد.</div>`;
    }else if(g.type==="ttt"){
      c.innerHTML=`<div class="game-message">تو X هستی • حریف O • سه خانه را در یک خط کامل کن.</div><div class="board">${g.board.map((v,i)=>`<button class="cell" data-cell="${i}">${v}</button>`).join("")}</div><div id="roundMessage" class="game-message">نوبت توست.</div><div class="game-controls"><button class="btn ghost" id="newBoard">شروع دوباره</button></div>`;
    }else{
      c.innerHTML=`<div class="game-message">یک عدد بین ۱ تا ۲۰ حدس بزن. ${difficulty()==="hard"?"۴":difficulty()==="easy"?"۸":"۶"} فرصت داری.</div><div class="game-controls"><input id="guessInput" type="number" min="1" max="20" placeholder="عدد ۱ تا ۲۰"><button class="btn primary" id="guessBtn">ثبت حدس</button></div><div id="roundMessage" class="game-message">تلاش‌ها: ۰</div>`;
    }
  }
  function finishGame(result,gameName){
    if(!activeGame||activeGame.finished)return;activeGame.finished=true;
    const points=result==="برد"?14:result==="باخت"?-20:3,coins=result==="برد"?90:result==="مساوی"?20:0,xp=result==="برد"?35:result==="مساوی"?12:5;
    recordMatch(gameName,result,points,coins,xp);
    $("#gameContent").innerHTML=`<div class="game-message"><div style="font-size:48px">${result==="برد"?"🏆":result==="باخت"?"💫":"🤝"}</div><h3>${result==="برد"?"آفرین! برنده شدی":result==="باخت"?"این بار نشد!":"بازی مساوی شد"}</h3><p>امتیاز: ${points>=0?"+":""}${points} • سکه: +${coins} • XP: +${xp}</p></div><button class="btn primary full" id="finishClose">بازگشت</button>`;
    $("#finishClose").onclick=()=>{closeModal("gameModal");activeGame=null;};
  }
  function rpsPick(pick){
    const g=activeGame,opts=["rock","paper","scissors"];let opp;
    const d=difficulty();if(d==="hard"&&Math.random()<.58){opp=({rock:"paper",paper:"scissors",scissors:"rock"})[pick];}
    else if(d==="easy"&&Math.random()<.58){opp=({rock:"scissors",paper:"rock",scissors:"paper"})[pick];}
    else opp=opts[Math.floor(Math.random()*3)];
    let result=pick===opp?"مساوی":({rock:"scissors",paper:"rock",scissors:"paper"})[pick]===opp?"برد":"باخت";
    if(result==="برد")g.player++;if(result==="باخت")g.opponent++;
    $("#roundMessage").textContent=`تو: ${pick} | حریف: ${opp} • ${result}`;
    g.round++;if(g.round>=10){finishGame(g.player>g.opponent?"برد":g.player<g.opponent?"باخت":"مساوی","سنگ، کاغذ، قیچی");}
    else setTimeout(()=>{if(activeGame&&!g.finished)renderGame();},650);
    sound(result==="برد"?660:result==="باخت"?180:420);
  }
  function winner(board,mark){const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];return lines.some(l=>l.every(i=>board[i]===mark));}
  function tttMove(i){
    const g=activeGame;if(g.board[i]||g.finished)return;g.board[i]="X";
    if(winner(g.board,"X"))return finishGame("برد","دوز");
    if(g.board.every(Boolean))return finishGame("مساوی","دوز");
    let empty=g.board.map((v,i)=>v?null:i).filter(v=>v!==null),move;
    if(difficulty()==="hard"){move=empty.find(i=>{let b=[...g.board];b[i]="O";return winner(b,"O");});if(move===undefined)move=empty.find(i=>{let b=[...g.board];b[i]="X";return winner(b,"X");});}
    if(move===undefined)move=empty[Math.floor(Math.random()*empty.length)];
    g.board[move]="O";
    if(winner(g.board,"O"))return finishGame("باخت","دوز");
    if(g.board.every(Boolean))return finishGame("مساوی","دوز");
    renderGame();
  }
  function guessSubmit(){
    const g=activeGame,input=$("#guessInput"),n=Number(input.value),max=difficulty()==="hard"?4:difficulty()==="easy"?8:6;
    if(!Number.isInteger(n)||n<1||n>20)return toast("عدد صحیح بین ۱ تا ۲۰ وارد کن.");
    g.tries++;if(n===g.target)return finishGame("برد","حدس عدد");
    if(g.tries>=max)return finishGame("باخت","حدس عدد");
    $("#roundMessage").textContent=`${n<g.target?"عدد مخفی بزرگ‌تر است.":"عدد مخفی کوچک‌تر است."} تلاش ${g.tries} از ${max}`;
    input.value="";
  }
  function openModal(id){$("#"+id).classList.add("open");$("#"+id).setAttribute("aria-hidden","false");}
  function closeModal(id){$("#"+id).classList.remove("open");$("#"+id).setAttribute("aria-hidden","true");}
  function spin(){
    if(state.lastSpin===today())return toast("گردونه را امروز چرخانده‌ای؛ فردا دوباره امتحان کن.");
    state.lastSpin=today();const wheel=$("#wheel");wheel.classList.remove("spinning");void wheel.offsetWidth;wheel.classList.add("spinning");
    const prizes=[{coins:40,xp:10},{coins:70,xp:15},{coins:100,xp:20},{coins:150,xp:25},{coins:250,xp:35}];
    const prize=prizes[Math.floor(Math.random()*prizes.length)];
    $("#spinBtn").disabled=true;$("#spinStatus").textContent="گردونه در حال چرخش...";
    setTimeout(()=>{addCoins(prize.coins);addXP(prize.xp);$("#spinStatus").textContent=`جایزه تو: ${prize.coins} سکه و ${prize.xp} XP`;$("#spinBtn").disabled=false;save();render();sound(750);},1000);
    save();
  }
  function openChest(){
    if(state.chestKeys<1)return toast("برای صندوق، ابتدا یک مأموریت را کامل کن و کلید بگیر.");
    state.chestKeys--;const prizes=[{coins:100,xp:20},{coins:160,xp:30},{coins:220,xp:40}];const p=prizes[Math.floor(Math.random()*prizes.length)];
    addCoins(p.coins);addXP(p.xp);save();render();toast(`صندوق باز شد: ${p.coins} سکه و ${p.xp} XP دریافت کردی.`);
  }
  function sound(freq=440){
    if(!state.profile.sfx)return;try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();const osc=audioCtx.createOscillator(),gain=audioCtx.createGain();osc.frequency.value=freq;osc.type="sine";gain.gain.setValueAtTime(.08,audioCtx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+.18);osc.connect(gain);gain.connect(audioCtx.destination);osc.start();osc.stop(audioCtx.currentTime+.18);}catch(e){}
  }
  function toggleMusic(on){
    state.profile.music=on;if(musicTimer){clearInterval(musicTimer);musicTimer=null;}
    if(on){let notes=[261.6,329.6,392,329.6],i=0;musicTimer=setInterval(()=>{if(state.profile.music){const was=state.profile.sfx;state.profile.sfx=true;sound(notes[i++%notes.length]);state.profile.sfx=was;}},850);}
    save();
  }
  function bind(){
    $$(".tab").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.tab)));
    $$("[data-go]").forEach(b=>b.addEventListener("click",()=>switchTab(b.dataset.go)));
    $$("[data-game]").forEach(b=>b.addEventListener("click",()=>startGame(b.dataset.game)));
    $$("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
    $("#helpBtn").onclick=()=>openModal("helpModal");
    $("#soundToggle").onclick=()=>{state.profile.sfx=!state.profile.sfx;save();render();toast(state.profile.sfx?"صدا روشن شد":"صدا خاموش شد");};
    $("#refreshMissions").onclick=()=>{if(state.lastMissionDate!==today()){state.lastMissionDate=today();state.claimedMissions=[];state.missionProgress={matches:0,wins:0,games:[]};save();render();toast("مأموریت‌های روزانه تازه شدند.");}else toast("مأموریت‌ها امروز فعال هستند.");};
    $("#missionsList").addEventListener("click",e=>{const b=e.target.closest("[data-claim]");if(b)claimMission(b.dataset.claim);});
    $("#spinBtn").onclick=spin;$("#openChestBtn").onclick=openChest;
    $("#storeList").addEventListener("click",e=>{const b=e.target.closest("[data-buy]");if(!b)return;const items={avatarFox:{price:180,avatar:"🦊"},avatarStar:{price:220,avatar:"🌟"},frameIce:{price:250,frame:"ice"},frameGold:{price:350,frame:"gold"}};const item=items[b.dataset.buy];if(state.coins<item.price)return toast("سکه کافی نیست.");state.coins-=item.price;if(item.avatar)state.profile.avatar=item.avatar;if(item.frame)state.profile.frame=item.frame;save();render();toast("آیتم با موفقیت فعال شد.");});
    $("#avatarChoices").addEventListener("click",e=>{const b=e.target.closest("[data-avatar]");if(b){state.profile.avatar=b.dataset.avatar;render();}});
    $("#frameChoices").addEventListener("click",e=>{const b=e.target.closest("[data-frame]");if(b){state.profile.frame=b.dataset.frame;render();}});
    $("#saveProfileBtn").onclick=()=>{state.profile.name=$("#nameInput").value.trim().slice(0,18)||"قهرمان میدان";state.profile.theme=$("#themeSelect").value;save();render();toast("پروفایل ذخیره شد.");};
    $("#effectsToggle").onchange=e=>{state.profile.effects=e.target.checked;save();};
    $("#musicToggle").onchange=e=>toggleMusic(e.target.checked);
    $("#sfxToggle").onchange=e=>{state.profile.sfx=e.target.checked;save();};
    $("#motionToggle").onchange=e=>{state.profile.reduceMotion=e.target.checked;save();applyTheme();};
    $$('input[name="difficulty"]').forEach(r=>r.onchange=()=>{state.settings.difficulty=r.value;save();});
    $("#gameContent").addEventListener("click",e=>{const r=e.target.closest("[data-rps]");if(r&&activeGame?.type==="rps")rpsPick(r.dataset.rps);const cell=e.target.closest("[data-cell]");if(cell&&activeGame?.type==="ttt")tttMove(Number(cell.dataset.cell));if(e.target.id==="newBoard"){activeGame.board=Array(9).fill("");renderGame();}if(e.target.id==="guessBtn")guessSubmit();});
    $("#gameContent").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="guessInput")guessSubmit();});
    $("#exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="duel-arena-backup.json";a.click();URL.revokeObjectURL(url);toast("فایل پشتیبان آماده شد.");};
    $("#importInput").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data||typeof data.coins!=="number"||!data.profile)throw new Error();state={...defaultState(),...data,profile:{...defaultState().profile,...data.profile}};save();render();toast("پشتیبان بازیابی شد.");}catch(err){toast("فایل پشتیبان معتبر نیست.");}e.target.value="";};
    $("#resetBtn").onclick=()=>{if(confirm("تمام پیشرفت ذخیره‌شده پاک شود؟")){state=defaultState();save();registerLogin();render();toast("بازی از نو شروع شد.");}};
    ["gameModal","helpModal"].forEach(id=>$("#"+id).addEventListener("click",e=>{if(e.target.id===id)closeModal(id);}));
    document.addEventListener("keydown",e=>{if(e.key==="Escape")["gameModal","helpModal"].forEach(closeModal);});
  }
  function switchTab(name){$$(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));$$(".tab-panel").forEach(p=>p.classList.toggle("active",p.id==="tab-"+name));window.scrollTo({top:document.querySelector(".tabs").offsetTop-12,behavior:state.profile.reduceMotion?"auto":"smooth"});}
  function init(){
    if(!state.lastMissionDate){state.lastMissionDate=today();state.missionProgress={matches:0,wins:0,games:[]};}
    registerLogin();bind();render();
    const diff=$(`input[name="difficulty"][value="${state.settings.difficulty}"]`);if(diff)diff.checked=true;
    $("#spinBtn").disabled=state.lastSpin===today();if($("#spinBtn").disabled)$("#spinStatus").textContent="امروز استفاده شده است.";
    if(!localStorage.getItem("duelArena3HelpSeen")){setTimeout(()=>openModal("helpModal"),500);localStorage.setItem("duelArena3HelpSeen","1");}
    window.addEventListener("beforeunload",save);
  }
  init();
})();