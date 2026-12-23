// Apps: the grid of apps, its filters and menus, and the first check of the key. It stood inside index.html until v87; now the page runs only scripts from its own files.
{
const OWNER='novashiv11',SITE='novashiv11.github.io',API='https://api.github.com',CACHE_MS=30*60*1000,UP_MS=3*60*1000,OLD_MS=5*60*1000;
const $=id=>document.getElementById(id);
const el=(t,at,...kids)=>{const e=document.createElement(t);for(const k in at||{})if(at[k]!=null)e.setAttribute(k,at[k]);e.append(...kids.filter(k=>k!=null&&k!==''));return e}; // builds nodes, so text stays text
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hex=h=>/^#[0-9a-f]{6}$/i.test(h||'')?h:'#333333';
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},raw(k){try{return localStorage.getItem(k)}catch(e){return null}}}; // canNote: saved notes are private, so without the key they are neither read nor changed
let cfg={apps:[],ignore:[]},gh=store.get('mgr-gh',{}),canNote=()=>(window.DEMO&&DEMO.on)||!!store.raw('mgr-key'),notes=canNote()?store.get('mgr-notes',{}):{},fresh=[],openNotes=new Set(),openMenu=new Set();

function ago(iso){
  if(!iso)return '';const s=(Date.now()-new Date(iso))/1000;
  if(s<3600)return Math.max(1,Math.round(s/60))+' min ago';
  if(s<86400)return Math.round(s/3600)+' h ago';
  const d=Math.round(s/86400);return d===1?'yesterday':d<30?d+' days ago':new Date(iso).toLocaleDateString();
}
// one shop front, drawn: striped awning in the app's own colours, its initial on a round sign in the window. The building tells the state (st):
// up = lights on, down = dark with a red lamp, private = shutter and padlock, soon = scaffolding, '' = dim (not checked yet)
const lum=h=>[1,3,5].reduce((t,i,n)=>t+parseInt(h.slice(i,i+2),16)*[.3,.59,.11][n],0);
function icon(a,st){
  const c=hex(a.color),f=hex(a.ink),L=esc((a.name||'?').trim()[0]||'?').toUpperCase(),W=144/8;
  const stripes=Array.from({length:8},(_,i)=>`<path d="M${6+i*W} 14h${W}v20a${W/2} 8 0 0 1-${W} 0z" fill="${i%2?f:c}"/>`).join('');
  const sign=`<circle cx="53" cy="74" r="17" fill="${f}" stroke="${c}" stroke-width="2.5"/><text x="53" y="81" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="20" fill="${c}">${L}</text>`;
  const body=st==='private'
    ?`<rect class="ap-shut" x="14" y="46" width="128" height="68"/><path class="ap-slat" d="M14 54h128M14 62h128M14 70h128M14 78h128M14 86h128M14 94h128M14 102h128"/><circle cx="36" cy="72" r="14" fill="${f}" stroke="${c}" stroke-width="2.5"/><text x="36" y="78" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="17" fill="${c}">${L}</text><path class="ap-hasp" d="M80 68v-6a8 8 0 0 1 16 0v6"/><rect class="ap-lock" x="75" y="67" width="26" height="20" rx="4"/><path class="ap-key" d="M88 74v6"/>`
    :`<rect class="ap-win" x="14" y="48" width="78" height="56" rx="2"/><path class="ap-mul" d="M14 48h78v56h-78zM14 60h20M72 60h20M27 48v56M79 48v56"/>${sign}`;
  const build=st!=='soon'?'':`<rect class="ap-hoard" x="102" y="52" width="42" height="62"/><path class="ap-ply" d="M116 52v62M130 52v62"/><path class="ap-pole" d="M10 4v110M98 4v110M148 4v110M4 44h150M4 84h150M10 44l88 40M98 44l50 40"/><path class="ap-plank" d="M4 42h150M4 82h150"/>`;
  return `<svg class="ico" viewBox="0 0 172 118" aria-hidden="true"><path class="ap-wall" d="M6 10h144v106H6z"/><path class="ap-brick" d="M10 110h136M96 50v62"/>${body}<path class="ap-shade" d="M6 34h144v14H6z"/><g class="ap-awn">${stripes}</g><path class="ap-roof" d="M2 6h152v9H2z"/>${build}${st==='down'?'<circle class="ap-redglow" cx="123" cy="40" r="11"/><circle class="ap-red" cx="123" cy="40" r="5"/>':''}<path class="ap-post" d="M162 118V44M158 118h8M162 44c0-7-7-8-7-8"/><circle class="ap-halo" cx="155" cy="40" r="15"/><circle class="ap-bulb" cx="155" cy="40" r="4"/></svg>`;
}
const PARK='<svg class="ap-park" viewBox="0 0 900 118" aria-hidden="true"><path class="ap-far" d="M0 118V62h60V44h70v30h50V52h90v66zM330 118V58h70V40h60v34h80v44zM600 118V50h90v22h60V46h80v72z"/><path class="ap-trunk" d="M40 118V84M190 118V80M330 118V86M520 118V82M700 118V84"/><g class="ap-leaf"><circle cx="40" cy="70" r="22"/><circle cx="190" cy="64" r="26"/><circle cx="330" cy="72" r="20"/><circle cx="520" cy="66" r="25"/><circle cx="700" cy="70" r="22"/></g><path class="ap-bench" d="M86 98h58M86 106h58M92 98v20M138 98v20M410 98h58M410 106h58M416 98v20M462 98v20"/></svg>'; // where the shops end, the street goes on: trees and a bench
const sago=iso=>{if(!iso)return '';const s=(Date.now()-new Date(iso))/1000;return s<3600?Math.max(1,Math.round(s/60))+'m':s<86400?Math.round(s/3600)+'h':s<14*86400?Math.round(s/86400)+'d':s<70*86400?Math.round(s/604800)+'w':Math.round(s/2592000)+'mo'};
// one quiet status dot; the words live behind it
function say(t,k){$('status').textContent=t;const d=$('sdot');d.className='sdot '+(k||'ok');d.title=t}
const repoOf=a=>`${OWNER}/${a.repo}`;
const demoUrl=a=>a.url+(a.url.includes('?')?'&':'?')+'demo'; // ?demo: sample data + a tour, real data untouched
const codeUrl=a=>`https://github.com/${repoOf(a)}${a.path?'/tree/HEAD/'+a.path:''}`;

