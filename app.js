(()=>{
'use strict';

/* ================= helpers ================= */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const SIN=/[\u0D80-\u0DFF]/;               // used only to migrate old saved names
const KEY='expenses_v1',CK='cats_v1',AK='accts_v1',CUR='acct_cur',SCOPE='acct_scope';
const IK='bank_inbox_v1',SEEN='bank_seen_v1',BMAP='bank_acct_map',SURL='bank_sync_url';
const LS={
  get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
};
const money=n=>'Rs. '+Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const mkey=d=>ymd(d).slice(0,7);
const fmtDate=s=>{const[p,q,r]=s.split('-');return new Date(+p,+q-1,+r).toLocaleDateString('en-US',{month:'short',day:'numeric',...(+p===new Date().getFullYear()?{}:{year:'numeric'})})};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ================= defaults & state ================= */
const defCats=()=>({
  e:[['e0','🍽️','Food'],['e1','🚌','Transport'],['e2','🛒','Shopping'],['e3','💡','Bills'],['e4','🏠','Home'],['e5','💊','Health'],['e6','🎬','Fun'],['e7','📚','Education']].map(([id,ic,nm])=>({id,ic,nm})),
  i:[['i0','💼','Salary'],['i1','🎁','Gifts'],['i2','📈','Business'],['i3','💰','Other']].map(([id,ic,nm])=>({id,ic,nm}))
});
const defAccts=()=>[{id:'a1',ic:'💵',nm:'Cash'},{id:'a2',ic:'🏦',nm:'Bank'}];
const EMOJIS=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment('🍽️☕🍔🍕🍎🥗🍺🛒👕👟💄🧴💡💧📱💻🌐🚌🚗⛽🚲✈️🏠🛋️🔧🧹💊🏥💪🎬🎮🎵📚🎓🐶👶🎁💼📈💰🏦💳🧾🙏🛍️🎉✂️🚬📦')].map(x=>x.segment);
const AEMOJIS=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment('💵🏦💳👛🪙💰🐷🏧📱💼🏠🚗✈️🎓🛒🎁📈🧾🎯🍽️💡🏥🎮👶🐶')].map(x=>x.segment);

const now0=new Date();
/* Transaction types: 'i' money from outside, 'e' money to outside (ext:true = sent as a transfer),
   't' internal transfer acct -> to between own accounts: moves balances, never income or expense.
   S.sc is the account being viewed ('all' = every account), S.acc/S.to are the ones used by Add. */
const S={tx:[],inbox:[],C:defCats(),A:defAccts(),sc:'all',acc:'a1',to:'a2',stab:'o',type:'e',cat:'e0',view:'home',
  mo:new Date(now0.getFullYear(),now0.getMonth(),1),editC:false,smode:'m'};

const acctOf=id=>S.A.find(a=>a.id===id)||{id,ic:'🗑️',nm:'Deleted account'};
const touches=(t,id)=>t.acct===id||(t.type==='t'&&t.to===id);
const txOf=()=>S.sc==='all'?S.tx:S.tx.filter(t=>touches(t,S.sc));
const effect=(t,id)=>t.type==='t'?(t.to===id?t.amt:t.acct===id?-t.amt:0):t.acct!==id?0:t.type==='i'?t.amt:-t.amt;
const balOf=id=>S.tx.reduce((s,t)=>s+effect(t,id),0);
const route=t=>acctOf(t.acct).nm+' → '+acctOf(t.to).nm;
const catKey=()=>S.type==='i'?'i':'e';
const cof=t=>(S.C[t.type]||[]).find(c=>c.id===t.cat)||{ic:'📦',nm:'Other'};
const sums=l=>{const s={i:0,e:0,t:0,x:0};l.forEach(t=>{s[t.type]+=t.amt;if(t.type==='e'&&t.ext)s.x+=t.amt});return s};
const sorted=l=>[...l].sort((a,b)=>b.date.localeCompare(a.date)||(+b.id||0)-(+a.id||0));

/* ================= storage ================= */
function fixNames(list,defs){list.forEach(x=>{const d=defs.find(d=>d.id===x.id);if(d&&SIN.test(x.nm))x.nm=d.nm})}
const cleanTx=list=>list.filter(t=>t&&typeof t.date==='string'&&Number.isFinite(+t.amt)&&
    (t.type==='e'||t.type==='i'||(t.type==='t'&&t.acct&&t.to&&t.acct!==t.to)))
  .map(t=>({...t,amt:+t.amt,cat:typeof t.cat==='number'?t.type+t.cat:t.cat,acct:t.acct||'a1'}));
function load(){
  const raw=LS.get(KEY,[]);
  S.tx=cleanTx(Array.isArray(raw)?raw:[]);
  const c=LS.get(CK,null);if(c&&Array.isArray(c.e)&&Array.isArray(c.i))S.C=c;
  const d=defCats();fixNames(S.C.e,d.e);fixNames(S.C.i,d.i);
  const a=LS.get(AK,null);if(Array.isArray(a)&&a.length)S.A=a;
  defAccts().forEach(x=>{if(!S.A.find(y=>y.id===x.id))S.A.push(x)});
  fixNames(S.A,defAccts());
  const ib=LS.get(IK,[]);S.inbox=(Array.isArray(ib)?ib:[]).filter(p=>p&&p.pid&&Number.isFinite(p.amt));
  const cur=LS.get(CUR,'a1');S.acc=S.A.find(x=>x.id===cur)?cur:'a1';
  const sc=LS.get(SCOPE,'all');S.sc=S.A.find(x=>x.id===sc)?sc:'all';
}
function mirror(){ // copy to IndexedDB so the service worker can build notifications
  try{
    const cm={};['e','i'].forEach(k=>S.C[k].forEach(c=>cm[c.id]=c.ic+' '+c.nm));
    idbSet('tx',S.tx);idbSet('catmap',cm);idbSet('accts',S.A);
  }catch(e){}
}
function persist(key,val){const ok=LS.set(key,val);if(!ok)toast('Could not save data');mirror();return ok}
const saveTx=()=>persist(KEY,S.tx),saveCats=()=>persist(CK,S.C),saveAccts=()=>persist(AK,S.A);

/* ================= UI helpers ================= */
let toastT;
function toast(m){const el=$('#toast');el.textContent=m;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('on'),1800)}

