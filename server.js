require('dotenv').config();
const express=require('express'),fs=require('fs'),path=require('path'),crypto=require('crypto'),
 bcrypt=require('bcryptjs'),multer=require('multer');
const app=express();app.use(express.json());app.use(express.static('public'));
fs.mkdirSync('data/uploads',{recursive:true});
const F='data/db.json';
const db=fs.existsSync(F)?JSON.parse(fs.readFileSync(F)):{};
for(const[k,v]of Object.entries({users:[],punches:[],leaves:[],ot:[],projects:[],notes:[],settings:{weekendOff:true,autoClose:'18:00'}}))if(!db[k])db[k]=v;
if(db.settings.autoClose===undefined)db.settings.autoClose='18:00';
const save=()=>fs.writeFileSync(F,JSON.stringify(db,null,1));

// ---- Seed admins + staff from seed-users.json (only emails that do not exist yet) ----
try{const s=JSON.parse(fs.readFileSync('seed-users.json'));
 for(const[role,list]of[['admin',s.admins||[]],['staff',s.staff||[]]])for(const x of list){
  const e=x.email.toLowerCase().trim();
  if(e&&!db.users.find(u=>u.email===e))db.users.push({email:e,name:x.name,role,hash:bcrypt.hashSync(x.password,10)});}
 save();}catch(e){console.log('seed-users.json:',e.message)}

// ---- Attendance summary (SUM-START) ----
function summarize(list,live,closeAt){
 const s={status:'none',in:null,out:null,cur:null,used:[],nb:0,ms:{break:0,lunch:0}};let last=0,auto=false;
 for(const p of list){const t=new Date(p.ts).getTime();last=t;
  if(p.action==='in'){s.in=t;s.status='working'}
  else if(p.action==='start'){const k=p.kind==='lunch'?'lunch':'break';s.cur={kind:k,at:t};s.used.push(k);if(k==='break')s.nb++;s.status='break'}
  else if(p.action==='back'&&s.cur){s.ms[s.cur.kind]+=t-s.cur.at;s.cur=null;s.status='working'}
  else if(p.action==='end'){if(s.cur){s.ms[s.cur.kind]+=t-s.cur.at;s.cur=null}s.out=t;s.status='ended'}}
 let endT;
 if(s.out)endT=s.out;
 else if(s.in&&closeAt&&Date.now()>=closeAt){endT=Math.max(closeAt,last);s.out=endT;s.status='ended';auto=true}
 else endT=live?Date.now():last;
 if(s.cur){s.ms[s.cur.kind]+=Math.max(0,endT-s.cur.at)}
 const brk=s.ms.break+s.ms.lunch,m=x=>Math.round(x/60000);
 return{status:s.status,in:s.in&&new Date(s.in).toISOString(),out:s.out&&new Date(s.out).toISOString(),auto,
  cur:s.cur&&s.cur.kind,curAt:s.cur&&new Date(s.cur.at).toISOString(),used:s.used,breaks:s.nb,
  break:m(s.ms.break),lunch:m(s.ms.lunch),break2:0,
  workMin:s.in?Math.max(0,m(endT-s.in-brk)):0};}
// (SUM-END)
const cAt=d=>db.settings.autoClose?new Date(d+'T'+db.settings.autoClose+':00').getTime():0;
const dkey=d=>new Date(d).toLocaleDateString('en-CA'),today=()=>dkey(Date.now());

const sessions=new Map(),otps=new Map(),id=()=>crypto.randomBytes(6).toString('hex');
const auth=role=>(req,res,next)=>{
 const u=sessions.get((req.headers.authorization||'').replace('Bearer ',''));
 if(!u||(role&&u.role!==role))return res.status(401).json({error:'Not allowed'});req.user=u;next();};

// ---- Login ----
app.post('/api/login',async(req,res)=>{
 const{role,password}=req.body,email=(req.body.email||'').toLowerCase().trim();
 const u=db.users.find(x=>x.email===email&&x.role===role);
 if(!u||!u.hash||!bcrypt.compareSync(password||'',u.hash))return res.status(401).json({error:'Wrong email or password'});
 if(role==='admin'){ // 6-digit code is shown on screen as a popup message (no email, no QR)
  const tid=id(),code=String(crypto.randomInt(100000,999999));
  otps.set(tid,{email,code,exp:Date.now()+5*60000,tries:0});
  return res.json({otp:true,tid,code});
 }
 const token=id()+id();sessions.set(token,u);res.json({token,role:'staff',name:u.name||u.email});
});
app.post('/api/verify',(req,res)=>{
 const o=otps.get(req.body.tid);
 if(!o||o.exp<Date.now()||o.tries>=5){otps.delete(req.body.tid);return res.status(401).json({error:'Code expired. Login again'});}
 o.tries++;
 if(String(req.body.code).trim()!==o.code)return res.status(401).json({error:'Wrong code'});
 const u=db.users.find(x=>x.email===o.email);otps.delete(req.body.tid);
 const token=id()+id();sessions.set(token,u);res.json({token,role:'admin',name:u.name||'Admin'});});