let q='',flt='all';
const FL={all:'All',live:'Live',week:'This week',soon:'In build',down:'Down'};
const isOwner=()=>document.documentElement.classList.contains('owner'); // owner.js sets this when a key is saved; the key itself is never read here
const pub=a=>!a.soon&&!a.private; // private: the repo is private, its page is off on purpose. Never checked, never "down" (C62)
const isWeek=a=>gh[a.id]&&gh[a.id].date&&Date.now()-new Date(gh[a.id].date)<7*864e5;
function shown(apps){ // search + filter; "Changed this week" lists newest first
  const t=q.trim().toLowerCase();
  let l=apps.filter(a=>(!t||(a.name+' '+a.desc).toLowerCase().includes(t))&&(flt==='all'||flt==='live'&&pub(a)&&gh[a.id]&&gh[a.id].up===true||flt==='soon'&&a.soon||flt==='down'&&pub(a)&&gh[a.id]&&gh[a.id].up===false||flt==='week'&&isWeek(a)));
  if(flt==='week')l=l.slice().sort((x,y)=>new Date(gh[y.id].date)-new Date(gh[x.id].date));
  return l;
}
// never rebuild the list under someone's fingers: while a note has the cursor the new facts wait, and go in once they leave it
const inNote=()=>{const a=document.activeElement;return !!a&&a.matches('#grid textarea')};let waits=false;
$('grid').addEventListener('focusout',()=>setTimeout(()=>{if(waits&&!inNote())render()},400)); // after the tap that left the note has done its work
// the counts over the grid; the Core reads the same ones
const stateOf=a=>{const g=gh[a.id]||{};return a.soon?'soon':a.private?'private':g.up===true?'up':g.up===false?'down':''};
function tally(apps=cfg.apps.filter(a=>!a.hidden)){const n=s=>apps.filter(a=>stateOf(a)===s).length;return{all:apps.length,up:n('up'),down:n('down'),pv:n('private'),bld:n('soon'),wait:n('')}}
function render(){
  if(inNote()){waits=true;return}waits=false;
  const apps=cfg.apps.filter(a=>!a.hidden);
  const {up,down,pv,bld,wait}=tally(apps); // the parts add up to the total; no date from GitHub = no "this week", never 0
  const week=apps.filter(a=>gh[a.id]&&gh[a.id].date&&Date.now()-new Date(gh[a.id].date)<7*864e5).length;
  // wait = not answered yet: said, never counted as live or down
  const part=(n,word,c)=>[' · ',el('b',c?{class:c}:null,String(n)),' '+word];
  $('sum').replaceChildren(el('b',null,String(apps.length)),' apps',...(up||!wait?part(up,'live','g'):[]),...(wait?part(wait,'checking'):[]),...(down?part(down,'down','r'):[]),...(pv?part(pv,'private'):[]),...(bld?part(bld,'in build'):[]),...(apps.some(a=>gh[a.id]&&gh[a.id].date)?part(week,'changed this week'):[]));
  if(flt==='down'&&!down)flt='all';
  $('chips').replaceChildren(...Object.entries(FL).filter(([k])=>k!=='down'||down).map(([k,v])=>el('button',{'data-f':k,class:flt===k?'on':'','aria-pressed':String(flt===k)},v+(k==='down'?' '+down:''))));
  const list=shown(apps);
  $('grid').innerHTML=list.map((a,i)=>{
    const g=gh[a.id]||{},st=a.soon?'soon':a.private?'private':g.up===true?'up':g.up===false?'down':'',n=notes[a.id]||'',mo=openMenu.has(a.id)||openNotes.has(a.id);
    const c=hex(a.color),k=hex(a.ink),tint=lum(c)>lum(k)?c:k,lockd='';
    return `<article class="card${mo?' open':''}" data-st="${st||'wait'}" style="--ap:${tint}">
      <div class="top"><div class="nm"><h2>${esc(a.name)}</h2></div>${icon(a,st)}
        <div class="ap-st"><span class="pill ${st}"><i></i>${st==='soon'?'In build':st==='private'?lockd+'Private':st==='up'?'Live':st==='down'?'Down':'Checking…'}</span>${g.date?`<small class="ago">Updated ${esc(sago(g.date))} ago</small>`:''}</div>
        <div class="acts">
        ${a.sample?`<button class="go" data-a="sample" data-id="${esc(a.id)}"><span>Open</span></button>`:a.soon?'':a.private?`<span class="pv" data-pv>${lockd}Private repo</span>`:`<a class="btn go" href="${esc(SAFEURL(a.url))}" target="_blank" rel="noopener" aria-label="Open ${esc(a.name)}"><span>Open</span></a>`}
        ${a.demo&&!a.private?(a.sample?`<button data-a="sample" data-k="demo" data-id="${esc(a.id)}">Demo</button>`:`<a class="btn" data-k="demo" href="${esc(SAFEURL(demoUrl(a)))}" target="_blank" rel="noopener" title="Sample data and a tour">Demo</a>`):''}
        <button class="more" data-a="more" data-id="${esc(a.id)}" aria-label="More for ${esc(a.name)}" aria-expanded="${mo}"><svg class="ap-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>${n?'<i class="nd"></i>':''}</button>
        </div>${i===list.length-1?PARK:''}</div>
      <div class="menu"${mo?'':' hidden'}>
        <p class="desc">${esc(a.desc)}</p>${a.private?'<p class="pvwhy">The repo is private, so its page is off. Nothing to open here, and it is not counted as down.</p>':''}
        <div class="upd">${g.date?`<b>Updated ${esc(ago(g.date))}${g.count?` · ${g.count}${g.count>=100?'+':''} change${g.count===1?'':'s'} in 30 days`:''}</b><span>${g.html?`<a href="${esc(SAFEURL(g.html))}" target="_blank" rel="noopener">${esc(g.msg)}</a>`:esc(g.msg)}</span>`:`<span>${g.err?esc(/^GitHub error/.test(g.err)?'The last change could not be loaded.':g.err):a.private&&!isOwner()?'Private repo: its updates are not looked up here.':'Getting latest update…'}</span>`}</div>
        <div class="row">
          ${a.soon||a.private?'':`<button data-a="link" data-id="${esc(a.id)}">Copy link</button>`}${a.demo&&!a.private?`<button data-a="demolink" data-id="${esc(a.id)}">Copy demo link</button>`:''}
          ${a.private?`<span class="pv" data-pv data-pv-code>${lockd}Private repo</span>`:`<a class="btn" href="${esc(SAFEURL(codeUrl(a)))}" target="_blank" rel="noopener">Code</a>`}
          ${canNote()?`<button data-a="notes" data-id="${esc(a.id)}" aria-expanded="${openNotes.has(a.id)}">${n?'Notes •':'Notes'}</button>`:''}
        </div>
        <div class="notes${openNotes.has(a.id)?' on':''}" data-n="${esc(a.id)}">
          <textarea data-id="${esc(a.id)}" placeholder="Next task or idea for ${esc(a.name)}" aria-label="Notes for ${esc(a.name)}">${esc(n)}</textarea>
          <div class="row"><button data-a="prompt" data-id="${esc(a.id)}">Copy Claude Code prompt</button></div>
        </div>
      </div>
    </article>`}).join('')||(apps.length?'<p class="none">No project matches.</p>':'<p>No apps in apps.json yet.</p>');
  markAge();
  $('newBand').hidden=!fresh.length;
  $('newList').replaceChildren(...fresh.map((x,i)=>el('div',{class:'new'},el('div',null,el('b',null,x.name),el('span',null,x.sample?'Sample project (demo)':x.url)),el('div',{class:'row'},x.sample?null:el('a',{class:'btn',href:SAFEURL(x.url),target:'_blank',rel:'noopener'},'Open'),el('button',{'data-a':'add','data-i':i},'Copy prompt')))));
  renderMsg();
}
function message(){
  const apps=cfg.apps.filter(a=>!a.hidden&&!a.soon&&!a.private); // private apps have no page to open: never shared (C63c)
  const n=apps.length===1?'a little app':`${apps.length} little apps`;
  return `Hey! I've been working on ${n} in my spare time. Still early, but have a look if you get a minute 🙂\n\n`+apps.map(a=>`${a.emoji||'•'} ${a.name}\n${a.desc}\n${a.sample?'(sample project link)':a.url}`).join('\n\n')+`\n\nAll in one place: https://${SITE}/\n\nHonest thoughts welcome!`;
}
function renderMsg(){const t=message();$('msg').replaceChildren(...t.split(/(https:\/\/[^\s<]+)/g).map((m,i)=>i%2?el('a',{href:SAFEURL(m),target:'_blank',rel:'noopener'},m):m));$('wa').href='https://wa.me/?text='+encodeURIComponent(t)}
window.TOAST=toast;function toast(t){LE.toast(t)}
async function copy(t,ok){
  try{await navigator.clipboard.writeText(t);toast(ok);return}catch(e){}
  const ta=document.createElement('textarea');ta.value=t;ta.style.position='fixed';ta.style.left='-9999px';document.body.appendChild(ta);ta.select();
  let d=false;try{d=document.execCommand('copy')}catch(e){}ta.remove();toast(d?ok:'Copy blocked: long-press to copy');
}
function prompt(a){
  const task=(notes[a.id]||'').trim()||'(describe the task here)';
  return `Work on my app ${a.name} in the GitHub repo ${repoOf(a)}${a.path?`, folder ${a.path}/`:''} (live at ${a.url}).\nWhat it is: ${a.desc}\nTask: ${task}\n\nRead the repo's README and CLAUDE.md first and follow them. Keep it simple, check it on a phone-sized screen, bump the service worker version if there is one, then commit and push. Tell me briefly what you changed.`;
}
function addPrompt(x){
  return `Add a new app to my homepage and App Manager. Edit apps.json in the repo ${OWNER}/${SITE} and add an entry for it:\n- name: (pick a short name from the app's title)\n- live URL: ${x.url}\n- repo: ${x.repo}${x.path?`\n- path: ${x.path}`:''}\n- desc: one short line from its page description\n- emoji, and color/ink from its manifest theme colours\nThen commit and push.`;
}