let onDismiss=null;
function sheet(html,dismiss){$('#sheetBody').innerHTML=html;onDismiss=dismiss||null;$('#sheet').classList.add('on')}
function closeSheet(){const f=onDismiss;onDismiss=null;$('#sheet').classList.remove('on');if(f)f()}
function confirmBox(title,msg,okLabel,danger){
  return new Promise(res=>{
    sheet(`<h3>${esc(title)}</h3><p class="sm">${esc(msg)}</p><button class="btn ${danger?'d':''}" id="cOk">${esc(okLabel)}</button><button class="btn g" id="cNo">Cancel</button>`,()=>res(false));
    $('#cOk').onclick=()=>{onDismiss=null;closeSheet();res(true)};
    $('#cNo').onclick=closeSheet;
  });
}

/* ================= rendering ================= */
const itemHTML=(t,noDate)=>{
  const c=cof(t),tr=t.type==='t',v=S.sc==='all'?0:effect(t,S.sc);
  const ic=tr?'🔁':c.ic,nm=tr?route(t):c.nm;
  const sub=[t.note?nm:'',tr?'Internal':S.sc==='all'?acctOf(t.acct).nm:'',t.ext?'External':'',noDate===true?'':fmtDate(t.date)].filter(Boolean).join(' • ');
  const sign=tr?(v>0?'+':v<0?'−':''):t.type==='e'?'−':'+';
  return`<div class="item"><button class="itx" data-tx="${esc(t.id)}"><span class="ic">${esc(ic)}</span><span class="m"><b>${esc(t.note||nm)}</b><span>${esc(sub)}</span></span></button><div class="amt ${t.type}">${sign}${money(t.amt)}</div><button class="del" data-a="del" data-id="${esc(t.id)}" aria-label="Delete transaction">✕</button></div>`};
const segHTML=(list,cur,attr)=>list.map(a=>`<button class="${a.id===cur?'on':''}" data-${attr}="${esc(a.id)}">${a.ic?esc(a.ic)+' ':''}${esc(a.nm)}</button>`).join('');
const ALL={id:'all',ic:'👛',nm:'All'};
function setScope(id){S.sc=id;LS.set(SCOPE,id)}

