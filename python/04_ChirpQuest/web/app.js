
// ---------- helpers ----------
const $ = id => document.getElementById(id);
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]); }
function shuffle(a){ a=[...a]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function store(key, fallback){ try{ const v=localStorage.getItem(key); return v===null?fallback:JSON.parse(v); }catch(e){ return fallback; } }
function save(key, value){ try{ localStorage.setItem(key, JSON.stringify(value)); }catch(e){} }
let artCounter=0;
function birdArt(bird){ return bird.svg.replaceAll("__UID__", "u"+(++artCounter)); }  // unique clip-path ids per drawing
// Just the cartoon's face (the same close-up as the map pins), so kids can recognize a bird at a glance
function birdFace(bird){
    return `<span class="bird-face">${birdArt(bird).replace(/^<svg[^>]*>/, `<svg viewBox="${esc(bird.face_vb)}" role="img" aria-label="${esc(bird.name)}">`)}</span>`;
}

let allBirds=[], birdById={}, dailyBird=null, dailyPick={};
// 🎬 Demo mode: no account needed. Every page refresh is a fresh start — badges, checklist, quiz, Photo ID and
//    puzzle progress reset and a random Bird of the Day is picked. Nothing is saved anywhere.
// 💾 Normal mode: log in with a username + password. Progress is saved to your account (on the ChirpQuest
//    server), each "I saw one!" tap is one more sighting, and Bird of the Day changes once a day.
let mode=store("chirpquest_mode", "demo");
let account=null;  // {username} while logged in
const pkey=name=>(mode==="normal"&&account ? "user-"+account.username : "demo")+"-"+name;  // e.g. which badges already got confetti
let checkedSet, seenCounts, quizBest, photoIds, puzzlesSolved, artSet, owlEars, countMedals, researchSet, bestStreak;
let progressReady=false, prizeList=null, earnedBefore=null;  // for watchForNewBadges()
// checkedSet = Bird Book birds spotted at least once · seenCounts = {bird id: times seen} (Normal only)
// artSet = Bird Book birds drawn well (Master Artist) · owlEars = perfect 8/8 Sound quizzes
// countMedals = Bird Counts joined and 🥇🥈🥉 places (Normal only)
// researchSet = birds whose 🔎 Research page you read to the end · bestStreak = most days in a row with a sighting (Normal only)
function blankProgress(){
    checkedSet=new Set(); seenCounts={}; quizBest=0; photoIds=0; puzzlesSolved=0; artSet=new Set(); owlEars=0;
    countMedals={counted:0, gold:0, silver:0, bronze:0}; researchSet=new Set(); bestStreak=0;
}
function kindCount(kind){  // ❄️ winter / ☀️ summer visitors, 💧 water / 🌙 night birds you've spotted
    return [...checkedSet].filter(id=>{ const b=birdById[id]; return b && (kind==="winter"||kind==="summer" ? b.visitor===kind : b.habitat===kind); }).length;
}
async function loadProgress(){
    progressReady=false; blankProgress();
    if(mode==="normal") try{
        const d=await getJSON("/api/progress");
        if(!d.error){
            seenCounts=d.seen; checkedSet=new Set(Object.keys(d.seen));
            quizBest=d.quiz_best; photoIds=d.photo_ids; puzzlesSolved=d.puzzles; artSet=new Set(d.art); owlEars=d.owl_ears; countMedals=d.counts;
            researchSet=new Set(d.research||[]); bestStreak=d.streak||0;
        }
    }catch(e){}
    earnedBefore=null; progressReady=true;  // badges you already have don't make Pip dance
}
function badgeHave(b){  // how far along you are for one badge
    return {quiz:quizBest, photoid:photoIds, puzzle:puzzlesSolved, art:artSet.size, owlears:owlEars, ...countMedals,
            research:researchSet.size, streak:bestStreak, winter:kindCount("winter"), summer:kindCount("summer"),
            water:kindCount("water"), night:kindCount("night")}[b.type] ?? checkedSet.size;
}
function watchForNewBadges(){  // 💃 any badge, however you earned it, makes Pip dance
    if(!progressReady || !prizeList || !allBirds.length) return;
    const taken=mode==="normal" ? parentRules.revoked_badges : [];
    const earned=new Set(prizeList.filter(b=>badgeHave(b)>=b.goal && !taken.includes(b.id)).map(b=>b.id));
    if(earnedBefore && [...earned].some(id=>!earnedBefore.has(id))) pipReact("dance",3500);
    earnedBefore=earned;
}
function saveProgress(){  // Demo progress only lives in this page; Normal progress goes to your account
    if(mode!=="normal") return;
    postJSON("/api/progress",{quiz_best:quizBest, photo_ids:photoIds, puzzles:puzzlesSolved, owl_ears:owlEars, art:[...artSet],
                              research:[...researchSet]});
}
const $$=selector=>document.querySelectorAll(selector);
async function getJSON(url, opts){ return (await fetch(url, opts)).json(); }  // opts: ⏱️ playtime sends {method:"POST"} to count a minute
// 🎂 A parent sets each kid's age in 👪 Manage Accounts (Hana, Dec 13: kids don't pick it). It counts in 💾 Normal
// mode; it goes along with questions to Pip, so he can match it. 🎬 Demo has no age.
let playerAge="";
try{ localStorage.removeItem("chirpquest_age"); }catch(e){}  // the old picker kept it in the browser
const youngKid=()=>Number(playerAge)>0 && Number(playerAge)<=8;  // easier quiz questions
function updateAge(){ playerAge = mode==="normal" && account && account.age ? String(account.age) : ""; }
// 🐦 Pip buddy: Pip pops up in the corner to react. Hana picked these moves on Nov 8, 2026:
// hop (right answer), tilt (reading your question), sing (bird call), nap (out of free uses, or nobody's around),
// dance (new badge), nod (puzzle finished), flap (new section).
let pipMove="", pipTimer=null, pipIdle=null;
function buildPipBuddy(svgText){
    const host=$("pip-buddy");
    host.innerHTML=svgText.replaceAll("pipHead","budHead").replaceAll("pipBodyClip","budBodyClip");
    const svg=host.querySelector("svg"), kids=[...svg.children];  // kids: the clip shapes, his shadow, then Pip
    const group=cls=>{ const g=document.createElementNS(svg.namespaceURI,"g"); g.setAttribute("class",cls); return g; };
    const crestAt=kids.findIndex(k=>k.classList.contains("mascot-crest"));
    const head=group("bud-head"), whole=group("bud-whole");
    kids.slice(crestAt).forEach(k=>head.appendChild(k));
    kids.slice(2,crestAt).forEach(k=>whole.appendChild(k));
    whole.appendChild(head); svg.appendChild(whole);
    svg.setAttribute("viewBox","-4 -26 134 166");
    head.querySelector(".mascot-eye").insertAdjacentHTML("afterend",'<path class="bud-closed" d="M71,49 Q78,54 85,49" fill="none" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>');
    svg.insertAdjacentHTML("beforeend",`<g class="bud-extra bud-notes" font-size="17" font-weight="700" fill="#d97706"><text x="100" y="42">&#9834;</text><text x="108" y="52">&#9835;</text><text x="96" y="30">&#9834;</text></g>
        <g class="bud-extra bud-zzz" font-size="15" font-weight="700" fill="#0f766e"><text x="96" y="34">z</text><text x="104" y="28">Z</text><text x="100" y="22">z</text></g>`);
    for(const ev of ["pointerdown","keydown","scroll"]) addEventListener(ev,pipStillHere,{passive:true,capture:true});
    pipStillHere();
    getJSON("/api/prizes").then(list=>{ prizeList=list; }).catch(()=>{});
    setInterval(watchForNewBadges,2000);
}
function pipReact(move, ms=2200){  // ms=0: stays until something else happens
    const host=$("pip-buddy");
    if(!host.firstChild || !$("tour").hidden) return;  // the demo tour has its own big Pip
    clearTimeout(pipTimer);
    pipMove=move; host.className="pip-buddy show "+move;
    if(ms) pipTimer=setTimeout(pipHide,ms);
}
function pipHide(){ clearTimeout(pipTimer); pipMove=""; $("pip-buddy").className="pip-buddy"; }
function pipStillHere(){  // nobody clicked for 3 minutes: Pip takes a nap
    clearTimeout(pipIdle);
    if(pipMove==="nap") pipHide();
    pipIdle=setTimeout(()=>{ if(!document.hidden) pipReact("nap",0); },180000);
}
async function postJSON(url, body){  // returns the server's answer, or {error}
    try{
        const r=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});
        return await r.json();
    }catch(e){ return {error:"Couldn't reach ChirpQuest. Is the website still running?"}; }
}
function clearDemoProgress(){
    try{ sessionStorage.clear(); }catch(e){}
}
async function startProgress(){
    clearDemoProgress();  // runs on every page load, so a refresh restarts the demo
    try{ account=(await getJSON("/api/account")).user; }catch(e){ account=null; }
    if(mode==="normal" && !account){ mode="demo"; save("chirpquest_mode","demo"); }  // logged out → back to Demo
    if(mode==="demo" && account){ await postJSON("/api/account/logout"); account=null; }  // nobody stays logged in in Demo
    await loadProgress();
}
function renderModeSwitch(){
    updateAge();  // 🎂 the logged-in kid's age (set by a parent), only in 💾 Normal mode
    if(placeFor!==null && placeFor!==(account ? account.username : "")) loadPlace();  // a family's kid logged in or out
    $$(".mode-switch button").forEach(b=>b.classList.toggle("on", b.dataset.mode===mode));
    $("mode-note").textContent = mode==="normal"
        ? `Normal: saved to ${account.username}'s account · new Bird of the Day every day`
        : "Demo: badges & Bird of the Day reset every time you refresh";
    $("account-btn").textContent = account ? "👤 "+account.username : "👤 Log in";
    checkTime();  // ⏱️ time left today (and "Time's up" if it's used up)
    checkRules();  // 👪 sections turned off, screen lock, badges taken away
    if($("tab-count").classList.contains("active")) refreshCount(true);  // join (or just watch) the Bird Count
}
async function setMode(m){
    if(m===mode) return;
    if(m==="normal" && !account){ openAccount("login"); return; }  // Normal mode needs an account
    // 🎬 Demo is for anyone, so switching to it logs the kid out: their name doesn't stay on screen (Hana, Dec 13)
    if(m==="demo" && account){
        await postJSON("/api/account/logout"); account=null;
        showToast("👋 Logged out. You're in 🎬 Demo mode.");
    }
    mode=m; save("chirpquest_mode", m);
    if(m==="demo") clearDemoProgress();
    await loadProgress(); renderModeSwitch(); showDailyBird(); refreshProgressUI(); applyMonthOrder();
}
function refreshProgressUI(){  // show the current mode's (or account's) progress everywhere
    if(allBirds.length){ renderChecklist(); allBirds.forEach(b=>$("card-"+b.id)?.classList.toggle("spotted",checkedSet.has(b.id))); }
    $("quiz-best").textContent=quizBest; $("puzzle-solved-count").textContent=puzzlesSolved; updateArtCount();
    if($("tab-prizes").classList.contains("active")) renderBadges();
}

// ---------- accounts (💾 Normal mode needs one; 🎬 Demo never does) ----------
const field=(id,label,type,auto,extra="")=>`<label for="${id}">${label}</label><input id="${id}" type="${type}" autocomplete="${auto}" required ${extra}>`;
const USER_FIELD='minlength="3" maxlength="20" pattern="[A-Za-z0-9_]{3,20}" autocapitalize="off" spellcheck="false"';
const PASS_FIELD='minlength="6" maxlength="72"';
const formEnd=(button, extra="")=>`<p class="acct-error" id="acct-error" role="alert"></p>
    <div class="acct-actions"><button class="big-btn${extra}" type="submit">${button}</button>`;
const backToMenu=`<button class="link-btn" type="button" onclick="openAccount('menu')">⬅ Back</button></div>`;
const parentLink=`<button class="link-btn" type="button" onclick="openParent()">👪 Manage Accounts (grown-ups only)</button>`;
const plural=(n, word)=>`${n} ${word}${n===1?"":"s"}`;
let parentAccounts=[], accountView=null;
// 👑 owner = runs ChirpQuest, manages everything · 👨‍👩‍👧 family = a family's parent, manages only their own kids
let parentRole=null, parentFamily=null, parentFamilies=[], parentStatus={set:true, can_set_here:false, here:false};
let parentPlace=null;  // 📍 the place this grown-up shared (rounded), or null
function setManage(d){ parentAccounts=d.accounts; parentRole=d.role; parentFamily=d.family; parentFamilies=d.families||[]; parentPlace=d.place||null; }
const ageText=a=>a ? (a>=13 ? "13+" : String(a)) : "";
function placeBoxHtml(owner){  // 📍 only a grown-up shares the location (Hana, Dec 13); kids never pick it
    return `<b class="small">📍 Location</b>
        <p class="small" style="margin:4px 0;">${parentPlace
            ? "✅ On. ChirpQuest shows the birds within 50 miles of a rough spot near you (blurred by about 5 miles; the exact spot is never saved). It updates itself when the device moves."
            : "Off, so ChirpQuest uses Dallas–Fort Worth."}
            ${owner ? "This place is for everyone who isn't in a family (and 🎬 Demo)." : "This place is for the kids in your family."}
            Kids can't pick or change it. ChirpQuest only works in North America.</p>
        <div class="row">${parentPlace ? '<button class="mini-btn" type="button" data-act="place-clear">Stop sharing</button>'
            : '<button class="mini-btn" type="button" data-act="place-share">📍 Share this device\'s location</button>'}</div>`;
}
async function placeAction(btn){
    const done=async d=>{
        btn.disabled=false;
        if(d.error){ if(d.error.startsWith("Parents only")) await openParent(); return $("acct-error").textContent=d.error; }
        setManage(d); openAccount("manage"); loadPlace();
        showToast(parentPlace ? "📍 Location shared. ChirpQuest now shows the birds near you!" : "📍 Stopped sharing. ChirpQuest is back to Dallas–Fort Worth.");
    };
    btn.disabled=true;
    if(btn.dataset.act==="place-clear") return done(await postJSON("/api/parent/place",{clear:true}));
    if(!navigator.geolocation){ btn.disabled=false; return $("acct-error").textContent="This browser can't share its location."; }
    $("acct-error").textContent="📍 Your browser will ask whether ChirpQuest may use this device's location…";
    navigator.geolocation.getCurrentPosition(
        async p=>{ $("acct-error").textContent=""; done(await postJSON("/api/parent/place",{lat:p.coords.latitude, lng:p.coords.longitude})); },
        ()=>{ btn.disabled=false; $("acct-error").textContent="The location wasn't shared (the browser said no). Nothing changed."; },
        {timeout:20000, maximumAge:600000});
}
const CODE_FIELD='maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase;"';
const ACCOUNT_VIEWS={
    login:{title:()=>"💾 Log in for Normal mode", html:()=>`
        <p class="small">Normal mode saves your sightings and badges to your account. 🎬 Demo mode works without one.</p>
        <form class="acct-form" data-action="login">
            ${field("acct-user","Username","text","username",'maxlength="20" autocapitalize="off" spellcheck="false"')}
            ${field("acct-pass","Password","password","current-password",'maxlength="72"')}
            ${formEnd("Log in")}
            <button class="link-btn" type="button" onclick="openAccount('signup')">New here? Make an account</button>
            ${parentLink}</div>
        </form>`},
    signup:{title:()=>"🐣 Make a ChirpQuest account", html:()=>`
        <p class="small">🛡️ Don't use your real full name, and pick a password you don't use anywhere else.</p>
        <form class="acct-form" data-action="signup">
            ${field("acct-user","Username (3–20 letters, numbers or _)","text","username",USER_FIELD)}
            ${field("acct-pass","Password (6 or more characters)","password","new-password",PASS_FIELD)}
            ${field("acct-pass2","Type the password again","password","new-password",PASS_FIELD)}
            <label for="acct-code">👨‍👩‍👧 Family code (optional, from your grown-up)</label><input id="acct-code" type="text" ${CODE_FIELD}>
            ${formEnd("Make my account")}
            <button class="link-btn" type="button" onclick="openAccount('login')">I already have an account</button></div>
        </form>`},
    menu:{title:()=>"👤 "+account.username, html:()=>`
        <p class="small">You're logged in. Everything you do in 💾 Normal mode is saved to this account.</p>
        ${account.family ? `<p class="small">👨‍👩‍👧 Family: <b>${esc(account.family)}</b></p>` : ""}
        <div class="acct-actions">
            ${account.family ? "" : `<button class="big-btn alt" onclick="openAccount('joinfamily')">👨‍👩‍👧 Join a family</button>`}
            <button class="big-btn alt" onclick="openAccount('rename')">✏️ Change username</button>
            <button class="big-btn alt" onclick="openAccount('password')">🔑 Change password</button>
            <button class="big-btn alt" onclick="logOut()">👋 Log out</button>
            ${parentLink}
        </div>`},
    rename:{title:()=>"✏️ Change username", html:()=>`
        <form class="acct-form" data-action="rename">
            ${field("acct-user","New username (3–20 letters, numbers or _)","text","username",USER_FIELD)}
            ${field("acct-pass","Your password","password","current-password",'maxlength="72"')}
            ${formEnd("Change username")}${backToMenu}
        </form>`},
    password:{title:()=>"🔑 Change password", html:()=>`
        <form class="acct-form" data-action="password">
            ${field("acct-pass","Current password","password","current-password",'maxlength="72"')}
            ${field("acct-new","New password (6 or more characters)","password","new-password",PASS_FIELD)}
            ${field("acct-pass2","Type the new password again","password","new-password",PASS_FIELD)}
            ${formEnd("Change password")}${backToMenu}
        </form>`},
    joinfamily:{title:()=>"👨‍👩‍👧 Join a family", html:()=>`
        <p class="small">Your grown-up gets a 6-character family code when they make your family in 👪 Manage Accounts.
            After you join, they can set your time limits and sections. You can't leave a family by yourself.</p>
        <form class="acct-form" data-action="joinfamily">
            <label for="acct-code">Family code</label><input id="acct-code" type="text" required ${CODE_FIELD}>
            ${formEnd("Join")}${backToMenu}
        </form>`},
    // 👪 Manage Accounts. 👨‍👩‍👧 Family parents unlock their family (anyone can make one, even through ngrok).
    // 👑 The owner (whoever runs ChirpQuest) unlocks everything; the owner password can only be made on that computer.
    parent:{title:()=>"👪 Manage Accounts", html:()=>`
        <p class="small">For grown-ups only. Unlock your family to set your kids' time limits, sections, badges,
            lock screen and passwords.</p>
        <form class="acct-form" data-action="family">
            ${field("acct-family","Family name","text","username",'maxlength="30" spellcheck="false"')}
            ${field("acct-pass","Family parent password","password","current-password",'maxlength="72"')}
            ${formEnd("Unlock my family")}
            <button class="link-btn" type="button" onclick="openAccount('familynew')">🏠 New family? Make one</button>
            ${parentStatus.here ? '<button class="link-btn" type="button" onclick="openOwner()">👑 For the ChirpQuest team only</button>' : ""}
            <button class="link-btn" type="button" onclick="openAccount(account ? 'menu' : 'login')">⬅ Back</button></div>
        </form>`},
    familynew:{title:()=>"🏠 Make a family", html:()=>`
        <p class="small">For a <b>grown-up</b>. Pick a family name (it doesn't have to be your real last name, like
            "The Bird Nerds") and a parent password only you know. Next you'll get a family code for your kids.</p>
        <form class="acct-form" data-action="familynew">
            ${field("acct-family","Family name (3–30 letters, numbers or spaces)","text","off",'minlength="3" maxlength="30" spellcheck="false"')}
            ${field("acct-pass","Family parent password (6 or more characters)","password","new-password",PASS_FIELD)}
            ${field("acct-pass2","Type it again","password","new-password",PASS_FIELD)}
            ${formEnd("Make my family")}
            <button class="link-btn" type="button" onclick="openAccount('parent')">⬅ Back</button></div>
        </form>`},
    familypw:{title:()=>"🔑 Change family parent password", html:()=>`
        <form class="acct-form" data-action="familypw">
            ${field("acct-pass","Current family parent password","password","current-password",'maxlength="72"')}
            ${field("acct-new","New password (6 or more characters)","password","new-password",PASS_FIELD)}
            ${field("acct-pass2","Type the new one again","password","new-password",PASS_FIELD)}
            ${formEnd("Change password")}
            <button class="link-btn" type="button" onclick="openAccount('manage')">⬅ Back</button></div>
        </form>`},
    owner:{title:()=>"👑 ChirpQuest team", html:()=>`
        <p class="small">For the ChirpQuest team only. The main password unlocks everything: every account and family,
            deleting accounts, and Bird Counts.</p>
        <form class="acct-form" data-action="parent">
            ${field("acct-pass","Main password","password","current-password",'maxlength="200"')}
            ${formEnd("Unlock")}
            <button class="link-btn" type="button" onclick="openAccount('parent')">⬅ Back</button></div>
        </form>`},
    parentsetup:{title:()=>"👑 Make the main password", html:()=>`
        <p class="small">There's no main password yet. <b>The ChirpQuest team</b> should make it, and keep it secret.
            It unlocks everything in Manage Accounts: every account and family, deleting accounts, and Bird Counts.</p>
        <form class="acct-form" data-action="parentsetup">
            ${field("acct-pass","Main password (6 or more characters)","password","new-password",PASS_FIELD)}
            ${field("acct-pass2","Type it again","password","new-password",PASS_FIELD)}
            ${formEnd("Make main password")}
            <button class="link-btn" type="button" onclick="openAccount('parent')">👨‍👩‍👧 I'm a family parent instead</button></div>
        </form>`},
    parentnotset:{title:()=>"👑 ChirpQuest team", html:()=>`
        <p>There's no main password yet. It can be made in Manage Accounts on <b>the computer that runs ChirpQuest</b>.</p>
        <div class="acct-actions"><button class="link-btn" type="button" onclick="openAccount('parent')">⬅ Back</button></div>`},
    parentpw:{title:()=>"🔑 Change main password", html:()=>`
        <form class="acct-form" data-action="parentpw">
            ${field("acct-pass","Current main password","password","current-password",'maxlength="200"')}
            ${field("acct-new","New main password (6 or more characters)","password","new-password",PASS_FIELD)}
            ${field("acct-pass2","Type the new one again","password","new-password",PASS_FIELD)}
            ${formEnd("Change main password")}
            <button class="link-btn" type="button" onclick="openAccount('manage')">⬅ Back</button></div>
        </form>`},
    manage:{title:()=>parentRole==="owner" ? "👑 Manage Accounts (ChirpQuest team)" : `👨‍👩‍👧 ${parentFamily.name}`, html:()=>{
        const owner=parentRole==="owner";
        return `
        <p class="small">${owner
            ? `You're on the ChirpQuest team, so you can manage every account and family, delete accounts, and start Bird Counts.`
            : `Your family code is <b class="family-code">${esc(parentFamily.code)}</b>. Kids type it in 👤 → 👨‍👩‍👧 Join a family
               (or when they sign up) to join your family.`}
            This page locks again when you close it, or after 15 minutes.
            Time limits are per day: type the minutes (30 is the shortest), or pick Unlimited.
            🚫 Sections turns parts of ChirpQuest off for one kid, 🏅 Badges takes away (or gives back) a badge,
            and 🔒 Lock screen pauses their ChirpQuest with a message from you. 🎂 Age makes Pip talk to match it
            (8 and under also get easier quiz questions).</p>
        <div class="acct-editor" id="parent-place">${placeBoxHtml(owner)}</div>
        ${owner ? `<div class="acct-editor" id="parent-count">${parentCountHtml()}</div>
            <details class="acct-editor" id="parent-ideas"><summary><b class="small" id="ideas-title">💡 Ideas from players</b></summary>
                <p class="small">Sent from ❓ How can I help? → 💡 How can we improve?</p><div id="ideas-list" class="small">Loading…</div></details>` : ""}
        ${owner && parentFamilies.length ? `<b class="small">👨‍👩‍👧 ${plural(parentFamilies.length,"family").replace("familys","families")}</b>
            <div class="acct-list">${parentFamilies.map(f=>`
            <div class="acct-row" data-family="${esc(f.name)}">
                <div class="acct-row-info"><b>👨‍👩‍👧 ${esc(f.name)}</b>
                    <span class="small">Code ${esc(f.code)} · ${plural(f.kids,"kid")} · made ${esc(f.created.slice(0,10))}</span></div>
                <div class="acct-row-btns"><button class="mini-btn" type="button" data-act="fam-reset">🔑 New parent password</button>
                    <button class="mini-btn danger" type="button" data-act="fam-delete">🗑️ Delete family</button></div>
            </div>`).join("")}</div><b class="small">👤 ${plural(parentAccounts.length,"account")}</b>` : ""}
        <div class="acct-list">${parentAccounts.map(a=>`
            <div class="acct-row" data-user="${esc(a.username)}">
                <div class="acct-row-info"><b>${esc(a.username)}</b>
                    <span class="small">Made ${esc(a.created.slice(0,10))} · ${plural(a.birds,"bird")} · ${plural(a.sightings,"sighting")}</span>
                    <span class="small">⏱️ ${a.daily_minutes ? `${a.daily_minutes} min a day` : "Unlimited time"} · ${a.used_today} min played today · 🎂 ${a.age ? "Age "+ageText(a.age) : "Age not set"}</span>
                    <span class="acct-row-tags">${owner && a.family ? `<span class="acct-tag fam">👨‍👩‍👧 ${esc(a.family)}</span>` : ""}
                        ${a.controls.lock ? '<span class="acct-tag">🔒 Screen locked</span>' : ""}
                        ${a.controls.blocked_tabs.length ? `<span class="acct-tag">🚫 ${plural(a.controls.blocked_tabs.length,"section")} off</span>` : ""}
                        ${a.controls.revoked_badges.length ? `<span class="acct-tag">🏅 ${plural(a.controls.revoked_badges.length,"badge")} taken away</span>` : ""}</span></div>
                <div class="acct-row-btns"><button class="mini-btn" type="button" data-act="time">⏱️ Time limit</button>
                    <button class="mini-btn" type="button" data-act="age">🎂 Age</button>
                    <button class="mini-btn" type="button" data-act="sections">🚫 Sections</button>
                    <button class="mini-btn" type="button" data-act="badges">🏅 Badges</button>
                    ${a.controls.lock ? '<button class="mini-btn" type="button" data-act="unlock">🔓 Unlock screen</button>'
                                      : '<button class="mini-btn" type="button" data-act="lock">🔒 Lock screen</button>'}
                    <button class="mini-btn" type="button" data-act="reset">🔑 New password</button>
                    ${a.family ? '<button class="mini-btn" type="button" data-act="unfamily">🚪 Remove from family</button>' : ""}
                    ${owner ? '<button class="mini-btn danger" type="button" data-act="delete">🗑️ Delete</button>' : ""}</div>
            </div>`).join("") || `<p class='muted'>${owner ? "No accounts yet." : "No kids in your family yet. Give them your family code!"}</p>`}</div>
        <p class="acct-error" id="acct-error" role="alert"></p>
        <div class="acct-actions"><button class="big-btn alt" type="button" onclick="closeAccount()">🔒 Lock and close</button>
            <button class="link-btn" type="button" onclick="openAccount('${owner ? "parentpw" : "familypw"}')">🔑 Change ${owner ? "main" : "family parent"} password</button></div>`;
    }},
};
async function openParent(){  // a family parent unlocks their family; the owner can make the owner password the first time
    try{ parentStatus=await getJSON("/api/parent/status"); }catch(e){}
    openAccount(!parentStatus.set && parentStatus.can_set_here ? "parentsetup" : "parent");
}
function openOwner(){  // 👑 only shown on the computer running ChirpQuest (ngrok visitors never see it)
    if(!parentStatus.here){ openAccount("parent"); return; }
    openAccount(parentStatus.set ? "owner" : "parentsetup");
}
const KID_VIEWS=["menu","rename","password","joinfamily"];
function openAccount(view){
    if(!account && KID_VIEWS.includes(view)) view="login";
    if(account && ["login","signup"].includes(view)) view="menu";
    accountView=view;
    $("account-title").textContent=ACCOUNT_VIEWS[view].title();
    $("account-body").innerHTML=ACCOUNT_VIEWS[view].html();
    $("account-modal").hidden=false;
    if(view==="manage") refreshCount();  // fresh 🐦 Bird Count box
    if(view==="manage" && parentRole==="owner") loadIdeas();  // 💡 ideas from players (👑 team only)
    setTimeout(()=>$("account-body").querySelector("input, button")?.focus(), 50);
}
function closeAccount(){
    if(["manage","parentpw","familypw"].includes(accountView)){  // closing Manage Accounts locks it
        postJSON("/api/parent/lock").then(()=>{ checkTime(); checkRules(); }); parentAccounts=[];
    }
    accountView=null; $("account-modal").hidden=true; $("account-body").innerHTML="";  // also wipes typed passwords
}
// Manage Accounts buttons: ⏱️ Time limit, 🚫 Sections, 🏅 Badges, 🔒 Lock screen, 🔑 New password and 🗑️ Delete
// (each one asks once more, or opens a small editor, before doing anything)
const PARENT_TABS={chat:"💬 Ask Pip", book:"📖 Bird Book", research:"🔎 Research", checklist:"✅ Checklist", photoid:"📷 Photo ID",
                   quiz:"🎯 Bird Quiz", puzzle:"🧩 Bird Puzzle", draw:"✏️ Draw Birds", showtime:"📺 Showtime",
                   events:"📰 Events & News", count:"🐦 Bird Count", prizes:"🏆 Prizes"};
const editorEnd=act=>`<div class="row"><button class="mini-btn" type="button" data-act="${act}">Save</button>
    <button class="mini-btn" type="button" data-act="cancel">Cancel</button></div>`;
function openEditor(row, html){
    row.querySelector(".acct-editor")?.remove();
    row.insertAdjacentHTML("beforeend", `<div class="acct-editor">${html}</div>`);
    row.querySelector(".acct-editor input, .acct-editor textarea")?.focus();
}
$("account-body").addEventListener("click", async e=>{
    const btn=e.target.closest("[data-act]"); if(!btn) return;
    if(btn.dataset.act.startsWith("count-")) return parentCountAction(btn);
    if(btn.dataset.act.startsWith("place-")) return placeAction(btn);
    const famRow=btn.closest("[data-family]"); if(famRow) return familyRowAction(btn, famRow);
    const row=btn.closest(".acct-row"), user=row.dataset.user, btns=row.querySelector(".acct-row-btns"), act=btn.dataset.act;
    const info=parentAccounts.find(a=>a.username===user);
    if(act==="cancel") return openAccount("manage");
    if(act==="sections") return openEditor(row, `<b class="small">Turn off for ${esc(user)} (🏠 Welcome always stays on):</b>
        <div class="checks">${Object.entries(PARENT_TABS).map(([id,label])=>`<label><input type="checkbox" value="${id}"
            ${info.controls.blocked_tabs.includes(id)?"checked":""}> ${label}</label>`).join("")}</div>${editorEnd("sections-save")}`);
    if(act==="badges") return openEditor(row, `<b class="small">Tick a badge to take it away from ${esc(user)}. It stays locked until you untick it.</b>
        <div class="checks">${info.badges.map(b=>`<label title="${b.have}/${b.goal}"><input type="checkbox" value="${b.id}"
            ${b.revoked?"checked":""} ${b.reached||b.revoked?"":"disabled"}> ${esc(b.emoji)} ${esc(b.name)}
            <span class="small">${b.revoked?"🚫":b.earned?"✅":`${Math.min(b.have,b.goal)}/${b.goal}`}</span></label>`).join("")}</div>
        <span class="small">✅ = earned · 🚫 = taken away · numbers = not earned yet (nothing to take away)</span>${editorEnd("badges-save")}`);
    if(act==="lock") return openEditor(row, `<b class="small">Pause ${esc(user)}'s ChirpQuest and show this message:</b>
        <textarea rows="2" maxlength="200" placeholder="Dinner time! 🍝 Come downstairs, please."></textarea>${editorEnd("lock-save")}`);
    if(act==="time"){
        const now=parentAccounts.find(a=>a.username===user)?.daily_minutes;
        btns.innerHTML=`<input class="mini-input" type="number" min="30" max="1440" step="1" placeholder="Minutes a day (30+)" value="${now||""}" aria-label="Minutes a day for ${esc(user)}">
            <button class="mini-btn" type="button" data-act="time-save">Save</button>
            <button class="mini-btn" type="button" data-act="time-unlimited">Unlimited</button>
            <button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        btns.querySelector("input").focus();
        return;
    }
    if(act==="age"){
        btns.innerHTML=`<select class="mini-input" aria-label="Age for ${esc(user)}"><option value="">Not set</option>
            ${[6,7,8,9,10,11,12,13].map(n=>`<option value="${n}" ${info.age===n?"selected":""}>${ageText(n)}</option>`).join("")}</select>
            <button class="mini-btn" type="button" data-act="age-save">Save</button>
            <button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        btns.querySelector("select").focus();
        return;
    }
    if(act==="unfamily"){
        btns.innerHTML=`<span class="small"><b>Take ${esc(user)} out of the ${esc(info.family)} family?</b> Their rules stay until someone changes them.</span>
            <button class="mini-btn danger" type="button" data-act="unfamily-yes">Yes, take them out</button><button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        return;
    }
    if(act==="delete"){
        btns.innerHTML=`<span class="small"><b>Delete ${esc(user)} and all their progress forever?</b></span>
            <button class="mini-btn danger" type="button" data-act="delete-yes">Yes, delete</button><button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        return;
    }
    if(act==="reset"){
        btns.innerHTML=`<input class="mini-input" type="password" autocomplete="new-password" placeholder="New password (6+)" maxlength="72" aria-label="New password for ${esc(user)}">
            <button class="mini-btn" type="button" data-act="reset-save">Save</button><button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        btns.querySelector("input").focus();
        return;
    }
    const typed=row.querySelector(".acct-row-btns input")?.value.trim() ?? "";
    const picked=row.querySelector(".acct-row-btns select")?.value ?? "";
    const ticked=[...row.querySelectorAll(".acct-editor input:checked")].map(i=>i.value);
    const message=row.querySelector(".acct-editor textarea")?.value.trim() ?? "";
    if(act==="time-save" && !typed) return $("acct-error").textContent="Type the minutes, or pick Unlimited.";
    const calls={
        "delete-yes":    ["/api/parent/delete",         {username:user}],
        "unfamily-yes":  ["/api/parent/family_remove",  {username:user}],
        "reset-save":    ["/api/parent/reset_password", {username:user, new_password:typed}],
        "time-save":     ["/api/parent/time_limit",     {username:user, minutes:Number(typed)}],
        "time-unlimited":["/api/parent/time_limit",     {username:user, minutes:null}],
        "age-save":      ["/api/parent/age",            {username:user, age:picked ? Number(picked) : null}],
        "sections-save": ["/api/parent/controls",       {username:user, blocked_tabs:ticked}],
        "badges-save":   ["/api/parent/controls",       {username:user, revoked_badges:ticked}],
        "lock-save":     ["/api/parent/controls",       {username:user, lock:{message}}],
        "unlock":        ["/api/parent/controls",       {username:user, lock:null}],
    };
    if(!calls[act]) return;
    btn.disabled=true;
    const d=await postJSON(...calls[act]);
    btn.disabled=false;
    if(d.error){
        if(d.error.startsWith("Parents only")) await openParent();  // 15 minutes are up
        $("acct-error").textContent=d.error; return;
    }
    setManage(d);
    if(act==="age-save" && account && account.username.toLowerCase()===user.toLowerCase()){ account.age=d.age; updateAge(); }
    if((act==="delete-yes" || act==="reset-save") && account && account.username.toLowerCase()===user.toLowerCase()){
        account=null;  // that kid was logged in on this computer
        if(mode==="normal") await setMode("demo"); else renderModeSwitch();
    }
    openAccount("manage");
    showToast({
        "delete-yes":`🗑️ Deleted ${user}.`,
        "unfamily-yes":`🚪 ${user} isn't in a family any more.`,
        "reset-save":`🔑 New password saved for ${user}.`,
        "time-save":`⏱️ ${user} can play ${d.minutes} minutes a day${Number(typed)<30 ? " (30 minutes is the shortest, so it was rounded up)" : ""}.`,
        "time-unlimited":`⏱️ ${user} has unlimited time.`,
        "age-save":picked ? `🎂 ${user} is ${ageText(Number(picked))}. Pip will talk to match it.` : `🎂 ${user}'s age isn't set.`,
        "sections-save":ticked.length ? `🚫 Turned off ${plural(ticked.length,"section")} for ${user}.` : `✅ Every section is on for ${user}.`,
        "badges-save":ticked.length ? `🏅 ${plural(ticked.length,"badge")} taken away from ${user}.` : `🏅 All of ${user}'s badges count again.`,
        "lock-save":`🔒 ${user}'s screen is locked.`,
        "unlock":`🔓 ${user}'s screen is unlocked.`,
    }[act]);
    checkRules();  // in case that kid is logged in on this computer
});