// GitHub allows ~60 checks an hour per network without sign-in. Every answer is saved with its ETag and
// re-asked as "changed since?"; an unchanged (304) answer costs nothing. The budget left is shown and respected.
const ETAGS='mgr-etag';
function budget(){return store.get('mgr-rl',{left:60,reset:0})}
function showBudget(){const b=budget(),el=$('rl');if(!el)return;const ok=b.reset*1000<Date.now();el.textContent=ok?'GitHub checks: plenty left':`GitHub checks left: ${b.left}/60 · resets ${new Date(b.reset*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}`;el.className='rl'+(!ok&&b.left<15?' low':'')}
function lowBudget(){const b=budget();return b.reset*1000>Date.now()&&b.left<12}
// keep only the fields this page reads, so saved answers stay small
const slim=b=>Array.isArray(b)?b.map(x=>!x?x:x.commit?{commit:{committer:{date:x.commit.committer.date},message:String(x.commit.message||'').split('\n')[0]},html_url:x.html_url}:'has_pages' in x?{name:x.name,has_pages:x.has_pages,fork:x.fork,archived:x.archived}:'type' in x?{name:x.name,type:x.type}:x):b;
async function getJSON(url){
  const tags=store.get(ETAGS,{}),hit=tags[url],h={Accept:'application/vnd.github+json'};
  if(hit&&hit.e)h['If-None-Match']=hit.e;
  const r=await fetch(url,{headers:h});
  const left=r.headers.get('x-ratelimit-remaining'),reset=r.headers.get('x-ratelimit-reset');
  if(left!=null){store.set('mgr-rl',{left:+left,reset:+reset});showBudget()}
  if(r.status===304&&hit)return hit.b;
  if(r.status===403||r.status===429){if(hit)return hit.b;throw new Error('GitHub limit reached: showing saved info')}
  if(!r.ok)throw new Error('GitHub error '+r.status);
  const b=await r.json(),e=r.headers.get('etag');
  if(e){tags[url]={e,b:slim(b)};const k=Object.keys(tags);if(k.length>40)delete tags[k[0]];store.set(ETAGS,tags)}
  return b;
}
async function check(url){
  try{const r=await fetch(url,{method:'HEAD',cache:'no-store'});return r.ok}catch(e){return navigator.onLine?false:null}
}
// App up/down truth (B2): upAt is when every public app last answered a check (up or down). Older than OLD_MS, or the device offline:
// the pills and the count go grey and say their age, and everything that reads them (SITE pill, "Atka kya?") is told through
// MGR.checked() and the "mgr-apps" event. The HEAD checks cost no GitHub budget, so they repeat every UP_MS while the page is visible.
let upAt=+store.get('mgr-up-at',0)||0,upBusy=false,upKey='';
const hm=t=>new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',hour12:false});
const span=ms=>{const m=Math.max(0,Math.floor(ms/6e4));return m<1?'<1m':m<60?m+'m':m<2880?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'};
function checked(){return window.MGR_DEMO?null:{at:upAt,offline:navigator.onLine===false,stale:!upAt||Date.now()-upAt>OLD_MS}}
function markAge(){
  const c=checked(),old=!!c&&(c.stale||c.offline)&&cfg.apps.some(a=>!a.hidden&&pub(a)&&gh[a.id]&&typeof gh[a.id].up==='boolean');
  $('grid').toggleAttribute('data-old',old);$('sum').toggleAttribute('data-old',old);
  const el=$('upage');if(el){const t=!c?'':old?(c.offline?'Offline · ':'')+'app status not checked recently · '+(c.at?'last good '+hm(c.at)+' ('+span(Date.now()-c.at)+' ago)':'no finished check yet')+' · shown grey':'';
    if(el.textContent!==t)el.textContent=t;el.toggleAttribute('data-old',old)}
  const k=old+'|'+(c?c.at:0)+'|'+(old&&c.at?span(Date.now()-c.at):'');
  if(k!==upKey){upKey=k;document.dispatchEvent(new CustomEvent('mgr-apps',{detail:c}))}
}
function upDone(){ // every public app has a real answer: the check counts
  if(cfg.apps.filter(a=>!a.hidden&&pub(a)).every(a=>gh[a.id]&&typeof gh[a.id].up==='boolean')){upAt=Date.now();store.set('mgr-up-at',upAt)}
}
async function checkUp(){
  if(upBusy||window.MGR_DEMO||navigator.onLine===false)return;upBusy=true;
  try{
    const apps=cfg.apps.filter(a=>!a.hidden&&pub(a)),res=await Promise.all(apps.map(a=>check(a.url)));
    if(res.every(r=>r!==null)){apps.forEach((a,i)=>{gh[a.id]=Object.assign({},gh[a.id]||{},{up:res[i]})});store.set('mgr-gh',gh);upDone();render()}
  }finally{upBusy=false;markAge()}
}
const upDue=()=>!window.MGR_DEMO&&!document.hidden&&navigator.onLine!==false&&Date.now()-upAt>UP_MS;
setInterval(()=>{if(window.MGR_DEMO||document.hidden)return;if(upDue())checkUp();else markAge()},30e3);
addEventListener('online',()=>{markAge();if(upDue())checkUp()});addEventListener('offline',()=>markAge());
async function load(force){
  if(window.MGR_DEMO){const d=MGR_DEMO.build();cfg=d.cfg;gh=d.gh;fresh=d.fresh;say('Demo: 50 made-up projects. Your real list is kept separate.');render();return}
  $('refresh').disabled=true;showBudget();
  const saved=store.get('mgr-cfg',null);if(saved&&!force){cfg=saved;render()} // first paint from the saved list, no waiting on the network
  try{
    const r=await fetch('../apps.json',{cache:'no-store'});cfg=await r.json();
  }catch(e){if(saved)cfg=saved}
  store.set('mgr-cfg',cfg);render();
  const last=store.get('mgr-at',0);
  if(!force&&Date.now()-last<CACHE_MS&&Object.keys(gh).length){say('Updated '+ago(new Date(last).toISOString())+' (saved)');fresh=store.get('mgr-new',[]);render();$('refresh').disabled=false;if(upDue())checkUp();return}
  if(!navigator.onLine){say('Offline: showing last saved info','warn');$('refresh').disabled=false;markAge();return}
  if(lowBudget()){say('Saving your GitHub checks: showing saved info until '+new Date(budget().reset*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),'warn');fresh=store.get('mgr-new',[]);render();$('refresh').disabled=false;showBudget();if(upDue())checkUp();return}
  say('Checking GitHub…','busy');
  const since=new Date(Date.now()-30*864e5).toISOString();
  let errs=0;
  await Promise.all(cfg.apps.filter(a=>!a.hidden).map(async a=>{
    const g=Object.assign({},gh[a.id]||{});
    if(a.private&&!isOwner()){g.up=null;g.err='';gh[a.id]=g;render();return} // private repo, no owner key: GitHub would only answer 404, so do not ask
    try{
      const q=`${API}/repos/${repoOf(a)}/commits?per_page=100&since=${since}${a.path?'&path='+encodeURIComponent(a.path):''}`;
      let list=await getJSON(q);g.count=list.length;
      if(!list.length&&!g.date)list=await getJSON(`${API}/repos/${repoOf(a)}/commits?per_page=1${a.path?'&path='+encodeURIComponent(a.path):''}`);
      if(list[0]){g.date=list[0].commit.committer.date;g.msg=String(list[0].commit.message||'').split('\n')[0];g.html=/^https:\/\//.test(list[0].html_url)?list[0].html_url:''}
      g.err='';
    }catch(e){errs++;g.err=e.message}
    g.up=pub(a)?await check(a.url):null;gh[a.id]=g;render();
  }));
  try{
    const known=new Set(cfg.apps.map(a=>a.path?a.repo+'/'+a.path:a.repo)),ign=new Set(cfg.ignore||[]),out=[];
    const repos=await getJSON(`${API}/users/${OWNER}/repos?per_page=100&sort=pushed`);
    for(const r of repos)if(r.has_pages&&!r.fork&&!r.archived&&!known.has(r.name)&&!ign.has(r.name))out.push({name:r.name,url:`https://${SITE}/${r.name}/`,repo:r.name,path:''});
    const items=await getJSON(`${API}/repos/${OWNER}/${SITE}/contents/`);
    for(const it of items)if(it.type==='dir'&&!/^[._]/.test(it.name)&&!ign.has(it.name)&&!known.has(SITE+'/'+it.name))out.push({name:it.name,url:`https://${SITE}/${it.name}/`,repo:SITE,path:it.name});
    fresh=out;store.set('mgr-new',fresh);
  }catch(e){errs++}
  store.set('mgr-gh',gh);upDone();
  if(!errs)store.set('mgr-at',Date.now());
  say(errs?'Some info could not load. Showing saved info; it fills in on the next check.':'Up to date · '+new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}),errs?'warn':'ok');
  render();$('refresh').disabled=false;
}