function renderAccounts(){
  const card=(id,ic,nm,bal)=>`<button class="acard ${id===S.sc?'on':''} ${id==='all'?'wide':''}" data-ac="${esc(id)}"><span class="ic">${esc(ic)}</span><span><small>${esc(nm)}</small><b>${money(bal)}</b></span></button>`;
  $('#hAcc').innerHTML=card('all','👛','All accounts',S.A.reduce((s,a)=>s+balOf(a.id),0))
    +S.A.map(a=>card(a.id,a.ic,a.nm,balOf(a.id))).join('')+'<button class="acard plus" data-a="newacc"><span class="ic">＋</span><span><b>New account</b></span></button>';
  const tabs=segHTML([ALL,...S.A],S.sc,'ac');
  $$('.acctabs').forEach(el=>el.innerHTML=tabs);
}
function renderHome(){
  const n=new Date(),own=txOf(),s=sums(own.filter(t=>t.date.startsWith(mkey(n))));
  $('#hLbl').textContent=(S.sc==='all'?'All accounts':acctOf(S.sc).nm)+' • '+n.toLocaleDateString('en-US',{month:'long'})+' balance';
  $('#hBal').textContent=money(s.i-s.e);$('#hIn').textContent=money(s.i);$('#hEx').textContent=money(s.e);
  $('#hTr').hidden=!s.t;$('#hTr').textContent='🔁 Internal transfers '+money(s.t)+' (not counted)';
  const r=sorted(own).slice(0,6);
  $('#hList').innerHTML=r.length?r.map(itemHTML).join(''):'<div class="empty">No transactions yet.<br>Tap “Add” below to log your first one.</div>';
}
function renderHistory(){
  const l=sorted(txOf().filter(t=>t.date.startsWith(mkey(S.mo)))),s=sums(l);
  $('#hsIn').textContent=money(s.i);$('#hsEx').textContent=money(s.e);$('#hsBl').textContent=money(s.i-s.e);
  const q=$('#hQ').value.trim().toLowerCase(),days={};
  l.filter(t=>!q||[t.note,t.type==='t'?'internal '+route(t):cof(t).nm+' '+acctOf(t.acct).nm,t.ext?'external':'',t.amt].join(' ').toLowerCase().includes(q))
    .forEach(t=>(days[t.date]=days[t.date]||[]).push(t));
  const n=new Date(),today=ymd(n),yest=ymd(new Date(n.getFullYear(),n.getMonth(),n.getDate()-1));
  $('#mList').innerHTML=Object.keys(days).map(d=>{
    const x=sums(days[d]),net=x.i-x.e;
    return`<div class="day"><span>${d===today?'Today':d===yest?'Yesterday':fmtDate(d)}</span><span>${x.i||x.e?(net<0?'−':'+')+money(Math.abs(net)):''}</span></div><div class="card">${days[d].map(t=>itemHTML(t,true)).join('')}</div>`;
  }).join('')||`<div class="card empty">${q?'Nothing found.':'No transactions this month.'}</div>`;
}
function range(){
  if(S.smode==='r')return[$('#rF').value||'0000-01-01',$('#rT').value||'9999-12-31'];
  const l=new Date(S.mo.getFullYear(),S.mo.getMonth()+1,0);return[mkey(S.mo)+'-01',ymd(l)];
}
/* income and expense for six months; tapping a month opens it */
function renderTrend(){
  const box=$('#sTrend');box.hidden=S.smode==='r'||S.stab!=='o';if(box.hidden)return;
  const n=new Date(),ago=(n.getFullYear()-S.mo.getFullYear())*12+n.getMonth()-S.mo.getMonth();
  const end=ago>=0&&ago<6?n:S.mo,own=txOf(),ms=[];
  for(let k=5;k>=0;k--){const d=new Date(end.getFullYear(),end.getMonth()-k,1);ms.push({d,k:mkey(d),...sums(own.filter(t=>t.date.startsWith(mkey(d))))})}
  const max=Math.max(...ms.map(m=>Math.max(m.i,m.e))),h=v=>v?Math.max(2,v/max*100):0;
  const short=v=>v.toLocaleString('en-US',{notation:v>=10000?'compact':'standard',maximumFractionDigits:1});
  if(!max){box.hidden=true;return}
  box.innerHTML=`<div class="tl"><b>Last 6 months</b><span><i class="c1"></i>Income<i class="c2"></i>Expense</span></div>
    <div class="top">Rs. ${short(max)}</div><div class="tm">${ms.map(m=>`<button class="${m.k===mkey(S.mo)?'on':''}" data-mo="${m.k}" aria-label="${m.d.toLocaleDateString('en-US',{month:'long',year:'numeric'})}: income ${money(m.i)}, expense ${money(m.e)}"><span class="cols"><i class="c1" style="height:${h(m.i)}%"></i><i class="c2" style="height:${h(m.e)}%"></i></span>${m.d.toLocaleDateString('en-US',{month:'short'})}</button>`).join('')}</div>`;
}
const STABS={
  i:['Income by source','Money that came from outside, straight into your accounts.'],
  e:['Spending by category','All money that left your accounts, external transfers included.'],
  x:['External transfers by category','Transfers to other people. Already counted inside Expense.'],
  t:['Between which accounts','Transfers between your own accounts. Not counted as income or expense.']
};
function renderStat(){
  renderTrend();
  const[f,t]=range(),l=txOf().filter(x=>x.date>=f&&x.date<=t),s=sums(l),tab=S.stab,over=tab==='o';
  $('#sIn').textContent=money(s.i);$('#sEx').textContent=money(s.e);$('#sBl').textContent=money(s.i-s.e);
  $$('#sTabs button').forEach(b=>b.classList.toggle('on',b.dataset.st===tab));
  const part=l.filter(x=>over||tab==='e'?x.type==='e':tab==='x'?x.type==='e'&&x.ext:x.type===tab);
  const total=part.reduce((a,x)=>a+x.amt,0),big=part.slice().sort((a,b)=>b.amt-a.amt)[0];
  const by={},nm={};
  part.forEach(x=>{
    const k=x.type==='t'?x.acct+'>'+x.to:x.cat,c=cof(x);
    by[k]=(by[k]||0)+x.amt;nm[k]=esc(x.type==='t'?'🔁 '+route(x):c.ic+' '+c.nm);
  });
  const ks=Object.keys(by).sort((a,b)=>by[b]-by[a]);
  const today=ymd(new Date());let end=t<today?t:today;if(end<f)end=t;
  const days=Math.max(1,Math.round((new Date(end)-new Date(f))/864e5)+1);
  const rate=s.i>0?Math.round((s.i-s.e)/s.i*100)+'%':'—';
  const row=(k,v)=>`<div class="st"><span>${k}</span><b>${v}</b></div>`;
  const prev=S.smode==='m'?sums(txOf().filter(x=>x.date.startsWith(mkey(new Date(S.mo.getFullYear(),S.mo.getMonth()-1,1))))).e:0;
  const diff=prev?Math.round((s.e-prev)/prev*100):0;
  let rows;
  if(over)rows=row('Transactions',l.length)+row('Avg. daily spending',money(s.e/days))+row('Savings rate',rate)
    +(prev?row('Spending vs previous month',diff>0?'▲ '+diff+'% more':diff<0?'▼ '+-diff+'% less':'Same'):'')
    +(ks.length?row('Top category',nm[ks[0]]):'')+(big?row('Largest expense',money(big.amt)):'')
    +row('External transfers (in Expense)',money(s.x))+row('Internal transfers (not counted)',money(s.t));
  else{
    rows=row('Total',money(total))+row('Transactions',part.length);
    if(tab==='e')rows+=row('Direct spending',money(s.e-s.x))+row('External transfers',money(s.x));
    if(tab==='t'&&S.sc!=='all'){
      const into=part.filter(x=>x.to===S.sc).reduce((a,x)=>a+x.amt,0),n=esc(acctOf(S.sc).nm);
      rows+=row('Moved into '+n,money(into))+row('Moved out of '+n,money(total-into));
    }
    if(tab!=='t'&&big)rows+=row('Largest',money(big.amt));
  }
  $('#sStats').innerHTML=(over?l:part).length?rows:'<div class="empty">No transactions in this period.</div>';
  $('#sHint').hidden=over;$('#sHint').textContent=over?'':STABS[tab][1];
  $('#sBarT').textContent=STABS[over?'e':tab][0];
  $('#sBarBox').hidden=!over&&!ks.length;
  $('#sBars').innerHTML=ks.length
    ?ks.map(k=>`<div class="bar"><div class="t"><span>${nm[k]}</span><span>${money(by[k])} <small>${Math.round(by[k]/total*100)}%</small></span></div><div class="tr"><div class="f" style="width:${total?by[k]/total*100:0}%"></div></div></div>`).join('')
    :'<div class="empty">No spending data.</div>';
  $('#sList').hidden=over||!part.length;
  $('#sList').innerHTML=over?'':sorted(part).map(itemHTML).join('');
}
const THINT={e:'You paid for something. Counts as expense.',i:'Money came to you from outside. Counts as income.',
  t:'Moving money between your own accounts. Not counted as income or expense.',x:'Sending money to someone else. Counts as expense.'};
function renderAdd(){
  const tr=S.type==='t',others=S.A.filter(a=>a.id!==S.acc);
  if(!others.some(a=>a.id===S.to))S.to=others[0].id;
  $$('#tSeg button').forEach(b=>b.classList.toggle('on',b.dataset.t===S.type));
  $('#tHint').textContent=THINT[S.type];
  $('#aAccL').textContent=tr||S.type==='x'?'From my account':S.type==='i'?'Received into':'Account';
  $('#aAcc').innerHTML=segHTML(S.A,S.acc,'fa');$('#aTo').innerHTML=segHTML(others,S.to,'ta');
  $('#aToBox').hidden=!tr;$('#aCatBox').hidden=tr;
  $('#aNote').placeholder=S.type==='x'?'e.g. Sent to Nimal':S.type==='i'?'e.g. Salary':tr?'Optional':'e.g. Lunch';
  renderCats();
}
function renderCats(){
  const l=S.C[catKey()];if(!l.find(c=>c.id===S.cat))S.cat=l[0].id;
  $('#aCats').innerHTML=l.map(c=>`<button class="${c.id===S.cat?'on':''}" data-c="${c.id}"><span>${esc(c.ic)}</span>${esc(c.nm)}${S.editC&&c.id[0]==='c'?`<i class="x" data-xc="${c.id}">✕</i>`:''}</button>`).join('')
    +'<button class="plus" data-a="newcat"><span>＋</span>New</button>';
  $('#cEdit').textContent=S.editC?'Done':'Edit';
}
function render(){
  $('#today').textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
  const lbl=S.mo.toLocaleDateString('en-US',{year:'numeric',month:'long'});
  $$('.mLbl').forEach(e=>e.textContent=lbl);
  renderBank();renderAccounts();renderHome();renderHistory();renderStat();renderAdd();
}
function go(v){
  S.view=v;
  $$('.view').forEach(e=>e.classList.toggle('on',e.id==='v-'+v));
  $$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  $('#main').scrollTop=0;render();
}