// ---- Staff ----
const S=auth('staff');
app.get('/api/state',S,(req,res)=>{
 const e=req.user.email,d=today(),mine=db.punches.filter(p=>p.email===e),tp=mine.filter(p=>p.date===d);
 const days=[...new Set(mine.map(p=>p.date))].filter(x=>x!==d).sort().reverse().slice(0,7);
 res.json({name:req.user.name,holiday:db.settings.weekendOff&&[0,6].includes(new Date().getDay()),
  today:{punches:tp,sum:summarize(tp,true,cAt(d))},
  history:days.map(x=>({date:x,sum:summarize(mine.filter(p=>p.date===x),false,cAt(x))})),
  ot:db.ot.filter(o=>o.email===e),projects:db.projects.filter(p=>p.email===e),leaves:db.leaves.filter(l=>l.email===e)});});
app.post('/api/punch',S,(req,res)=>{
 const bad=m=>res.status(400).json({error:m||'Not allowed now'});
 if(db.settings.weekendOff&&[0,6].includes(new Date().getDay()))return res.status(403).json({error:'Holiday (Saturday / Sunday)'});
 const e=req.user.email,d=today(),{action,kind}=req.body;
 if(cAt(d)&&Date.now()>=cAt(d))return res.status(403).json({error:'Day is closed for today'});
 const s=summarize(db.punches.filter(p=>p.email===e&&p.date===d),true,cAt(d));
 const add=(a,k)=>db.punches.push({email:e,date:d,action:a,kind:k,ts:new Date().toISOString()});
 if(action==='in'){if(s.status!=='none')return bad('Already started today');add('in');}
 else if(action==='start'){const k=kind==='lunch'?'lunch':'break';
  if(s.status==='none'||s.status==='ended')return bad();
  if(k==='lunch'&&s.used.includes('lunch'))return bad('Lunch already taken today');
  if(s.status==='break'&&s.cur===k)return bad('Close the current '+k+' first');
  if(s.status==='break')add('back');add('start',k);}
 else if(action==='back'){if(s.status!=='break')return bad();add('back');}
 else if(action==='end'){if(s.status==='none'||s.status==='ended')return bad();if(s.status==='break')add('back');add('end');}
 else return bad();
 save();res.json({ok:1});});
app.post('/api/leave',S,(req,res)=>{
 if(!req.body.message)return res.status(400).json({error:'Write a message'});
 db.leaves.push({id:id(),email:req.user.email,date:today(),message:req.body.message});save();res.json({ok:1});});
app.post('/api/ot',S,(req,res)=>{
 const{date,start,end}=req.body;if(!date||!start||!end)return res.status(400).json({error:'Fill all OT fields'});
 db.ot.push({id:id(),email:req.user.email,date,start,end});save();res.json({ok:1});});
app.delete('/api/ot/:id',S,(req,res)=>{db.ot=db.ot.filter(o=>!(o.id===req.params.id&&o.email===req.user.email));save();res.json({ok:1});});
app.post('/api/projects',S,(req,res)=>{
 const e=req.user.email,{pid,name,status,report}=req.body;
 if(!name)return res.status(400).json({error:'Project name required'});
 let p=pid&&db.projects.find(x=>x.id===pid&&x.email===e);
 if(!p){if(db.projects.filter(x=>x.email===e).length>=10)return res.status(400).json({error:'Max 10 projects'});p={id:id(),email:e};db.projects.push(p);}
 Object.assign(p,{name,status,report,updated:today(),adminHidden:false});save();res.json({ok:1});});

// ---- Notes ----
const up=multer({dest:'data/uploads'});
app.get('/api/notes',auth(),(req,res)=>res.json(db.notes));
app.get('/api/notes/:id/file',(req,res)=>{
 if(!sessions.get(req.query.t))return res.status(401).end();
 const n=db.notes.find(x=>x.id===req.params.id);
 n?res.download(path.resolve('data/uploads',n.file),n.original):res.status(404).end();});