async function familyRowAction(btn, row){  // 👑 the owner's buttons for one family
    const name=row.dataset.family, btns=row.querySelector(".acct-row-btns"), act=btn.dataset.act;
    if(act==="cancel") return openAccount("manage");
    if(act==="fam-reset"){
        btns.innerHTML=`<input class="mini-input" type="password" autocomplete="new-password" placeholder="New parent password (6+)" maxlength="72" aria-label="New parent password for ${esc(name)}">
            <button class="mini-btn" type="button" data-act="fam-reset-save">Save</button><button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        return btns.querySelector("input").focus();
    }
    if(act==="fam-delete"){
        btns.innerHTML=`<span class="small"><b>Delete the ${esc(name)} family?</b> Its kids keep their accounts.</span>
            <button class="mini-btn danger" type="button" data-act="fam-delete-yes">Yes, delete</button><button class="mini-btn" type="button" data-act="cancel">Cancel</button>`;
        return;
    }
    const call = act==="fam-reset-save" ? ["/api/parent/family_reset", {name, new_password:btns.querySelector("input").value}]
               : act==="fam-delete-yes" ? ["/api/parent/family_delete", {name}] : null;
    if(!call) return;
    btn.disabled=true;
    const d=await postJSON(...call);
    btn.disabled=false;
    if(d.error){
        if(d.error.startsWith("Parents only")) await openParent();
        return $("acct-error").textContent=d.error;
    }
    setManage(d); openAccount("manage");
    showToast(act==="fam-reset-save" ? `🔑 New parent password saved for the ${name} family.` : `🗑️ Deleted the ${name} family. Its kids kept their accounts.`);
}

// ---------- 👪 parent rules: sections turned off, screen lock with a message, badges taken away ----------
// They only count in 💾 Normal mode, for the account they were set for. 🎬 Demo and other kids' accounts
// work like normal.
const inNormal=()=>!!account && mode==="normal";
try{ localStorage.removeItem("chirpquest_parent_rules"); localStorage.removeItem("chirpquest_times_up"); }catch(e){}  // old versions kept these after logging out
let parentRules={blocked_tabs:[], revoked_badges:[], lock:null};
async function checkRules(){
    let rules={blocked_tabs:[], revoked_badges:[], lock:null};
    if(inNormal()){
        try{ rules=await getJSON("/api/my_controls"); }catch(e){ return; }
        if(rules.error) return;
        if(!inNormal()) return;  // switched to Demo (or logged out) while waiting
    }
    const badgesChanged=JSON.stringify(rules.revoked_badges)!==JSON.stringify(parentRules.revoked_badges);
    parentRules=rules;
    $$(".nav-btn").forEach(b=>b.classList.toggle("blocked", parentRules.blocked_tabs.includes(b.dataset.tab)));
    const open=document.querySelector(".nav-btn.active")?.dataset.tab;
    if(open && parentRules.blocked_tabs.includes(open)) openTab("welcome");
    $("lock-text").textContent=parentRules.lock?.message || "Your grown-up paused ChirpQuest for now.";
    $("screen-lock").hidden=!parentRules.lock;
    if(badgesChanged && $("tab-prizes").classList.contains("active")) renderBadges();
}
const tabIsOff=name=>parentRules.blocked_tabs.includes(name);
setInterval(()=>{ if(inNormal() && document.visibilityState==="visible") checkRules(); }, 10000);

// ---------- ⏱️ daily play time (parents set it in Manage Accounts) ----------
// While a kid is in 💾 Normal mode and the page is showing, each minute counts toward their own daily limit.
let warnedLow=false;
async function checkTime(tick=false){
    let d=null;
    if(inNormal()){
        try{ d=await getJSON("/api/playtime",{method:tick?"POST":"GET"}); }catch(e){ return; }
        if(d.error || !inNormal()) d=null;
    }
    if(d && d.times_up) showTimesUp(); else hideTimesUp();
    const chip=$("time-left"), showChip=!!(d && d.limit!==null && !d.times_up);
    chip.hidden=!showChip;
    if(!showChip) return;
    chip.textContent=`⏱️ ${d.left} min left today`; chip.classList.toggle("low", d.left<=5);
    if(d.left<=5 && !warnedLow){ warnedLow=true; showToast(`⏰ Only ${plural(d.left,"minute")} left today!`); }
}
function showTimesUp(){
    $("times-up-text").textContent=`${account ? account.username+", you've" : "You've"} used all of today's ChirpQuest time. Come back tomorrow, the birds will be waiting! 🐦`;
    $("times-up").hidden=false;
}
function hideTimesUp(){ $("times-up").hidden=true; }
// ---------- 🐦 Join ChirpQuest: a friendly card, ONCE per browser, after 10 minutes in 🎬 Demo (Hana, Dec 13) ----------
// Close it with ✕ (or "No thanks") and keep playing in Demo; it never comes back. Logged-in kids never see it.
const JOIN_AFTER_MINUTES=10;
setInterval(()=>{
    if(mode!=="demo" || account || document.visibilityState!=="visible") return;
    try{
        if(localStorage.getItem("chirpquest_join_shown")) return;
        const mins=Number(localStorage.getItem("chirpquest_demo_minutes")||0)+1;
        localStorage.setItem("chirpquest_demo_minutes", mins);
        if(mins<JOIN_AFTER_MINUTES || !$("tour").hidden || !$("account-modal").hidden) return;  // not on top of the tour or a login box
        localStorage.setItem("chirpquest_join_shown","1");
    }catch(e){ return; }  // a browser that can't remember would show it every time, so never show it there
    $("join-nudge").hidden=false;
}, 60000);
function closeJoin(then){ $("join-nudge").hidden=true; if(then) openAccount(then); }
setInterval(()=>{ if(inNormal() && document.visibilityState==="visible") checkTime(true); }, 60000);
async function logOut(){
    await postJSON("/api/account/logout"); account=null; closeAccount();
    if(mode==="normal") await setMode("demo"); else renderModeSwitch();
    showToast("👋 Logged out. You're in 🎬 Demo mode.");  // (setMode already logged out, so this shows once)
}
const ACCOUNT_CALLS={
    login:   v=>["/api/account/login",  {username:v("acct-user"), password:v("acct-pass")}],
    signup:  v=>["/api/account/signup", {username:v("acct-user"), password:v("acct-pass"), family_code:v("acct-code")}],
    joinfamily:v=>["/api/account/join_family", {code:v("acct-code")}],
    family:   v=>["/api/family/login",  {name:v("acct-family"), password:v("acct-pass")}],
    familynew:v=>["/api/family/create", {name:v("acct-family"), password:v("acct-pass")}],
    familypw: v=>["/api/family/change_password", {password:v("acct-pass"), new_password:v("acct-new")}],
    rename:  v=>["/api/account/change", {password:v("acct-pass"), new_username:v("acct-user")}],
    password:v=>["/api/account/change", {password:v("acct-pass"), new_password:v("acct-new")}],
    parent:  v=>["/api/parent/login",   {password:v("acct-pass")}],
    parentsetup:v=>["/api/parent/setup", {password:v("acct-pass")}],
    parentpw:   v=>["/api/parent/change_password", {password:v("acct-pass"), new_password:v("acct-new")}],
};
$("account-body").addEventListener("submit", async e=>{
    e.preventDefault();
    const form=e.target, action=form.dataset.action, v=id=>$(id)?.value ?? "", btn=form.querySelector("[type=submit]");
    const say=msg=>{ $("acct-error").textContent=msg; };
    if($("acct-pass2") && v("acct-pass2")!==v($("acct-new") ? "acct-new" : "acct-pass")) return say("The two passwords don't match.");
    btn.disabled=true;
    const d=await postJSON(...ACCOUNT_CALLS[action](v));
    btn.disabled=false;
    if(d.error) return say(d.error);
    if(["parent","parentsetup","parentpw","family","familynew","familypw"].includes(action)){  // a grown-up is here
        setManage(d); openAccount("manage");
        const said={parentsetup:"👑 Main password made. Keep it secret!", parentpw:"🔑 Main password changed.",
                    familypw:"🔑 Family parent password changed.",
                    familynew:`🏠 Family made! Your family code is ${d.family?.code}. Give it to your kids.`}[action];
        if(said) showToast(said, null, action==="familynew" ? 12 : 4);
        return;
    }
    if(action==="joinfamily"){
        account=d.user; openAccount("menu");
        return showToast(`👨‍👩‍👧 You joined the ${account.family} family!`);
    }
    account=d.user; closeAccount();
    if(action==="login" || action==="signup"){
        await setMode("normal");
        showToast(action==="signup" ? `🐣 Welcome, ${account.username}! You're in 💾 Normal mode.` : `👋 Hi, ${account.username}! Your progress is loaded.`);
    }else{
        renderModeSwitch();
        showToast(action==="rename" ? `✏️ You're now ${account.username}.` : "🔑 Password changed.");
    }
});
$("account-btn").addEventListener("click",()=>openAccount(account ? "menu" : "login"));
$("account-modal").addEventListener("click",e=>{ if(e.target.id==="account-modal") closeAccount(); });
document.addEventListener("keydown",e=>{ if(e.key==="Escape" && !$("account-modal").hidden) closeAccount(); });

// small message at the bottom of the screen, with an optional Undo button
let cqToastTimer=null;
function showToast(text, undo, seconds){
    const t=$("cq-toast");
    t.innerHTML=`<span>${esc(text)}</span>${undo?'<button type="button">↩️ Undo</button>':""}`;
    if(undo) t.querySelector("button").addEventListener("click",()=>{ t.classList.remove("show"); undo(); });
    t.classList.add("show"); clearTimeout(cqToastTimer);
    cqToastTimer=setTimeout(()=>t.classList.remove("show"), (seconds || (undo ? 8 : 4))*1000);
}
// Bird of the Day: any of ~320 North Texas birds (not only the Bird Book). Normal = same bird all day,
// Demo = new on every refresh. Each mode's pick is remembered while the page is open.
async function showDailyBird(){
    try{
        if(!dailyPick[mode]) dailyPick[mode]=await getJSON("/api/bird_of_the_day?mode="+mode);
    }catch(e){ $("daily-bird").textContent="Couldn't pick a bird right now."; return; }
    const b=dailyPick[mode];
    if(b.loading) setTimeout(()=>{ if(dailyPick[mode]===b){ delete dailyPick[mode]; showDailyBird(); } }, 20000);  // 📍 new place: pick again once its birds are in
    dailyBird=b.bird_id ? birdById[b.bird_id] : null;  // in the Bird Book? then it has a cartoon + call
    $("daily-art").innerHTML = b.photo ? `<img src="${esc(b.photo)}" alt="${esc(b.name)}">` : (dailyBird ? birdArt(dailyBird) : "🐦");
    $("daily-bird").textContent=`${dailyBird?dailyBird.emoji+" ":""}${b.name}`;
    $("daily-extra").innerHTML=`<i>${esc(b.sci)}</i>`
        + (b.count ? ` · seen ${b.count.toLocaleString()} times ${b.where||"near DFW"}` : "")
        + (dailyBird ? ` · ⭐ in your Bird Book · <a href="#research" onclick="openResearch('${dailyBird.id}'); return false;">🔎 Research it</a>` : "")
        + (b.wiki ? ` · <a href="${esc(b.wiki)}" target="_blank" rel="noopener">Wikipedia</a>` : "")
        + (b.credit ? `<br><span style="font-size:0.85em;">📷 ${esc(b.credit)}</span>` : "");
}
function hearDailyBird(){  // works for any bird, even ones not in the Bird Book
    const b=dailyPick[mode]; if(!b) return;
    $("sound-bird-name").textContent=`${dailyBird?dailyBird.emoji+" ":"🐦 "}${b.name}`;
    playBirdCall(dailyBird || {taxon_id:b.taxon_id, name:b.name});
}
function askAboutDailyBird(){
    const b=dailyPick[mode]; if(!b) return;
    openTab("chat"); askPip(`Tell me about the ${b.name}! Where can I see one in North Texas?`);
}
$$(".mode-switch button").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
blankProgress();

// ---------- tabs ----------
$$(".nav-btn").forEach(btn => btn.addEventListener("click", () => openTab(btn.dataset.tab)));
function openTab(name){
    if(tabIsOff(name)){ showToast(`🔒 A grown-up turned off ${PARENT_TABS[name]} for you.`); return false; }
    if(!$("tab-"+name).classList.contains("active")) window.scrollTo(0,0);  // 📌 the menu follows you, so a new section starts at its top
    $$(".tab-content").forEach(c=>c.classList.remove("active"));
    $$(".nav-btn").forEach(b=>b.classList.toggle("active", b.dataset.tab===name));
    $("tab-"+name).classList.add("active");
    if(!pipMove) pipReact("flap",1300);
    history.replaceState(null, "", name==="welcome" ? location.pathname : "#"+name);  // shareable links like /#quiz
    if(name==="chat") setTimeout(()=>$("user-input")?.focus(),100);
    if(name==="prizes") renderBadges();
    if(name==="count") refreshCount(true);
    if(name==="events") loadEvents();
    if(name==="research" && researchMap) setTimeout(()=>researchMap.invalidateSize(),50);
    if(name==="puzzle" && pzMode==="picture" && !pz) newPuzzle();
    if(name==="puzzle" && pzMode!=="picture") setTimeout(paintMatch,50);  // lines need the cards' real positions
    if((name==="book" || name==="checklist") && mode==="normal") applyMonthOrder();  // your new sightings can move birds up
    if(name==="welcome" && birdMap) setTimeout(()=>birdMap.invalidateSize(),50);
    if(name==="welcome" && movieMap) setTimeout(()=>movieMap.invalidateSize(),50);
    if(name!=="welcome" && moviePlaying) stopMovie();  // 🎬 no movie playing where nobody can see it
}

// ---------- sound engine (Web Audio) + spectrogram ----------
let audioCtx=null, master=null, analyser=null, noiseBuf=null;
function getAudio(){
    if(!audioCtx){
        audioCtx=new (window.AudioContext||window.webkitAudioContext)();
        master=audioCtx.createGain(); master.gain.value=0.35;
        analyser=audioCtx.createAnalyser(); analyser.fftSize=1024; analyser.smoothingTimeConstant=0.2;
        master.connect(analyser); analyser.connect(audioCtx.destination);
        noiseBuf=audioCtx.createBuffer(1, audioCtx.sampleRate*2, audioCtx.sampleRate);
        const d=noiseBuf.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
    }
    if(audioCtx.state==="suspended") audioCtx.resume();
    return audioCtx;
}
function tone(t, f0, f1, dur, wave, vib, vibDepth, vol){
    const c=audioCtx, o=c.createOscillator(), g=c.createGain();
    o.type=wave; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(Math.max(30,f1), t+dur);
    if(vib){ const l=c.createOscillator(), lg=c.createGain(); l.frequency.value=vib; lg.gain.value=vibDepth; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t+dur); }
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol, t+Math.min(0.02,dur/4)); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+0.02);
}
function noiseBurst(t, freq, dur, q, vol){
    const c=audioCtx, src=c.createBufferSource(), bp=c.createBiquadFilter(), g=c.createGain();
    src.buffer=noiseBuf; bp.type="bandpass"; bp.frequency.value=freq; bp.Q.value=q;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol, t+Math.min(0.01,dur/4)); g.gain.exponentialRampToValueAtTime(0.0001, t+dur);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t, Math.random()*1.5, dur+0.05);
}
function mimicPhrase(){  // the mockingbird borrows bits of 3 other birds' calls, twice each
    const singers=shuffle(allBirds.filter(b=>!b.call.noise && !b.call.mimic && b.call.notes.length)).slice(0,3);
    return singers.flatMap(b=>{ const bit=b.call.notes.slice(0,3); return [...bit, ...bit]; });
}
// Real recordings: picked by the server from iNaturalist's best-rated Creative-Commons sounds.
// They play straight into the analyser, so the spectrogram draws exactly what you hear.
const MAX_CALL_SECONDS=10;
const decodedCalls=new Map();  // recording file → decoded audio, so a replay starts instantly
let currentCall=null, callToken=0;
let toastTimer=null;
function setSoundCredit(text, seconds){  // the credit shows on the Welcome card, and as a small note on every other tab
    const el=$("sound-credit"); if(el) el.textContent=text;
    const toast=$("now-playing"); toast.textContent=text; toast.classList.add("show");
    clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove("show"), (seconds||4)*1000+1500);
}
function stopCall(){ if(currentCall){ try{ currentCall.stop(); }catch(e){} currentCall=null; } }
async function playBirdCall(bird){
    if(!bird) return 0;
    pipReact("sing",4000);
    const c=getAudio(), token=++callToken;
    stopCall();
    const query = bird.id ? "bird="+encodeURIComponent(bird.id) : bird.taxon_id ? "taxon="+encodeURIComponent(bird.taxon_id) : null;
    setSoundCredit("⏳ Loading a real recording…");
    try{
        if(!query) throw new Error("no bird");
        const info=await getJSON("/api/sound?"+query);
        if(!info.file) throw new Error("no recording");
        let buf=decodedCalls.get(info.file);
        if(!buf){ buf=await c.decodeAudioData(await (await fetch(info.file)).arrayBuffer()); decodedCalls.set(info.file,buf); }
        if(token!==callToken) return 0;  // another sound was started while this one was loading
        const dur=Math.min(buf.duration, MAX_CALL_SECONDS), data=buf.getChannelData(0);
        let peak=0;  // even out loud and quiet recordings
        for(let i=0, end=Math.min(data.length, buf.sampleRate*dur); i<end; i+=4) peak=Math.max(peak, Math.abs(data[i]));
        const src=c.createBufferSource(), g=c.createGain(), t=c.currentTime+0.02, vol=Math.min(4, 0.8/Math.max(peak,0.01));
        src.buffer=buf;
        g.gain.setValueAtTime(vol,t); g.gain.setValueAtTime(vol,t+Math.max(0,dur-0.4)); g.gain.linearRampToValueAtTime(0.0001,t+dur);
        src.connect(g); g.connect(analyser);  // analyser → speakers, and the spectrogram reads it
        src.start(t,0,dur); currentCall=src;
        startSpectrogram(dur);
        setSoundCredit(`🎙️ ${bird.name ? bird.name+" — " : ""}real recording: ${info.credit || "an iNaturalist user"} · iNaturalist`, dur);
        return dur;
    }catch(e){
        if(token!==callToken) return 0;
        if(!bird.call) { setSoundCredit("No recording available right now."); return 0; }
        setSoundCredit("🎛️ No recording right now — playing ChirpQuest's made-up version instead.");
        return playSynthCall(bird);
    }
}
function playMysteryCall(id){  // quiz: same recording, but the credit note doesn't say which bird it is
    const b=birdById[id]; playBirdCall({id:b.id, call:b.call});
}
function playSynthCall(bird){  // the old made-up calls: a backup when a recording can't load (e.g. offline)
    if(!bird || !bird.call) return 0;
    const c=getAudio(), s=bird.call, p=0.93+Math.random()*0.14;  // tiny pitch wobble: never exactly the same twice
    const notes=s.mimic ? mimicPhrase() : s.notes;
    let t=c.currentTime+0.05;
    for(let r=0;r<(s.repeat||1);r++){
        for(const [f0,f1,dur,gap] of notes){
            if(s.noise) noiseBurst(t, f0*p, dur, s.q||4, s.vol||0.9);
            else tone(t, f0*p, f1*p, dur, s.wave||"sine", s.vib||0, s.vibDepth||0, s.vol||0.8);
            if(s.buzz) noiseBurst(t, s.buzz*p, dur, 2, 0.25);
            t+=dur+gap;
        }
        t+=s.rest ?? 0.25;
    }
    const seconds=t-c.currentTime; startSpectrogram(seconds); return seconds;
}
function playRandomBirdCall(){
    if(!allBirds.length) return;
    const b=allBirds[Math.floor(Math.random()*allBirds.length)];
    $("sound-bird-name").textContent=`${b.emoji} ${b.name}`;
    playBirdCall(b);
}
let specRunning=false, specUntil=0;
function startSpectrogram(seconds){ specUntil=Math.max(specUntil, performance.now()+seconds*1000+500); if(!specRunning){ specRunning=true; requestAnimationFrame(drawSpectrogram); } }
function drawSpectrogram(){
    const cv=$("spectrogram"), g=cv.getContext("2d"), w=cv.width, h=cv.height, col=3;
    g.drawImage(cv, -col, 0);  // scroll left, then paint the newest slice on the right
    const data=new Uint8Array(analyser.frequencyBinCount); analyser.getByteFrequencyData(data);
    const maxBin=Math.floor(data.length*Math.min(1, 9000/(audioCtx.sampleRate/2)));  // show 0–9 kHz
    for(let y=0;y<h;y++){
        const v=data[Math.floor((1-y/h)*maxBin)]/255;
        g.fillStyle = v<0.12 ? "#0f172a" : `hsl(${190-v*150},95%,${18+v*52}%)`;
        g.fillRect(w-col, y, col, 1);
    }
    if(performance.now()<specUntil) requestAnimationFrame(drawSpectrogram); else specRunning=false;
}
function meetPip(){ openTab("chat"); askPip("Hi Pip! Can you introduce yourself?"); }  // clicking Pip on the Welcome page