/* ================= theme ================= */
function setTheme(t){
  document.documentElement.dataset.theme=t;
  $('#theme').textContent=t==='dark'?'☀️':'🌙';
  $('meta[name="theme-color"]').content=t==='dark'?'#0E1513':'#F2F5F3';
  try{localStorage.setItem('theme',t)}catch(e){}
}

/* ================= actions ================= */
function saveTransaction(){
  const a=parseFloat($('#aAmt').value);
  if(!(a>0)){toast('Enter a valid amount');$('#aAmt').focus();return}
  const base={id:Date.now(),acct:S.acc,amt:a,note:$('#aNote').value.trim(),date:$('#aDate').value||ymd(new Date())};
  S.tx.push(S.type==='t'?{...base,type:'t',to:S.to}:{...base,type:catKey(),cat:S.cat,...(S.type==='x'?{ext:true}:{})});
  if(!saveTx()){S.tx.pop();return}
  if(S.sc!=='all')setScope(S.acc);
  $('#aAmt').value='';$('#aNote').value='';toast('Saved');go('home');
}
async function deleteTx(id){
  if(!await confirmBox('Delete transaction?','This cannot be undone.','Delete',true))return;
  S.tx=S.tx.filter(t=>String(t.id)!==String(id));saveTx();render();toast('Deleted');
}
/* ---- internal transfers: recognise both halves so that one transfer is never recorded twice ---- */
const near=(a,b)=>Math.abs(new Date(a)-new Date(b))<=3*864e5;
// src {type,amt,date,id?} is one half, seen from account acc. Finds the transfer or the opposite half already recorded.
function findMatch(src,acc,peer){
  const from=src.type==='e'?acc:peer,to=src.type==='e'?peer:acc;
  const l=S.tx.filter(t=>t.amt===src.amt&&t.id!==src.id&&near(t.date,src.date));
  return l.find(t=>t.type==='t'&&t.acct===from&&t.to===to&&!(t.sms||'').includes(src.type))
    ||l.find(t=>t.type===(src.type==='e'?'i':'e')&&t.acct===peer);
}
// Draws "which of my accounts was the other side" into el; pick() returns {peer,hit}.
function peerPicker(el,src,acc){
  const others=S.A.filter(a=>a.id!==acc);
  let peer=(others.find(a=>(findMatch(src,acc,a.id)||{}).type==='t')||others.find(a=>findMatch(src,acc,a.id))||others[0]).id;
  const draw=()=>{
    const h=findMatch(src,acc,peer);
    el.innerHTML=`<label>${src.type==='e'?'To which of my accounts?':'From which of my accounts?'}</label><div class="seg scroll">${segHTML(others,peer,'pk')}</div>`
      +(h?`<label class="chk"><input type="checkbox" checked><span>${h.type==='t'?`Already recorded: ${esc(route(h))}, ${fmtDate(h.date)}. Do not add it again.`
        :`Join with ${h.type==='i'?'+':'−'}${money(h.amt)} in ${esc(acctOf(h.acct).nm)}, ${fmtDate(h.date)}. Both become one transfer.`}</span></label>`:'');
  };
  draw();
  el.onclick=e=>{const b=e.target.closest('[data-pk]');if(b){peer=b.dataset.pk;draw()}};
  return()=>{const c=el.querySelector('input');return{peer,hit:c&&c.checked?findMatch(src,acc,peer):null}};
}
function saveTransfer(src,acc,{peer,hit},sms){
  const old=S.tx;
  S.tx=old.filter(t=>t.id!==src.id);
  if(hit&&hit.type==='t')S.tx=S.tx.map(t=>t===hit?{...t,sms:(t.sms||'')+sms}:t);
  else{
    if(hit)S.tx=S.tx.filter(t=>t!==hit);
    S.tx.push({id:src.id||Date.now(),type:'t',acct:src.type==='e'?acc:peer,to:src.type==='e'?peer:acc,amt:src.amt,
      note:src.note||(hit&&hit.note)||'',date:src.date,sms:hit?'ei':sms});
  }
  if(saveTx())return true;
  S.tx=old;return false;
}
const kinds=type=>type==='e'?[{id:'n',nm:'Expense'},{id:'t',nm:'Internal'},{id:'x',nm:'External'}]:[{id:'n',nm:'Income'},{id:'t',nm:'Internal'}];
const kindHint=(type,k)=>THINT[k==='n'?type:k];