app.post('/api/admin/notes',auth('admin'),up.single('file'),(req,res)=>{
 if(!req.file)return res.status(400).json({error:'Choose a file'});
 db.notes.push({id:id(),title:req.body.title||req.file.originalname,file:req.file.filename,original:req.file.originalname,date:today()});
 save();res.json({ok:1});});
app.delete('/api/admin/notes/:id',auth('admin'),(req,res)=>{
 const n=db.notes.find(x=>x.id===req.params.id);if(n)fs.unlink(path.resolve('data/uploads',n.file),()=>{});
 db.notes=db.notes.filter(x=>x.id!==req.params.id);save();res.json({ok:1});});

// ---- Admin ----
const A=auth('admin'),lower=s=>(s||'').toLowerCase().trim();
app.get('/api/admin/attendance',A,(req,res)=>{
 const d=req.query.date||today();
 res.json(db.users.filter(u=>u.role==='staff').map(u=>({name:u.name,email:u.email,
  sum:summarize(db.punches.filter(p=>p.email===u.email&&p.date===d),d===today(),cAt(d))})));});
app.get('/api/admin/overview',A,(req,res)=>res.json({
 staff:db.users.filter(u=>u.role==='staff').map(u=>({email:u.email,name:u.name})),
 admins:db.users.filter(u=>u.role==='admin').map(u=>({email:u.email,name:u.name})),
 leaves:db.leaves,ot:db.ot,projects:db.projects.filter(p=>!p.adminHidden),settings:db.settings}));
// Admin 'removes' a finished project from the admin list only; staff still see it and are not told.
app.delete('/api/admin/projects/:id',A,(req,res)=>{const p=db.projects.find(x=>x.id===req.params.id);if(p){p.adminHidden=true;save();}res.json({ok:1});});
app.post('/api/admin/staff',A,(req,res)=>{
 const email=lower(req.body.email),pw=req.body.password||'';
 if(!email||pw.length<6||db.users.find(u=>u.email===email))return res.status(400).json({error:'Need email + password (min 6) and email must be new'});
 db.users.push({email,name:req.body.name||email,role:'staff',hash:bcrypt.hashSync(pw,10)});save();res.json({ok:1});});
app.put('/api/admin/staff/:email',A,(req,res)=>{
 const u=db.users.find(x=>x.email===lower(req.params.email)&&x.role==='staff');if(!u)return res.status(404).json({error:'Not found'});
 if(req.body.name)u.name=req.body.name;
 if(req.body.password){if(req.body.password.length<6)return res.status(400).json({error:'Password min 6 characters'});
  u.hash=bcrypt.hashSync(req.body.password,10);for(const[k,v]of sessions)if(v.email===u.email)sessions.delete(k);}
 save();res.json({ok:1});});
app.delete('/api/admin/staff/:email',A,(req,res)=>{
 const e=lower(req.params.email);db.users=db.users.filter(x=>!(x.email===e&&x.role==='staff'));
 for(const[k,v]of sessions)if(v.email===e)sessions.delete(k);save();res.json({ok:1});});
app.post('/api/me/password',A,(req,res)=>{
 const{current,password}=req.body;
 if(!bcrypt.compareSync(current||'',req.user.hash))return res.status(400).json({error:'Current password is wrong'});
 if((password||'').length<8)return res.status(400).json({error:'New password: min 8 characters'});
 req.user.hash=bcrypt.hashSync(password,10);save();res.json({ok:1});});
app.put('/api/admin/admins/:email',A,(req,res)=>{
 const u=db.users.find(x=>x.email===lower(req.params.email)&&x.role==='admin');if(!u)return res.status(404).json({error:'Not found'});
 if(req.body.password){if(req.body.password.length<8)return res.status(400).json({error:'Password min 8 characters'});u.hash=bcrypt.hashSync(req.body.password,10);}
 save();res.json({ok:1});});
app.put('/api/admin/settings',A,(req,res)=>{if('weekendOff' in req.body)db.settings.weekendOff=!!req.body.weekendOff;if('autoClose' in req.body)db.settings.autoClose=req.body.autoClose||'';save();res.json({ok:1});});

app.listen(process.env.PORT||3000,()=>console.log('VEEVUX portal on http://localhost:'+(process.env.PORT||3000)));
