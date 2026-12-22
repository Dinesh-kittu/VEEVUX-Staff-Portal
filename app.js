const T=()=>sessionStorage.getItem('t');
async function api(url,method='GET',body,isForm){
 const h={Authorization:'Bearer '+T()};if(body&&!isForm)h['Content-Type']='application/json';
 const r=await fetch(url,{method,headers:h,body:isForm?body:body&&JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));
 if(r.status===401&&!url.includes('login')&&!url.includes('verify')){sessionStorage.clear();location='/';}
 if(!r.ok)throw new Error(j.error||'Error');return j;}
const $=s=>document.querySelector(s);
const logout=()=>{sessionStorage.clear();location='/'};
const guard=role=>{if(sessionStorage.getItem('r')!==role)location='/'};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function notesHTML(admin){
 const n=await api('/api/notes');
 return n.length?n.map(x=>`<div class="note"><span class="i">📝</span><div style="flex:1"><b>${esc(x.title)}</b><br><small>${x.date}</small></div>
 <a class="btn sm" style="text-decoration:none" href="/api/notes/${x.id}/file?t=${T()}">Download</a>
 ${admin?`<button class="btn sm red" onclick="delNote('${x.id}')">Delete</button>`:''}</div>`).join(''):'<p>No notes yet.</p>';}

const fm=m=>m==null?'--':Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m';
const ft=i=>i?new Date(i).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'--';
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