/* tap a transaction: change an old income/expense into an internal or external transfer */
function txSheet(id){
  const t=S.tx.find(x=>String(x.id)===String(id));if(!t)return;
  const tr=t.type==='t',c=cof(t);let kind=t.ext?'x':'n',pick;
  sheet(`<h3>${esc(t.note||(tr?route(t):c.nm))}</h3>
    <div class="st"><span>${esc(tr?route(t):acctOf(t.acct).nm+' • '+c.nm)} • ${fmtDate(t.date)}</span><b class="amt ${t.type}">${money(t.amt)}</b></div>
    ${tr?`<p class="sm hint">${THINT.t}</p>`:'<label>What was this?</label><div class="seg" id="txK"></div><p class="sm hint" id="txH"></p><div id="txP"></div><button class="btn" id="txOk">Save</button>'}
    <button class="btn d" data-a="del" data-id="${esc(t.id)}">Delete</button><button class="btn g" data-a="close">Close</button>`);
  if(tr)return;
  const draw=()=>{
    $('#txK').innerHTML=segHTML(kinds(t.type),kind,'k');$('#txH').textContent=kindHint(t.type,kind);
    $('#txP').hidden=kind!=='t';if(kind==='t')pick=peerPicker($('#txP'),t,t.acct);
  };
  draw();
  $('#txK').onclick=e=>{const b=e.target.closest('button');if(b){kind=b.dataset.k;draw()}};
  $('#txOk').onclick=()=>{
    if(kind==='t'){if(!saveTransfer(t,t.acct,pick(),''))return}
    else{const was=t.ext;t.ext=kind==='x';if(!saveTx()){t.ext=was;return}}
    closeSheet();render();toast('Saved');
  };
}
function newCatSheet(){
  let pick='📦';
  sheet(`<h3>New category</h3><label for="mNm">Name</label><input id="mNm" type="text" maxlength="20" placeholder="e.g. Fuel" autocomplete="off">
    <label for="mIc">Icon (type or pick any emoji)</label><input id="mIc" type="text" maxlength="4" value="${pick}"><div class="eg" id="mEg"></div>
    <button class="btn" id="mSave">Add</button><button class="btn g" id="mCan">Cancel</button>`);
  const eg=()=>$('#mEg').innerHTML=EMOJIS.map(e=>`<button data-e="${e}" class="${e===$('#mIc').value?'on':''}">${e}</button>`).join('');
  eg();
  $('#mEg').onclick=e=>{const b=e.target.closest('button');if(b){$('#mIc').value=b.dataset.e;eg()}};
  $('#mIc').oninput=eg;$('#mCan').onclick=closeSheet;
  $('#mSave').onclick=()=>{
    const nm=$('#mNm').value.trim(),ic=$('#mIc').value.trim();
    if(!nm||!ic){toast('Enter a name and icon');return}
    const id='c'+Date.now();S.C[catKey()].push({id,ic,nm});S.cat=id;saveCats();closeSheet();renderCats();toast('Saved');
  };
}
async function removeCat(id){
  if(!await confirmBox('Delete category?','Past transactions are kept.','Delete',true))return;
  S.C[catKey()]=S.C[catKey()].filter(c=>c.id!==id);saveCats();render();
}
function settingsSheet(){
  sheet(`<h3>Settings</h3>
    <button class="btn g" data-a="manage">Manage accounts</button>
    <button class="btn g" data-a="sync">🏦 Bank SMS auto-sync</button>
    <button class="btn g" data-a="notif">🔔 Enable month-end notifications</button>
    <button class="btn g" data-a="ntest">🔔 Send a test notification</button>
    <button class="btn g" data-a="export">Back up data (download)</button>
    <button class="btn g" data-a="import">Restore from backup</button>
    <button class="btn d" data-a="wipe">Delete all transactions</button>
    <button class="btn" data-a="close">Done</button>`);
}
function manageSheet(){
  sheet(`<h3>Accounts</h3>${S.A.map(a=>`<button class="acard mrow" data-ea="${esc(a.id)}"><span class="ic">${esc(a.ic)}</span><span><b>${esc(a.nm)}</b><small>Tap to edit</small></span></button>`).join('')}
    <button class="btn" data-a="newacc2">＋ New account</button><button class="btn g" data-a="settings">Back</button>`);
}
function accountSheet(id,fromManage){
  const ed=id?S.A.find(a=>a.id===id):null,back=()=>fromManage?manageSheet():closeSheet();
  sheet(`<h3>${ed?'Edit account':'New account'}</h3><label for="mNm">Name</label><input id="mNm" type="text" maxlength="20" placeholder="e.g. Savings, Wallet, Card" value="${ed?esc(ed.nm):''}" autocomplete="off">
    <label for="mIc">Icon (type or pick any emoji)</label><input id="mIc" type="text" maxlength="6" value="${esc(ed?ed.ic:'💳')}"><div class="eg" id="mEg"></div>
    <button class="btn" id="mSave">${ed?'Save':'Add'}</button>${ed&&ed.id[0]==='x'?'<button class="btn d" id="mDel">Delete account</button>':''}<button class="btn g" id="mCan">Cancel</button>`);
  const eg=()=>$('#mEg').innerHTML=AEMOJIS.map(e=>`<button data-e="${e}" class="${e===$('#mIc').value?'on':''}">${e}</button>`).join('');
  eg();
  $('#mEg').onclick=e=>{const b=e.target.closest('button');if(b){$('#mIc').value=b.dataset.e;eg()}};
  $('#mIc').oninput=eg;$('#mCan').onclick=back;
  $('#mSave').onclick=()=>{
    const nm=$('#mNm').value.trim(),ic=$('#mIc').value.trim();
    if(!nm||!ic){toast('Enter a name and icon');return}
    if(ed){ed.nm=nm;ed.ic=ic}
    else{const n='x'+Date.now();S.A.push({id:n,ic,nm});S.acc=n;LS.set(CUR,n);setScope(n)}
    saveAccts();render();back();toast('Saved');
  };
  const del=$('#mDel');
  if(del)del.onclick=async()=>{
    // a transfer to or from another account stays, so that account keeps its correct balance
    const live=x=>x!==id&&S.A.some(a=>a.id===x);
    const keep=t=>t.type==='t'?!touches(t,id)||live(t.acct)||live(t.to):t.acct!==id;
    const n=S.tx.filter(t=>!keep(t)).length;
    if(!await confirmBox('Delete account?',n?`This also deletes its ${n} transaction${n>1?'s':''}. This cannot be undone.`:'No income or expense is deleted.','Delete',true))return;
    S.A=S.A.filter(a=>a.id!==id);S.tx=S.tx.filter(keep);
    if(S.sc===id)setScope('all');
    if(S.acc===id){S.acc='a1';LS.set(CUR,S.acc)}
    saveAccts();saveTx();render();manageSheet();toast('Deleted');
  };
}
function exportData(){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:3,tx:S.tx,cats:S.C,accts:S.A})],{type:'application/json'}));
  a.download='expenses-backup-'+ymd(new Date())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Backup file created');
}
function importData(file){
  const r=new FileReader();
  r.onload=()=>{
    try{
      const d=JSON.parse(r.result),list=Array.isArray(d)?d:d.tx;if(!Array.isArray(list))throw 0;
      S.tx=cleanTx(list);
      if(!Array.isArray(d)){
        if(d.cats&&Array.isArray(d.cats.e)&&Array.isArray(d.cats.i)){S.C=d.cats;saveCats()}
        if(Array.isArray(d.accts)&&d.accts.length){S.A=d.accts;defAccts().forEach(x=>{if(!S.A.find(y=>y.id===x.id))S.A.push(x)});saveAccts()}
      }
      if(!S.A.some(a=>a.id===S.sc))setScope('all');
      if(!S.A.some(a=>a.id===S.acc))S.acc='a1';
      saveTx();render();toast('Data restored');
    }catch(x){toast('Invalid file')}
  };
  r.readAsText(file);
}