// ---------- facts ----------
async function loadFacts(){
    const list=$("facts-list");
    try{
        const d=await getJSON("/api/facts");
        list.innerHTML=d.facts.map(f=>`<li>${esc(f.text)}${f.bird_name?`<span class="fact-src">${esc(f.bird_name)} · <a href="${esc(f.source_url)}" target="_blank" rel="noopener">Wikipedia</a> · <a href="${esc(f.aab_url)}" target="_blank" rel="noopener">All About Birds ↗</a>${f.ai?" · ✨ kid-friendly rewrite":""}</span>`:""}</li>`).join("");
        if(d.loading) setTimeout(loadFacts, 5000);  // live facts are still being prepared — check again soon
    }catch(e){ list.innerHTML="<li>Pip couldn't fetch facts right now. Try again in a moment!</li>"; }
}

// ---------- bird holidays (Welcome banner) ----------
// Add ?date=2027-05-31 to the address to preview what the banner shows on any day.
async function loadHoliday(){
    try{
        const preview=new URLSearchParams(location.search).get("date");
        const d=await getJSON("/api/holiday"+(preview?"?date="+encodeURIComponent(preview):""));
        const h=d.today, minor=(d.minor||[]).map(m=>`${m.emoji} ${m.name}`).join(" and ");
        if(!h){  // minor bird day: just a small line. Otherwise: countdown to the next one
            $("banner-next").textContent = minor ? `🎈 Today is ${minor}!`
                : d.next ? `📅 Next bird holiday: ${d.next.emoji} ${d.next.name} — in ${d.next.days} day${d.next.days===1?"":"s"}` : "";
            return;
        }
        $("banner").classList.add("holiday");
        $("banner-title").textContent=`${h.emoji} Happy ${h.name}!`;
        $("banner-text").innerHTML=esc(h.message)+(h.link?` <a href="${esc(h.link)}" target="_blank" rel="noopener">Learn more ↗</a>`:"");
        $("banner-next").textContent = minor ? `🎈 Today is also ${minor}!` : "— from Pip the Cockatiel 🎉";
        if(h.photo && h.photo.url) $("banner-photo").innerHTML=`<img src="${esc(h.photo.url)}" alt="${esc(h.name)} bird photo"><div class="small">${esc(h.photo.credit)} · iNaturalist</div>`;
        setTimeout(()=>fireConfetti($("banner")),400);
    }catch(e){}
}

// ---------- 🦆 Migration alert (Welcome, under the holiday banner) ----------
// Birds that are suddenly much more common near you this month (arriving) or will be much less common next month
// (leaving soon). ?date=2027-04-10 in the address previews any day, like the holiday banner.
async function loadMigration(){
    const box=$("migration");
    try{
        const preview=new URLSearchParams(location.search).get("date");
        const d=await getJSON("/api/migration"+(preview?"?date="+encodeURIComponent(preview):""));
        if(d.loading){ setTimeout(loadMigration, 20000); return; }  // the birds near a new place are still downloading
        if(!d.arriving){ box.hidden=true; return; }
        const quiet=!d.arriving.length && !d.leaving.length;  // the strip (and its map link) stays on all year anyway
        const chip=m=>{
            const b=m.bird_id && birdById[m.bird_id];
            return b ? `<button class="mig-bird" type="button" onclick="openBookBird('${b.id}')" title="See it in the Bird Book">${birdFace(b)}${esc(b.name)}</button>`
                     : `<span class="mig-bird no-face">${esc(m.name)}</span>`;
        };
        const row=(label, list)=>list.length ? `<div class="mig-row"><span class="mig-label">${label}</span>${list.map(chip).join("")}</div>` : "";
        const busy=d.arriving.length+d.leaving.length>=6;
        movieMoving=[...d.arriving, ...d.leaving].filter(m=>m.taxon_id); renderMovieBirds();  // 🎬 they go first in the movie's bird menu
        const map = !d.birdcast ? ""
            : d.birdcast_live ? `🌙 Most birds migrate at night! <a href="${esc(d.birdcast)}" target="_blank" rel="noopener">See tonight's live migration map (BirdCast) ↗</a>`
            : `🗺️ <a href="${esc(d.birdcast)}" target="_blank" rel="noopener">BirdCast's migration map ↗</a> goes live again on ${esc(d.birdcast_next)}. Until then, you can replay past migration nights on it.`;
        box.innerHTML=`<h3>${busy ? "🦆 Migration alert! Lots of birds are on the move" : quiet ? "🏡 Migration is quiet" : "🍂 Birds on the move"} ${esc(d.where)}</h3>
            ${quiet ? `<p class="small" style="margin:4px 0;">Most birds are staying put in ${esc(d.month)}. Check back next month!</p>` : ""}
            ${row(`🛬 Arriving in ${esc(d.month)}:`, d.arriving)}
            ${row("🛫 Leaving soon:", d.leaving)}
            <p class="small" style="margin:6px 0 0;">${quiet ? "" : "From iNaturalist sightings within 50 miles: these birds get much more (or much less) common right about now. "}${map}</p>
            ${movieMoving.length ? `<p class="small" style="margin:4px 0 0;">🎬 <button class="mig-movie" type="button" onclick="watchMovie()">Watch them travel in the Migration Movie</button></p>` : ""}`;
        box.hidden=false;
    }catch(e){ box.hidden=true; }
}

// ---------- 🎬 Migration Movie (Hana, Dec 13) ----------
// A map of North America that plays through the year for one bird, with two kinds of map:
//  🧮 eBird (the default when its pictures exist on this computer): how many of the bird there probably are in each
//     27 km square, week by week (52 pictures per bird, made by ebird_maps.py from eBird Status & Trends).
//  📍 iNaturalist: a "heatmap" of where people saw the bird each month (only sightings other people agreed on),
//     drawn by iNaturalist straight into the map. Any bird works here.
// The next picture loads quietly while this one shows, then they fade into each other like a movie.
const MONTH_NAMES=["January","February","March","April","May","June","July","August","September","October","November","December"];
const MOVIE_STARS=["hummingbird","martin","kite","uplandsandpiper","junco","swallow"];  // Bird Book birds that travel far
const MOVIE_FRAME_MS={inat:1400, ebird:450};  // a month of iNaturalist, or a week of eBird
const EBIRD_LINK="https://science.ebird.org/en/status-and-trends";
let movieMap=null, movieLayer=null, movieYou=null, movieBird=null;  // movieBird: {src:"inat", taxon} or {src:"ebird", code}
let movieSrc="inat", ebirdMaps={birds:[], weeks:[]}, movieAt=new Date().getMonth()+1;  // movieAt: the month (or week) showing
let moviePlaying=false, movieRun=0, movieFrame=0, movieMoving=[];
const movieTaxa={};  // Bird Book id -> iNaturalist number
const sleep=ms=>new Promise(r=>setTimeout(r, ms));
const movieFrames=()=>movieSrc==="ebird" ? ebirdMaps.weeks.length : 12;
const shortDate=iso=>new Date(iso+"T12:00").toLocaleDateString([], {month:"short", day:"numeric"});
const movieLabel=i=>movieSrc==="ebird" ? "Week of "+shortDate(ebirdMaps.weeks[i-1]) : MONTH_NAMES[i-1];
function weekOf(date){  // which of eBird's 52 weeks a date falls in
    const doy=(date-new Date(date.getFullYear(),0,1))/86400000;
    return Math.max(1, Math.min(ebirdMaps.weeks.length, Math.floor(doy/7)+1));
}
function movieLayerFor(bird, i){
    const layer = bird.src==="ebird"
        ? L.imageOverlay(`/ebird_maps/${encodeURIComponent(bird.code)}/w${String(i).padStart(2,"0")}.png`, ebirdMaps.bounds,
            {opacity:0, className:"movie-layer", zIndex:5, attribution:`bird maps: <a href="${EBIRD_LINK}" target="_blank" rel="noopener">eBird Status and Trends</a>`})
        : L.tileLayer(`https://api.inaturalist.org/v1/heatmap/{z}/{x}/{y}.png?taxon_id=${bird.taxon}&month=${i}&quality_grade=research`,
            {opacity:0, className:"movie-layer", zIndex:5, maxZoom:18, attribution:'bird maps © <a href="https://www.inaturalist.org" target="_blank" rel="noopener">iNaturalist</a> users'});
    layer.cqReady=false; layer.once("load", ()=>layer.cqReady=true);
    return layer;
}

function renderMovieBirds(prefer){
    const sel=$("movie-bird"); if(!sel || !allBirds.length) return;
    const keep=prefer || sel.value;
    const opt=m=>`<option value="${m.bird_id ? "b:"+esc(m.bird_id) : "t:"+Number(m.taxon_id)}">${esc(m.name)}</option>`;
    sel.innerHTML = movieSrc==="ebird"
        ? `<optgroup label="🧮 Birds with eBird maps">${[...ebirdMaps.birds].sort((a,b)=>a.name.localeCompare(b.name))
              .map(b=>`<option value="e:${esc(b.code)}">${esc(b.name)}</option>`).join("")}</optgroup>`
        : (movieMoving.length ? `<optgroup label="🍂 On the move near you">${movieMoving.map(opt).join("")}</optgroup>` : "")
          + `<optgroup label="📖 Bird Book">${[...allBirds].sort((a,b)=>a.name.localeCompare(b.name)).map(b=>opt({bird_id:b.id, name:b.name})).join("")}</optgroup>`;
    const has=v=>[...sel.options].some(o=>o.value===v);
    const hummingbird = movieSrc==="ebird" ? "e:"+(ebirdMaps.birds.find(b=>b.bird_id==="hummingbird")?.code) : "b:hummingbird";
    // before you pick, it starts with a bird on the move near you (iNaturalist) or a hummingbird, a great traveler
    sel.value = (movieBird || prefer) && has(keep) ? keep
        : movieSrc==="inat" && movieMoving.length || !has(hummingbird) ? sel.options[0].value : hummingbird;
    $("movie-stars").innerHTML=MOVIE_STARS.map(id=>birdById[id]).filter(Boolean)
        .map(b=>`<button class="chip" type="button" data-movie="${b.id}" title="Play ${esc(b.name)}">${birdFace(b)}${esc(b.name)}</button>`).join("");
}
function movieValueFor(bookId){  // a Bird Book bird's value in the menu for this kind of map
    if(movieSrc!=="ebird") return "b:"+bookId;
    const e=ebirdMaps.birds.find(b=>b.bird_id===bookId);
    return e ? "e:"+e.code : null;
}
function setMovieSource(src, first=false){
    if(src===movieSrc && !first) return;
    stopMovie();
    const was=$("movie-bird").value;
    // stay at about the same time of year
    if(first) movieAt = src==="ebird" ? weekOf(new Date()) : new Date().getMonth()+1;
    else if(src==="ebird") movieAt=weekOf(new Date(new Date().getFullYear(), movieAt-1, 15));
    else movieAt=Number(ebirdMaps.weeks[movieAt-1].slice(5,7));
    movieSrc=src;
    $$("#movie-source .chip").forEach(c=>c.classList.toggle("on", c.dataset.src===src));
    $("movie-slider").max=movieFrames();
    $("movie-note").innerHTML = src==="ebird"
        ? `Darker = more birds. Cornell's computers worked this out from millions of eBird checklists, so it isn't fooled by lots of people looking in one place.
           Maps: <a href="${EBIRD_LINK}" target="_blank" rel="noopener">eBird Status and Trends</a> (data from ${esc(ebirdMaps.version)}), Cornell Lab of Ornithology.`
        : `Bright spots = places where people saw and shared this bird on iNaturalist that month. Watch them go north in spring and south in fall!
           ⚠️ A big bright spot can also mean lots of <i>people</i> out looking (big cities, or May, when everyone goes birding), not just lots of birds.`;
    // keep the same bird if the other map has it
    const book = was.startsWith("b:") ? was.slice(2) : was.startsWith("e:") ? ebirdMaps.birds.find(b=>"e:"+b.code===was)?.bird_id : null;
    renderMovieBirds(book ? movieValueFor(book) : null);
    showMovieAt(movieAt);
    if(movieMap) pickMovieBird($("movie-bird").value);
}
function startMovieWatch(){  // 🗺️ the map is made when you scroll to it, so it doesn't load pictures nobody sees
    const box=$("movie"); if(!box) return;
    setMovieSource("inat", true);
    getJSON("/api/ebird_maps").then(d=>{
        if(!d.birds || !d.birds.length) return;  // eBird's pictures aren't made on this computer: iNaturalist only
        ebirdMaps=d; $("movie-source").hidden=false; setMovieSource("ebird", true);
    }).catch(()=>{});
    if(!("IntersectionObserver" in window)) return initMovie();
    const io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)){ io.disconnect(); initMovie(); } }, {rootMargin:"200px"});
    io.observe(box);
}
function initMovie(){
    if(movieMap) return;
    if(!window.L){ $("movie-month").textContent="Map didn't load (offline?)"; return; }
    movieMap=L.map("movie-map", {scrollWheelZoom:false, minZoom:2, worldCopyJump:true}).fitBounds([[14,-130],[60,-60]]);  // North America
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:18, attribution:'&copy; OpenStreetMap contributors'}).addTo(movieMap);
    markMovieYou();
    pickMovieBird($("movie-bird").value);
}
function markMovieYou(){
    if(!movieMap || !ourPlace) return;
    const label=ourPlace.shared ? "📍 You" : "📍 Dallas–Fort Worth";
    if(!movieYou) movieYou=L.circleMarker([ourPlace.lat, ourPlace.lng], {radius:6, color:"#fff", weight:2, fillColor:"#0f766e", fillOpacity:1})
        .bindTooltip(label, {permanent:true, direction:"top", offset:[0,-6]}).addTo(movieMap);
    movieYou.setLatLng([ourPlace.lat, ourPlace.lng]).setTooltipContent(label);
}
async function pickMovieBird(val){
    if(!movieMap) return initMovie();  // it picks the bird in the menu
    let bird=null;
    if(val.startsWith("e:")) bird={src:"ebird", code:val.slice(2)};
    else if(val.startsWith("t:")) bird={src:"inat", taxon:Number(val.slice(2))};
    else{
        const id=val.slice(2);
        if(!movieTaxa[id]){
            try{ const d=await getJSON("/api/movie_bird?id="+encodeURIComponent(id)); if(d.taxon_id) movieTaxa[id]=d.taxon_id; }catch(e){}
        }
        if(movieTaxa[id]) bird={src:"inat", taxon:movieTaxa[id]};
    }
    if(!bird){ showToast("😕 Pip couldn't find that bird's map. Try again in a minute!"); return; }
    movieBird=bird;
    showMovieAt(movieAt);
}
// Shows one month (or week). It fades in once its picture is drawn (or after 6 seconds, so a slow picture can't stop the movie).
function showMovieAt(i, ready=null){
    movieAt=i; $("movie-slider").value=i; $("movie-month").textContent="🗓️ "+movieLabel(i);
    if(!movieMap || !movieBird || movieBird.src!==movieSrc) return Promise.resolve();
    const frame=++movieFrame, layer=ready || movieLayerFor(movieBird, i);
    if(!ready) layer.addTo(movieMap);
    $("movie-wait").hidden=false;
    return new Promise(res=>{
        let done=false;
        const finish=()=>{
            if(done) return; done=true;
            if(frame===movieFrame){  // still the newest picture: cross-fade
                const old=movieLayer; movieLayer=layer;
                layer.setOpacity(1); $("movie-wait").hidden=true;
                if(old && old!==layer){ old.setOpacity(0); setTimeout(()=>movieMap.removeLayer(old), 700); }
            }else setTimeout(()=>movieMap.removeLayer(layer), 0);  // you already moved on (a moment later: Leaflet is still busy with this layer's "load")
            res();
        };
        if(layer.cqReady) finish();
        else{ layer.once("load", finish); setTimeout(finish, 6000); }
    });
}
async function toggleMoviePlay(){
    if(moviePlaying){ stopMovie(); return; }
    if(!movieMap){ initMovie(); await sleep(300); }
    moviePlaying=true; $("movie-play").textContent="⏸️ Pause";
    const run=++movieRun;
    while(moviePlaying && run===movieRun){
        const next=movieAt%movieFrames()+1, bird=movieBird;
        const pre = bird && bird.src===movieSrc ? movieLayerFor(bird, next).addTo(movieMap) : null;  // 🎞️ load the next one while this one shows
        await sleep(MOVIE_FRAME_MS[movieSrc]);
        if(!moviePlaying || run!==movieRun || bird!==movieBird){ if(pre) movieMap.removeLayer(pre); if(moviePlaying && run===movieRun) continue; break; }
        await showMovieAt(next, pre);
    }
}
function stopMovie(){ moviePlaying=false; movieRun++; $("movie-play").textContent="▶️ Play"; }
function watchMovie(){  // from the 🍂 migration strip: play the first bird on the move (those come from iNaturalist)
    $("movie").scrollIntoView({behavior:"smooth", block:"center"});
    setMovieSource("inat");
    const sel=$("movie-bird"); sel.value=sel.options[0].value;
    stopMovie(); movieBird=null;
    if(!movieMap) initMovie(); else pickMovieBird(sel.value);
    setTimeout(toggleMoviePlay, 600);
}
$("movie-source").addEventListener("click", e=>{ const c=e.target.closest("[data-src]"); if(c) setMovieSource(c.dataset.src); });
$("movie-bird").addEventListener("change", e=>{ stopMovie(); pickMovieBird(e.target.value); });
$("movie-slider").addEventListener("input", e=>{ stopMovie(); showMovieAt(Number(e.target.value)); });
$("movie-stars").addEventListener("click", async e=>{
    const b=e.target.closest("[data-movie]"); if(!b) return;
    stopMovie();
    if(!movieValueFor(b.dataset.movie)) setMovieSource("inat");  // (every star has an eBird map, but just in case)
    $("movie-bird").value=movieValueFor(b.dataset.movie);
    if(!movieMap) initMovie(); else await pickMovieBird($("movie-bird").value);
    toggleMoviePlay();
});

// ---------- weather ----------
const WX={0:"☀️ Clear",1:"🌤️ Mostly clear",2:"⛅ Partly cloudy",3:"☁️ Cloudy",45:"🌫️ Foggy",48:"🌫️ Foggy",51:"🌦️ Drizzle",53:"🌦️ Drizzle",55:"🌦️ Drizzle",61:"🌧️ Rain",63:"🌧️ Rain",65:"🌧️ Heavy rain",71:"🌨️ Snow",73:"🌨️ Snow",75:"🌨️ Snow",80:"🌦️ Showers",81:"🌦️ Showers",82:"⛈️ Heavy showers",95:"⛈️ Thunderstorm",96:"⛈️ Thunderstorm",99:"⛈️ Thunderstorm"};
function clock(iso){ const [h,m]=iso.split("T")[1].split(":").map(Number); return `${(h%12)||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`; }
async function loadWeather(lat,lng){
    try{
        const u=`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code,wind_speed_10m&daily=sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=1`;
        const d=await getJSON(u);
        const temp=Math.round(d.current.temperature_2m), code=d.current.weather_code, wind=Math.round(d.current.wind_speed_10m);
        let score=100;
        if(code>=51&&code<80) score-=45; if(code>=80) score-=35; if(code>=95) score-=40; if(code===45||code===48) score-=20;
        if(wind>20) score-=30; else if(wind>12) score-=15; if(temp<35||temp>98) score-=25;
        score=Math.max(5,Math.min(100,score));
        const color=score>=80?"#22c55e":score>=55?"#eab308":score>=30?"#f97316":"#ef4444";
        const msg=score>=80?"Awesome birding weather! Grab your binoculars 🔭":score>=55?"Pretty good — birds are out there!":score>=30?"So-so. Try watching a window feeder.":"Stay cozy inside — perfect time for the Bird Quiz!";
        const sunriseH=Number(d.daily.sunrise[0].split("T")[1].split(":")[0]), nowH=new Date().getHours();
        const dawn=(nowH>=sunriseH && nowH<sunriseH+3) ? "<p class='small'>🌅 It's the dawn chorus — birds sing the most right now!</p>" : "";
        $("weather-box").innerHTML=`<div class="weather-big">${temp}°F</div><div>${WX[code]||"🌡️"} · 💨 ${wind} mph</div>
            <div class="meter"><div style="width:${score}%;background:${color};"></div></div>
            <b style="color:${color};">Birding score: ${score}/100</b><p style="margin:4px 0;font-size:0.88em;">${msg}</p>
            <p class="small" style="margin:0;">🌅 ${clock(d.daily.sunrise[0])} · 🌇 ${clock(d.daily.sunset[0])}</p>${dawn}`;
    }catch(e){ $("weather-box").textContent="Couldn't reach the weather service right now."; }
}

// ---------- live map (iNaturalist sightings) ----------
function seenWhen(date){  // "2026-11-05" → "Seen 2 days ago (Nov 5)": people often post sightings days later
    const d=new Date((date||"")+"T12:00:00"); if(isNaN(d)) return "Date unknown";
    const now=new Date(), days=Math.round((new Date(now.getFullYear(),now.getMonth(),now.getDate(),12)-d)/86400000);
    const ago=days<=0?"today":days===1?"yesterday":days+" days ago";
    return `Seen ${ago} (${d.toLocaleDateString("en-US",{month:"short",day:"numeric"})})`;
}
let birdMap=null, mapLayer=null, rangeCircle=null, mapState={lat:32.78,lng:-96.97,days:7,bookOnly:false}, lastSightings=null;
// 📍 Our place: the rough spot a grown-up shared in 👪 Manage Accounts (or Dallas–Fort Worth). Kids can't change it.
let ourPlace=null, placeFor=null;
async function loadPlace(){
    try{ ourPlace=await getJSON("/api/place"); }catch(e){ return; }
    placeFor=account ? account.username : "";
    const moved=ourPlace.lat!==mapState.lat || ourPlace.lng!==mapState.lng;
    mapState.lat=ourPlace.lat; mapState.lng=ourPlace.lng;
    $("map-place").textContent = ourPlace.shared ? "📍 Within 50 miles of you" : "📍 Dallas–Fort Worth (a grown-up can share your location in 👪 Manage Accounts)";
    $("events-from").textContent = ourPlace.shared ? "📍 Distances from your area" : "📍 Distances from Dallas–Fort Worth";
    renderEvents();
    loadWeather(ourPlace.lat, ourPlace.lng);
    if(birdMap && moved){
        birdMap.setView([mapState.lat,mapState.lng],9); loadSightings(); applyMonthOrder();  // 🗺️ the map moves too
        dailyPick={}; showDailyBird();  // 🐦 a Bird of the Day from the new place
        loadHotspots();  // 🏞️🚨 the best park and wow-birds near the new place
    }
    loadMigration();  // 🦆 birds arriving and leaving near the (new) place
    markMovieYou();   // 🎬 the "📍 You" dot on the Migration Movie
}
// 📍 Once a grown-up has shared the location, it updates itself when the device moves (Hana, Dec 13: no update button).
// Only in browsers where a grown-up already clicked "Allow": kids are never asked, and other browsers do nothing.
let placePermWatched=false;
async function autoPlace(){
    if(!ourPlace || !ourPlace.shared || !navigator.geolocation || !navigator.permissions) return;
    let perm;
    try{ perm=await navigator.permissions.query({name:"geolocation"}); }catch(e){ return; }
    if(!placePermWatched){  // if a grown-up says "Allow" later (or the browser is slow to say so), update right then
        placePermWatched=true;
        perm.addEventListener("change", ()=>{ if(perm.state==="granted") autoPlace(); });
    }
    if(perm.state!=="granted") return;
    navigator.geolocation.getCurrentPosition(async p=>{
        const d=await postJSON("/api/place/refresh",{lat:p.coords.latitude, lng:p.coords.longitude});
        if(d && d.moved) loadPlace();
    }, ()=>{}, {timeout:20000, maximumAge:600000});
}
setInterval(()=>{ if(!document.hidden) autoPlace(); }, 30*60000);  // every 30 minutes while the page is open
function initMap(){
    if(!window.L){ $("map-status").textContent="Map library didn't load (offline?)"; return; }
    birdMap=L.map("bird-map",{scrollWheelZoom:false}).setView([mapState.lat,mapState.lng],9);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; OpenStreetMap contributors · sightings © iNaturalist users'}).addTo(birdMap);
    mapLayer=L.layerGroup().addTo(birdMap);
    $$(".chip[data-days]").forEach(ch=>ch.addEventListener("click",()=>{
        $$(".chip[data-days]").forEach(c=>c.classList.toggle("on",c===ch));
        mapState.days=Number(ch.dataset.days); loadSightings();
    }));
    $("book-only-chip").addEventListener("click",e=>{ mapState.bookOnly=!mapState.bookOnly; e.currentTarget.classList.toggle("on",mapState.bookOnly); drawSightings(); });
    loadSightings(); loadHotspots();
    // Check for new sightings every 10 seconds, but only while the Welcome page is on screen
    setInterval(()=>{ if(!document.hidden && $("tab-welcome").classList.contains("active")) loadSightings(true); }, MAP_REFRESH_MS);
}
const MAP_REFRESH_MS=10000;
let sightingsKey="";
async function loadSightings(quiet){
    if(!quiet) $("map-status").textContent="loading sightings…";
    try{
        const r=await fetch(`/api/sightings?lat=${mapState.lat}&lng=${mapState.lng}&days=${mapState.days}`);
        if(!r.ok) throw new Error(r.status);
        const d=await r.json(), key=d.total+"|"+d.sightings.map(s=>s.link).join(",");
        // Only redraw when something changed, and never while someone is reading a pin's popup
        if(quiet && (key===sightingsKey || birdMap.getContainer().querySelector(".leaflet-popup"))){ showMapUpdated(); return; }
        sightingsKey=key; lastSightings=d; drawSightings();
    }catch(e){ if(!quiet) $("map-status").textContent="Couldn't load sightings right now."; }
}
function showMapUpdated(){
    const d=lastSightings; if(!d) return;
    const when={1:"today",7:"this week",30:"this month"}[d.days];
    const shown=d.sightings.filter(s=>!mapState.bookOnly||s.bird_id).length - (d.extra_count||0);
    const extra=d.extra_count ? ` + ${d.extra_count} more Bird Book birds` : "";
    $("map-status").textContent=`${d.total.toLocaleString()} bird sightings ${when} within ${Math.round(d.radius_km/1.609)} miles · showing ${shown} newest${extra} · updated ${new Date().toLocaleTimeString([], {hour:"numeric", minute:"2-digit", second:"2-digit"})}`;
}
// Map pins: a teal pin with the bird's cartoon face for Bird Book birds, a smaller gray "?" pin for every other bird.
// Each kind of pin is drawn once as an image and reused.
const pinIcons={};
function birdPinIcon(book){
    const key=book ? book.id : "?";
    if(!pinIcons[key]){
        const face = book
            ? `<svg x="19" y="13" width="62" height="62" viewBox="${book.face_vb}">${book.svg.replace(/^<svg[^>]*>/,"").replace(/<\/svg>\s*$/,"").replaceAll("__UID__","pin")}</svg>`
            : `<text x="50" y="59" text-anchor="middle" font-family="Arial,sans-serif" font-size="42" font-weight="bold" fill="#475569">?</text>`;
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><defs><clipPath id="pinFace"><circle cx="50" cy="44" r="31"/></clipPath></defs>`
            +`<path d="M50,117 C50,117 10,72 10,44 A40,40 0 1 1 90,44 C90,72 50,117 50,117 Z" fill="${book?"#14b8a6":"#cbd5e1"}" stroke="#1e293b" stroke-width="5" stroke-linejoin="round"/>`
            +`<circle cx="50" cy="44" r="31" fill="#fff"/><g clip-path="url(#pinFace)">${face}</g>`
            +`<circle cx="50" cy="44" r="31" fill="none" stroke="#1e293b" stroke-width="3"/></svg>`;
        const [w,h]=book ? [40,48] : [24,29];
        pinIcons[key]=L.icon({iconUrl:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg), iconSize:[w,h], iconAnchor:[w/2,h], popupAnchor:[0,-h+4]});
    }
    return pinIcons[key];
}
let birdListReloaded=false;
function drawSightings(){
    const d=lastSightings; if(!d) return;
    // A Bird Book bird this page doesn't know yet (birds were added while it was open)? Reload the bird list once, then redraw.
    if(!birdListReloaded && d.sightings.some(s=>s.bird_id && !birdById[s.bird_id])){
        birdListReloaded=true;
        fetch("/api/birds").then(r=>r.json()).then(list=>{ list.forEach(b=>{ if(!birdById[b.id]){ birdById[b.id]=b; allBirds.push(b); } }); drawSightings(); }).catch(()=>{});
    }
    mapLayer.clearLayers();
    if(rangeCircle) rangeCircle.remove();
    rangeCircle=L.circle(d.center,{radius:d.radius_km*1000,color:"#14b8a6",weight:1.5,fillOpacity:0.04,dashArray:"6 6"}).addTo(birdMap);
    const shown=d.sightings.filter(s=>!mapState.bookOnly||s.bird_id);
    shown.forEach(s=>{
        const book=s.bird_id?birdById[s.bird_id]:null;
        const marker=L.marker([s.lat,s.lng],{icon:birdPinIcon(book), zIndexOffset:book?100:0, title:s.name, alt:s.name});
        marker.bindPopup(`<div class="map-popup">${s.photo?`<img src="${esc(s.photo.replace("/square.","/small."))}" alt="">`:""}
            <b>${esc(s.name)}</b>${book?" ⭐":""}<br>📅 ${esc(seenWhen(s.date))}<br><span style="font-size:0.75em;color:#64748b;">${esc(s.credit)}</span><br>
            <a href="${esc(s.link)}" target="_blank" rel="noopener">See it on iNaturalist ↗</a></div>`);
        mapLayer.addLayer(marker);
    });
    showMapUpdated();
    const max=Math.max(1,...d.top.map(t=>t.count));
    $("top-list").innerHTML=d.top.map((t,i)=>`<li class="${t.bird_id?"book":""}">${i+1}. ${t.bird_id?esc(birdById[t.bird_id].emoji)+" ":""}${esc(t.name)} <b style="float:right;">${t.count}</b>
        <div class="top-bar" style="width:${Math.round(t.count/max*100)}%;"></div></li>`).join("") || "<li>No sightings yet — be the first!</li>";
}