const shutMenu=c=>{const id=c.querySelector('.more').dataset.id;c.querySelector('.menu').hidden=true;c.classList.remove('open');c.querySelector('.more').setAttribute('aria-expanded',false);c.querySelector('.notes').classList.remove('on');openMenu.delete(id);openNotes.delete(id)};
$('grid').addEventListener('click',e=>{
  let b=e.target.closest('button[data-a]');
  if(!b&&!e.target.closest('a')){const t=e.target.closest('.top');if(t&&!t.querySelector('.go'))b=t.querySelector('.more')} // private or in build: no door to open, so the front shows what is known
  if(!b)return;const a=cfg.apps.find(x=>x.id===b.dataset.id);if(!a)return;
  if(b.dataset.a==='more'){const c=b.closest('.card'),m=c.querySelector('.menu');document.querySelectorAll('#grid .card.open').forEach(o=>{if(o!==c)shutMenu(o)});m.hidden=!m.hidden;openMenu[m.hidden?'delete':'add'](a.id);if(m.hidden){openNotes.delete(a.id);const nn=c.querySelector('.notes');nn.classList.remove('on')}c.classList.toggle('open',!m.hidden);b.setAttribute('aria-expanded',!m.hidden);return}
  if(b.dataset.a==='sample'){toast('Sample project in the demo: imagine it live here');return}
  if(b.dataset.a==='link')copy(a.url,'Link copied');
  if(b.dataset.a==='demolink')copy(demoUrl(a),'Demo link copied');
  if(b.dataset.a==='prompt')copy(prompt(a),'Prompt copied: paste it into Claude Code');
  if(b.dataset.a==='notes'){openNotes.has(a.id)?openNotes.delete(a.id):openNotes.add(a.id);const n=document.querySelector(`.notes[data-n="${CSS.escape(a.id)}"]`);n.classList.toggle('on');b.setAttribute('aria-expanded',n.classList.contains('on'));if(n.classList.contains('on'))n.querySelector('textarea').focus()}
});
$('grid').addEventListener('input',e=>{const t=e.target.closest('textarea[data-id]');if(!t||!canNote())return;notes[t.dataset.id]=t.value;store.set('mgr-notes',notes);const b=t.closest('.card').querySelector('button[data-a="notes"]');if(b)b.textContent=t.value.trim()?'Notes •':'Notes'});
$('newList').addEventListener('click',e=>{const b=e.target.closest('button[data-a="add"]');if(b)copy(addPrompt(fresh[+b.dataset.i]),'Prompt copied: paste it into Claude Code')});
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||e.defaultPrevented||document.body.dataset.tab!=='apps')return;const c=document.querySelector('#grid .card.open');if(!c)return;e.preventDefault();shutMenu(c);c.querySelector('.more').focus()});
$('copyMsg').addEventListener('click',()=>copy(message(),'Message copied'));
$('refresh').addEventListener('click',()=>load(true));
$('sdot').addEventListener('click',()=>{const s=$('sinfo');s.hidden=!s.hidden;$('sdot').setAttribute('aria-expanded',!s.hidden)});
$('find').addEventListener('input',e=>{q=e.target.value;render()});
$('chips').addEventListener('click',e=>{const b=e.target.closest('button[data-f]');if(b){flt=b.dataset.f;render()}});
window.MGR={checked,tally,list:()=>cfg.apps.filter(a=>!a.hidden).map(a=>({name:a.name,state:stateOf(a),changed:(gh[a.id]||{}).date||''})),reset(){q='';flt='all';$('find').value='';openNotes.clear();openMenu.clear();render()},filter(f){q='';$('find').value='';flt=f;render()},
  openNotes(){const a=shown(cfg.apps.filter(x=>!x.hidden))[0];if(a){openMenu.clear();openNotes.clear();openNotes.add(a.id);render()}}};

let deferred=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('install').hidden=false});
$('install').addEventListener('click',async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;$('install').hidden=true});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')load(false)});
addEventListener('load',()=>{if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}); // it saves the whole app: not while the first screen is still on its way
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>load(false));else load(false); // the app list asks about ten things: after the first screen, never before it
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-own-open]'),o=b&&document.getElementById('own');if(o)o.click()}); // Unlock on the Tijori card opens the same sheet as Owner