/* ---- bank SMS inbox: messages wait here until you confirm them ---- */
let syncing=null,syncErr='',syncAt=null;
const bankSeen=()=>{const s=LS.get(SEEN,{});return{ids:s.ids||[],sigs:s.sigs||[]}};
const saveSeen=s=>LS.set(SEEN,{ids:s.ids.slice(-500),sigs:s.sigs.slice(-500)});
const signed=p=>(p.type==='e'?'−':'+')+money(p.amt);

function addPending(p,ts){
  const sig=[p.type,p.amt,p.bal,p.no].join('|');
  // only a warning: two real transactions can produce the same text
  const dup=S.inbox.some(x=>x.sig===sig)||bankSeen().sigs.includes(sig);
  const pid='p'+Date.now()+Math.random().toString(36).slice(2,7);
  S.inbox.push({...p,sig,dup,pid,date:ymd(new Date(ts||Date.now()))});
  return pid;
}
function dropPending(p){
  S.inbox=S.inbox.filter(x=>x.pid!==p.pid);LS.set(IK,S.inbox);
  const s=bankSeen();s.sigs.push(p.sig);saveSeen(s);
}
function renderBank(){
  const n=S.inbox.length,box=$('#bankBox'),badge=$('#nb');
  badge.textContent=n;badge.hidden=!n;box.hidden=!n&&!syncErr;
  box.innerHTML=(syncErr?'<button class="warn" data-a="sync">⚠️ Bank sync failed. Tap to check.</button>':'')
    +(n?`<b>🏦 ${n} bank message${n>1?'s':''} to confirm</b>`+S.inbox.map(p=>
      `<button class="item brow" data-bp="${esc(p.pid)}"><span class="ic">${p.type==='e'?'📤':'📥'}</span><span class="m"><b>${esc(p.kind)}</b><span>${fmtDate(p.date)}${p.dup?' • ⚠️ possible duplicate':''}</span></span><span class="amt ${p.type}">${signed(p)}</span></button>`).join(''):'');
}
function reviewSheet(pid){
  const p=S.inbox.find(x=>x.pid===pid);if(!p){closeSheet();return}
  const map=LS.get(BMAP,{}),has=id=>S.A.some(a=>a.id===id);
  let acc=has(map[p.no])?map[p.no]:has('a2')?'a2':S.acc,cat=null;
  const cats=[...S.C[p.type]];
  if(!cats.some(c=>c.nm.toLowerCase()==='other'))cats.push({id:'other',ic:'📦',nm:'Other'});
  sheet(`<h3>Confirm bank message</h3>
    <div class="st"><span>${esc(p.kind)}</span><b class="amt ${p.type}">${signed(p)}</b></div>
    <p class="sm">A/C …${esc(p.no)} • Bank balance ${money(p.bal)}</p>
    ${p.dup?'<p class="warn">⚠️ Same as an earlier message. Check that it is not already recorded.</p>':''}
    <label>Account</label><div class="seg scroll" id="bkAcc"></div>
    <label>What was this?</label><div class="seg" id="bkK"></div><p class="sm hint" id="bkH"></p><div id="bkP"></div>
    <div id="bkC"><label>${p.type==='e'?'What was it spent on?':'Where did it come from?'}</label><div class="cats" id="bkCats"></div></div>
    <label for="bkNote">Note</label><input id="bkNote" type="text" maxlength="60" placeholder="e.g. Lunch" autocomplete="off">
    <label for="bkDate">Date</label><input id="bkDate" type="date" value="${esc(p.date)}">
    <button class="btn" id="bkOk">Confirm</button>
    <button class="btn g" id="bkLater">Later</button>
    <button class="btn d" id="bkDel">Remove without saving</button>`);
  const drawAcc=()=>$('#bkAcc').innerHTML=S.A.map(a=>`<button class="${a.id===acc?'on':''}" data-ba="${esc(a.id)}">${esc(a.ic)} ${esc(a.nm)}</button>`).join('');
  const drawCats=()=>$('#bkCats').innerHTML=cats.map(c=>`<button class="${c.id===cat?'on':''}" data-bc="${esc(c.id)}"><span>${esc(c.ic)}</span>${esc(c.nm)}</button>`).join('');
  // the other half of a transfer that is already recorded: suggest Internal
  let kind='n',pick;
  const src=()=>({type:p.type,amt:p.amt,date:$('#bkDate').value||p.date,note:$('#bkNote').value.trim()});
  const guess=()=>{if(S.A.some(a=>a.id!==acc&&(findMatch(src(),acc,a.id)||{}).type==='t'))kind='t'};
  const drawKind=()=>{
    $('#bkK').innerHTML=segHTML(kinds(p.type),kind,'k');$('#bkH').textContent=kindHint(p.type,kind);
    $('#bkP').hidden=kind!=='t';$('#bkC').hidden=kind==='t';
    if(kind==='t')pick=peerPicker($('#bkP'),src(),acc);
  };
  guess();drawAcc();drawCats();drawKind();
  $('#bkK').onclick=e=>{const b=e.target.closest('button');if(b){kind=b.dataset.k;drawKind()}};
  $('#bkDate').onchange=drawKind;
  $('#bkAcc').onclick=e=>{const b=e.target.closest('button');if(b){acc=b.dataset.ba;guess();drawAcc();drawKind()}};
  $('#bkCats').onclick=e=>{const b=e.target.closest('button');if(b){cat=b.dataset.bc;drawCats()}};
  const next=()=>{render();if(S.inbox.length)reviewSheet(S.inbox[0].pid);else closeSheet()};
  $('#bkLater').onclick=closeSheet;
  $('#bkOk').onclick=()=>{
    if(kind==='t'){if(!saveTransfer(src(),acc,pick(),p.type))return}
    else{
      if(!cat){toast('Pick a category');return}
      S.tx.push({id:Date.now(),...src(),cat,acct:acc,...(kind==='x'?{ext:true}:{})});
      if(!saveTx()){S.tx.pop();return}
    }
    map[p.no]=acc;LS.set(BMAP,map);dropPending(p);toast('Saved');next();
  };
  $('#bkDel').onclick=async()=>{
    if(await confirmBox('Remove this message?','It will not be added to any account.','Remove',true)){dropPending(p);next()}
    else reviewSheet(pid);
  };
}
function smsSheet(){
  sheet(`<h3>Add from bank SMS</h3><p class="sm">Copy one or more BOC messages and paste them here.</p>
    <textarea id="bkText" rows="6" placeholder="Transfer Credit Rs 1803.75 To A/C No …"></textarea>
    <button class="btn g" id="bkClip">📋 Paste from clipboard</button>
    <button class="btn" id="bkRead">Read messages</button>
    <button class="btn g" data-a="close">Cancel</button>`);
  $('#bkClip').onclick=async()=>{
    try{$('#bkText').value=await navigator.clipboard.readText()}
    catch(e){toast('Long-press the box and choose Paste');$('#bkText').focus()}
  };
  $('#bkRead').onclick=()=>{
    const found=parseBankSms($('#bkText').value);
    if(!found.length){toast('No bank transaction found');return}
    const ids=found.map(p=>addPending(p));
    LS.set(IK,S.inbox);render();reviewSheet(ids[0]);
  };
}