// ---------- 🏞️ Best park this week + 🚨 Wow-bird nearby (Hana's picks, Dec 13) ----------
// The server works them out from this week's iNaturalist sightings within 50 miles (see /api/hotspots).
// The best park gets a green outline on the map, and each wow-bird gets an orange ★ pin.
let hotspots=null, hotspotLayer=null, wowMarkers=[], parkShape=null, hotspotsRetry=null;
async function loadHotspots(){
    const box=$("hotspots");
    clearTimeout(hotspotsRetry);
    try{
        const d=await getJSON("/api/hotspots");
        if(d.loading){
            box.innerHTML=`<div class="hot-card quiet">🔎 Pip is looking for this week's best park and any wow-birds…</div>`; box.hidden=false;
            hotspotsRetry=setTimeout(loadHotspots, 20000); return;
        }
        hotspots=d; renderHotspots(); drawHotspots();
    }catch(e){ box.hidden=true; }
}
function renderHotspots(){
    const d=hotspots, park=d.parks[0], month=MONTH_NAMES[new Date().getMonth()];
    const parkHtml = park ? `<div class="hot-card park"><h3>🏞️ Best park this week</h3>
            <button class="hot-name" type="button" onclick="showPark()">${esc(park.name)}</button>
            <p class="small"><b>${park.kinds} kinds of birds</b> seen there this week · ${park.miles} miles away</p>
            <div class="park-birds">${park.birds.slice(0,6).map(b=>`<span>${b.bird_id && birdById[b.bird_id] ? "⭐ " : ""}${esc(b.name)}</span>`).join("")}${park.kinds>6 ? `<span>+${park.kinds-6} more</span>` : ""}</div>
            ${d.parks.length>1 ? `<p class="small">Also busy: ${d.parks.slice(1).map(p=>`<a href="${esc(p.link)}" target="_blank" rel="noopener">${esc(p.name)}</a> (${p.kinds})`).join(", ")}</p>` : ""}
        </div>`
        : `<div class="hot-card quiet">🏞️ No park stands out this week yet. Check back in a few days!</div>`;
    const wowHtml = d.wow.length ? d.wow.map((w,i)=>`<div class="hot-card wow">
            ${w.photo ? `<img class="wow-photo" src="${esc(w.photo.replace("/square.","/small."))}" alt="${esc(w.name)}">` : ""}
            <div><h3>🚨 Wow-bird nearby!</h3>
            <button class="hot-name" type="button" onclick="showWow(${i})">${esc(w.name)}</button>
            <p class="small">${w.why==="rare" ? `Hardly ever seen within ${d.radius_miles} miles of you!`
                : `Usually not here in ${month}.${w.best_month ? ` It's seen most in ${esc(w.best_month)}.` : ""}`}</p>
            <p class="small">📅 ${esc(seenWhen(w.date))}${w.miles!=null ? ` · ${w.miles} miles away` : " · exact spot hidden to keep it safe"}</p></div>
        </div>`).join("")
        : `<div class="hot-card quiet">🔭 No wow-birds near you this week. Keep your eyes open: maybe <b>you</b> will find one!</div>`;
    $("hotspots").innerHTML=parkHtml+wowHtml; $("hotspots").hidden=false;
}
let wowIcon=null;
function wowPinIcon(){  // an orange pin with a white star
    if(!wowIcon){
        const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><path d="M50,117 C50,117 10,72 10,44 A40,40 0 1 1 90,44 C90,72 50,117 50,117 Z" fill="#f97316" stroke="#1e293b" stroke-width="5" stroke-linejoin="round"/>`
            +`<polygon points="50,18 58,36 78,38 63,52 67,72 50,62 33,72 37,52 22,38 42,36" fill="#fff" stroke="#1e293b" stroke-width="3" stroke-linejoin="round"/></svg>`;
        wowIcon=L.icon({iconUrl:"data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg), iconSize:[40,48], iconAnchor:[20,48], popupAnchor:[0,-44]});
    }
    return wowIcon;
}
function drawHotspots(){
    if(!birdMap || !hotspots) return;
    if(!hotspotLayer) hotspotLayer=L.layerGroup().addTo(birdMap);
    hotspotLayer.clearLayers(); wowMarkers=[]; parkShape=null;
    const park=hotspots.parks[0];
    if(park){
        const popup=`<div class="map-popup"><b>🏞️ ${esc(park.name)}</b><br>Best park this week: ${park.kinds} kinds of birds<br>
            <a href="${esc(park.link)}" target="_blank" rel="noopener">See it on iNaturalist ↗</a></div>`;
        parkShape = park.outline
            ? L.geoJSON(park.outline, {style:{color:"#16a34a", weight:3, fillColor:"#4ade80", fillOpacity:0.25}})
            : L.circle([park.lat, park.lng], {radius:800, color:"#16a34a", weight:3, fillColor:"#4ade80", fillOpacity:0.25});
        parkShape.bindPopup(popup).bindTooltip("🏞️ Best park this week").addTo(hotspotLayer);
    }
    hotspots.wow.forEach((w,i)=>{
        if(w.lat==null) return;
        wowMarkers[i]=L.marker([w.lat, w.lng], {icon:wowPinIcon(), zIndexOffset:1000, title:w.name, alt:w.name})
            .bindPopup(`<div class="map-popup">${w.photo?`<img src="${esc(w.photo.replace("/square.","/small."))}" alt="">`:""}
                <b>🚨 Wow-bird: ${esc(w.name)}</b><br>📅 ${esc(seenWhen(w.date))}<br><span style="font-size:0.75em;color:#64748b;">${esc(w.credit)}</span><br>
                <a href="${esc(w.link)}" target="_blank" rel="noopener">See it on iNaturalist ↗</a></div>`).addTo(hotspotLayer);
    });
}
function showPark(){
    if(!parkShape) return;
    $("bird-map").scrollIntoView({behavior:"smooth", block:"center"});
    const b=parkShape.getBounds();
    birdMap.flyToBounds(b, {maxZoom:14, padding:[30,30]});
    birdMap.once("moveend", ()=>parkShape.openPopup(b.getCenter()));
}
function showWow(i){
    const w=hotspots.wow[i], m=wowMarkers[i];
    if(!m){ window.open(w.link, "_blank", "noopener"); return; }  // its exact spot is hidden: show the sighting instead
    $("bird-map").scrollIntoView({behavior:"smooth", block:"center"});
    birdMap.flyTo(m.getLatLng(), 13);
    birdMap.once("moveend", ()=>m.openPopup());
}
setInterval(()=>{ if(!document.hidden && birdMap) loadHotspots(); }, 30*60000);  // new this week? (the server checks every 3 hours)

// ---------- chat (text is inserted safely, never as HTML) ----------
function addChatMsg(text, cls){ const c=$("chat-container"), div=document.createElement("div"); div.className="chat-msg "+cls; div.textContent=text; c.appendChild(div); c.scrollTop=c.scrollHeight; return div; }
function askPip(q){ if(tabIsOff("chat")) return; $("user-input").value=q; sendChatMessage(); }
async function sendChatMessage(){
    const input=$("user-input"), btn=$("send-btn"), text=input.value.trim(); if(!text) return;
    const c=$("chat-container");
    addChatMsg(text,"user-msg"); input.value=""; btn.disabled=true;
    const typing=document.createElement("div"); typing.className="typing-msg";
    typing.innerHTML='<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
    c.appendChild(typing); c.scrollTop=c.scrollHeight;
    try{
        pipReact("tilt",0);
        const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message:text, mode, age:playerAge})});  // Normal mode: Pip can see your progress
        const data=await r.json(); typing.remove(); addChatMsg(data.reply,"bot-msg");
        pipHide(); if(data.nap) pipReact("nap",6000);  // 😴 Pip's out of free uses
    }catch(e){ pipHide(); typing.remove(); addChatMsg("Chirp! Something ruffled my feathers. Try again?","bot-msg"); }
    finally{ btn.disabled=false; input.focus(); }
}

// ---------- ❓ How can I help? ----------
function addHelpMsg(text, cls){ const c=$("help-chat"), div=document.createElement("div"); div.className="chat-msg "+cls; div.textContent=text; c.appendChild(div); c.scrollTop=c.scrollHeight; return div; }
async function askHelp(q){  // Pip explains how the WEBSITE works (bird questions go to 💬 Ask Pip)
    const input=$("help-input"), btn=$("help-send"), text=(q||input.value).trim(); if(!text || btn.disabled) return;
    addHelpMsg(text,"user-msg"); input.value=""; btn.disabled=true;
    const c=$("help-chat"), typing=document.createElement("div"); typing.className="typing-msg";
    typing.innerHTML='<span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>';
    c.appendChild(typing); c.scrollTop=c.scrollHeight;
    const d=await postJSON("/api/help_chat",{message:text, mode, age:playerAge});
    typing.remove(); addHelpMsg(d.reply || ("⚠️ "+(d.error || "Chirp! Something ruffled my feathers. Please try again in a minute!")),"bot-msg");
    btn.disabled=false; input.focus();
}
async function sendFeedback(){  // 💡 an idea for the ChirpQuest team
    const box=$("feedback-text"), btn=$("feedback-send"), note=$("feedback-note"), text=box.value.trim();
    if(!text){ note.textContent="Write your idea first!"; return; }
    btn.disabled=true; note.textContent="📨 Sending…";
    const d=await postJSON("/api/feedback",{text});
    btn.disabled=false;
    if(d.error){ note.textContent="⚠️ "+d.error; return; }
    box.value=""; note.textContent="✅ Thank you! The ChirpQuest team got your idea. 🐦";
}
// 👑 The ChirpQuest team reads the ideas in Manage Accounts
async function loadIdeas(after){
    const list=$("ideas-list"); if(!list) return;
    let d; try{ d=after || await getJSON("/api/parent/feedback"); }catch(e){ list.textContent="Couldn't load the ideas."; return; }
    if(d.error){ list.textContent=d.error; return; }
    $("ideas-title").textContent=`💡 Ideas from players (${d.ideas.length})`;
    list.innerHTML=d.ideas.map(i=>`<div class="idea-row"><span class="small">${esc(new Date(i.sent*1000).toLocaleString())} ·
        ${i.username ? "👤 "+esc(i.username) : "no account"}${i.via_link ? " · 🌐 from a shared link" : ""}</span>
        <div>${esc(i.text)}</div>
        <button class="mini-btn danger" type="button" onclick="deleteIdea(${i.id})">🗑️ Delete</button></div>`).join("")
        || `<p class="muted">No ideas yet.</p>`;
}
async function deleteIdea(id){ loadIdeas(await postJSON("/api/parent/feedback/delete",{id})); }

// ---------- 🎬 Demo tour (from ❓ How can I help? → 🎬 Show me the demo tour) ----------
// Pip sits on the side and explains each section in a speech bubble. Two kinds of steps:
//  • explain: opens the section; its menu button glows.
//  • "Your turn!" (click: true): everything except Pip, the bubble and ONE button goes dull, and that button glows.
//    Click it to see what it does (then the bubble says "done"), or press ⏭ Skip this step.
// Sections a grown-up turned off are skipped. Esc stops the tour.
const firstCard=sel=>()=>document.querySelector(`#bird-grid .bird-page:not([style*="none"]) ${sel}`);
const TOUR=[
    {tab:"help", title:"Hi, I'm Pip! 👋", text:"Let me show you around ChirpQuest! Press Next ▶ to go on, ◀ Back to go back, or ✖ to stop any time."},
    {tab:"welcome", title:"🏠 Welcome", text:"This is the Welcome page. Every day there's a new Bird of the Day, plus fun bird facts, real bird sounds, a birding weather score and a live map of birds people just saw near you!"},
    {tab:"welcome", spot:()=>document.querySelector(".mode-switch"), title:"🎬 Demo or 💾 Normal?",
     text:"Up here you pick the mode. 🎬 Demo is for trying things out, and it starts over every time you refresh. 💾 Normal saves your birds and badges to your own account."},
    {tab:"welcome", click:true, spot:()=>$("account-btn"), title:"👤 Your turn: make an account",
     text:"Want to save your birds and badges? Click the glowing 👤 button to make your own account (don't use your real name!). Or press ⏭ Skip this step.",
     done:"Great! Fill in a username and a password, or close the window. When you're ready, press Next ▶."},
    {tab:"chat", title:"💬 Ask Pip", text:"In Ask Pip you can ask me ANY bird question, like \"Why do birds migrate?\" I answer in a few sentences."},
    {tab:"book", enter:()=>{ bookPage=0; applyBookFilter(); }, title:"📖 Bird Book", text:"The Bird Book has 95 North Texas birds, 12 on each page. Each one has a cartoon, a real photo, its call, key marks and a season chart."},
    {tab:"book", click:true, spot:firstCard(".bird-stage"), title:"📷 Your turn: see a real photo",
     text:"Click the glowing picture to switch from my cartoon to a real photo!",
     done:"That's a real photo, taken by a birder on iNaturalist! (If it says \"photo loading\", click it again in a second.) Press Next ▶."},
    {tab:"book", click:true, spot:firstCard(".card-buttons .mini-btn"), title:"🔊 Your turn: hear it",
     text:"Click the glowing 🔊 Call button to hear what this bird really sounds like.",
     done:"That's a real recording! Every bird in the Bird Book has one. Press Next ▶."},
    {tab:"book", click:true, spot:firstCard(".id-details summary"), title:"🔍 Your turn: How to ID it",
     text:"Click the glowing \"How to ID it\" to see the bird's size, how boys, girls and babies look, look-alike birds and where to look.",
     done:"Now you can tell it apart from look-alike birds like a real birder! Press Next ▶."},
    {tab:"book", click:true, spot:()=>document.querySelector("#book-pager-top .pager-btn:last-child:not([disabled])"), title:"📖 Your turn: flip the page",
     text:"Click the glowing Next ▶ button to flip to the next page of birds.",
     done:"See? 12 new birds! You can also click a page number. Press Next ▶ to keep going with the tour."},
    {tab:"checklist", title:"✅ Checklist", text:"Saw a bird outside? Check it off here! In 💾 Normal mode, every \"👀 I saw one!\" counts as one more sighting."},
    {tab:"photoid", title:"📷 Photo ID", text:"Show me a photo of a bird, or even your own drawing, and I'll try to guess which bird it is!"},
    {tab:"quiz", title:"🎯 Bird Quiz", text:"Test yourself with real photos, cartoons or bird sounds. Or try 🎲 Mix it up: dropdowns, put it in order, type the name and lots more!"},
    {tab:"puzzle", title:"🧩 Bird Puzzle", text:"Unscramble a mystery bird picture, match male birds with the females, or match the stages of a bird's life cycle!"},
    {tab:"draw", title:"✏️ Draw Birds", text:"Learn to draw any Bird Book bird, one easy step at a time."},
    {tab:"showtime", title:"📺 Showtime", text:"Watch a live bird cam and fun bird videos."},
    {tab:"events", title:"📰 Events & News", text:"Find real bird walks and programs near you, plus kid-friendly bird news."},
    {tab:"count", title:"🐦 Bird Count", text:"A live birding event! When the ChirpQuest team starts one, everyone logs the birds they see, chats about them, and the top 3 spotters win 🥇🥈🥉."},
    {tab:"prizes", title:"🏆 Prizes", text:"Here are all the badges. You earn them by spotting birds, playing games and doing research."},
    {tab:"help", spot:()=>$("help-safety"), title:"🛡️ Bird safety", text:"Before you go birding, read this! It tells you how to keep birds safe, and how to keep YOU safe too."},
    {tab:"help", title:"🎉 You finished the tour!", text:"Hooray, you did it! Come back to ❓ How can I help? any time to ask me how something works, or to send the ChirpQuest team an idea. Happy birding! 🐦"},
];
let tourAt=-1, tourDone=false, tourTarget=null, tourFrame=0;
function startTour(){
    const firstTime=!$("tour-pip").innerHTML;
    if(firstTime) $("tour-pip").innerHTML=$("help-pip").innerHTML.replaceAll("helpPip","tourPip");  // Pip's own copy
    $("tour").hidden=false;
    if(firstTime){
        const svg=$("tour-pip").querySelector("svg");
        // 🎉 for the last step: a second wing (behind his body) and happy closed eyes (^), hidden until he celebrates
        const wing=svg.querySelector(".mascot-wing"), body=svg.querySelector('ellipse[rx="27"]');
        if(wing && body){ const far=wing.cloneNode(true); far.setAttribute("class","pip-wing-far"); far.style.opacity="0.85"; body.before(far); }
        svg.querySelector(".mascot-eye")?.insertAdjacentHTML("afterend",
            '<path class="pip-eye-closed" d="M71,50 Q78,41 85,50" fill="none" stroke="#1e293b" stroke-width="2.8" stroke-linecap="round"/>');
        // trim the empty space around the drawing, so the whole box is Pip (room for the raised wings too)
        try{ const b=svg.getBBox(); svg.setAttribute("viewBox", `${b.x-14} ${b.y-2} ${b.width+16} ${b.height+4}`); }catch(e){}
    }
    showTourStep(0, 1);
}
function tourCelebrate(on){  // Pip's wings up + eyes closed, and confetti pours across the screen
    $("tour-pip").classList.toggle("celebrate", on);
    document.querySelector(".confetti-pour")?.remove();
    if(!on) return;
    const layer=document.createElement("div"); layer.className="confetti-pour";
    const colors=["#ef4444","#f97316","#eab308","#22c55e","#14b8a6","#0ea5e9","#a855f7","#ec4899"];
    for(let i=0;i<160;i++){
        const p=document.createElement("i");
        p.style.left=Math.random()*100+"vw"; p.style.background=colors[i%colors.length];
        p.style.animationDuration=(2.4+Math.random()*2.2)+"s"; p.style.animationDelay=(Math.random()*1.6)+"s";
        p.style.setProperty("--drift", (Math.random()*30-15)+"vw"); p.style.setProperty("--spin", (360+Math.random()*720)+"deg");
        if(i%3===0){ p.style.width="8px"; p.style.height="8px"; p.style.borderRadius="50%"; }
        layer.appendChild(p);
    }
    document.body.appendChild(layer);
    setTimeout(()=>layer.remove(), 6500);
}
function tourGo(dir){ showTourStep(tourAt+dir, dir); }
function tourClear(){
    cancelAnimationFrame(tourFrame);
    if(tourTarget) tourTarget.removeEventListener("click", tourClicked);
    tourTarget=null;
    ["top","bottom","left","right"].forEach(s=>$("tour-shade-"+s).hidden=true); $("tour-hole").hidden=true;
    $$(".tour-glow").forEach(el=>el.classList.remove("tour-glow"));
}
function showTourStep(i, dir){
    tourClear();
    for(;;){  // skip sections a grown-up turned off, and "your turn" steps whose button isn't there
        const s=TOUR[i];
        if(!s) break;
        if(!tabIsOff(s.tab)){
            openTab(s.tab); s.enter?.();
            if(!s.click || (s.spot && s.spot())) break;
        }
        i+=dir;
    }
    if(i<0) return showTourStep(0, 1);
    if(i>=TOUR.length) return endTour();
    const s=TOUR[i], spot=s.spot && s.spot();
    tourAt=i; tourDone=!s.click;
    document.querySelector(`.nav-btn[data-tab="${s.tab}"]`)?.classList.add("tour-glow");
    if(spot) spot.scrollIntoView({behavior:"smooth", block:"center"}); else window.scrollTo({top:0, behavior:"smooth"});
    if(s.click){ tourTarget=spot; spot.addEventListener("click", tourClicked); tourShade(); }
    else if(spot) spot.classList.add("tour-glow");
    $("tour-step").textContent=`Step ${i+1} of ${TOUR.length}`;
    $("tour-title").textContent=s.title; $("tour-text").textContent=s.text;
    const bubble=$("tour-bubble"); bubble.style.animation="none"; void bubble.offsetWidth; bubble.style.animation="";  // pop in again
    tourButtons();
    const finished=i===TOUR.length-1;
    if(finished !== $("tour-pip").classList.contains("celebrate")) tourCelebrate(finished);  // 🎉 the end of the tour
}
function tourButtons(){
    const last=tourAt===TOUR.length-1;
    $("tour-back").disabled=tourAt===0;
    $("tour-next").textContent=!tourDone ? "⏭ Skip this step" : last ? "✅ Finish" : "Next ▶";
    $("tour-next").className=tourDone ? "big-btn" : "big-btn alt";
}
function tourShade(){  // 4 dull panels around the button + a glowing ring; they follow the button when the page scrolls
    if(!tourTarget) return;
    // the Bird Book can re-sort itself (this month's order loads in the background), so always glow on whichever bird is first NOW
    const now=TOUR[tourAt]?.spot?.();
    if(now && now!==tourTarget && !tourDone){
        tourTarget.removeEventListener("click", tourClicked);
        tourTarget=now; tourTarget.addEventListener("click", tourClicked);
    }
    const r=tourTarget.getBoundingClientRect(), pad=6, W=innerWidth, H=innerHeight;
    const L=Math.max(0,r.left-pad), T=Math.max(0,r.top-pad), R=Math.min(W,r.right+pad), B=Math.min(H,r.bottom+pad);
    const place=(id,x,y,w,h)=>{ const el=$(id); el.hidden=false; Object.assign(el.style,{left:x+"px",top:y+"px",width:Math.max(0,w)+"px",height:Math.max(0,h)+"px"}); };
    place("tour-shade-top",0,0,W,T); place("tour-shade-bottom",0,B,W,H-B);
    place("tour-shade-left",0,T,L,B-T); place("tour-shade-right",R,T,W-R,B-T);
    place("tour-hole",L,T,R-L,B-T);
    tourFrame=requestAnimationFrame(tourShade);
}
function tourClicked(){  // they clicked the glowing button: show what happened, and let them go on
    const s=TOUR[tourAt];
    setTimeout(()=>{  // let the button do its thing first
        tourClear(); tourDone=true;
        document.querySelector(`.nav-btn[data-tab="${s.tab}"]`)?.classList.add("tour-glow");
        $("tour-text").textContent=s.done || "Nice! Press Next ▶."; tourButtons();
    }, 50);
}
function endTour(){ tourClear(); $("tour-pip").classList.remove("celebrate"); $("tour").hidden=true; tourAt=-1; }
document.addEventListener("keydown",e=>{ if(e.key==="Escape" && !$("tour").hidden && $("account-modal").hidden) endTour(); });

// ---------- bird book ----------
let bookFilter={habitat:"all", q:""};
function renderBook(){
    const grid=$("bird-grid"); grid.innerHTML="";
    allBirds.forEach(bird=>{
        const card=document.createElement("div");
        card.className="bird-page"+(checkedSet.has(bird.id)?" spotted":""); card.id="card-"+bird.id; card.dataset.id=bird.id;
        card.innerHTML=`
            <h3 class="bird-name-row"><span class="emoji-icon">${esc(bird.emoji)}</span> ${esc(bird.name)}</h3>
            <p class="sci-name" title="Scientific name">${esc(bird.inat)}${bird.visitor==="winter" ? ' <span class="visitor-tag">❄️ Winter visitor</span>'
                : bird.visitor==="summer" ? ' <span class="visitor-tag">☀️ Summer visitor</span>' : ""}</p>
            <div class="bird-stage" title="Tap to switch photo / cartoon" onclick="toggleView('${bird.id}')">
                <div class="bird-sprite-container" id="sprite-${bird.id}">${birdArt(bird)}</div>
                <img class="bird-photo" id="photo-${bird.id}" alt="Photo of a ${esc(bird.name)}">
                <span class="photo-tag" id="tag-${bird.id}">cartoon</span>
            </div>
            <div class="field-marks"><strong style="color:#0f766e;">Key Marks:</strong><ul>${bird.marks.map(m=>`<li>${esc(m)}</li>`).join("")}</ul></div>
            <details class="id-details"><summary>🔍 How to ID it</summary>
                <p><b>📏 Size:</b> ${esc(bird.id_info.size)}</p>
                <p><b>♂♀ Male, female &amp; young:</b> ${esc(bird.id_info.sexes)}</p>
                <p><b>👯 Look-alikes:</b> ${esc(bird.id_info.lookalike)}</p>
                <p><b>👀 Where to look:</b> ${esc(bird.id_info.where)}</p></details>
            <div class="season" id="season-${bird.id}">📅 …</div>
            <div class="card-buttons">
                <button class="mini-btn" onclick="playBirdCall(birdById['${bird.id}'])">🔊 Call</button>
                <button class="mini-btn" onclick="openDrawGuide('${bird.id}')">✏️ Draw it</button>
                <a class="mini-btn" href="${esc(bird.aab_url)}" target="_blank" rel="noopener" style="text-decoration:none;">All About Birds ↗</a>
            </div>
            <button class="mini-btn research-btn" type="button" onclick="openResearch('${bird.id}')">🔎 Research this bird</button>`;
        grid.appendChild(card);
    });
    applyBookFilter();
    // load photos and season charts only when a card scrolls into view
    const io=new IntersectionObserver(entries=>entries.forEach(en=>{
        if(!en.isIntersecting) return;
        io.unobserve(en.target);
        const b=birdById[en.target.dataset.id]; loadBirdPhoto(b); loadSeason(b);
    }),{rootMargin:"200px"});
    $$(".bird-page").forEach(c=>io.observe(c));
}
// 📖 Bird Book pages: 12 birds a page, in the same order as the cards (most seen this month first).
// Search and the habitat chips pick which birds count, then the page shows its 12. Flip with ◀ ▶ or the page numbers.
const BOOK_PER_PAGE=12;
let bookPage=0;
function applyBookFilter(){
    const q=bookFilter.q.toLowerCase(), matches=[];
    [...$("bird-grid").children].forEach(card=>{
        const b=birdById[card.dataset.id];
        const hay=(b.name+" "+b.marks.join(" ")+" "+b.inat).toLowerCase();
        if((bookFilter.habitat==="all"||b.habitat===bookFilter.habitat) && (!q||hay.includes(q))) matches.push(card);
        card.style.display="none";
    });
    const pages=Math.max(1, Math.ceil(matches.length/BOOK_PER_PAGE));
    bookPage=Math.min(Math.max(bookPage,0), pages-1);
    matches.slice(bookPage*BOOK_PER_PAGE, (bookPage+1)*BOOK_PER_PAGE).forEach(card=>card.style.display="");
    renderBookPager(matches.length, pages);
}
function renderBookPager(total, pages){
    const from=total ? bookPage*BOOK_PER_PAGE+1 : 0, to=Math.min(total,(bookPage+1)*BOOK_PER_PAGE);
    // page numbers: all of them if there are few, otherwise the first, the last and the ones near this page
    const nums=[...Array(pages).keys()].filter(i=>pages<=9 || i===0 || i===pages-1 || Math.abs(i-bookPage)<=2);
    let last=-1, numHtml="";
    for(const i of nums){
        if(i-last>1) numHtml+=`<span class="pager-gap">…</span>`;
        numHtml+=`<button type="button" class="pager-num${i===bookPage?" on":""}" data-page="${i}" aria-label="Page ${i+1}"
            ${i===bookPage?'aria-current="page"':""}>${i+1}</button>`;
        last=i;
    }
    const html = !total ? `<p class="muted">No birds match. Try another word or habitat!</p>` : `
        <button type="button" class="big-btn alt pager-btn" data-page="${bookPage-1}" ${bookPage===0?"disabled":""}>◀ Back</button>
        <div class="pager-mid"><div class="pager-nums">${numHtml}</div>
            <span class="small">Birds ${from}–${to} of ${total} · page ${bookPage+1} of ${pages}</span></div>
        <button type="button" class="big-btn pager-btn" data-page="${bookPage+1}" ${bookPage>=pages-1?"disabled":""}>Next ▶</button>`;
    for(const id of ["book-pager-top","book-pager-bottom"]){
        const nav=$(id); nav.innerHTML=html; nav.hidden = pages<=1 && total>0;
    }
    if(!total) $("book-pager-bottom").hidden=true;
}
function goBookPage(n, fromBottom){
    bookPage=n; applyBookFilter();
    if(fromBottom) $("book-pager-top").scrollIntoView({behavior:"smooth", block:"start"});  // back to the top of the new page
}
for(const id of ["book-pager-top","book-pager-bottom"])
    $(id).addEventListener("click",e=>{ const b=e.target.closest("[data-page]"); if(b && !b.disabled) goBookPage(+b.dataset.page, id==="book-pager-bottom"); });
document.addEventListener("keydown",e=>{  // ⬅️ ➡️ flip pages while the Bird Book is open (not while typing)
    if(!$("tab-book").classList.contains("active") || e.target.closest("input,textarea,select") || e.altKey || e.ctrlKey || e.metaKey) return;
    const prev=$("book-pager-top").querySelector(".pager-btn:first-child"), next=$("book-pager-top").querySelector(".pager-btn:last-child");
    if(e.key==="ArrowRight" && next && !next.disabled){ e.preventDefault(); goBookPage(bookPage+1); }
    if(e.key==="ArrowLeft" && prev && !prev.disabled){ e.preventDefault(); goBookPage(bookPage-1); }
});
$("book-search").addEventListener("input",e=>{ bookFilter.q=e.target.value.trim(); bookPage=0; applyBookFilter(); });
$$(".chip[data-habitat]").forEach(ch=>ch.addEventListener("click",()=>{
    $$(".chip[data-habitat]").forEach(c=>c.classList.toggle("on",c===ch));
    bookFilter.habitat=ch.dataset.habitat; bookPage=0; applyBookFilter();
}));
function loadBirdPhoto(bird){
    fetch("/api/photo?name="+encodeURIComponent(bird.inat)).then(r=>r.json()).then(d=>{
        if(d && d.url){ const img=$("photo-"+bird.id); img.dataset.src=d.url; }
    }).catch(()=>{});
}
function toggleView(id){  // cartoon first; the photo appears on tap
    const img=$("photo-"+id), sprite=$("sprite-"+id), tag=$("tag-"+id);
    if(!img.dataset.src){ tag.textContent="photo loading…"; return; }
    if(!img.src){ img.onload=()=>img.classList.add("loaded"); img.src=img.dataset.src; }
    const showPhoto=sprite.style.display!=="none";
    sprite.style.display=showPhoto?"none":"inline-block"; img.style.display=showPhoto?"block":"none";
    tag.textContent=showPhoto?"real photo · iNaturalist":"cartoon";
}
const MONTHS="JFMAMJJASOND";
async function loadSeason(bird, boxId){
    const box=$(boxId || "season-"+bird.id); if(!box) return;
    try{
        const d=await getJSON("/api/season?bird="+bird.id);
        if(!d.months) throw new Error();
        if(d.by_place && Math.max(...d.months)<=0){  // 📍 nobody near you has posted one (it still stays in the book)
            box.innerHTML=`📅 Nobody has reported one ${esc(d.where)} yet, but it stays in the Bird Book so you can learn about it!`;
            return;
        }
        const max=Math.max(1,...d.months), now=new Date().getMonth(), best=d.months.indexOf(Math.max(...d.months));
        const bars=d.months.map((v,i)=>{ const h=Math.max(2,Math.round(v/max*30)); return `<rect x="${i*16+2}" y="${32-h}" width="12" height="${h}" rx="2" fill="${i===now?"#f59e0b":"#5eead4"}"/><text x="${i*16+8}" y="43" font-size="8" text-anchor="middle" fill="#64748b">${MONTHS[i]}</text>`; }).join("");
        const names=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
        box.innerHTML=`📅 Easiest to spot ${esc(d.where||"in Texas")}: <b>${names[best]}</b><svg viewBox="0 0 194 44">${bars}</svg>`;
    }catch(e){ box.textContent="📅 season chart unavailable"; }
}

// ---------- "most seen this month" order for the Bird Book and the checklist ----------
// The server ranks the birds by how much people see them near our place this month, so the order changes by itself each month.
let monthOrder=null;
function sortListsByMonth(){
    if(!monthOrder) return;
    const rank=id=>{ const i=monthOrder.indexOf(id); return i<0 ? 9999 : i; };  // birds still loading go last
    for(const [boxId, prefix] of [["bird-grid","card-"], ["checklist-container","label-"]]){
        const box=$(boxId);
        [...box.children].sort((a,b)=>rank(a.id.slice(prefix.length))-rank(b.id.slice(prefix.length))).forEach(el=>box.appendChild(el));
    }
    applyBookFilter();  // the pages follow the new order
    fillDrawPick();     // and so does the ✏️ Draw Birds list
}
async function applyMonthOrder(){
    try{
        const d=await getJSON("/api/this_month?mode="+mode);  // Normal: your own sightings count too
        if(d.order.length){
            monthOrder=d.order; sortListsByMonth();
            const top=d.order.slice(0,3).map(id=>birdById[id]?.name).filter(Boolean).join(", ");
            const note = d.personal
                ? `📅 Sorted by what people see most ${d.where||"in Texas"} in ${d.month}, plus the birds YOU saw most in ${d.month}. Top right now: ${top}.`
                : `📅 Sorted by what people see most ${d.where||"in Texas"} in ${d.month} (the order updates every month). Top right now: ${top}.`;
            $("month-note").textContent=note; $("month-note-checklist").textContent=note;
        }
        if(!d.complete) setTimeout(applyMonthOrder, 15000);  // some birds' data is still loading
        renderHunt();
    }catch(e){}
}

// ---------- 🤔 "I saw a bird, but I don't know what it is" (top of ✅ Checklist) ----------
const mysteryAnswers={size:null, colors:[], doing:null};
function toggleMystery(){ const box=$("mystery-box"); box.hidden=!box.hidden; }
function openBookBird(id){  // 📖 jump to one bird's Bird Book page (by searching its name)
    openTab("book");
    $("book-search").value=birdById[id].name; bookFilter.q=birdById[id].name; bookPage=0; applyBookFilter();
    setTimeout(()=>$("card-"+id)?.scrollIntoView({behavior:"smooth", block:"center"}), 100);
}
document.addEventListener("click", e=>{
    const chip=e.target.closest(".mystery-pick .chip"); if(!chip) return;
    const row=chip.parentElement, q=row.dataset.q, v=chip.dataset.v;
    if(row.dataset.many){  // colors: tap as many as you like
        const on=!chip.classList.contains("on"); chip.classList.toggle("on", on);
        mysteryAnswers[q]=on ? [...mysteryAnswers[q], v] : mysteryAnswers[q].filter(x=>x!==v);
    }else{  // tap again to un-pick
        const on=!chip.classList.contains("on");
        row.querySelectorAll(".chip").forEach(c=>c.classList.remove("on")); chip.classList.toggle("on", on);
        mysteryAnswers[q]=on ? v : null;
    }
});
async function guessMystery(){
    const out=$("mystery-result");
    if(!mysteryAnswers.size || !mysteryAnswers.colors.length){
        out.innerHTML='<p class="small">🐦 Pip needs at least the size (question 1) and one color (question 2).</p>'; return;
    }
    $("mystery-go").disabled=true; out.innerHTML='<p class="small">🤔 Pip is thinking…</p>';
    const d=await postJSON("/api/describe_id", {...mysteryAnswers, notes:$("mystery-notes").value, mode});
    $("mystery-go").disabled=false;
    if(!d.matches || !d.matches.length){  // Hana's words for when Pip can't tell
        out.innerHTML=`<p>🐦 ${d.error ? esc(d.error)+" " : ""}Sorry, I couldn't figure that one out. Could you please try that again?
            Maybe look through the <a href="#" onclick="openTab('book');return false;">📖 Bird Book</a> for something close.</p>`;
        return;
    }
    out.innerHTML=`<p><b>🐦 Pip thinks it might be…</b></p>`+d.matches.map((m,i)=>{
        const b=m.bird_id && birdById[m.bird_id];
        const more = b ? `${spotButton(b)} <button class="mini-btn" type="button" onclick="openBookBird('${b.id}')">📖 See it in the Bird Book</button>`
            : `<a class="mini-btn" target="_blank" rel="noopener" href="https://www.allaboutbirds.org/guide/${encodeURIComponent(m.name.replace(/ /g,"_"))}">All About Birds ↗</a>
               <button class="mini-btn" type="button" data-name="${esc(m.name)}" onclick="askPipAbout(this.dataset.name)">💬 Ask Pip about it</button>`;
        return `<div class="mystery-match">${b ? birdFace(b) : '<span class="bird-face" style="display:grid;place-items:center;font-size:1.6rem;">❓</span>'}
            <div><b>${i+1}. ${esc(m.name)}</b>${m.near ? ` <span class="small">· people see it ${esc(d.where)} now</span>` : ""}
            ${m.why ? `<p class="small">✅ ${esc(m.why)}</p>` : ""}${m.check ? `<p class="small">🔍 To be sure: ${esc(m.check)}</p>` : ""}
            ${b ? "" : '<p class="small">This one isn\'t in our Bird Book yet.</p>'}<div>${more}</div></div></div>`;
    }).join("")+`<p class="small">Not it? Change your answers and ask again!</p>`;
}

// ---------- 🎯 Treasure Hunt (in 💬 Ask Pip) ----------
// Pip picks 5 birds that people see a lot near you this month and that you haven't spotted yet.
// The hunt stays the same all month (saved in this browser) until you finish it or tap 🔄 New hunt.
const HUNT_SIZE=5;
const HUNT_WHERE={backyard:"🏡 Look in yards, parks and near bird feeders.", water:"💧 Look near ponds, lakes and rivers.",
                  open:"🌾 Look over fields, roadsides and up in the sky.", night:"🌙 Listen at dusk or after dark."};
function huntTag(){ const n=new Date(); return n.getFullYear()+"-"+(n.getMonth()+1)+"@"+(ourPlace ? ourPlace.lat+","+ourPlace.lng : "dfw"); }
function pickHunt(){
    const pool=(monthOrder||[]).filter(id=>birdById[id] && !checkedSet.has(id)).slice(0,20);  // the 20 most-seen you still need
    const hunt={tag:huntTag(), ids:shuffle(pool).slice(0,HUNT_SIZE)};
    save("chirpquest_hunt", hunt);
    return hunt;
}
function newHunt(){ pickHunt(); renderHunt(); }
function renderHunt(){
    const list=$("hunt-list"); if(!list || !monthOrder || !allBirds.length) return;
    let hunt=store("chirpquest_hunt", null);
    if(!hunt || hunt.tag!==huntTag() || !hunt.ids.some(id=>birdById[id])) hunt=pickHunt();
    const ids=hunt.ids.filter(id=>birdById[id]), found=ids.filter(id=>checkedSet.has(id)).length;
    const near=ourPlace && ourPlace.shared ? "near you" : "around Dallas–Fort Worth";
    if(!ids.length){
        $("hunt-intro").textContent=`🏆 Wow! You've already spotted all the birds people see most ${near} this month. Try again next month!`;
        list.innerHTML=""; return;
    }
    $("hunt-intro").textContent = found===ids.length
        ? `🏆 You found all ${ids.length}! Pip is so proud of you. Tap 🔄 New hunt for more treasure.`
        : `Pip hid ${ids.length} birds that people are seeing ${near} this month. Can you find them? Found ${found} of ${ids.length}.`;
    list.innerHTML=ids.map(id=>{
        const b=birdById[id], got=checkedSet.has(id);
        return `<div class="hunt-item${got?" found":""}">${birdFace(b)}<div><b>${got?"✅ ":""}${esc(b.name)}</b>
            <p class="small">${HUNT_WHERE[b.habitat]||"👀 Keep your eyes open!"}</p>
            ${got ? '<span class="small">Found it! 🎉</span>'
                  : `<button class="mini-btn" type="button" onclick="huntHint('${id}')">💬 Pip's hint</button><button class="mini-btn" type="button" onclick="huntFound('${id}')">✅ Found it!</button>`}
        </div></div>`;
    }).join("");
}
function huntHint(id){
    askPip(`Treasure hunt! Give me 3 short tips for finding a ${birdById[id].name} this month: where to look, what it sounds like, and the best time of day.`);
    $("chat-container").scrollIntoView({behavior:"smooth", block:"center"});
}
async function huntFound(id){
    const was=store("chirpquest_hunt", {ids:[]}).ids.filter(i=>checkedSet.has(i)).length;
    const ok = mode==="normal" ? await addSighting(id) : await setSpotted(id, true);  // Pip still checks it makes sense
    if(!ok) return;
    renderHunt();
    const ids=store("chirpquest_hunt", {ids:[]}).ids;
    if(ids.length && ids.every(i=>checkedSet.has(i)) && was<ids.length) pipCheer("You found every bird in the Treasure Hunt! 🏆🎉");
}

// ---------- checklist ----------
// 🎬 Demo: tick and untick freely (nothing is saved). 💾 Normal: every "I saw one!" tap is one more sighting,
// saved to your account, so you can log the same bird (hello, Rock Pigeons!) again and again.
function seenText(id){ const n=seenCounts[id]||0; return n ? `Seen ${n}×` : "Not seen yet"; }
function renderChecklist(){
    const cl=$("checklist-container"), normal=mode==="normal"; cl.innerHTML="";
    $("checklist-help").innerHTML = normal
        ? "Saw a bird outdoors? Tap <b>👀 I saw one!</b> Every tap is one more sighting, so you can log the same bird again and again."
        : "Check off every bird as you spot them outdoors! 🎬 In Demo mode you can tick and untick freely. It all resets when you refresh.";
    allBirds.forEach(bird=>{
        const on=checkedSet.has(bird.id);
        cl.insertAdjacentHTML("beforeend", normal
            ? `<div class="check-item counter ${on?"checked":""}" id="label-${bird.id}">
                <span class="check-who">${birdFace(bird)}<span class="check-name">${esc(bird.name)}<span class="seen-count" id="seen-${bird.id}">${seenText(bird.id)}</span></span></span>
                <button class="mini-btn" onclick="addSighting('${bird.id}')">👀 I saw one!</button></div>`
            : `<label class="check-item ${on?"checked":""}" id="label-${bird.id}">
                <input type="checkbox" id="check-${bird.id}" ${on?"checked":""} onchange="setSpotted('${bird.id}', this.checked)">
                ${birdFace(bird)}<span>${esc(bird.name)}</span></label>`);
    });
    sortListsByMonth();
    updateChecklistProgress();
    renderHunt();
}
async function setSpotted(id, on){  // 🎬 Demo only
    if(on){  // 🧐 Pip checks the bird isn't too off the charts for this month
        let c={ok:true};
        try{ c=await getJSON("/api/sighting_check?bird="+encodeURIComponent(id)); }catch(e){}
        if(!c.ok){ if($("check-"+id)) $("check-"+id).checked=false; showToast(c.message, null, 14); return false; }
        if(c.note) showToast(c.note, null, 10);
    }
    if(on) checkedSet.add(id); else checkedSet.delete(id);
    if($("check-"+id)) $("check-"+id).checked=on;
    showSpotted(id, on);
    return true;
}
function showSpotted(id, on){
    $("label-"+id)?.classList.toggle("checked",on); $("card-"+id)?.classList.toggle("spotted",on);
    updateChecklistProgress();
    renderHunt();  // 🎯 the Treasure Hunt ticks it off too
}
async function addSighting(id){  // 💾 Normal only: one more sighting, saved to your account
    const d=await postJSON("/api/sighting",{bird_id:id});
    if(d.off_season){ showToast(d.error, null, 14); return false; }  // 🧐 Pip thinks that bird is too off the charts
    if(d.error){ showToast("⚠️ "+d.error); checkTime(); return false; }  // maybe time's up
    setSeen(id, d.seen);
    const b=birdById[id];
    showToast(`${d.note ? d.note+" " : ""}👀 ${b.emoji} ${b.name}: seen ${d.seen}×${d.seen===1?". A new bird for you! 🎉":""}`,
              ()=>undoSighting(id), d.note ? 12 : 8);
    return true;
}
async function undoSighting(id){  // for a wrong tap (works for 2 minutes)
    const d=await postJSON("/api/sighting/undo",{bird_id:id});
    if(d.error) return showToast("⚠️ "+d.error);
    setSeen(id, d.seen);
    showToast(`↩️ Took back one ${birdById[id].name} sighting.`);
}
function setSeen(id, n){
    if(n){ seenCounts[id]=n; checkedSet.add(id); } else { delete seenCounts[id]; checkedSet.delete(id); }
    if($("seen-"+id)) $("seen-"+id).textContent=seenText(id);
    showSpotted(id, n>0);
}
function spotButton(book){  // Photo ID's "I saw this bird" button
    // the button only changes if the sighting really counted (Pip might say it's too off the charts)
    if(mode==="normal") return `<button class="mini-btn" onclick="addSighting('${book.id}').then(ok=>{ if(ok) this.outerHTML='👀 Sighting added to your checklist!'; })">👀 I saw one! Add a sighting</button>`;
    return checkedSet.has(book.id) ? "✅ Already spotted."
        : `<button class="mini-btn" onclick="setSpotted('${book.id}',true).then(ok=>{ if(ok) this.outerHTML='✅ Added to your checklist!'; })">✅ Mark as spotted</button>`;
}
function updateChecklistProgress(){
    const total=allBirds.length||1, sightings=Object.values(seenCounts).reduce((a,n)=>a+n,0);
    $("checklist-progress-bar").style.width=Math.round(checkedSet.size/total*100)+"%";
    $("checklist-count").textContent=checkedSet.size;
    $("checklist-sightings").textContent = mode==="normal" ? ` · ${sightings} sighting${sightings===1?"":"s"} in all` : "";
}

// ---------- photo ID (Gemini vision) ----------
let pendingImage=null;
const dz=$("drop-zone");
$("photo-input").addEventListener("change",e=>handlePhotoFile(e.target.files[0]));
dz.addEventListener("dragover",e=>{ e.preventDefault(); dz.classList.add("drag"); });
dz.addEventListener("dragleave",()=>dz.classList.remove("drag"));
dz.addEventListener("drop",e=>{ e.preventDefault(); dz.classList.remove("drag"); handlePhotoFile(e.dataTransfer.files[0]); });
function resizeImage(file, max){  // shrink big phone photos before sending (faster + more private)
    return new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>{ const s=Math.min(1,max/Math.max(img.width,img.height)), cv=document.createElement("canvas");
            cv.width=Math.round(img.width*s); cv.height=Math.round(img.height*s);
            cv.getContext("2d").drawImage(img,0,0,cv.width,cv.height); URL.revokeObjectURL(img.src); resolve(cv.toDataURL("image/jpeg",0.85)); };
        img.onerror=reject; img.src=URL.createObjectURL(file);
    });
}
function showPreview(dataUrl){
    pendingImage=dataUrl; const p=$("id-preview"); p.src=dataUrl; p.style.display="block";
    $("drop-emoji").style.display="none"; $("drop-text").textContent="Tap to choose a different photo";
    $("identify-btn").disabled=false;
}
async function handlePhotoFile(file){
    if(!file || !file.type.startsWith("image/")) return;
    pendingSample=false;
    try{ showPreview(await resizeImage(file,800)); }catch(e){ $("id-result").innerHTML="<h3>Hmm…</h3><p>Pip couldn't open that picture. Try a JPG or PNG.</p>"; }
}
let idKind="bird";
$$(".chip[data-id-kind]").forEach(ch=>ch.addEventListener("click",()=>setIdKind(ch.dataset.idKind)));
function setIdKind(k){
    idKind=k;
    $$(".chip[data-id-kind]").forEach(c=>c.classList.toggle("on",c.dataset.idKind===k));
    $("sample-btn").textContent = k==="drawing" ? "🎲 Try a sample drawing" : "🎲 Try a sample photo";
}
async function cartoonPicture(bird, size=600, sky=false){  // turn a cartoon into an image (a sample "drawing", or a puzzle picture)
    const cv=document.createElement("canvas"); cv.width=cv.height=size; const g=cv.getContext("2d");
    if(sky){ const s=g.createLinearGradient(0,0,0,size); s.addColorStop(0,"#dbeafe"); s.addColorStop(0.65,"#f0fdf4"); s.addColorStop(1,"#bbf7d0"); g.fillStyle=s; }
    else g.fillStyle="#ffffff";
    g.fillRect(0,0,size,size);
    const svg=birdArt(bird).replace("<svg ",`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `);
    const url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml"}));
    try{ g.drawImage(await loadImage(url),0,0,size,size); } finally{ URL.revokeObjectURL(url); }
    return cv;
}
async function loadSamplePhoto(){
    const btn=$("sample-btn"); btn.disabled=true;
    try{
        if(idKind==="drawing"){
            const b=allBirds[Math.floor(Math.random()*allBirds.length)];
            showPreview((await cartoonPicture(b,600)).toDataURL("image/jpeg",0.9));
            $("id-result").innerHTML=`<h3>Sample drawing loaded!</h3><p class="muted">One of ChirpQuest's own cartoons. Can Pip tell which bird it is? (Samples don't count toward Master Artist — draw your own!)</p>`;
            pendingSample=true; return;
        }
        const d=await getJSON("/api/sample_photo"); if(d.image){ showPreview(d.image); pendingSample=true; }
        $("id-result").innerHTML=`<h3>Sample loaded!</h3><p class="muted">A real Texas bird photo from iNaturalist. Can you guess it before Pip does? (Samples don't count toward badges.)</p><p class="small">${esc(d.credit)}</p>`;
    }catch(e){} finally{ btn.disabled=false; }
}
let pendingSample=false;
function meter(score, label){
    const color=score>=75?"#22c55e":score>=45?"#eab308":"#f97316";
    return `<div class="meter"><div style="width:${score}%;background:${color};"></div></div><b style="color:${color};">${label}</b>`;
}
function askPipAbout(name){ openTab("chat"); askPip(`Tell me about the ${name}!`); }
async function identifyPhoto(){
    if(!pendingImage) return;
    const btn=$("identify-btn"), box=$("id-result"), sample=pendingSample; btn.disabled=true;
    box.innerHTML='<h3>Pip is looking closely… 🔍</h3><div class="skeleton"></div><div class="skeleton"></div>';
    try{
        const r=await fetch("/api/identify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:pendingImage, kind:idKind, mode})});
        const d=await r.json();
        if(d.error){ box.innerHTML=`<h3>Oops!</h3><p>${esc(d.error)}</p>`; return; }
        const book=d.bird_id?birdById[d.bird_id]:null;
        const askBtn=n=>`<button class="mini-btn" onclick="askPipAbout(${esc(JSON.stringify(n))})">💬 Ask Pip about it</button>`;
        if(d.kind==="other"){
            box.innerHTML=`<h3>🔎 What Pip sees</h3><p>${esc(d.what_it_is)}</p>
                ${d.bird_name?`<p>…and I spotted a bird in there: <b>${esc(d.bird_name)}</b>! ${askBtn(d.bird_name)}</p>`:""}
                <p><b>💡 Fun fact:</b> ${esc(d.fun_fact)}</p>`;
            return;
        }
        if(d.kind==="drawing"){
            if(!d.is_drawing){ box.innerHTML=`<h3>🤔 Hmm, I can't find a bird drawing</h3><p>${esc(d.fun_fact)}</p><p class="small">Is it a photo of a real bird? Pick "📷 A real bird" above.</p>`; return; }
            let art="";
            if(sample) art="<p class='small'>That was a sample — draw your own bird to earn Master Artist! ✏️</p>";
            else if(d.counts_for_art && artSet.has(book.id)) art=`<p>🎨 You already drew a ${esc(book.name)} — draw a <b>different</b> bird to earn more!</p>`;
            else if(d.counts_for_art){ artSet.add(book.id); saveProgress(); updateArtCount();
                art=`<p><b>🎨 +1 for Master Artist!</b> (${Math.min(artSet.size,10)}/10 different birds)${artSet.size===10?" 🏆 You're a Master Artist!":""}</p>`; fireConfetti(box); }
            else if(book) art=`<p>🎯 Score ${d.likeness_needed}+ to count toward Master Artist — try the tip above!</p>`;
            else art="<p class='small'>Draw a Bird Book bird to count toward Master Artist.</p>";
            box.innerHTML=`<h3>✏️ Your drawing looks like a ${esc(d.name)}!</h3>${meter(d.likeness,`Looks-like score: ${d.likeness}/100`)}
                <p><b>⭐ You got right:</b> ${esc(d.got_right)}</p><p><b>💡 Tip:</b> ${esc(d.tip)}</p>${art}
                ${book?`<button class="mini-btn" onclick="openDrawGuide('${book.id}')">✏️ See the step-by-step guide</button>`:""}`;
            return;
        }
        if(!d.is_bird){ box.innerHTML=`<h3>🤔 Hmm, no bird?</h3><p>${esc(d.fun_fact)}</p><p class="small">Is it a drawing? Pick "✏️ My drawing" above.</p>`; return; }
        if(!sample){ photoIds+=1; saveProgress(); }
        const conf=Math.max(0,Math.min(100,Number(d.confidence)||0));
        box.innerHTML=`<h3>${book?esc(book.emoji)+" ":"🐦 "}It looks like a ${esc(d.name)}!</h3>${meter(conf,`Pip is ${conf}% sure`)}
            <p><b>🔎 Clues:</b> ${esc(d.clues)}</p><p><b>💡 Fun fact:</b> ${esc(d.fun_fact)}</p>
            <p>${d.north_texas_count?`📍 Lives ${d.where||"near DFW"}: seen ${d.north_texas_count.toLocaleString()} times.`:`🧳 Hardly ever seen ${d.where||"near DFW"}: a rare visitor, or a bird from somewhere else!`} ${askBtn(d.name)}</p>
            ${book?`<p>This bird is in your Bird Book! ${spotButton(book)} <button class="mini-btn" type="button" onclick="openResearch('${book.id}')">🔎 Research this bird</button></p>`:""}
            <p class="small">AI can make mistakes — check the Bird Book to compare field marks!</p>`;
    }catch(e){ box.innerHTML="<h3>Oops!</h3><p>Pip couldn't reach the AI. Try again!</p>"; }
    finally{ btn.disabled=false; }
}

// ---------- quiz ----------
let quiz=null;
function startQuiz(mode){
    if(allBirds.length<4) return;
    const total = mode==="sound" ? 8 : 10;  // the Sound quiz is 8 questions (8/8 = a step toward Owl Ears)
    quiz={mode, n:0, total, score:0, streak:0, order:shuffle(allBirds).slice(0,total),
          kinds: mode==="mix" ? shuffle(MIX_KINDS.filter(k=>!youngKid()||!HARD_KINDS.includes(k))).slice(0,total) : null};  // 🎲 10 different kinds of questions
    nextQuestion();
}
async function nextQuestion(){
    if(quiz.mode==="mix") return nextMixQuestion();
    const stage=$("quiz-stage"), answer=quiz.order[quiz.n];
    const choices=shuffle([answer, ...shuffle(allBirds.filter(b=>b.id!==answer.id)).slice(0,youngKid()?2:3)]);  // 🎂 3 choices for younger kids
    stage.innerHTML=`<div class="quiz-hud"><span>Question ${quiz.n+1} / ${quiz.total}</span><span>⭐ ${quiz.score}</span><span>🔥 Streak ${quiz.streak}</span></div>
        <div class="quiz-picture" id="quiz-picture"><div class="skeleton" style="width:200px;height:200px;"></div></div><p class="small" id="quiz-credit"></p>
        <div class="quiz-choices">${choices.map(c=>`<button class="choice" data-id="${c.id}">${esc(c.name)}</button>`).join("")}</div>`;
    stage.querySelectorAll(".choice").forEach(b=>b.addEventListener("click",()=>answerQuestion(b.dataset.id)));
    const pic=$("quiz-picture");
    if(quiz.mode==="cartoon") pic.innerHTML=birdArt(answer);
    else if(quiz.mode==="sound"){ pic.innerHTML=`<button class="big-btn alt" style="font-size:1.3em;" onclick="playMysteryCall('${answer.id}')">🔊 Play the call again</button>`; playMysteryCall(answer.id); }
    else{
        try{ const d=await getJSON("/api/quiz_photo?bird="+answer.id);
             if(!d.url) throw new Error();
             pic.innerHTML=`<img src="${esc(d.url)}" alt="Mystery bird">`; $("quiz-credit").textContent=d.credit||"";
        }catch(e){ pic.innerHTML=birdArt(answer); $("quiz-credit").textContent="(photo unavailable — here's the cartoon!)"; }
    }
}
function answerQuestion(id){
    const answer=quiz.order[quiz.n], right=id===answer.id;
    $$(".choice").forEach(b=>{ b.disabled=true; if(b.dataset.id===answer.id) b.classList.add("right"); else if(b.dataset.id===id) b.classList.add("wrong"); });
    if(right){ quiz.score++; quiz.streak++; pipReact("hop"); } else quiz.streak=0;
    const stage=$("quiz-stage");
    stage.insertAdjacentHTML("beforeend",`<p style="font-weight:bold;color:${right?"#15803d":"#b91c1c"};">${right?"Correct! 🎉":"Not quite — it's the "+esc(answer.name)+"."} <span class="small">${esc(answer.marks[0])}</span></p>
        <button class="big-btn" id="quiz-next">${quiz.n+1<quiz.total?"Next ➜":"See my score 🏁"}</button>`);
    $("quiz-next").addEventListener("click",()=>{ quiz.n++; if(quiz.n<quiz.total) nextQuestion(); else finishQuiz(); });
}
function finishQuiz(){
    const s=quiz.score, stage=$("quiz-stage");
    const newBest=s>quizBest; if(newBest){ quizBest=s; $("quiz-best").textContent=s; }
    const perfect=s===quiz.total, part=s/quiz.total;
    let owl="";
    if(quiz.mode==="sound" && perfect){
        owlEars+=1;
        owl = owlEars===5 ? "<p><b>👂 You earned the OWL EARS badge — you can name birds just by listening!</b></p>"
            : `<p><b>👂 Perfect Sound quiz! ${Math.min(owlEars,5)}/5 toward the Owl Ears badge.</b></p>`;
    }else if(quiz.mode==="sound"){
        owl="<p class='small'>👂 Get all 8 right to count toward the Owl Ears badge.</p>";
    }
    if(newBest || (quiz.mode==="sound" && perfect)) saveProgress();
    const msg=perfect?"PERFECT! You're a bird genius! 🏆":part>=0.8?"Amazing birding skills! 🧠":part>=0.5?"Nice work — keep practicing! 🐤":"Every expert starts somewhere. Try the Bird Book, then play again! 📖";
    stage.innerHTML=`<p style="font-size:3em;margin:10px 0;">${part>=0.8?"🏆":part>=0.5?"🎉":"🐣"}</p><h2 style="color:#0f766e;">You scored ${s} / ${quiz.total}</h2><p>${msg}</p>
        ${owl}${newBest?"<p><b>🌟 New best score!</b></p>":""}<button class="big-btn" onclick="startQuiz('${quiz.mode}')">Play again</button>`;
    if(part>=0.8) fireConfetti(stage);
}

// ---------- 🎲 Mix it up: lots of kinds of questions ----------
// Each game picks 10 of these, in a random order. "truefalse" is in the list twice, so true-or-false comes up more often.
const MIX_KINDS=["drop-size","habitat","drop-season","type-cartoon","type-photo","drop-name",
                 "order-size","order-life","sex-photo","truefalse","truefalse","bigger","mark"];
const HARD_KINDS=["type-photo","drop-size","mark"];  // 🎂 kids 8 and under skip these (that still leaves 10 questions)
const HABITATS={backyard:"🏡 Backyard", water:"💧 Water", open:"🌾 Fields & Sky", night:"🌙 Night"};
// 🥚 A songbird's life cycle (used by the quiz and by the 🧩 Life Cycle matching puzzle)
const LIFE_CYCLE=[
    {key:"egg", emoji:"🥚", name:"Egg", text:["A parent sits on it to keep it warm while a baby bird grows inside.",
        "Lies in the nest and needs to stay warm for about two weeks before it hatches."]},
    {key:"hatchling", emoji:"🐣", name:"Hatchling", text:["Just broke out of its shell! Its eyes are closed and it has almost no feathers.",
        "Brand new and wobbly: it can't see yet and can barely hold its head up."]},
    {key:"nestling", emoji:"🐥", name:"Nestling", text:["Its eyes are open and feathers are starting to grow, but it still stays in the nest.",
        "Opens its beak super wide and begs every time a parent brings food to the nest."]},
    {key:"fledgling", emoji:"🐤", name:"Fledgling", text:["Has most of its feathers and just left the nest. It hops and flutters but can't fly well yet.",
        "Out of the nest on the ground or a low branch, while its parents stay nearby and feed it."]},
    {key:"adult", emoji:"🐦", name:"Adult", text:["Fully grown, with grown-up colors. It finds its own food and can build its own nest.",
        "Flies well, sings or calls to its flock, and can raise babies of its own."]},
];
// 📸 Real iNaturalist photos of 3 Bird Book birds at EVERY stage, so one round shows one kind of bird growing up.
// Picked by hand on Nov 3, 2026, and each one checked to really show that stage (iNaturalist only tags birds as
// egg / juvenile / adult, so a computer can't tell a hatchling from a fledgling). [observation id, photo, who, license]
const LIFE_PHOTOS={
    robin:{egg:[217328568,"384455728/medium.jpg","Kevin Tolan","CC BY-NC"], hatchling:[49652347,"78824052/medium.jpg","phiprime","CC BY-NC"],
           nestling:[69828184,"113398300/medium.jpeg","annem4g","CC BY-NC"], fledgling:[365595888,"667506030/medium.jpg","VeeLorelei","CC BY-NC"],
           adult:[2192693,"2541739/medium.jpg","roy pilcher","CC BY-NC"]},
    bluebird:{egg:[111528323,"188281517/medium.jpeg","Mila C.","CC BY"], hatchling:[348951353,"636490908/medium.jpg","kmoncure","CC BY-NC"],
           nestling:[173946878,"302136811/medium.jpeg","Kim Springer","CC BY-NC"], fledgling:[122880264,"208101140/medium.jpeg","Miguel A Mejias, PhD.","CC BY-NC"],
           adult:[10529245,"14657071/medium.jpeg","Marie Hosch","CC BY-NC"]},
    swallow:{egg:[291296535,"524049263/medium.jpg","Peter Mundale","CC BY-NC"], hatchling:[389805385,"714057043/medium.jpg","Nathan Wahler","CC BY-NC"],
           nestling:[91895934,"152075581/medium.jpg","Kyle Eaton","CC BY-NC"], fledgling:[13777850,"20316091/medium.jpeg","Kurt Steinbach","CC BY-NC"],
           adult:[150926924,"260335853/medium.jpg","Leslie S","CC BY-NC"]},
};
function lifePhoto(sp, stage){
    const [obs, file, who, lic]=LIFE_PHOTOS[sp][stage];
    return {url:"https://inaturalist-open-data.s3.amazonaws.com/photos/"+file, credit:`(c) ${who}, some rights reserved (${lic})`,
            link:"https://www.inaturalist.org/observations/"+obs};
}
function lifeCredits(sp){
    return "📸 Photos from iNaturalist: "+LIFE_CYCLE.map(s=>{ const p=lifePhoto(sp,s.key);
        return `<a href="${p.link}" target="_blank" rel="noopener">${s.name}</a> ${esc(p.credit)}`; }).join(" · ");
}
const LIFE_FACT="💡 If you find a fledgling hopping on the ground, it's usually OK: its parents are close by, still feeding it! "
    +"Not every bird grows up this way, though: baby ducks and Killdeer can walk and leave the nest just hours after hatching.";
function pickOne(a){ return a[Math.floor(Math.random()*a.length)]; }
function birdsBySize(n, must){  // n birds with clearly different sizes (each one at least 15% longer than the next)
    const out=must?[must]:[];
    for(const b of shuffle(allBirds)){
        if(out.length>=n) break;
        if(out.every(o=>Math.max(o.inches,b.inches)/Math.min(o.inches,b.inches)>=1.15)) out.push(b);
    }
    return out;
}
function mixHud(label){
    return `<div class="quiz-hud"><span>Question ${quiz.n+1} / ${quiz.total}</span><span class="mix-tag">${label}</span><span>⭐ ${quiz.score}</span><span>🔥 Streak ${quiz.streak}</span></div>`;
}
function mixPic(o){ return o.pic ? `<div class="quiz-picture small-pic">${o.pic}</div>${o.credit?`<p class="small">${esc(o.credit)}</p>`:""}` : ""; }
function mixDone(right, fb){  // every kind of question ends here: score it, explain, and show Next
    if(quiz.answered) return; quiz.answered=true;
    if(right){ quiz.score++; quiz.streak++; pipReact("hop"); } else quiz.streak=0;
    const stage=$("quiz-stage");
    stage.insertAdjacentHTML("beforeend",`<p style="font-weight:bold;color:${right?"#15803d":"#b91c1c"};">${right?"Correct! 🎉":"Not quite!"} <span class="small">${fb}</span></p>
        <button class="big-btn" type="button" id="quiz-next">${quiz.n+1<quiz.total?"Next ➜":"See my score 🏁"}</button>`);
    $("quiz-next").addEventListener("click",()=>{ quiz.n++; if(quiz.n<quiz.total) nextQuestion(); else finishQuiz(); });
    $("quiz-next").scrollIntoView({block:"nearest", behavior:"smooth"});
}
async function mixPhoto(b){  // a real photo of the bird, or its cartoon if the photo can't load
    try{ const d=await getJSON("/api/quiz_photo?bird="+b.id);
         if(d.url) return {pic:`<img src="${esc(d.url)}" alt="Mystery bird">`, credit:d.credit||""}; }catch(e){}
    return {pic:birdArt(b), credit:""};
}
// Buttons to click (o.choices = [{v, html}], o.answer = the right v)
function mixChoices(o){
    const stage=$("quiz-stage");
    stage.innerHTML=mixHud(o.label)+mixPic(o)+`<p class="mix-q">${o.q}</p>
        <div class="${o.grid||"quiz-choices"}">${o.choices.map(c=>`<button class="choice" type="button" data-v="${esc(c.v)}">${c.html}</button>`).join("")}</div>`;
    stage.querySelectorAll(".choice").forEach(btn=>btn.addEventListener("click",()=>{
        stage.querySelectorAll(".choice").forEach(x=>{ x.disabled=true; if(x.dataset.v===o.answer) x.classList.add("right"); else if(x===btn) x.classList.add("wrong"); });
        mixDone(btn.dataset.v===o.answer, o.fb);
    }));
}
// A sentence with a dropdown in it (o.options = [{v, t}])
function mixDropdown(o){
    const stage=$("quiz-stage");
    stage.innerHTML=mixHud(o.label)+mixPic(o)+`<p class="mix-q">${o.before}
        <select id="mix-select" class="mix-select" aria-label="Pick the answer"><option value="">— pick one —</option>${o.options.map(x=>`<option value="${esc(x.v)}">${esc(x.t)}</option>`).join("")}</select>
        ${o.after}</p><div class="mix-row"><button class="big-btn" type="button" id="mix-check" disabled>✅ Check</button></div>`;
    const sel=$("mix-select"), btn=$("mix-check");
    sel.addEventListener("change",()=>{ btn.disabled=!sel.value; });
    btn.addEventListener("click",()=>{
        const ok=sel.value===o.answer; sel.disabled=btn.disabled=true; sel.classList.add(ok?"right":"wrong"); mixDone(ok,o.fb);
    });
}
// ⌨️ Type the bird's name. Small typos are fixed to the closest Bird Book bird; way-off answers aren't guessed.
function normName(s){ return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/['’`]/g,"").replace(/[^a-z]+/g," ").trim(); }
function editDistance(a,b){  // how many letters to add, remove or change to turn a into b
    let prev=[...Array(b.length+1).keys()];
    for(let i=1;i<=a.length;i++){
        const cur=[i];
        for(let j=1;j<=b.length;j++) cur[j]=Math.min(prev[j]+1, cur[j-1]+1, prev[j-1]+(a[i-1]===b[j-1]?0:1));
        prev=cur;
    }
    return prev[b.length];
}
let nameIndex=null;
function buildNameIndex(){  // every full name, plus short names like "cardinal" when only ONE bird has them
    const tails=n=>{ const w=normName(n).split(" "); return w.slice(1).map((_,k)=>w.slice(k+1).join(" ")); };
    const shortCount={}, idx=[];
    allBirds.forEach(b=>tails(b.name).forEach(t=>shortCount[t]=(shortCount[t]||0)+1));
    allBirds.forEach(b=>{
        idx.push({b, s:normName(b.name).replace(/ /g,"")});
        tails(b.name).forEach(t=>{ const s=t.replace(/ /g,""); if(shortCount[t]===1 && s.length>=3) idx.push({b, s}); });
    });
    return {idx, shortCount};
}
function guessBird(text){
    nameIndex=nameIndex||buildNameIndex();
    const t=normName(text);
    if((nameIndex.shortCount[t]||0)>1) return {ask:true, count:nameIndex.shortCount[t]};  // "hawk": which hawk?
    const s=t.replace(/ /g,"");
    if(s.length<3) return null;
    const best={};
    for(const e of nameIndex.idx){
        const d=editDistance(s,e.s), cur=best[e.b.id];
        if(!cur||d<cur.d) best[e.b.id]={b:e.b, d, len:e.s.length};
    }
    const [top,next]=Object.values(best).sort((x,y)=>x.d-y.d);
    if(!top || top.d>Math.max(1,Math.floor(top.len*0.3))) return null;  // too far from every bird name
    if(next && next.d===top.d) return null;                              // two birds just as close: can't tell
    return {bird:top.b, exact:top.d===0};
}
function mixType(o){
    const stage=$("quiz-stage"), b=o.bird;
    stage.innerHTML=mixHud("⌨️ Type it!")+mixPic(o)+`<p class="mix-q">Which bird is it? Type its name:</p>
        <div class="mix-row"><input id="mix-input" class="mix-input" type="text" autocomplete="off" spellcheck="false" maxlength="40" placeholder="Like: Blue Jay" aria-label="Bird name">
        <button class="big-btn" type="button" id="mix-check">✅ Check</button></div>
        <p class="small" id="mix-hint" role="status">Small typos are OK: Pip will figure out what you meant!</p>`;
    const inp=$("mix-input"), btn=$("mix-check");
    const go=()=>{
        if(quiz.answered) return;
        const text=inp.value.trim();
        if(!text){ $("mix-hint").textContent="Type a bird name first!"; return; }
        const g=guessBird(text);
        if(g && g.ask){ $("mix-hint").textContent=`🤔 There are ${g.count} kinds of "${text}" in the Bird Book. Which one? Type the whole name.`; return; }
        const ok=!!g && g.bird.id===b.id;
        inp.disabled=btn.disabled=true; inp.classList.add(ok?"right":"wrong");
        let fb;
        if(ok) fb = g.exact ? `It's the ${esc(b.name)}!` : `I think you meant the <b>${esc(b.name)}</b>. Spelled right, it's "${esc(b.name)}".`;
        else if(g) fb = `"${esc(text)}" sounds like the ${esc(g.bird.name)}, but this one is the <b>${esc(b.name)}</b>.`;
        else fb = `Pip doesn't know a bird called "${esc(text)}" 🤔. This one is the <b>${esc(b.name)}</b>.`;
        mixDone(ok, fb+" "+esc(b.marks[0])+".");
    };
    btn.addEventListener("click",go);
    inp.addEventListener("keydown",e=>{ if(e.key==="Enter") go(); });
    setTimeout(()=>inp.focus({preventScroll:true}),50);
}
// 🔢 Put it in order: drag the rows, or use ⬆️ ⬇️ (o.items = [{key, art, name}], o.answer = keys in the right order)
function mixOrder(o){
    const stage=$("quiz-stage");
    let items; do{ items=shuffle(o.items); }while(items.every((it,i)=>it.key===o.answer[i]));  // never start already right
    stage.innerHTML=mixHud("🔢 Put it in order")+`<p class="mix-q">${o.q}</p><p class="small">Drag them, or use the ⬆️ ⬇️ buttons.</p>
        <ol class="order-list" id="order-list">${items.map(it=>`<li class="order-item" draggable="true" data-key="${esc(it.key)}">
            <span class="order-num"></span><span class="order-art">${it.art}</span><span class="order-name">${esc(it.name)}</span>
            <span class="order-btns"><button class="mini-btn" type="button" data-move="up" aria-label="Move up">⬆️</button><button class="mini-btn" type="button" data-move="down" aria-label="Move down">⬇️</button></span></li>`).join("")}</ol>
        <div class="mix-row"><button class="big-btn" type="button" id="mix-check">✅ Check</button></div>`;
    const list=$("order-list"), number=()=>[...list.children].forEach((li,i)=>li.querySelector(".order-num").textContent=i+1);
    number();
    list.addEventListener("click",e=>{
        const btn=e.target.closest("[data-move]"); if(!btn||quiz.answered) return;
        const li=btn.closest("li");
        if(btn.dataset.move==="up" && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
        if(btn.dataset.move==="down" && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
        number();
    });
    let dragged=null;
    list.addEventListener("dragstart",e=>{ dragged=e.target.closest("li"); if(!dragged) return; e.dataTransfer.setData("text/plain",""); dragged.classList.add("dragging"); });
    list.addEventListener("dragend",()=>{ dragged?.classList.remove("dragging"); dragged=null; number(); });
    list.addEventListener("dragover",e=>{
        if(!dragged||quiz.answered) return;
        e.preventDefault();
        const over=e.target.closest("li"); if(!over||over===dragged) return;
        const r=over.getBoundingClientRect();
        list.insertBefore(dragged, e.clientY<r.top+r.height/2 ? over : over.nextElementSibling);
    });
    $("mix-check").addEventListener("click",()=>{
        if(quiz.answered) return;
        const rows=[...list.children];
        rows.forEach((li,i)=>{ li.classList.add(li.dataset.key===o.answer[i]?"right":"wrong"); li.draggable=false; li.querySelectorAll("button").forEach(x=>x.disabled=true); });
        $("mix-check").disabled=true;
        mixDone(rows.every((li,i)=>li.dataset.key===o.answer[i]), o.fb);
    });
}
async function nextMixQuestion(){
    const token=quiz, n=quiz.n, kind=quiz.kinds[n], stage=$("quiz-stage"), b=pickOne(allBirds);
    quiz.answered=false;
    stage.innerHTML=mixHud("…")+`<div class="quiz-picture small-pic"><div class="skeleton" style="width:160px;height:160px;"></div></div>`;
    const stale=()=>quiz!==token || quiz.n!==n;  // a new game or question started while a photo was loading
    const nameChoices=x=>shuffle([x, ...shuffle(allBirds.filter(y=>y.id!==x.id)).slice(0,3)]);
    if(kind==="drop-size"){
        mixDropdown({label:"📏 How big?", pic:birdArt(b), before:`The <b>${esc(b.name)}</b> is about`, after:"inches long, from beak to tail.",
            options:shuffle(birdsBySize(4,b)).map(x=>({v:String(x.inches), t:String(x.inches)})), answer:String(b.inches),
            fb:`It's ${esc(b.id_info.size)}.`});
    }else if(kind==="habitat"){
        mixChoices({label:"🏞️ Habitat", pic:birdArt(b), q:`Which habitat does the <b>${esc(b.name)}</b> live in?`,
            choices:Object.entries(HABITATS).map(([v,t])=>({v, html:esc(t)})), answer:b.habitat,
            fb:`In the Bird Book, it's a ${HABITATS[b.habitat]} bird. ${esc(b.id_info.where)}`});
    }else if(kind==="drop-season"){
        const v=pickOne(allBirds.filter(x=>x.visitor));
        mixDropdown({label:"🗓️ Seasons", pic:birdArt(v), before:`In Texas, you'll mostly see the <b>${esc(v.name)}</b> in`, after:".",
            options:[{v:"winter",t:"❄️ winter"},{v:"summer",t:"☀️ summer"},{v:"all",t:"📅 every month"}], answer:v.visitor,
            fb: v.visitor==="winter" ? "It's a ❄️ winter visitor: it flies south to Texas for the winter, then goes back north to nest."
                                     : "It's a ☀️ summer visitor: it comes to Texas to nest, then flies south for the winter."});
    }else if(kind==="type-cartoon"){
        mixType({bird:b, pic:birdArt(b)});
    }else if(kind==="type-photo" || kind==="drop-name"){
        const ph=await mixPhoto(b); if(stale()) return;
        if(kind==="type-photo") mixType({bird:b, ...ph});
        else mixDropdown({label:"📸 Name it", ...ph, before:"This bird is a", after:".",
            options:nameChoices(b).map(x=>({v:x.id, t:x.name})), answer:b.id, fb:`It's the ${esc(b.name)}! ${esc(b.marks[0])}.`});
    }else if(kind==="order-size"){
        const set=birdsBySize(4), up=Math.random()<0.5, sorted=[...set].sort((x,y)=>up ? x.inches-y.inches : y.inches-x.inches);
        mixOrder({q:`Put these birds in order from <b>${up?"smallest":"biggest"}</b> to <b>${up?"biggest":"smallest"}</b>:`,
            items:set.map(x=>({key:x.id, art:birdArt(x), name:x.name})), answer:sorted.map(x=>x.id),
            fb:sorted.map(x=>`${esc(x.name)} (${x.inches} in)`).join(" → ")});
    }else if(kind==="order-life"){
        const sp=pickOne(Object.keys(LIFE_PHOTOS)), lb=birdById[sp];
        mixOrder({q:`Put the <b>${esc(lb?lb.name:"bird")}'s life cycle</b> in order, from first to last:`,
            items:LIFE_CYCLE.map(s=>({key:s.key, art:`<img src="${lifePhoto(sp,s.key).url}" alt="">`, name:s.name})), answer:LIFE_CYCLE.map(s=>s.key),
            fb:LIFE_CYCLE.map(s=>s.emoji+" "+s.name).join(" → ")+`<br>${lifeCredits(sp)}`});
    }else if(kind==="sex-photo"){
        const s=pickOne(allBirds.filter(x=>x.sexes==="differ")), sex=Math.random()<0.5?"male":"female";
        let d=null; try{ d=await getJSON("/api/sex_photos?bird="+s.id); }catch(e){}
        if(stale()) return;
        if(!d || !d[sex]){ quiz.kinds[n]="habitat"; return nextMixQuestion(); }  // no photo: ask something else
        mixChoices({label:"♂️♀️ Male or female?", pic:`<img src="${esc(d[sex].url)}" alt="A ${esc(s.name)}">`, credit:d[sex].credit,
            q:`Is this a male or a female <b>${esc(s.name)}</b>?`, choices:[{v:"male",html:"♂ Male"},{v:"female",html:"♀ Female"}], answer:sex,
            fb:esc(s.id_info.sexes)});
    }else if(kind==="truefalse"){
        const makers=[
            ()=>{ const x=pickOne(allBirds.filter(y=>y.sexes)); return {b:x, s:`A male and a female ${x.name} look different.`, t:x.sexes==="differ", fb:x.id_info.sexes}; },
            ()=>{ const x=pickOne(allBirds.filter(y=>y.visitor)), say=Math.random()<0.5 ? x.visitor : (x.visitor==="winter"?"summer":"winter");
                  return {b:x, s:`The ${x.name} visits Texas mostly in ${say}.`, t:say===x.visitor, fb:`It's a ${x.visitor==="winter"?"❄️ winter":"☀️ summer"} visitor.`}; },
            ()=>{ const h=Math.random()<0.5 ? b.habitat : pickOne(Object.keys(HABITATS).filter(k=>k!==b.habitat));
                  return {b, s:`In the Bird Book, the ${b.name} is a ${HABITATS[h]} bird.`, t:h===b.habitat, fb:`It's a ${HABITATS[b.habitat]} bird.`}; },
            ()=>{ const [p,q]=birdsBySize(2); return {s:`The ${p.name} is bigger than the ${q.name}.`, t:p.inches>q.inches, fb:`${p.name}: ${p.inches} in · ${q.name}: ${q.inches} in.`}; },
            ()=>{ const other=pickOne(allBirds.filter(y=>y.id!==b.id)), real=Math.random()<0.5, m=(real?b:other).marks[0];
                  return {b, s:`The ${b.name} has this field mark: "${m}".`, t:real, fb:`The ${b.name}'s field marks: ${b.marks.join(" · ")}.`}; },
            ()=>{ const k=Math.floor(Math.random()*5), real=Math.random()<0.5, said=real?k:pickOne([0,1,2,3,4].filter(j=>j!==k));
                  const s=LIFE_CYCLE[k]; return {s:`This is what a bird is like as a ${LIFE_CYCLE[said].name.toLowerCase()}: "${LIFE_CYCLE[k].text[0]}"`, t:real,
                  fb:`That's the ${s.emoji} ${s.name} stage. The life cycle goes: ${LIFE_CYCLE.map(x=>x.name).join(" → ")}.`}; },
            ()=>{ const x=pickOne(allBirds), night=x.habitat==="night";
                  return {b:x, s:`The ${x.name} is a 🌙 night bird.`, t:night, fb:night?"Yes! It's a night bird in the Bird Book.":`It's a ${HABITATS[x.habitat]} bird.`}; },
        ];
        const st=pickOne(makers)();
        mixChoices({label:"🤔 True or false?", pic:st.b?birdArt(st.b):"", q:`True or false: ${esc(st.s)}`,
            choices:[{v:"true",html:"✅ True"},{v:"false",html:"❌ False"}], answer:String(st.t), fb:esc(st.fb)});
    }else if(kind==="bigger"){
        const [p,q]=birdsBySize(2), big=p.inches>q.inches?p:q;
        mixChoices({label:"⚖️ Which is bigger?", q:"Which bird is <b>bigger</b> (longer from beak to tail)?", grid:"two-birds",
            choices:[p,q].map(x=>({v:x.id, html:birdArt(x)+esc(x.name)})), answer:big.id,
            fb:`${esc(p.name)}: ${p.inches} in · ${esc(q.name)}: ${q.inches} in.`});
    }else{  // "mark"
        mixChoices({label:"🔍 Field marks", q:`Which bird has this? <i>"${esc(b.marks[0])}"</i>`,
            choices:nameChoices(b).map(x=>({v:x.id, html:esc(x.name)})), answer:b.id, fb:`It's the ${esc(b.name)}! Also: ${esc(b.marks[1]||"")}`});
    }
}

// ---------- mystery bird puzzle ----------
// The picture is drawn into a square "source" canvas, cut into n×n tiles, and shuffled.
// order[spot] = which tile is sitting in that spot; solved when order[i]===i everywhere.
let pz=null, pzPic="photo", pzSize=3, pzTimer=null;
$$(".chip[data-pz-pic]").forEach(ch=>ch.addEventListener("click",()=>{
    $$(".chip[data-pz-pic]").forEach(c=>c.classList.toggle("on",c===ch)); pzPic=ch.dataset.pzPic; newPuzzle();
}));
$$(".chip[data-pz-size]").forEach(ch=>ch.addEventListener("click",()=>{
    $$(".chip[data-pz-size]").forEach(c=>c.classList.toggle("on",c===ch)); pzSize=Number(ch.dataset.pzSize); newPuzzle();
}));
function loadImage(src){ return new Promise((res,rej)=>{ const im=new Image(); im.onload=()=>res(im); im.onerror=rej; im.src=src; }); }
async function puzzleSource(bird){
    const S=600, src=document.createElement("canvas"); src.width=src.height=S;
    const g=src.getContext("2d");
    if(pzPic==="photo"){
        try{
            const d=await getJSON("/api/quiz_photo?bird="+bird.id);
            if(!d.url) throw new Error();
            const im=await loadImage(d.url), side=Math.min(im.width,im.height);  // square crop from the middle
            g.drawImage(im,(im.width-side)/2,(im.height-side)/2,side,side,0,0,S,S);
            return {canvas:src, credit:d.credit||""};
        }catch(e){ /* fall through to the cartoon */ }
    }
    return {canvas:await cartoonPicture(bird,S,true), credit:""};
}
async function newPuzzle(){
    if(!allBirds.length) return;
    clearInterval(pzTimer);
    const bird=allBirds[Math.floor(Math.random()*allBirds.length)], n=pzSize;
    $("puzzle-title").textContent="Who is the mystery bird? 🤔"; $("puzzle-message").textContent="Mixing up the tiles…";
    const {canvas, credit}=await puzzleSource(bird);
    let order; do{ order=shuffle([...Array(n*n).keys()]); }while(order.every((t,i)=>t===i));  // never start already solved
    pz={bird, n, src:canvas, order, sel:null, moves:0, start:Date.now(), solved:false, peek:false, credit};
    $("puzzle-message").textContent="Tip: tiles that are in the right spot get a green check ✅.";
    pzTimer=setInterval(updatePuzzleStats,1000);
    drawPuzzle(); updatePuzzleStats();
}
function drawPuzzle(){
    const cv=$("puzzle-board"), g=cv.getContext("2d"), W=cv.width;
    if(!pz){ g.fillStyle="#f0fdfa"; g.fillRect(0,0,W,W); return; }
    const n=pz.n, ts=W/n, ss=pz.src.width/n;
    g.clearRect(0,0,W,W);
    if(pz.solved||pz.peek){ g.drawImage(pz.src,0,0,W,W); return; }
    pz.order.forEach((tile,spot)=>{
        const dx=(spot%n)*ts, dy=Math.floor(spot/n)*ts;
        g.drawImage(pz.src,(tile%n)*ss,Math.floor(tile/n)*ss,ss,ss,dx,dy,ts,ts);
        g.strokeStyle="rgba(255,255,255,0.9)"; g.lineWidth=3; g.strokeRect(dx+1.5,dy+1.5,ts-3,ts-3);
        if(tile===spot){ g.font=`${Math.round(ts*0.18)}px sans-serif`; g.fillText("✅",dx+6,dy+ts*0.22); }
    });
    if(pz.sel!==null){
        const dx=(pz.sel%n)*ts, dy=Math.floor(pz.sel/n)*ts;
        g.strokeStyle="#f59e0b"; g.lineWidth=8; g.strokeRect(dx+4,dy+4,ts-8,ts-8);
    }
}
function updatePuzzleStats(){
    if(!pz) return;
    const secs=Math.floor(((pz.end||Date.now())-pz.start)/1000);
    $("pz-moves").textContent=pz.moves; $("pz-time").textContent=`${Math.floor(secs/60)}:${String(secs%60).padStart(2,"0")}`;
    $("pz-place").textContent=`${pz.order.filter((t,i)=>t===i).length}/${pz.n*pz.n}`;
}
$("puzzle-board").addEventListener("click",e=>{
    if(!pz||pz.solved) return;
    const r=e.currentTarget.getBoundingClientRect(), n=pz.n;
    const col=Math.min(n-1,Math.floor((e.clientX-r.left)/r.width*n)), row=Math.min(n-1,Math.floor((e.clientY-r.top)/r.height*n));
    const spot=row*n+col;
    if(pz.sel===null) pz.sel=spot;
    else if(pz.sel===spot) pz.sel=null;
    else{ [pz.order[pz.sel],pz.order[spot]]=[pz.order[spot],pz.order[pz.sel]]; pz.sel=null; pz.moves++; }
    if(pz.order.every((t,i)=>t===i)) solvePuzzle();
    drawPuzzle(); updatePuzzleStats();
});
function peekPuzzle(on){ if(pz&&!pz.solved){ pz.peek=on; drawPuzzle(); } }
function solvePuzzle(){
    pz.solved=true; pz.end=Date.now(); clearInterval(pzTimer);
    puzzlesSolved+=1; saveProgress(); $("puzzle-solved-count").textContent=puzzlesSolved;
    const b=pz.bird;
    $("puzzle-title").textContent=`🎉 It's a ${b.name}! ${b.emoji}`;
    $("puzzle-message").innerHTML=`You rebuilt it in <b>${pz.moves}</b> swaps! <br>💡 ${esc(b.marks[0])}.
        ${puzzlesSolved===5?"<br><b>🧩 You unlocked the Puzzle Pro badge!</b>":puzzlesSolved<5?`<br>${5-puzzlesSolved} more for the Puzzle Pro badge.`:""}
        <div class="card-buttons" style="justify-content:flex-start;"><button class="mini-btn" onclick="playBirdCall(birdById['${b.id}'])">🔊 Hear its call</button>
        <button class="mini-btn" onclick="newPuzzle()">🧩 Next puzzle</button></div>${pz.credit?`<p class="small">${esc(pz.credit)}</p>`:""}`;
    fireConfetti($("puzzle-message")); pipReact("nod",1900);
}
function puzzleProNote(){
    return puzzlesSolved===5 ? "<br><b>🧩 You unlocked the Puzzle Pro badge!</b>"
         : puzzlesSolved<5 ? `<br>${5-puzzlesSolved} more for the Puzzle Pro badge.` : "";
}

// ---------- 🔗 matching puzzles: ♂️♀️ Male & Female and 🥚 Life Cycle ----------
// Click a card on one side, then its partner on the other side, and a line is drawn between them.
// mt.links[leftIndex] = rightIndex. ✅ Submit checks every line (right card's key === left card's key).
const MATCH_COLORS=["#0ea5e9","#f59e0b","#8b5cf6","#ec4899","#14b8a6"];
const MATCH_HELP={
    sexes:"In lots of birds, the males and females look different! Click a <b>male</b> on the left, then the <b>female</b> of the same kind on the right, to draw a line between them. Match them all, then press <b>✅ Submit</b>.",
};
let mt=null, pzMode="picture", mtSize=3, mtRound=0;
$$(".chip[data-pz-mode]").forEach(ch=>ch.addEventListener("click",()=>setPuzzleMode(ch.dataset.pzMode)));
$$(".chip[data-mt-size]").forEach(ch=>ch.addEventListener("click",()=>{
    $$(".chip[data-mt-size]").forEach(c=>c.classList.toggle("on",c===ch)); mtSize=Number(ch.dataset.mtSize); newMatch();
}));
window.addEventListener("resize",()=>{ if(mt) paintMatch(); });
function setPuzzleMode(m){
    pzMode=m;
    $$(".chip[data-pz-mode]").forEach(c=>c.classList.toggle("on",c.dataset.pzMode===m));
    $("pz-picture").hidden = m!=="picture";
    $("pz-match").hidden = m!=="sexes";
    $("pz-life").hidden = m!=="life";
    if(m==="picture"){ if(!pz) newPuzzle(); return; }
    if(m==="life"){ if(!life) newLifeCircle(); return; }
    $("match-help").innerHTML = MATCH_HELP[m];
    newMatch();
}
async function newMatch(){
    const round=++mtRound, mode=pzMode;
    mt=null; $("match-lines").innerHTML=""; $("match-submit").disabled=true;
    $("match-message").textContent=""; $("match-credits").textContent="";
    $("match-left").innerHTML=$("match-right").innerHTML=`<div class="skeleton" style="height:130px;"></div>`.repeat(mtSize);
    $("match-message").textContent="🔎 Pip is finding photos of male and female birds…";
    const pool=shuffle(allBirds.filter(b=>b.sexes==="differ")), pairs=[];
    const getPair=async b=>{ try{ const d=await getJSON("/api/sex_photos?bird="+b.id); return d.male&&d.female ? {b, ...d} : null; }catch(e){ return null; } };
    while(pairs.length<mtSize && pool.length){  // ask for just enough birds; if one has no photos, try another
        const got=await Promise.all(pool.splice(0, mtSize-pairs.length).map(getPair));
        if(round!==mtRound) return;  // a newer puzzle was started meanwhile
        pairs.push(...got.filter(Boolean));
    }
    if(pairs.length<2){
        $("match-left").innerHTML=$("match-right").innerHTML="";
        $("match-message").textContent="😵 Pip couldn't get the bird photos. Press 🔄 New puzzle to try again.";
        return;
    }
    const left=pairs.map(p=>({key:p.b.id, html:`<img src="${esc(p.male.url)}" alt="Male ${esc(p.b.name)}"><b>${esc(p.b.name)}</b><span class="mt-sex">♂ male</span>`}));
    const right=shuffle(pairs).map(p=>({key:p.b.id, name:p.b.name,
        html:`<img src="${esc(p.female.url)}" alt="A mystery female bird"><span class="mt-sex">♀ female: <span class="mt-name">?</span></span>`}));
    mt={mode, left, right, links:{}, sel:null};
    $("match-message").textContent="";
    $("match-credits").textContent="Photos from iNaturalist: "+pairs.flatMap(p=>[p.male.credit,p.female.credit]).filter(Boolean).join(" · ");
    renderMatch();
}
function renderMatch(){
    const card=(side,it,i)=>`<button type="button" class="mt-card" data-side="${side}" data-i="${i}">${it.html}</button>`;
    $("match-left").innerHTML=mt.left.map((it,i)=>card("L",it,i)).join("");
    $("match-right").innerHTML=mt.right.map((it,i)=>card("R",it,i)).join("");
    $$("#match-area .mt-card").forEach(c=>c.addEventListener("click",()=>matchClick(c.dataset.side, Number(c.dataset.i))));
    $$("#match-area img").forEach(im=>im.addEventListener("load",paintMatch));  // cards change size
    paintMatch();
}
function matchClick(side,i){
    if(!mt||mt.done) return;
    if(mt.result) fixRedLines();  // after a check, clicking again means "let me fix it"
    const s=mt.sel;
    if(!s || s.side===side) mt.sel = (s && s.side===side && s.i===i) ? null : {side,i};
    else{
        const L=side==="L"?i:s.i, R=side==="R"?i:s.i;
        for(const k in mt.links) if(mt.links[k]===R) delete mt.links[k];  // one line per card
        mt.links[L]=R; mt.sel=null;
    }
    paintMatch();
}
function paintMatch(){
    const svg=$("match-lines");
    if(!mt){ svg.innerHTML=""; return; }
    const area=$("match-area").getBoundingClientRect(), L=[...$("match-left").children], R=[...$("match-right").children];
    const colorOf=li=>{ const r=mt.result?.[li]; return r===true?"#16a34a" : r===false?"#dc2626" : MATCH_COLORS[li%MATCH_COLORS.length]; };
    const leftOf={}; for(const [li,ri] of Object.entries(mt.links)) leftOf[ri]=Number(li);
    L.forEach((c,i)=>{ c.classList.toggle("sel", mt.sel?.side==="L" && mt.sel.i===i); c.disabled=!!mt.done;
                       c.style.borderColor = (i in mt.links && !mt.result) ? colorOf(i) : ""; });
    R.forEach((c,i)=>{ c.classList.toggle("sel", mt.sel?.side==="R" && mt.sel.i===i); c.disabled=!!mt.done;
                       c.style.borderColor = (i in leftOf && !mt.result) ? colorOf(leftOf[i]) : ""; });
    let lines="";
    for(const [li,ri] of Object.entries(mt.links)){
        const a=L[li]?.getBoundingClientRect(), b=R[ri]?.getBoundingClientRect();
        if(!a || !b || !a.width) continue;  // the puzzle tab is hidden right now
        const x1=a.right-area.left, y1=a.top+a.height/2-area.top, x2=b.left-area.left, y2=b.top+b.height/2-area.top, col=colorOf(li);
        lines+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="5" stroke-linecap="round"${mt.result?.[li]===false?' stroke-dasharray="10 8"':""}/>
                <circle cx="${x1}" cy="${y1}" r="7" fill="${col}"/><circle cx="${x2}" cy="${y2}" r="7" fill="${col}"/>`;
    }
    svg.innerHTML=lines;
    $("match-submit").disabled = !!mt.done || !!mt.result || Object.keys(mt.links).length<mt.left.length;
}
function clearMatchLines(){
    if(!mt||mt.done) return;
    mt.links={}; mt.sel=null; mt.result=null;
    $$("#match-area .mt-card").forEach(c=>c.classList.remove("right","wrong"));
    $("match-message").textContent=""; paintMatch();
}
function fixRedLines(){  // keep the green lines, take away the red ones
    for(const k in mt.result) if(!mt.result[k]) delete mt.links[k];
    mt.result=null;
    $$("#match-area .mt-card").forEach(c=>c.classList.remove("right","wrong"));
    $("match-message").textContent="";
}
function checkMatch(){
    if(!mt||mt.done||Object.keys(mt.links).length<mt.left.length) return;
    mt.sel=null; mt.result={};
    const L=[...$("match-left").children], R=[...$("match-right").children];
    let good=0;
    mt.left.forEach((it,i)=>{
        const ok=mt.right[mt.links[i]].key===it.key; mt.result[i]=ok; if(ok) good++;
        L[i].classList.add(ok?"right":"wrong"); R[mt.links[i]].classList.add(ok?"right":"wrong");
    });
    const total=mt.left.length;
    if(good===total){
        mt.done=true; puzzlesSolved+=1; saveProgress(); $("puzzle-solved-count").textContent=puzzlesSolved;
        revealMatchNames();
        $("match-message").innerHTML=`<b>🎉 All ${total} right!</b> `+(mt.mode==="life" ? LIFE_FACT
            : "💡 In lots of birds, the females are plainer colors, which helps them hide while they sit on the nest.")
            +puzzleProNote()+`<div class="card-buttons" style="justify-content:flex-start;"><button class="mini-btn" type="button" onclick="newMatch()">🔄 Next puzzle</button></div>`;
        fireConfetti($("match-message")); pipReact("nod",1900);
    }else{
        $("match-message").innerHTML=`<b>${good} / ${total} right.</b> The <b style="color:#dc2626;">red dashed lines</b> are wrong. Click the cards to fix them, then press ✅ Submit again.
            <div class="card-buttons" style="justify-content:flex-start;"><button class="mini-btn" type="button" onclick="showMatchAnswers()">👀 Show me the answers</button></div>`;
    }
    paintMatch();
}
function showMatchAnswers(){
    if(!mt) return;
    mt.done=true; mt.sel=null; mt.links={}; mt.result={};
    mt.left.forEach((it,i)=>{ mt.links[i]=mt.right.findIndex(r=>r.key===it.key); mt.result[i]=true; });
    $$("#match-area .mt-card").forEach(c=>c.classList.remove("right","wrong"));
    revealMatchNames(); paintMatch();
    $("match-message").innerHTML="Here are the right matches! 🦉 Press 🔄 New puzzle to try another one. (Showing the answers doesn't count toward Puzzle Pro.)";
}
function revealMatchNames(){
    [...$("match-right").children].forEach((c,i)=>{ const n=c.querySelector(".mt-name"); if(n) n.textContent=mt.right[i].name; });
}

// ---------- 🥚 Life Cycle circle: put the 5 stages around the circle, clockwise ----------
// life.slots[k] = the stage key in spot k (spot 0 is at the top, then clockwise). It's a circle, so any starting
// spot is OK: it's right when, going clockwise from the Egg, the stages come in LIFE_CYCLE order.
let life=null;
const LIFE_R=37;  // how far the spots are from the middle (in % of the circle's width)
function lifeSpot(k){ const a=(-90+k*72)*Math.PI/180; return {x:50+LIFE_R*Math.cos(a), y:50+LIFE_R*Math.sin(a), a}; }
function lifeArrows(){  // curved arrows between the spots, all going clockwise
    const gap=24*Math.PI/180;  // leave room for the round spots
    let p="";
    for(let k=0;k<5;k++){
        const a1=lifeSpot(k).a+gap, a2=lifeSpot(k+1).a-gap;
        p+=`<path d="M ${50+LIFE_R*Math.cos(a1)} ${50+LIFE_R*Math.sin(a1)} A ${LIFE_R} ${LIFE_R} 0 0 1 ${50+LIFE_R*Math.cos(a2)} ${50+LIFE_R*Math.sin(a2)}"
              fill="none" stroke="#14b8a6" stroke-width="1.6" stroke-linecap="round" marker-end="url(#life-head)"/>`;
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><marker id="life-head" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#14b8a6"/></marker></defs>${p}</svg>`;
}
function newLifeCircle(){
    const others=Object.keys(LIFE_PHOTOS).filter(sp=>sp!==life?.sp);  // a different bird than last time
    life={sp:pickOne(others), slots:[null,null,null,null,null], tray:shuffle(LIFE_CYCLE.map(s=>s.key)), sel:null, result:null, done:false};
    $("life-message").textContent=""; $("life-hint").textContent="";
    $("life-credits").innerHTML=lifeCredits(life.sp);
    renderLife();
}
function renderLife(){
    const stage=k=>LIFE_CYCLE.find(s=>s.key===k), bird=birdById[life.sp], img=k=>`<img src="${lifePhoto(life.sp,k).url}" alt="">`;
    $("life-circle").innerHTML=lifeArrows()+`<div class="life-middle">${life.done?"🎉 The circle of life!":"🔄 The life cycle of the"}<br>${esc(bird?bird.name:"")}</div>`
        +life.slots.map((k,i)=>{ const p=lifeSpot(i), s=k&&stage(k), mark=life.result?(life.result[i]?" right":" wrong"):"";
            return `<button type="button" class="life-slot${s?" filled":""}${life.sel&&!s?" target":""}${mark}" style="left:${p.x}%;top:${p.y}%;" data-i="${i}"
                aria-label="${s?s.name+" (click to take it back)":"Empty spot "+(i+1)}">${s?`${img(k)}<span class="life-label">${s.name}</span>`:"?"}</button>`; }).join("");
    $("life-tray").innerHTML=life.tray.map(k=>{ const s=stage(k);
        return `<button type="button" class="life-card${life.sel===k?" sel":""}" data-k="${k}">${img(k)}${s.name}</button>`; }).join("")
        || (life.done?"":`<span class="small">All 5 are on the circle! Press ✅ Submit.</span>`);
    $("life-circle").querySelectorAll(".life-slot").forEach(b=>b.addEventListener("click",()=>lifeSlotClick(Number(b.dataset.i))));
    $("life-tray").querySelectorAll(".life-card").forEach(b=>b.addEventListener("click",()=>lifeCardClick(b.dataset.k)));
    $("life-circle").querySelectorAll(".life-slot").forEach(b=>b.disabled=life.done);
    $("life-submit").disabled = life.done || !!life.result || life.slots.some(k=>!k);
}
function lifeUnmark(){ if(life.result){ life.result=null; $("life-message").textContent=""; } }
function lifeCardClick(k){
    if(life.done) return;
    lifeUnmark();
    life.sel = life.sel===k ? null : k;
    const s=LIFE_CYCLE.find(x=>x.key===k);
    $("life-hint").textContent = life.sel ? `${s.name}: ${pickOne(s.text)} Now click a spot on the circle.` : "";
    renderLife();
}
function lifeSlotClick(i){
    if(life.done) return;
    lifeUnmark();
    const old=life.slots[i];
    if(life.sel){                         // put the picked stage here (a stage already here goes back to the tray)
        life.slots[i]=life.sel; life.tray=life.tray.filter(k=>k!==life.sel); if(old) life.tray.push(old); life.sel=null;
    }else if(old){                        // no stage picked: take this one back
        life.slots[i]=null; life.tray.push(old);
    }
    $("life-hint").textContent="";
    renderLife();
}
function checkLife(){
    if(!life || life.done || life.slots.some(k=>!k)) return;
    const e=life.slots.indexOf("egg");    // start wherever the Egg is, then go clockwise
    life.result=life.slots.map((k,i)=>k===LIFE_CYCLE[(i-e+5)%5].key);
    const good=life.result.filter(Boolean).length;
    if(good===5){
        life.done=true; life.result=null; puzzlesSolved+=1; saveProgress(); $("puzzle-solved-count").textContent=puzzlesSolved;
        $("life-message").innerHTML=`<b>🎉 You got the whole circle!</b> ${LIFE_CYCLE.map(s=>`<br>${s.emoji} <b>${s.name}:</b> ${esc(s.text[0])}`).join("")}
            <br>🔄 ...and then the adult lays eggs, so the circle starts all over again!<br>${LIFE_FACT}${puzzleProNote()}
            <div class="card-buttons" style="justify-content:flex-start;"><button class="mini-btn" type="button" onclick="newLifeCircle()">🔄 Play again</button></div>`;
        renderLife(); fireConfetti($("life-message")); pipReact("nod",1900);
    }else{
        $("life-message").innerHTML=`<b>${good} / 5 are in the right spot</b> (counting clockwise from the 🥚 Egg). Fix the <b style="color:#dc2626;">red</b> ones: click one to take it back, or click a stage and then a spot.`;
        renderLife();
    }
}

// ---------- draw birds (step-by-step guides made from the cartoons) ----------
// Every part of a cartoon is tagged with data-step (1 body, 2 head, 3 tail & wings, 4 eye & beak, 5 legs,
// 6 colors & markings). Panel k shows steps 1..k as a pencil sketch, with step k in blue; the last panel is in color.
function drawStepText(k, b){
    const shape=b.shape;
    return {
        1: shape==="owl" ? "Draw a big round body, like a fat egg." : shape==="heron" ? "Draw a long, tilted oval for the body."
           : shape==="duck" ? "Draw a long oval body, like a little boat." : "Draw an egg shape for the body.",
        2: shape==="heron" ? "Add a curvy S-shaped neck and a small round head."
           : shape==="owl" ? "Add a big round head on top." : "Add a circle for the head, overlapping the body (plus any crest).",
        3: shape==="owl" ? "Add a wing on each side." : "Draw the tail, then a teardrop-shaped wing.",
        4: shape==="owl" ? "Draw two round face patches, big eyes and a small beak." : "Give it a big round eye with a shiny dot, and the beak.",
        5: shape==="heron" ? "Add two long, skinny legs." : "Add the legs and little feet.",
        6: "Color it in! Look for: " + b.marks.join(" · "),
    }[k];
}
function fillDrawPick(){  // ✏️ the bird list: only birds matching the search, most-seen-this-month first
    const q=normName($("draw-search").value), sel=$("draw-pick"), keep=sel.value;
    const rank=id=>{ const i=monthOrder ? monthOrder.indexOf(id) : -1; return i<0 ? 9999 : i; };
    let list=allBirds.filter(b=>!q||normName(b.name).includes(q));
    if(!list.length && q){ const g=guessBird(q); if(g && g.bird) list=[g.bird]; }  // small typos still find the bird
    list.sort((x,y)=>rank(x.id)-rank(y.id)||x.name.localeCompare(y.name));
    sel.innerHTML=list.map(b=>`<option value="${b.id}">${esc(b.emoji)} ${esc(b.name)}</option>`).join("")||`<option value="">No birds match</option>`;
    if(list.some(b=>b.id===keep)) sel.value=keep;
    else if(q && list.length) renderDrawGuide(list[0].id);
}
function renderDrawGuide(id){
    const b=birdById[id]; if(!b) return;
    if(![...$("draw-pick").options].some(o=>o.value===id)){ $("draw-search").value=""; fillDrawPick(); }  // it was hidden by the search
    $("draw-pick").value=id;
    const box=$("draw-steps"); box.innerHTML="";
    const probe=document.createElement("div"); probe.innerHTML=b.svg;
    const steps=[...new Set([...probe.querySelectorAll("[data-step]")].map(g=>+g.dataset.step))].filter(s=>s>0).sort((x,y)=>x-y);
    steps.forEach((k,i)=>{
        const last=i===steps.length-1, card=document.createElement("div");
        card.className="draw-step"+(last?" final":"");
        card.innerHTML=`<div class="draw-num">${i+1}</div>${birdArt(b)}<p>${esc(drawStepText(k,b))}</p>`;
        const svg=card.querySelector("svg");
        svg.querySelectorAll("[data-step]").forEach(g=>{
            const s=+g.dataset.step;
            if(s>k || (s===0 && !last)) g.style.display="none";
            else if(s===k && !last) g.classList.add("new-part");
        });
        if(!last) svg.classList.add("sketch");
        box.appendChild(card);
    });
}
function openDrawGuide(id){ openTab("draw"); renderDrawGuide(id); }
function pickRandomDrawing(){ renderDrawGuide(allBirds[Math.floor(Math.random()*allBirds.length)].id); }
function updateArtCount(){
    if(!$("art-count")) return;
    $("art-count").textContent=Math.min(artSet.size,10);
    $("art-gallery").textContent=artSet.size ? "· Drawn: "+[...artSet].map(id=>birdById[id]?birdById[id].emoji+" "+birdById[id].name:"").join(", ") : "";
}
function initDrawTab(){
    fillDrawPick();
    renderDrawGuide("cardinal"); updateArtCount();
}

// ---------- showtime ----------
async function loadVideos(){
    try{
        const v=await getJSON("/api/videos");
        const embed=x=>`https://www.youtube-nocookie.com/embed/${encodeURIComponent(x.video_id)}`;
        const frame=x=>`<div class="video-frame-wrap"><iframe src="${embed(x)}" title="${esc(x.title)}" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
        const watch=x=>`<a class="small" href="https://www.youtube.com/watch?v=${encodeURIComponent(x.video_id)}" target="_blank" rel="noopener">Video not playing? Watch on YouTube ↗</a>`;
        $("live-cam").innerHTML=v.live?`<div class="live-card">${frame(v.live)}
            <p class="live-title"><span class="live-dot">● LIVE CAM</span> ${esc(v.live.emoji)} ${esc(v.live.title)}</p>${watch(v.live)}</div>`:"";
        $("video-grid").innerHTML=v.clips.map(x=>`<div class="video-card">${frame(x)}
            <p class="video-title">${esc(x.emoji)} ${esc(x.title)}</p><p class="small" style="margin:2px 0 0;">${esc(x.channel)}</p>${watch(x)}</div>`).join("");
    }catch(e){ $("video-grid").innerHTML="<p>Couldn't load videos right now.</p>"; }
}

// ---------- prizes ----------
function fireConfetti(container){
    const colors=["#ef4444","#f97316","#eab308","#22c55e","#0ea5e9","#a855f7"];
    for(let i=0;i<24;i++){
        const p=document.createElement("div"); p.className="confetti-piece";
        p.style.left=Math.random()*100+"%"; p.style.background=colors[Math.floor(Math.random()*colors.length)];
        p.style.animationDelay=(Math.random()*0.3)+"s"; container.style.position="relative";
        container.appendChild(p); setTimeout(()=>p.remove(),1700);
    }
}
async function renderBadges(){
    let badges=[]; try{ badges=await getJSON("/api/prizes"); }catch(e){ return; }
    if(mode==="normal") try{ const p=await getJSON("/api/progress"); if(!p.error) bestStreak=p.streak||0; }catch(e){}  // 🔥 fresh streak
    const grid=$("badge-grid"); grid.innerHTML="";
    badges.forEach(b=>{
        const have=badgeHave(b);
        const unit={quiz:"best quiz score", photoid:"photos identified", puzzle:"puzzles solved", art:"birds drawn",
                    owlears:"perfect 8/8 Sound quizzes", counted:"Bird Counts joined (💾 Normal)", gold:"1st place in a Bird Count",
                    silver:"2nd place in a Bird Count", bronze:"3rd place in a Bird Count",
                    research:"🔎 Research page read to the end", streak:"days in a row logging birds (💾 Normal)",
                    winter:"winter-only bird spotted (❄️ on its Bird Book card)", summer:"summer-only bird spotted (☀️ on its Bird Book card)",
                    water:"water birds spotted", night:"night birds spotted"}[b.type] || "birds spotted";
        const takenAway=mode==="normal" && parentRules.revoked_badges.includes(b.id);  // a grown-up took it away
        const unlocked=have>=b.goal && !takenAway, card=document.createElement("div");
        card.className="badge-card"+(unlocked?" unlocked":""); card.style.setProperty("--badge-color",b.color);
        card.innerHTML=`<span class="badge-emoji">${esc(b.emoji)}</span><div class="badge-name">${esc(b.name)}</div><div class="badge-progress">${Math.min(have,b.goal)} / ${b.goal} ${unit}</div>`
            + (takenAway ? `<div class="badge-progress">🚫 Taken away by a grown-up</div>` : "");
        grid.appendChild(card);
        let celebrated=false; try{ celebrated=!!sessionStorage.getItem(pkey("celebrated-"+b.id)); sessionStorage.setItem(pkey("celebrated-"+b.id),"1"); }catch(e){}
        if(unlocked && !celebrated) setTimeout(()=>fireConfetti(card),150);
    });
}

// ---------- 🐦 Bird Count: a live birding event a grown-up starts in 👪 Manage Accounts ----------
// While the Bird Count tab is open the page checks for news every 4 seconds (every 30 seconds otherwise, so
// the menu can show LIVE). Pip checks every chat message on the server before anyone sees it.
let countInfo=null, countId=null, lastMsgId=0, countEndsAt=0, countWasLive=false, countLogKey="", countEnding=false;
const MEDAL={1:"🥇",2:"🥈",3:"🥉"}, PLACE_NAME={1:"1st",2:"2nd",3:"3rd"};
function countdown(sec){  // 1:05:09, or 2d 3:04:05
    sec=Math.max(0,Math.round(sec));
    const d=Math.floor(sec/86400), h=Math.floor(sec%86400/3600), m=Math.floor(sec%3600/60), s=sec%60;
    return (d?`${d}d `:"")+(d||h?`${h}:`+String(m).padStart(2,"0"):m)+":"+String(s).padStart(2,"0");
}
async function refreshCount(full=false, quiet=false){
    if(!$("tab-count").classList.contains("active")) quiet=true;  // just the LIVE label
    let d; try{ d=await getJSON("/api/count?after="+(quiet?2147483647:full?0:lastMsgId)); }catch(e){ return; }
    const c=d.count, live=!!(c && c.live);
    $("count-live").hidden=!live;
    if(c) countEndsAt=Date.now()+c.seconds_left*1000;
    if(countWasLive && !live) countOver(d);
    countWasLive=live; countEnding=false;
    if(!quiet && c && c.id!==countId && !full) return refreshCount(true);  // a new count started
    countInfo=d;
    const box=$("parent-count"); if(box && !box.contains(document.activeElement)) box.innerHTML=parentCountHtml();
    if(quiet) return;
    if(full){ countId=c ? c.id : null; lastMsgId=0; $("count-chat").innerHTML=""; }
    if(!c){
        $("count-status").innerHTML=`🐦 No Bird Count right now.<span class="small">A grown-up can start one in 👤 → 👪 Manage Accounts.
            During a count, everyone logs the birds they see and chats about them, and the top 3 spotters win 🥇🥈🥉 badges!</span>`;
        $("count-grid").hidden=true; countLogKey=""; return;
    }
    renderCountStatus(); renderCountBoard(); d.messages.forEach(addCountMsg);
}
function renderCountStatus(){
    const c=countInfo.count;
    $("count-grid").hidden=false;
    if(c.live){
        $("count-status").innerHTML=`🔴 LIVE: ${esc(c.title)} <span class="small" style="display:inline;">· ${plural(countInfo.players,"player")} so far</span>
            <span class="count-timer" id="count-timer">⏳ ${countdown((countEndsAt-Date.now())/1000)} left</span>
            <span class="small">Go outside (with a grown-up!), log every bird you see, and chat about it. The top 3 spotters win 🥇🥈🥉 badges,
            and everyone who logs a bird gets 📋 Bird Counter.</span>`;
    }else{
        const top=countInfo.board.filter(b=>b.place<=3);
        $("count-status").innerHTML=`🏁 ${esc(c.title)} is over!
            <span class="count-timer">${top.length ? top.map(b=>`${MEDAL[b.place]} ${esc(b.username)}`).join(" &nbsp; ") : "Nobody logged a bird this time."}</span>
            <span class="small">These results clear themselves an hour after the count ends and move to 📜 History of Bird Count (below).
            A grown-up can start a new Bird Count in 👤 → 👪 Manage Accounts.</span>`;
    }
    const key=(c.live?"live":"over")+inNormal()+allBirds.length;  // only redraw the bird picker when it has to
    if(key===countLogKey) return;
    countLogKey=key;
    $("count-chat-controls").hidden=!(c.live && inNormal());
    $("count-log").innerHTML = !c.live ? "" : inNormal()
        ? `<div class="bird-finder">
            <input id="count-find" type="search" class="mini-input" autocomplete="off" spellcheck="false" maxlength="60"
                placeholder="Which bird? Type a name or what it looked like (red, crest…)" aria-label="Which bird did you see?"
                aria-controls="count-suggest" oninput="countFindUpdate()" onkeydown="countFindKey(event)">
            <div id="count-suggest" class="bird-suggest" role="listbox" aria-label="Birds that match"></div></div>
            <div class="count-log"><span id="count-picked" class="small" style="display:inline;">Pick a bird above.</span>
            <button id="count-saw" class="mini-btn" type="button" onclick="countSighting()" disabled>👀 I saw one!</button></div>
            <p class="small">Birds you log in ✅ Checklist count too.</p>`
        : `<p class="small">${account ? "Switch to 💾 Normal mode" : "Log in and switch to 💾 Normal mode"} to join the count and chat. You can still watch!</p>`;
    countPicked=null; countFindUpdate();
}

// ---------- 🔎 Bird finder: type a few letters or keywords, then pick from the birds that pop up ----------
// Typos are OK ("cardnal" finds Northern Cardinal), and so are looks ("red crest", "yellow belly").
// Name matches rank first, then key marks and the scientific name; ties go to the birds most seen this month.
const findWords=s=>String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/['’]/g,"")
    .split(/[^a-z0-9]+/).filter(Boolean);
function editDistance(a,b){  // how many letters to add, remove or change to turn a into b
    let prev=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){
        const row=[i];
        for(let j=1;j<=b.length;j++) row[j]=Math.min(prev[j]+1, row[j-1]+1, prev[j-1]+(a[i-1]===b[j-1]?0:1));
        prev=row;
    }
    return prev[b.length];
}
// Nicknames people really use, so they find the bird too.
const FIND_NICKNAMES={hummingbird:"hummer", cardinal:"redbird", vulture:"buzzard", blackvulture:"buzzard", gull:"seagull",
    grackle:"blackbird", mallard:"duck", shoveler:"duck", teal:"duck", bufflehead:"duck", goose:"honker",
    flycatcher:"scissortail", osprey:"fish hawk", kestrel:"falcon", rockpigeon:"dove", killdeer:"plover",
    cormorant:"shag", coot:"mud hen", snipe:"shorebird", housesparrow:"english sparrow"};
function findWordScore(q, words, fuzzy=true){  // 4 exact · 3 start of a word · 2 inside a word · 1.5 close spelling
    let best=0;
    for(const w of words){
        let s=0;
        if(w===q) s=4;
        else if(w.startsWith(q)) s=3;
        else if(q.length>=3 && w.includes(q)) s=2;
        else if(fuzzy && q.length>=4){
            const ok=q.length>=7 ? 2 : 1;  // longer words may have 2 typos
            if(editDistance(q,w)<=ok || (w.length>q.length && editDistance(q,w.slice(0,q.length))<=ok)) s=1.5;
        }
        if(s>best) best=s;
    }
    return best;
}
function birdsByMonth(){  // most seen this month first (same order as the Bird Book)
    const rank=id=>{ const i=(monthOrder||[]).indexOf(id); return i<0 ? 9999 : i; };
    return [...allBirds].sort((a,b)=>rank(a.id)-rank(b.id));
}
function findBirds(text, n=6){
    const qs=findWords(text), list=birdsByMonth();
    if(!qs.length) return list.slice(0,n);  // nothing typed yet: the birds seen most this month
    return list.map((b,order)=>{
        const f=b._find || (b._find={name:findWords(b.name+" "+(FIND_NICKNAMES[b.id]||"")), joined:findWords(b.name).join(""),
                                      more:findWords(b.marks.join(" ")+" "+b.inat+" "+b.habitat)});
        let total=0, hits=0;
        for(const q of qs){  // looks ("red", "crest") count a bit less than the name, and need the right spelling
            const s=Math.max(findWordScore(q,f.name), f.joined.startsWith(q) ? 3 : 0, findWordScore(q,f.more,false)*0.6);
            if(s>0){ hits++; total+=s; }
        }
        if(qs.length>1 && f.joined.startsWith(qs.join(""))){ hits=qs.length; total+=4; }  // "blue jay" typed as "bluejay" or the other way
        return {b, hits, total, order};
    }).filter(r=>r.hits>0).sort((x,y)=>y.hits-x.hits || y.total-x.total || x.order-y.order).slice(0,n).map(r=>r.b);
}
let countPicked=null, countSuggestions=[], countActive=0;
function countFindUpdate(){
    const box=$("count-suggest"), input=$("count-find"); if(!box || !input) return;
    countSuggestions=findBirds(input.value); countActive=0;
    box.innerHTML=(input.value.trim() ? "" : `<span class="small" style="width:100%;">Seen most this month:</span>`)
        + (countSuggestions.map((b,i)=>`<button type="button" role="option" class="suggest-btn${b.id===countPicked?" picked":""}${i===countActive?" active":""}"
            aria-selected="${b.id===countPicked}" onclick="countPick('${b.id}')">
            <span class="suggest-art">${birdArt(b)}</span><span><b>${esc(b.name)}</b><span class="small">${esc(b.marks[0])}</span></span></button>`).join("")
        || `<p class="small">No birds match that. Try fewer letters, or a color like "red" or "yellow".</p>`);
}
function countFindKey(e){  // ⬆️⬇️ to move, Enter to pick
    const btns=[...$$("#count-suggest .suggest-btn")];
    if(e.key==="ArrowDown" || e.key==="ArrowUp"){
        if(!btns.length) return;
        e.preventDefault();
        countActive=(countActive+(e.key==="ArrowDown"?1:btns.length-1))%btns.length;
        btns.forEach((b,i)=>b.classList.toggle("active", i===countActive));
    }else if(e.key==="Enter"){
        e.preventDefault();
        if(countSuggestions[countActive]) countPick(countSuggestions[countActive].id);
    }
}
function countPick(id){
    const b=birdById[id]; countPicked=id;
    $("count-picked").innerHTML=`You picked: <b>${esc(b.emoji)} ${esc(b.name)}</b>`;
    $("count-saw").disabled=false;
    $$("#count-suggest .suggest-btn").forEach((el,i)=>{
        const on=countSuggestions[i] && countSuggestions[i].id===id;
        el.classList.toggle("picked", on); el.setAttribute("aria-selected", on);
    });
    $("count-saw").focus();
}
function renderCountBoard(){
    const me=account ? account.username.toLowerCase() : "", board=countInfo.board;
    // someone else logged a bird? Pip cheers for them too (your own sightings get their own cheer above)
    const total=board.reduce((n,b)=>n+b.sightings,0), mine=board.find(b=>b.username.toLowerCase()===me)?.sightings||0;
    if(countSightingsSeen && countSightingsSeen.count===countInfo.count.id && countInfo.count.live && total-mine > countSightingsSeen.others)
        pipCheer("Someone just spotted a bird! Keep looking! 👀🐦");
    countSightingsSeen={others:total-mine, count:countInfo.count.id};
    $("count-board").innerHTML = board.map(b=>`<li class="${b.username.toLowerCase()===me?"me":""}">
        <span>${MEDAL[b.place]||"#"+b.place}</span> ${esc(b.username)}<span class="score">${plural(b.birds,"bird")} · ${plural(b.sightings,"sighting")}</span></li>`).join("")
        || `<li class="muted">No birds logged yet. Be the first!</li>`;
    if(countInfo.me && !board.some(b=>b.username.toLowerCase()===me))
        $("count-board").insertAdjacentHTML("beforeend", `<li class="me"><span>#${countInfo.me.place}</span> You<span class="score">${plural(countInfo.me.birds,"bird")}</span></li>`);
}
function addCountMsg(m){
    if(m.id<=lastMsgId) return;
    lastMsgId=m.id;
    const c=$("count-chat"), div=document.createElement("div");
    div.className="chat-msg "+(m.mine?"user-msg":"bot-msg");
    div.innerHTML=`<span class="who">${esc(m.username)}${m.mine?" (you)":""}</span>${esc(m.text)}`;
    c.appendChild(div); c.scrollTop=c.scrollHeight;
}
function addCountNote(text){  // only this kid sees it
    const c=$("count-chat"), div=document.createElement("div");
    div.className="chat-msg pip-note"; div.textContent=text; c.appendChild(div); c.scrollTop=c.scrollHeight;
    return div;
}
async function sendCountChat(){
    const input=$("count-input"), btn=$("count-send"), text=input.value.trim(); if(!text) return;
    btn.disabled=input.disabled=true;
    const wait=addCountNote("🧐 Pip is checking your message…");
    const d=await postJSON("/api/count/chat",{text});
    wait.remove(); btn.disabled=input.disabled=false; input.focus();
    if(d.error) return addCountNote("⚠️ "+d.error);
    if(!d.sent) return addCountNote(d.pip);  // your message stays in the box, so you can change it
    input.value="";
    await refreshCount();
    if(d.changed) addCountNote("✨ Pip made your message extra kid-friendly before sending it.");
}
// 🐦 Bird Count's Pip cheers when a bird is logged: crest up, wing up, then back to normal (no confetti)
let countSightingsSeen=null;
function pipCheer(text){
    const pip=$("count-pip"), say=$("count-pip-say"); if(!pip) return;
    if(text) say.textContent=text;
    pip.classList.remove("cheer"); void pip.offsetWidth; pip.classList.add("cheer");
    clearTimeout(pipCheer.timer); pipCheer.timer=setTimeout(()=>pip.classList.remove("cheer"), 1900);
}
async function countSighting(){
    if(!countPicked) return;
    $("count-saw").disabled=true;
    const picked=birdById[countPicked];
    const ok=await addSighting(countPicked);
    if(!ok){ $("count-saw").disabled=false; return; }
    pipCheer(`Great spot! You logged a ${picked.emoji} ${picked.name}! 🎉`);
    countPicked=null; $("count-picked").textContent="Logged! Type the next bird you see."; // ready for the next bird
    $("count-find").value=""; countFindUpdate(); $("count-find").focus();
    refreshCount();
}
// 📜 History of Bird Count: every finished count with its winners (opens from the dropdown under the count)
async function loadCountHistory(){
    const list=$("count-history-list");
    let counts;
    try{ counts=(await getJSON("/api/count/history")).counts; }
    catch(e){ list.innerHTML=`<p class="small">Couldn't load the history right now.</p>`; return; }
    list.innerHTML=counts.map(c=>{
        const when=new Date(c.started*1000).toLocaleString([], {weekday:"short", month:"short", day:"numeric", hour:"numeric", minute:"2-digit"});
        const s=c.seconds||c.minutes*60, r1=x=>Math.round(x*10)/10;
        const long=s<120 ? `${s} sec` : s<7200 ? `${Math.round(s/60)} min` : s<2*86400 ? `${r1(s/3600)} hours` : `${r1(s/86400)} days`;
        const top=c.top_bird && birdById[c.top_bird];
        return `<div class="history-row"><b>🐦 ${esc(c.title)}</b>
            <span class="small">📅 ${esc(when)} · ⏳ ${esc(long)} · 👥 ${plural(c.players,"player")} ·
                🐤 ${plural(c.kinds,"different bird")} · 👀 ${plural(c.sightings,"sighting")}</span>
            ${top ? `<span class="small">⭐ Most-logged bird: ${esc(top.emoji)} ${esc(top.name)} (${c.top_bird_times}×)</span>` : ""}
            <span class="history-winners">${c.winners.length
                ? c.winners.map(w=>`${MEDAL[w.place]} ${esc(w.username)} <span class="small" style="display:inline;">(${plural(w.birds,"bird")})</span>`).join(" &nbsp; ")
                : `<span class="small">Nobody logged a bird this time.</span>`}</span></div>`;
    }).join("") || `<p class="small">No finished Bird Counts yet. When one ends, it shows up here!</p>`;
}
async function countOver(d){
    if($("count-history").open) loadCountHistory();
    if(!inNormal()) return showToast("🏁 The Bird Count is over!");
    await loadProgress(); refreshProgressUI();  // new badges
    const me=d.me;
    showToast(me && me.place<=3 ? `🏁 The Bird Count is over! You came ${PLACE_NAME[me.place]} ${MEDAL[me.place]} Check 🏆 Prizes!`
            : me ? "🏁 The Bird Count is over! You earned 📋 Bird Counter. Check 🏆 Prizes!" : "🏁 The Bird Count is over!", null, 10);
}
setInterval(()=>{ if(document.visibilityState==="visible" && $("tab-count").classList.contains("active")) refreshCount(); }, 4000);
setInterval(()=>{ if(document.visibilityState==="visible" && !$("tab-count").classList.contains("active")) refreshCount(); }, 30000);
setInterval(()=>{
    if(!countInfo?.count?.live) return;
    const left=(countEndsAt-Date.now())/1000, t=$("count-timer");
    if(t) t.textContent=`⏳ ${countdown(left)} left`;
    if(left<=0 && !countEnding){ countEnding=true; refreshCount(true); }
}, 1000);
// the 🐦 Bird Count box at the top of 👪 Manage Accounts
function parentCountHtml(){
    const c=countInfo?.count;
    if(c && c.live) return `<b class="small">🐦 Bird Count "${esc(c.title)}" is on: ${countdown((countEndsAt-Date.now())/1000)} left, ${plural(countInfo.players,"player")} so far.</b>
        <div class="row"><button class="mini-btn danger" type="button" data-act="count-end">🏁 End it now</button></div>`;
    return `<b class="small">🐦 Start a Bird Count for every ChirpQuest player. Their sightings count, they can chat about birds
            (Pip checks every message), and the top 3 win 🥇🥈🥉 badges.</b>
        <div class="row"><input class="mini-input" id="count-title" maxlength="60" placeholder="Name, like Backyard Bird Count"
                aria-label="Bird Count name" value="${esc(countForm.title)}" oninput="countForm.title=this.value">
            <select class="mini-input" id="count-minutes" style="width:auto;" aria-label="How long the count lasts"
                    onchange="countForm.length=this.value; $('count-custom').hidden=this.value!=='other'">
                ${[["30","30 minutes"],["60","1 hour"],["120","2 hours"],["1440","1 day"],["2880","2 days (a weekend)"],["other","Something else…"]]
                    .map(([v,t])=>`<option value="${v}" ${countForm.length===v?"selected":""}>${t}</option>`).join("")}</select>
            <span id="count-custom" class="count-custom" ${countForm.length==="other"?"":"hidden"}>
                <input class="mini-input" id="count-amount" type="number" min="1" step="1" style="width:5.5em;" aria-label="How many"
                    value="${esc(countForm.amount)}" oninput="countForm.amount=this.value">
                <select class="mini-input" id="count-unit" style="width:auto;" aria-label="Seconds, minutes, hours or days" onchange="countForm.unit=this.value">
                    ${["seconds","minutes","hours","days"].map(u=>`<option value="${u}" ${countForm.unit===u?"selected":""}>${u}</option>`).join("")}</select></span>
            <button class="mini-btn" type="button" data-act="count-start">▶️ Start</button></div>
        <p class="small" style="margin:4px 0 0;">Any length from 30 seconds to 7 days.</p>`;
}
let countForm={title:"", length:"60", amount:"", unit:"minutes"};  // remembered while the box redraws itself
const COUNT_UNIT_SECONDS={seconds:1, minutes:60, hours:3600, days:86400};
function countLengthSeconds(){  // how long the new count lasts, or an error message
    if(countForm.length!=="other") return Number(countForm.length)*60;
    const n=Number(countForm.amount);
    if(!countForm.amount || !Number.isFinite(n) || n<=0) return "Type how many seconds, minutes, hours or days.";
    const s=Math.round(n*COUNT_UNIT_SECONDS[countForm.unit]);
    return s<30 ? "A Bird Count needs at least 30 seconds." : s>7*86400 ? "A Bird Count can last up to 7 days." : s;
}
async function parentCountAction(btn){
    const start=btn.dataset.act==="count-start";
    const seconds=start ? countLengthSeconds() : 0;
    if(typeof seconds==="string") return $("acct-error").textContent=seconds;
    btn.disabled=true;
    const d=await postJSON(start ? "/api/parent/count/start" : "/api/parent/count/end",
                           start ? {title:countForm.title, seconds} : {});
    if(start && !d.error) countForm={title:"", length:"60", amount:"", unit:"minutes"};
    btn.disabled=false;
    if(d.error){
        if(d.error.startsWith("Parents only")) await openParent();
        return $("acct-error").textContent=d.error;
    }
    document.activeElement?.blur();
    await refreshCount(true);
    showToast(start ? `🐦 "${d.count.title}" started! Everyone can join in 🐦 Bird Count.` : "🏁 The Bird Count is over. The top spotters got their badges!");
}

// ---------- 📰 Events & News: bird walks and bird news near you ----------
// Distances are measured from 📍 our place, the rough spot a grown-up shared (kids don't pick a town; Hana, Dec 13).
let eventsData=null, newsLoaded=false;
function milesBetween(a, b){
    const r=x=>x*Math.PI/180, h=Math.sin(r(b[0]-a[0])/2)**2+Math.cos(r(a[0]))*Math.cos(r(b[0]))*Math.sin(r(b[1]-a[1])/2)**2;
    return 2*3958.8*Math.asin(Math.sqrt(h));
}
function initEvents(){
    $("events-miles").addEventListener("change", renderEvents);
    $("events-kids").addEventListener("change", renderEvents);
}
async function loadEvents(){
    if(!eventsData){
        $("events-list").textContent="Loading bird events…";
        try{ eventsData=(await getJSON("/api/events")).events; renderEvents(); }
        catch(e){ $("events-list").textContent="Couldn't load events right now. Try again later!"; }
    }
    if(!newsLoaded) loadNews();
}
function renderEvents(){
    if(!eventsData) return;
    const from=ourPlace ? [ourPlace.lat, ourPlace.lng] : [mapState.lat, mapState.lng];
    const max=Number($("events-miles").value), kidsOnly=$("events-kids").checked;
    const list=eventsData.map(e=>({...e, miles:milesBetween(from,[e.lat,e.lng])})).filter(e=>e.miles<=max && (!kidsOnly || e.kids));
    $("events-list").innerHTML = list.map(e=>{
        const d=new Date(e.date+"T12:00:00");
        return `<div class="event-item"><div class="event-date"><span class="w">${d.toLocaleDateString("en-US",{month:"short"})}</span>
                <span class="d">${d.getDate()}</span><span class="w">${d.toLocaleDateString("en-US",{weekday:"short"})}</span></div>
            <div class="event-body"><b>${esc(e.emoji)} ${esc(e.title)}</b>
                <span class="small">🕗 ${esc(e.time)} · 📍 ${esc(e.place)}, ${esc(e.town)} · about ${plural(Math.round(e.miles),"mile")} away</span>
                <span class="small">${e.kids?"👨‍👩‍👧 Family & kids · ":""}${e.regular?"🔁 A regular monthly walk: check the page before you go · ":""}<a href="${esc(e.link)}" target="_blank" rel="noopener">See the event ↗</a></span>
            </div></div>`;
    }).join("") || `<p class="muted">No bird events ${max>1000 ? "found" : `within ${max} miles`}${kidsOnly?" for families":""}. Try a bigger distance!
        (ChirpQuest only knows events around Dallas–Fort Worth so far.)</p>`;
}
async function loadNews(){
    newsLoaded=true;
    $("news-list").textContent="🧐 Pip is picking bird news for you…";
    let d; try{ d=await getJSON("/api/news"); }catch(e){ d={stories:[], error:"Couldn't load the news right now."}; }
    if(d.error) newsLoaded=false;  // try again next time
    $("news-list").innerHTML = d.stories.map(n=>`<div class="event-item"><div class="event-body"><b>🗞️ ${esc(n.title)}</b>
            ${n.kid ? `<span class="small">🐦 Pip says: ${esc(n.kid)}</span>` : ""}
            <span class="small">${esc(n.source)}${n.date ? " · "+new Date(n.date+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}) : ""}
                · <a href="${esc(n.link)}" target="_blank" rel="noopener">Read it ↗</a> (ask a grown-up first)</span></div></div>`).join("")
        || `<p class="muted">${esc(d.error || "No kid-friendly bird news near DFW this month.")}</p>`;
}

// ---------- 🔎 Research this bird ----------
// Every fact says where it came from. Pip gives tips on YOUR report, but you write it yourself.
let researchBird=null, researchMap=null, researchData=null, researchObserver=null;
function openResearch(id){
    if(tabIsOff("research")){ showToast(`🔒 A grown-up turned off ${PARENT_TABS.research} for you.`); return; }
    if(openTab("research")===false) return;
    loadResearch(id);
}
function initResearch(){
    const sel=$("research-pick");
    sel.innerHTML='<option value="">Pick a bird…</option>'+[...allBirds].sort((a,b)=>a.name.localeCompare(b.name))
        .map(b=>`<option value="${b.id}">${esc(b.emoji)} ${esc(b.name)}</option>`).join("");
    sel.addEventListener("change",()=>{ if(sel.value) loadResearch(sel.value); });
}
const srcLink=(src, d)=>{ const s=d.sources[src]; return s ? `<span class="src">Source: ${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)} ↗</a>` : esc(s.name)}</span>` : ""; };
async function loadResearch(id){
    const bird=birdById[id]; if(!bird) return;
    researchBird=id; $("research-pick").value=id;
    history.replaceState(null, "", "#research");
    $("research-body").innerHTML=`<p class="muted">🧐 Pip is reading all about the ${esc(bird.name)}… (this can take a few seconds)</p>`;
    let d; try{ d=await getJSON("/api/research?bird="+encodeURIComponent(id)); }catch(e){ d={error:"Couldn't reach ChirpQuest."}; }
    if(researchBird!==id) return;  // picked another bird while waiting
    if(d.error){ $("research-body").innerHTML=`<p class="muted">${esc(d.error)}</p>`; return; }
    researchData=d;
    const f=d.facts, card=(icon, title, key, extra="")=>(f[key]||extra) ? `<div class="card"><h2>${icon} ${title}</h2>
        ${f[key] ? `<p>${esc(f[key].text)}</p>${srcLink(f[key].src, d)}` : ""}${extra}</div>` : "";
    $("research-body").innerHTML=`
        <div class="research-head"><span class="research-emoji">${esc(bird.emoji)}</span>
            <div><h3>${esc(d.name)}</h3><i class="small">${esc(d.sci)}</i></div>
            <div class="row"><button class="mini-btn" type="button" onclick="playBirdCall(birdById['${id}'])">🔊 Hear it</button>
                <button class="mini-btn" type="button" onclick="askPipAbout(birdById['${id}'].name)">💬 Ask Pip</button></div></div>
        <div class="research-photos">${d.photos.map(p=>`<figure><img src="${esc(p.url)}" alt="${esc(d.name)}" loading="lazy">
            <figcaption>📷 ${esc(p.credit)} · iNaturalist</figcaption></figure>`).join("")}</div>
        <div class="research-grid">
            ${card("📝","What is it?","summary")}
            ${card("👀","How to recognize it","looks")}
            ${card("📏","How big is it?","size")}
            ${card("🍽️","What it eats","eats")}
            ${card("🪺","Where it nests","nests")}
            ${card("💚","How it's doing in the wild","status")}
            ${card("📅",`When to see it ${d.near||"in Texas"}`,"when",`<div class="season" id="research-season"></div>`)}
            ${card("🗺️",`Seen ${d.near||"near DFW"} lately`,"recent",d.points.length ? `<div class="research-map" id="research-map"></div>` : "")}
        </div>
        ${d.tips.length ? `<h3 class="events-head">🧐 Pip's tips for finding one</h3><ul>${d.tips.map(t=>`<li>${esc(t.text)} ${srcLink(t.src, d)}</li>`).join("")}</ul>` : ""}
        <h3 class="events-head">💬 Ask Pip more</h3>
        <div class="chat-suggest">${d.questions.map(q=>`<button class="mini-btn" type="button" data-q="${esc(q)}">${esc(q)}</button>`).join("")}</div>
        <h3 class="events-head">📚 Learn more</h3>
        <div class="research-links">${d.links.map(l=>`<a class="mini-btn" style="text-decoration:none;" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name)} ↗</a>`).join("")}</div>
        <h3 class="events-head" id="research-end">✍️ My report</h3>
        <p class="small">Write about the ${esc(d.name)} in <b>your own words</b>, and say where each fact came from.
            Pip will give you tips on your draft, but Pip doesn't write it for you: the final report is all yours! 🐦</p>
        <textarea class="research-draft" id="research-draft" rows="8" maxlength="4000" placeholder="The ${esc(d.name)} is…"></textarea>
        <div class="row" style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap;">
            <button class="big-btn" type="button" id="research-tips-btn" onclick="draftTips()">🧐 Pip, give me tips</button>
            <span class="small" id="research-draft-saved"></span></div>
        <ul id="research-tips"></ul>`;
    $("research-body").querySelectorAll("[data-q]").forEach(b=>b.addEventListener("click",()=>{ openTab("chat"); askPip(b.dataset.q); }));
    // 🔬 Bird Researcher: reading all the way down to "My report" finishes this bird's Research page
    if(researchObserver) researchObserver.disconnect();
    researchObserver=new IntersectionObserver(entries=>{
        if(!entries.some(e=>e.isIntersecting) || researchBird!==id) return;
        researchObserver.disconnect();
        if(researchSet.has(id)) return;
        researchSet.add(id); saveProgress();
        showToast(researchSet.size===1 ? `🔬 You finished researching the ${bird.name}! You earned the Bird Researcher badge! 🎉`
                                       : `🔬 You finished researching the ${bird.name}! (${researchSet.size} birds researched)`, null, 8);
    }, {threshold:1});
    researchObserver.observe($("research-end"));
    const draft=$("research-draft");
    draft.value=store(pkey("draft-"+id), "");
    draft.addEventListener("input",()=>{ save(pkey("draft-"+id), draft.value); $("research-draft-saved").textContent="💾 Saved on this computer"; });
    if(f.when) loadSeason(bird, "research-season");
    if(researchMap){ researchMap.remove(); researchMap=null; }
    if(d.points.length && window.L){
        researchMap=L.map("research-map",{scrollWheelZoom:false}).setView([mapState.lat, mapState.lng], 8);  // 📍 our place
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,attribution:'&copy; OpenStreetMap contributors · sightings © iNaturalist users'}).addTo(researchMap);
        d.points.forEach(pt=>L.circleMarker([pt.lat,pt.lng],{radius:5,color:"#0f766e",fillColor:"#14b8a6",fillOpacity:0.8,weight:1}).bindPopup(`${esc(d.name)} · ${esc(pt.date)}`).addTo(researchMap));
    }
}
async function draftTips(){
    const btn=$("research-tips-btn"), list=$("research-tips"), draft=$("research-draft").value;
    btn.disabled=true; list.innerHTML="<li class='muted'>🧐 Pip is reading your draft…</li>";
    const d=await postJSON("/api/research/tips",{bird_id:researchBird, draft, mode, age:playerAge});
    btn.disabled=false;
    list.innerHTML = d.error ? `<li class="muted">${esc(d.error)}</li>` : d.tips.map(t=>`<li>${esc(t)}</li>`).join("");
}

// ---------- start ----------
document.addEventListener("DOMContentLoaded", async ()=>{
    await startProgress(); renderModeSwitch();
    $("quiz-best").textContent=quizBest; $("puzzle-solved-count").textContent=puzzlesSolved;
    try{
        const m=await getJSON("/api/mascot"); $("mascot-container").innerHTML=m.svg; $("mascot-container").addEventListener("click",meetPip);
        buildPipBuddy(m.svg);
        $("help-pip").innerHTML=m.svg.replaceAll("pipHead","helpPipHead").replaceAll("pipBodyClip","helpPipBodyClip");  // ❓ own ids, so the two Pips don't clash
        // more Pips (each with its own ids): 📜 Pip today, and calm Pips in 💬 Ask Pip and 📷 Photo ID, and 🐦 Bird Count's Pip
        for(const [id, prefix] of [["history-pip-now","histPip"],["chat-pip","chatPip"],["photo-pip","photoPip"],["count-pip","countPip"]])
            if($(id)) $(id).innerHTML=m.svg.replaceAll("pipHead",prefix+"Head").replaceAll("pipBodyClip",prefix+"BodyClip");
    }catch(e){}
    loadFacts(); loadVideos(); loadHoliday();
    try{
        allBirds=await getJSON("/api/birds");
        allBirds.forEach(b=>birdById[b.id]=b);
        $$(".bird-total").forEach(el=>el.textContent=allBirds.length); $("bird-count").textContent=allBirds.length;
        showDailyBird();
        renderBook(); renderChecklist(); initDrawTab(); applyMonthOrder();
    }catch(e){ console.error("Error loading birds:",e); }
    await loadPlace();  // 📍 the shared place (weather + map start there)
    autoPlace();        // ...and if the device moved, it updates itself
    initMap();  // after birds load, so pins can show Bird Book emojis
    renderMovieBirds(); startMovieWatch();  // 🎬 the Migration Movie
    initEvents(); refreshCount(); initResearch();  // 📰 distance filters · 🐦 LIVE label · 🔎 bird picker
    const startTab=location.hash.slice(1);
    if(startTab && $("tab-"+startTab)) openTab(startTab);
});