/* ---- auto-sync: the iPhone shortcut drops each SMS in your Apps Script, the app collects them ---- */
async function fetchJson(url){
  const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),20000);
  try{return await(await fetch(url,{cache:'no-store',signal:ctl.signal})).json()}finally{clearTimeout(t)}
}
async function pullBank(url){
  let added=0;
  try{
    const d=await fetchJson(url);
    if(!Array.isArray(d.items))throw new Error(d.error==='key'?'The key in the link is wrong.':'Unexpected reply from the link.');
    const seen=bankSeen(),done=[];let bad=0;
    d.items.forEach(m=>{
      if(!seen.ids.includes(m.id)){
        const p=parseBankSms(m.text)[0];
        if(!p){bad++;return} // left on the server, nothing is lost
        addPending(p,m.ts);seen.ids.push(m.id);added++;
      }
      done.push(m.id);
    });
    // clear the server copy only after the messages are safely stored here
    if(added&&!LS.set(IK,S.inbox))throw new Error('Could not save data on this phone.');
    saveSeen(seen);
    if(done.length){const u=new URL(url);u.searchParams.set('ack',done.join(','));await fetchJson(u).catch(()=>{})}
    syncErr=bad?bad+' message(s) could not be read.':'';
  }catch(e){syncErr=e instanceof TypeError||e.name==='AbortError'||e.name==='SyntaxError'?'Could not reach the link.':e.message}
  syncAt=new Date();renderBank();
  if(added)toast(added+' new bank message'+(added>1?'s':''));
}
function syncBank(){
  const url=LS.get(SURL,'');
  if(!url||!navigator.onLine)return Promise.resolve();
  return syncing||(syncing=pullBank(url).finally(()=>syncing=null));
}
function syncSheet(){
  sheet(`<h3>Bank SMS auto-sync</h3><p class="sm">Paste your Google Apps Script link. It ends with ?key=… Setup steps are in BANK-SMS-SETUP.md.</p>
    <label for="bkUrl">Sync link</label><input id="bkUrl" type="url" placeholder="https://script.google.com/macros/s/…/exec?key=…" value="${esc(LS.get(SURL,''))}" autocomplete="off" autocapitalize="off" spellcheck="false">
    <p class="sm" id="bkStat"></p>
    <button class="btn" id="bkSave">Save and check now</button>
    <button class="btn g" data-a="close">Done</button>`);
  const status=()=>{const el=$('#bkStat');if(el)el.textContent=syncAt?'Last check '+syncAt.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})+': '+(syncErr||'OK'):''};
  status();
  $('#bkSave').onclick=async()=>{
    const url=$('#bkUrl').value.trim();
    if(url&&!/^https:\/\/.+[?&]key=./.test(url)){toast('Link must start with https:// and contain ?key=');return}
    LS.set(SURL,url);syncErr='';syncAt=null;renderBank();status();
    if(!url){toast('Auto-sync turned off');return}
    if(!navigator.onLine){toast('Saved. You are offline.');return}
    $('#bkStat').textContent='Checking…';
    await syncing;await syncBank();status();
  };
}

/* ---- notifications ---- */
const swReg=()=>navigator.serviceWorker?navigator.serviceWorker.ready:null;
async function regPeriodic(reg){try{if(reg&&'periodicSync' in reg)await reg.periodicSync.register('month-end',{minInterval:12*3600*1000})}catch(e){}}
async function enableNotif(){
  if(!('Notification' in window)||!navigator.serviceWorker){toast('Notifications not supported here');return}
  const p=await Notification.requestPermission();
  if(p==='granted'){const r=await swReg();regPeriodic(r);toast('Notifications enabled');runCheck(r)}else toast('Notifications are blocked');
}
async function testNotif(){
  if(!('Notification' in window)||Notification.permission!=='granted'){enableNotif();return}
  const r=await swReg(),cm={};['e','i'].forEach(k=>S.C[k].forEach(c=>cm[c.id]=c.ic+' '+c.nm));
  const s=monthSummary(S.tx,cm,mkey(new Date()),S.A);
  r.showNotification(s.title,{body:s.body,icon:'icon-192.png',badge:'icon-192.png',tag:'test'});
}

/* ---- month-end summary message (in-app popup; the notification is sent by runCheck) ---- */
function monthEndMsg(){
  if($('#sheet').classList.contains('on'))return;
  const seen=LS.get('seen_msum',[]);
  for(const mk of dueKeys(new Date())){
    if(seen.includes(mk)||!S.tx.some(t=>t.date.startsWith(mk)))continue;
    const cm={};['e','i'].forEach(k=>S.C[k].forEach(c=>cm[c.id]=c.ic+' '+c.nm));
    const m=monthSummary(S.tx,cm,mk,S.A);
    sheet(`<h3>📅 ${esc(m.title)}</h3>${m.body.split('\n').map(l=>`<div class="st"><span style="color:var(--tx)">${esc(l)}</span></div>`).join('')}
      <button class="btn" id="msGo">View full summary</button><button class="btn g" id="msOk">Close</button>`,
      ()=>{seen.push(mk);LS.set('seen_msum',seen)});
    $('#msOk').onclick=closeSheet;
    $('#msGo').onclick=()=>{
      const[y,mo]=mk.split('-');S.mo=new Date(+y,+mo-1,1);
      closeSheet();$('#sSeg button[data-sm="m"]').click();go('stat');
    };
    return;
  }
}

/* ---- online / offline indicator ---- */
async function checkNet(){
  let ok=navigator.onLine;
  if(ok&&location.protocol.startsWith('http')){
    try{
      const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),4000);
      const r=await fetch('manifest.json?ping='+Date.now(),{cache:'no-store',signal:ctl.signal});clearTimeout(t);ok=r.ok;
    }catch(e){ok=false}
  }
  $('#off').hidden=ok;
}

/* ================= events ================= */
document.addEventListener('click',e=>{
  const xc=e.target.closest('[data-xc]');if(xc){e.stopPropagation();removeCat(xc.dataset.xc);return}
  const b=e.target.closest('button,a[data-a]');if(!b)return;
  const d=b.dataset;
  if(d.v)go(d.v);
  else if(d.ea)accountSheet(d.ea,true);
  else if(d.bp)reviewSheet(d.bp);
  else if(d.tx)txSheet(d.tx);
  else if(d.ac){setScope(d.ac);if(d.ac!=='all'){S.acc=d.ac;LS.set(CUR,S.acc)}render()}
  else if(d.fa){S.acc=d.fa;LS.set(CUR,S.acc);renderAdd()}
  else if(d.ta){S.to=d.ta;renderAdd()}
  else if(d.st){S.stab=d.st;renderStat()}
  else if(d.t){S.type=d.t;renderAdd()}
  else if(d.mo){const[y,m]=d.mo.split('-');S.mo=new Date(+y,+m-1,1);render()}
  else if(d.sm){S.smode=d.sm;$$('#sSeg button').forEach(x=>x.classList.toggle('on',x===b));$('#sMo').hidden=S.smode==='r';$('#sRg').hidden=S.smode==='m';renderStat()}
  else if(d.c){S.cat=d.c;renderCats()}
  else if(d.m){S.mo=new Date(S.mo.getFullYear(),S.mo.getMonth()+ +d.m,1);render()}
  else switch(d.a){
    case'theme':setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');break;
    case'settings':settingsSheet();break;
    case'close':closeSheet();break;
    case'editcats':S.editC=!S.editC;renderCats();break;
    case'newcat':newCatSheet();break;
    case'save':saveTransaction();break;
    case'del':deleteTx(d.id);break;
    case'manage':manageSheet();break;
    case'sms':smsSheet();break;
    case'sync':syncSheet();break;
    case'newacc':accountSheet();break;
    case'newacc2':accountSheet(null,true);break;
    case'notif':enableNotif();break;
    case'ntest':testNotif();break;
    case'export':exportData();break;
    case'import':$('#imp').click();break;
    case'wipe':closeSheet();confirmBox('Delete all transactions?','This permanently deletes every transaction in all accounts.','Delete everything',true)
      .then(ok=>{if(ok){S.tx=[];saveTx();render();toast('All data deleted')}});break;
  }
});
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSheet()});
$('#imp').onchange=e=>{const f=e.target.files[0];if(f)importData(f);e.target.value=''};
$('#hQ').oninput=renderHistory;
$('#rF').onchange=$('#rT').onchange=renderStat;

/* app-like behaviour: no pinch zoom, no context menu */
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault()));
/* only the content area and the open sheet may scroll, and only up and down */
document.addEventListener('touchmove',e=>{if(e.cancelable&&(e.touches.length>1||!e.target.closest('main,#sheetBody')))e.preventDefault()},{passive:false});
/* swipe a sheet down to close it */
{
  const el=$('#sheetBody');let y0=null,dy=0;
  el.addEventListener('touchstart',e=>{y0=el.scrollTop<=0&&!e.target.closest('input,textarea')?e.touches[0].clientY:null;dy=0},{passive:true});
  el.addEventListener('touchmove',e=>{
    if(y0===null)return;
    dy=e.touches[0].clientY-y0;
    if(dy<=0||el.scrollTop>0){y0=null;dy=0;el.style.transform='';return}
    if(e.cancelable)e.preventDefault();
    el.style.transform=`translateY(${dy}px)`;
  },{passive:false});
  const end=()=>{el.style.transform='';if(y0!==null&&dy>110)closeSheet();y0=null;dy=0};
  el.addEventListener('touchend',end);el.addEventListener('touchcancel',()=>{dy=0;end()});
}
document.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea'))e.preventDefault()});

/* ================= init ================= */
load();
setTheme(document.documentElement.dataset.theme);
{const n=new Date();$('#rF').value=ymd(new Date(n.getFullYear(),n.getMonth(),1));$('#rT').value=ymd(n);$('#aDate').value=ymd(n)}
render();mirror();

addEventListener('online',checkNet);addEventListener('offline',checkNet);addEventListener('online',syncBank);
setInterval(()=>{if(!document.hidden)syncBank()},60000);syncBank();
document.addEventListener('visibilitychange',async()=>{if(!document.hidden){checkNet();render();syncBank();monthEndMsg();const r=await swReg();if(r)runCheck(r)}});
setInterval(checkNet,30000);checkNet();

if('serviceWorker' in navigator){
  // a new version took over: reload at once, or later if something is being typed
  let stale=false;const had=!!navigator.serviceWorker.controller;
  const busy=()=>$('#sheet').classList.contains('on')||$('#aAmt').value||$('#aNote').value;
  const refresh=()=>{if(stale&&!busy()){stale=false;location.reload()}};
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had){stale=true;refresh()}});
  document.addEventListener('visibilitychange',()=>{refresh();if(!document.hidden)navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
  navigator.serviceWorker.register('sw.js').then(async()=>{const r=await swReg();regPeriodic(r);runCheck(r)}).catch(()=>{});
}
if(new URLSearchParams(location.search).get('v')==='stat')go('stat');

/* splash: fade out once the app is ready (shown at least ~1.4s so it doesn't flash) */
{
  const sp=$('#splash');
  if(sp){
    const hide=()=>{if(!sp.isConnected)return;sp.classList.add('out');setTimeout(()=>{sp.remove();monthEndMsg()},600)};
    const wait=Math.max(0,1400-performance.now());
    const ready=document.readyState==='complete'?Promise.resolve():new Promise(r=>addEventListener('load',r,{once:true}));
    ready.then(()=>setTimeout(hide,wait));
    setTimeout(hide,4000); // safety net
  }
}
})();
