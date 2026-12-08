(()=>{
const $=s=>document.querySelector(s), E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let D;try{D=JSON.parse(localStorage.schoolDemo||'{}')}catch{D={}}
Object.assign(D,{tasks:D.tasks||[],files:D.files||[],notices:D.notices||['به سامانه آموزشی مدرسه خوش آمدید'],messages:D.messages||[],lessons:D.lessons||[],members:D.members||[],stories:D.stories||[],rooms:D.rooms||[],theme:D.theme||'light',admin:D.admin||{name:'مدیر'},classes:D.classes||[{id:'c1',name:'ریاضی',icon:'➗'},{id:'c2',name:'علوم',icon:'🧪'},{id:'c3',name:'فارسی',icon:'📖'},{id:'c4',name:'زبان انگلیسی',icon:'🔤'}]});
D.notices=D.notices.map((n,i)=>typeof n==='string'?{id:'n'+i,text:n}:n);D.stories.forEach((x,i)=>x.id=x.id||'s'+i);D.lessons.forEach((x,i)=>x.id=x.id||'l'+i);D.tasks.forEach((x,i)=>x.id=x.id||'t'+i);D.grades=D.grades||[];D.events=D.events||[];
D.attendance=D.attendance||[];
D.discipline=D.discipline||[];
D.gradeSections=D.gradeSections||['۷۰۱','۷۰۲','۷۰۳','۷۰۴','۸۰۱','۸۰۲','۸۰۳','۹۰۱','۹۰۲','۹۰۳'];
D.messages.forEach((m,i)=>{if(!m.id)m.id='msg-migrated-'+i});
// Remove legacy plaintext credentials from this browser before any cloud sync.
D.members=D.members.map(m=>{const x={...m};delete x.pass;delete x.password;delete x.password_hash;return x});
if(D.admin){delete D.admin.pass;delete D.admin.password;}

const rk=()=>people().some(m=>m.id===activeRoom)?'dm:'+[D.user.id,activeRoom].sort().join(':'):activeRoom;const people=()=>[{name:D.admin.name,id:D.admin.username||'admin',role:'admin'},...D.members];let mtab='members',lf='';
let role='student',page='home',activeRoom='school-general',messengerReturn='home';
const roles={student:'دانش‌آموز',teacher:'معلم',deputy:'ناظم',guardian:'والدین',admin:'مدیر'};
let syncTimer=null,syncReady=false,syncBusy=false,syncDirty=false,syncApplying=false,syncVersion=null,syncPoll=null;
const save=()=>{try{localStorage.schoolDemo=JSON.stringify(D)}catch{alert('فضای ذخیره مرورگر پر شده است. فایل‌های بزرگ را جداگانه بارگذاری کنید.')}if(!syncApplying&&apiToken&&syncReady&&D.user&&['admin','teacher','deputy'].includes(D.user.role)){clearTimeout(syncTimer);syncTimer=setTimeout(()=>pushCloudData(),700)}};
async function pullCloudData(){
 const r=await api('/api/school-data');
 syncVersion=r.updatedAt||null;
 if(r.data&&typeof r.data==='object'){
  const cloudUser=D.user; syncApplying=true;
  Object.assign(D,r.data); D.user=cloudUser;
  try{localStorage.schoolDemo=JSON.stringify(D)}catch{}
  syncApplying=false; return true;
 }
 if(D.user&&!['admin','teacher','deputy'].includes(D.user.role)){
  D.members=[];D.grades=[];D.attendance=[];D.discipline=[];D.messages=[];D.stories=[];D.lessons=[];D.tasks=[];D.events=[];D.rooms=[];D.notices=[{id:'welcome',text:'به سامانه آموزشی مدرسه خوش آمدید'}];
  try{localStorage.schoolDemo=JSON.stringify(D)}catch{}
 }
 return false;
}
async function pushCloudData(){
 if(!apiToken||!syncReady||!D.user||!['admin','teacher','deputy'].includes(D.user.role))return;
 if(syncBusy){syncDirty=true;return;}
 syncBusy=true;
 try{
  do{
   syncDirty=false;
   const copy={...D};delete copy.user;
   if(copy.admin){copy.admin={...copy.admin};delete copy.admin.pass;delete copy.admin.password;}
   if(Array.isArray(copy.members))copy.members=copy.members.map(m=>{const x={...m};delete x.pass;delete x.password;return x});
   const result=await api('/api/school-data','PUT',{data:copy,baseUpdatedAt:syncVersion});
   syncVersion=result.updatedAt||syncVersion;
  }while(syncDirty);
 }catch(e){
  console.error('School cloud sync failed:',e);
  if(e.status===409){try{await pullCloudData();render();toast('اطلاعات دستگاه دیگر به‌روزتر بود؛ نسخه سرور بارگذاری شد. تغییرات محلی ذخیره‌نشده ممکن است نیاز به ثبت دوباره داشته باشند.')}catch{toast('تعارض همگام‌سازی؛ دوباره وارد شوید.')}}
  else toast('ذخیره‌سازی آنلاین انجام نشد: '+e.message);
 }finally{syncBusy=false;}
}
async function startCloudSync(){
 syncReady=false; const existed=await pullCloudData(); syncReady=true;
 if(!existed&&['admin','teacher','deputy'].includes(D.user?.role))await pushCloudData();
 else{try{localStorage.schoolDemo=JSON.stringify(D)}catch{}}
 if(syncPoll)clearInterval(syncPoll);
 syncPoll=setInterval(async()=>{if(!apiToken||!D.user||document.hidden)return;try{const v=await api('/api/school-data');if(v.updatedAt&&v.updatedAt!==syncVersion){await pullCloudData();render()}}catch(e){console.warn('sync poll:',e.message)}},8000);
}

const toast=t=>alert(t);
const isStaff=()=>['teacher','deputy','admin'].includes(D.user?.role);const isAdmin=()=>D.user?.role==='admin';
const roleName=r=>r==='parent'?roles.guardian:(roles[r]||r);
const API='https://sheikh-school-api.mehradsheikhian92.workers.dev';
let apiToken=localStorage.getItem('schoolApiToken')||'';
async function api(path,method='GET',body=null){
 const headers={};
 if(body!==null)headers['Content-Type']='application/json';
 if(apiToken)headers.Authorization='Bearer '+apiToken;
 const res=await fetch(API+path,{method,headers,body:body?JSON.stringify(body):undefined});
 let data={};try{data=await res.json()}catch{}
 if(!res.ok){const err=new Error(data.error||'ارتباط با سرور ناموفق بود');err.status=res.status;throw err;}
 return data;
}
async function refreshCloudStudents(){
 const data=await api('/api/admin/users');
 const adminRow=(data.users||[]).find(x=>x.role==='admin');if(adminRow){D.admin.username=String(adminRow.username);D.admin.name=adminRow.full_name;}
 D.members=(data.users||[]).filter(x=>x.role!=='admin').map(x=>({id:String(x.username),name:x.full_name,role:x.role==='parent'?'guardian':x.role,className:String(x.class_name||''),cloudId:x.id,studentId:x.student_username||''}));
 try{localStorage.schoolDemo=JSON.stringify(D)}catch{}
}
function login(){
 const adm=role==='admin';
 $('#app').innerHTML=`<div class="login"><section class="art"><div class="logo">ش</div><h1>مدرسه‌ای برای یادگیری، دوستی و پیشرفت</h1><p>سامانه یکپارچه مدرسه شیخ فضل‌الله نوری</p><div class="art-pills"><span role="button" data-pub="edu">🎓 آموزش</span><span role="button" data-pub="comm">💬 ارتباط</span><span role="button" data-pub="news">🌟 اخبار مدرسه</span></div></section><section class="loginbox"><div class="brand"><div class="logo">ش</div><div>مدرسه شیخ فضل‌الله نوری<small>سامانه هوشمند آموزشی</small></div></div><h2>خوش آمدید 👋</h2><p class="small">${adm?'ورود مدیر با حساب آنلاین مدرسه.':'نقش خود را انتخاب و مشخصات ثبت‌شده را وارد کنید.'}</p><div class="roles">${Object.entries(roles).map(([k,v])=>`<button data-role="${k}" class="${role===k?'sel':''}">${v}</button>`).join('')}</div>${adm?`<label>نام کاربری مدیر</label><input class="form" id="id" value="schooladmin" autocomplete="username">`:`<label>نام و نام خانوادگی</label><input class="form" id="name" placeholder="نام و نام خانوادگی"><label>شناسه / کد ورود</label><input class="form" id="id" placeholder="نام کاربری که مدیر ثبت کرده است">${role==='student'?`<label>کلاس شما</label><select class="form" id="loginClass"><option value="">انتخاب کلاس</option>${D.gradeSections.map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('')}</select>`:''}`}<label>رمز عبور</label><input class="form" id="pass" type="password" placeholder="رمز عبور"><button class="btn" id="enter" style="width:100%;margin-top:14px">ورود به سامانه</button><p class="small">حساب دانش‌آموز باید توسط مدیر ثبت شده باشد. برای ورود از دستگاه‌های مختلف، اتصال اینترنت لازم است.</p></section></div>`;
 document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{role=b.dataset.role;login()});
 document.querySelectorAll('[data-pub]').forEach(b=>b.onclick=()=>pub(b.dataset.pub));
 const go2=async()=>{
  const password=$('#pass').value,username=$('#id').value.trim();
  if(!password||!username)return toast('نام کاربری و رمز عبور را وارد کنید.');
  try{
   const data=await api('/api/login','POST',{username,password});
   if(adm&&data.user.role!=='admin')return toast('این حساب، حساب مدیر نیست.');
   const expectedRole=role==='guardian'?'parent':role;
   if(!adm&&data.user.role!==expectedRole)return toast('نقش انتخاب‌شده با حساب شما مطابقت ندارد.');
   if(!adm&&data.user.fullName!==$('#name').value.trim())return toast('نام و نام خانوادگی مطابقت ندارد.');
   if(role==='student'&&String(data.user.className||'')!==$('#loginClass').value)return toast('کلاس انتخاب‌شده با کلاس ثبت‌شده مطابقت ندارد.');
   apiToken=data.token;localStorage.setItem('schoolApiToken',apiToken);
   D.user={id:String(data.user.username),name:data.user.fullName,role:data.user.role,studentId:data.user.studentUsername||'',cloudId:data.user.id};
   if(adm)await refreshCloudStudents();
   await startCloudSync();if(adm)await refreshCloudStudents();
   save();page='home';render();
  }catch(e){toast(e.message||'ورود انجام نشد.')}
 };
 $('#enter').onclick=go2;$('#pass').onkeydown=e=>{if(e.key==='Enter')go2()};
}
function pub(k){const L=(a,f)=>a.length?a.map(f).join(''):'<p class="small">هنوز موردی ثبت نشده است.</p>';let t,b;
if(k==='news'){t='🌟 اخبار مدرسه';b=L(D.stories.slice().reverse(),s=>`<div class="row"><div class="grow"><b>${E(s.title)}</b><div class="small">${E(s.body)}</div></div></div>`)}
else if(k==='edu'){t='🎓 آموزش';b=L(D.classes,c=>`<div class="row">${E(c.icon)}　${E(c.name)}</div>`)+'<h4>درس‌های اخیر</h4>'+L(D.lessons.slice(-5).reverse(),l=>`<div class="row"><div class="grow"><b>${E(l.title)}</b><div class="small">${E(l.subject)}</div></div></div>`)}
else{t='💬 ارتباط';b=L(D.rooms,r=>`<div class="row">${r.type==='channel'?'📢':'👥'}　${E(r.name)}</div>`)+'<p class="small">برای گفت‌وگو و ارسال پیام وارد سامانه شوید.</p>'}
const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="box"><div class="section-head"><h3>${t}</h3><button class="text-btn" id="closePub">بستن ✕</button></div>${b}</div>`;document.body.appendChild(m);m.onclick=e=>{if(e.target===m||e.target.id==='closePub')m.remove()}}
function nav(){return [['home','⌂','خانه'],['stories','✨','اخبار مدرسه'],['classes','🏫','کلاس‌ها'],['lessons','🎓','درس‌ها'],['tasks','📝','تکالیف'],['library','📚','کتابخانه'],['messenger','💬','پیام‌رسان'],['calendar','📅','تقویم'],['grades','📊','کارنامه'],['attendance','🗓️','حضور و غیاب'],['discipline','🧾','موارد انضباطی'],['upload','📎','ارسال فایل'],...(isAdmin()?[['manage','⚙️','مدیریت']]:[])];}
function shell(){return `<div class="shell"><aside class="side"><div class="brand"><div class="logo">ش</div><div>مدرسه شیخ فضل‌الله<small>سامانه آموزشی</small></div></div><nav class="nav">${nav().map(x=>`<button data-page="${x[0]}" class="${page===x[0]?'active':''}">${x[1]}　${x[2]}</button>`).join('')}</nav><div class="user-strip"><span class="avatar">${E((D.user.name||'م').slice(0,1))}</span><div class="grow"><b>${E(D.user.name)}</b><small>${roleName(D.user.role)}</small></div><button id="logout" class="icon">خروج</button></div></aside><main class="main"><header class="top"><b>مدرسه شیخ فضل‌الله نوری</b><div><span class="tag">${roleName(D.user.role)}</span> <button id="theme">☾</button> <button id="logout2">خروج ↪</button></div></header><div id="content"></div></main></div><nav class="bottom">${nav().filter(x=>['home','stories','lessons','messenger','attendance','discipline',isAdmin()?'manage':'tasks'].includes(x[0])).map(x=>`<button data-page="${x[0]}"><span>${x[1]}</span>${x[2]}</button>`).join('')}</nav>`}
function head(t,d){return `<div class="title"><h1>${t}</h1><p>${d}</p></div>`}
function home(){return `${head('سلام '+E(D.user.name)+'! 👋','به فضای یادگیری و ارتباط مدرسه خوش آمدید')}<section class="hero"><h2>با هم یاد می‌گیریم، با هم رشد می‌کنیم 🌟</h2><p>درس‌ها، تکالیف، خبرهای مدرسه و ارتباط با اعضای مدرسه در یک فضای ساده و زیبا.</p><button class="btn" data-go="messenger">ورود به پیام‌رسان اصلی ←</button></section><div class="stats"><div class="stat">👥<b>${D.members.length}</b><small>اعضای ثبت‌شده</small></div><div class="stat">🎓<b>${D.lessons.length}</b><small>درس منتشرشده</small></div><div class="stat">✨<b>${D.stories.length}</b><small>خبر مدرسه</small></div><div class="stat">💬<b>${D.messages.length}</b><small>پیام ثبت‌شده</small></div></div><section class="panel"><h3>دسترسی سریع</h3><div class="quick">${[['lessons','🎓','درس‌ها'],['tasks','📝','تکالیف'],['stories','✨','اخبار مدرسه'],['messenger','💬','پیام‌رسان'],['library','📚','کتابخانه'],['calendar','📅','تقویم'],['grades','📊','کارنامه'],['attendance','🗓️','حضور و غیاب'],['discipline','🧾','انضباط']].map(x=>`<button data-go="${x[0]}"><i>${x[1]}</i><b>${x[2]}</b></button>`).join('')}</div></section><section class="panel section-gap"><div class="section-head"><h3>آخرین اتفاقات مدرسه</h3><button class="text-btn" data-go="stories">همه خبرها</button></div>${D.stories.slice(-3).reverse().map(storyCard).join('')||'<div class="empty-state">هنوز خبری ثبت نشده است.</div>'}</section><section class="panel section-gap"><h3>اطلاعیه‌ها</h3>${D.notices.map(n=>`<div class="row">📣　${E(n.text)}</div>`).join('')||'<p class="small">اطلاعیه‌ای نیست.</p>'}</section>`}
function storyCard(s){return `<article class="story-card"><div class="story-meta">✨ اخبار مدرسه <span>${E(s.date||'')}</span></div><h3>${E(s.title)}</h3><p>${E(s.body)}</p>${s.file?`<div class="file-chip">📎 ${E(s.file)}</div>`:''}${isAdmin()?`<button class="danger" data-del="stories:${s.id}">حذف</button>`:''}</article>`}
function pageView(){let h='';if(page==='home')return home();
if(page==='stories')h=`${head('اخبار مدرسه ✨','خبرها، رویدادها، جشن‌ها و اتفاقات تازه مدرسه')}${isAdmin()?`<section class="panel"><h3>＋ انتشار اتفاق تازه</h3><input class="form" id="storyTitle" placeholder="عنوان خبر یا اتفاق"><textarea class="form" id="storyBody" rows="4" placeholder="توضیحات خبر را بنویسید..."></textarea><input class="form" type="file" id="storyFile" accept="image/*,video/*"><button class="btn" id="publishStory">انتشار در اخبار مدرسه</button></section>`:''}<section class="panel section-gap">${D.stories.slice().reverse().map(storyCard).join('')||'<div class="empty-state">به‌زودی خبرها و اتفاقات مدرسه در این قسمت قرار می‌گیرند.</div>'}</section>`;
else if(page==='manage')h=manageView();
else if(page==='lessons')h=`${head('درس‌های منتشرشده','محتوای آموزشی معلم‌ها برای کلاس‌ها')}${isStaff()?`<section class="panel"><h3>＋ انتشار درس</h3><input class="form" id="lessonTitle" placeholder="عنوان درس"><select class="form" id="lessonSubject">${[...D.classes.map(c=>c.name),'عمومی'].map(x=>`<option>${E(x)}</option>`).join('')}</select><textarea class="form" id="lessonDesc" rows="4" placeholder="متن تدریس و توضیحات..."></textarea><input class="form" id="lessonLink" placeholder="پیوند ویدئو یا محتوای آنلاین (اختیاری)"><input class="form" type="file" id="lessonFile" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx"><button class="btn" id="publishLesson">انتشار درس</button></section>`:''}<section class="panel section-gap">${lf?`<button class="text-btn" data-go="lessons">نمایش همه درس‌ها (فیلتر: ${E(lf)}) ✕</button>`:''}${D.lessons.slice().reverse().filter(l=>!lf||l.subject===lf).map(l=>`<article class="lesson-card"><div class="story-meta">🎓 ${E(l.subject)} <span>${E(l.date||'')}</span></div><h3>${E(l.title)}</h3><p>${E(l.description)}</p>${l.link?`<a href="${E(l.link)}" target="_blank" rel="noopener">مشاهده محتوای آموزشی ↗</a>`:''}${l.file?`<div class="file-chip">📎 ${E(l.file)}</div>`:''}${isAdmin()?`<button class="danger" data-del="lessons:${l.id}">حذف</button>`:''}</article>`).join('')||'<div class="empty-state">هنوز درسی منتشر نشده است.</div>'}</section>`;
else if(page==='classes')h=`${head('کلاس‌های من','درس‌ها و فعالیت‌های آموزشی')}<div class="grid">${D.classes.map(c=>[c.name,c.icon]).map(x=>`<section class="panel"><h3>${x[1]} ${x[0]}</h3><p class="small">محتوای آموزشی، تکلیف و گفت‌وگوی کلاس</p><button class="btn" data-cls="${E(x[0])}">درس‌های این کلاس</button> <button class="btn secondary" data-go="messenger">گفت‌وگوی کلاس</button></section>`).join('')}</div>`;
else if(page==='tasks')h=`${head('تکالیف','تکالیف و پروژه‌های مدرسه')}<section class="panel">${isStaff()?'<button class="btn" id="addtask">＋ تعریف تکلیف جدید</button>':''}${D.tasks.map(t=>`<div class="row"><div class="grow"><b>${E(t.title)}</b><div class="small">${E(t.subject)} · مهلت ${E(t.due)}</div></div><button class="btn" data-go="upload">ارسال پاسخ</button>${isStaff()?`<button class="danger" data-del="tasks:${t.id}">حذف</button>`:''}</div>`).join('')||'<div class="empty-state">تکلیفی ثبت نشده است.</div>'}</section>`;
else if(page==='library')h=`${head('کتابخانه آموزشی','جزوه، ویدئو، صوت و فایل‌های درسی')}<section class="panel"><button class="btn" data-go="upload">بارگذاری منبع</button>${fileRows()}</section>`;
else if(page==='upload')h=`${head('مرکز بارگذاری فایل','تصویر، ویدئو، ویس و اسناد آموزشی')}<section class="panel"><div class="drop"><div style="font-size:38px">☁️</div><strong>انتخاب عکس، ویدئو، ویس یا سند</strong><p class="small">PDF، Word، PowerPoint و فایل‌های رسانه‌ای</p><input id="files" type="file" multiple accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx" class="form"></div><div class="notice">نسخه فعلی فقط نام فایل‌ها را در همین مرورگر ثبت می‌کند. برای انتقال واقعی فایل به مخاطب، اتصال سرور و فضای ذخیره‌سازی لازم است.</div>${fileRows()}</section>`;
else if(page==='messenger')h=messengerView();
else if(page==='calendar')h=calView();
else if(page==='grades')h=gradesView();
else if(page==='attendance')h=attendanceView();
else if(page==='discipline')h=disciplineView();
return h;}
function manageView(){if(!isAdmin())return head('دسترسی محدود','این بخش مخصوص مدیر است');
const T=[['members','👥 اعضا'],['news','✨ اخبار'],['edu','🎓 آموزش'],['comm','💬 ارتباط'],['notices','📣 اطلاعیه'],['settings','⚙️ تنظیمات']];
const del=(c,id)=>`<button class="danger" data-del="${c}:${E(id)}">حذف</button>`;
const row=(t,sub,c,id)=>`<div class="row"><div class="grow"><b>${E(t)}</b><div class="small">${E(sub)}</div></div>${del(c,id)}</div>`;let b='';
if(mtab==='members')b=`<section class="panel"><h3>＋ ثبت عضو جدید</h3><div class="form-grid"><div><label>نام و نام خانوادگی</label><input class="form" id="memberName"></div><div><label>شناسه / کد ورود</label><input class="form" id="memberId"></div><div><label>نقش</label><select class="form" id="memberRole"><option value="student">دانش‌آموز</option><option value="teacher">معلم</option><option value="deputy">ناظم</option><option value="guardian">والدین</option></select></div><div><label>کلاس (برای دانش‌آموز)</label><select class="form" id="memberClass"><option value="">انتخاب کلاس</option>${D.gradeSections.map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('')}</select></div><div><label>فرزند (برای حساب والدین)</label><select class="form" id="guardianStudent"><option value="">انتخاب دانش‌آموز</option>${D.members.filter(m=>m.role==='student').map(m=>`<option value="${E(m.id)}">${E(m.name)} · ${E(m.className||'بدون کلاس')}</option>`).join('')}</select></div><div><label>رمز عبور</label><input class="form" id="memberPass" type="password"></div></div><p class="small">برای ثبت دانش‌آموز، کلاس را انتخاب کنید. برای حساب والدین، فرزند مربوط را مشخص کنید.</p><button class="btn" id="addMember">ثبت عضو</button></section><section class="panel section-gap"><h3>اعضای ثبت‌شده (${D.members.length})</h3>${D.members.map(m=>`<div class="row member-row"><span class="avatar">${E(m.name.slice(0,1))}</span><div class="grow"><b>${E(m.name)}</b><div class="small">${roleName(m.role)} · شناسه: ${E(m.id)}${m.className?' · کلاس '+E(m.className):''}${m.studentId?' · والدِ '+E(D.members.find(x=>x.id===m.studentId)?.name||'دانش‌آموز حذف‌شده'):''}</div></div><button class="danger" data-del-member="${E(m.id)}">حذف</button></div>`).join('')||'<div class="empty-state">عضوی ثبت نشده است.</div>'}</section>`;
else if(mtab==='news')b=`<section class="panel"><h3>＋ انتشار خبر</h3><input class="form" id="storyTitle" placeholder="عنوان"><textarea class="form" id="storyBody" rows="4" placeholder="متن خبر"></textarea><input class="form" type="file" id="storyFile" accept="image/*,video/*"><button class="btn" id="publishStory">انتشار</button></section><section class="panel section-gap"><h3>اخبار منتشرشده (${D.stories.length})</h3>${D.stories.slice().reverse().map(x=>row(x.title,x.date,'stories',x.id)).join('')||'<div class="empty-state">خبری نیست.</div>'}</section>`;
else if(mtab==='edu')b=`<section class="panel"><h3>＋ کلاس / درس جدید</h3><input class="form" id="clsName" placeholder="نام کلاس یا درس"><input class="form" id="clsIcon" placeholder="ایموجی (اختیاری)"><button class="btn" id="addClass">افزودن کلاس</button> <button class="btn secondary" data-go="lessons">انتشار درس ←</button></section><section class="panel section-gap"><h3>کلاس‌ها</h3>${D.classes.map(c=>row(c.icon+' '+c.name,'','classes',c.id)).join('')||'<div class="empty-state">کلاسی نیست.</div>'}</section><section class="panel section-gap"><h3>درس‌های منتشرشده (${D.lessons.length})</h3>${D.lessons.slice().reverse().map(l=>row(l.title,l.subject+' · '+l.date,'lessons',l.id)).join('')||'<div class="empty-state">درسی نیست.</div>'}</section>`;
else if(mtab==='comm')b=`<section class="panel"><h3>مدیریت پیام‌رسان</h3><p class="small">برای ساخت گروه یا کانال، از میان مخاطبین اعضای دلخواه را انتخاب کنید.</p><button class="btn" data-go="messenger">رفتن به پیام‌رسان و ساخت گروه / کانال ←</button></section><section class="panel section-gap"><h3>گروه‌ها و کانال‌ها (${D.rooms.length})</h3>${D.rooms.map(r=>row(r.name,r.type==='channel'?'کانال':'گروه','rooms',r.id)).join('')||'<div class="empty-state">موردی نیست.</div>'}</section>`;
else if(mtab==='notices')b=`<section class="panel"><h3>＋ اطلاعیه جدید</h3><input class="form" id="noticeText" placeholder="متن اطلاعیه"><button class="btn" id="addNotice">افزودن</button></section><section class="panel section-gap">${D.notices.map(n=>row(n.text,'','notices',n.id)).join('')||'<div class="empty-state">اطلاعیه‌ای نیست.</div>'}</section>`;
else b=`<section class="panel"><h3>نام مدیر</h3><input class="form" id="admName" value="${E(D.admin.name)}"><button class="btn" id="saveName">ذخیره نام</button></section><section class="panel section-gap"><h3>تغییر رمز مدیر</h3><input class="form" id="oldPass" type="password" placeholder="رمز فعلی"><input class="form" id="newPass" type="password" placeholder="رمز جدید"><button class="btn" id="savePass">تغییر رمز</button></section>`;
return head('مدیریت مدرسه','اضافه و حذف اعضا، اخبار، آموزش، ارتباط و اطلاعیه‌ها')+`<div class="tabs">${T.map(t=>`<button data-mtab="${t[0]}" class="${mtab===t[0]?'on':''}">${t[1]}</button>`).join('')}</div>`+b}
function calView(){const st=isStaff();return head('تقویم آموزشی','رویدادها و برنامه‌ها')+(st?`<section class="panel"><h3>＋ رویداد جدید</h3><input class="form" id="evTitle" placeholder="عنوان"><input class="form" type="date" id="evDate"><button class="btn" id="addEv">افزودن</button></section>`:'')+`<section class="panel section-gap">${D.events.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(e=>`<div class="row"><div class="grow"><b>${E(e.title)}</b><div class="small">${E(new Date(e.date).toLocaleDateString('fa-IR'))}</div></div>${st?`<button class="danger" data-del="events:${e.id}">حذف</button>`:''}</div>`).join('')||'<div class="empty-state">رویدادی ثبت نشده است.</div>'}</section>`}
function gradesView(){const st=isStaff(),stu=D.members.filter(m=>m.role==='student'),L=st?D.grades:D.grades.filter(g=>g.sid===D.user.id);return head('کارنامه',st?'ثبت و مدیریت نمرات':'نمرات شما')+(st?(stu.length?`<section class="panel"><h3>＋ ثبت نمره</h3><select class="form" id="grStu">${stu.map(m=>`<option value="${E(m.id)}">${E(m.name)} (${E(m.id)})</option>`).join('')}</select><select class="form" id="grSub">${D.classes.map(c=>`<option>${E(c.name)}</option>`).join('')}</select><input class="form" id="grScore" type="number" min="0" max="20" step="0.25" placeholder="نمره از ۲۰"><button class="btn" id="addGr">ثبت نمره</button></section>`:'<section class="panel"><div class="empty-state">ابتدا مدیر باید دانش‌آموز ثبت کند.</div></section>'):'')+`<section class="panel section-gap">${L.slice().reverse().map(g=>`<div class="row"><div class="grow"><b>${E(g.subject)}</b><div class="small">${st?E(g.sname)+' · ':''}${E(g.date)}</div></div><b>${E(g.score)} از ۲۰</b>${st?`<button class="danger" data-del="grades:${g.id}">حذف</button>`:''}</div>`).join('')||'<div class="empty-state">نمره‌ای ثبت نشده است.</div>'}</section>`}

function attendanceView(){
const staff=isStaff();
let records=D.attendance.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
if(!staff){
 const ids=D.user.role==='parent'?[D.user.studentId].filter(Boolean):[D.user.id];
 records=records.filter(a=>ids.includes(a.sid));
}
return head('حضور و غیاب 🗓️',staff?'ثبت وضعیت حضور دانش‌آموزان هر کلاس':'مشاهده سوابق حضور و غیاب')+
(staff?`<section class="panel"><h3>ثبت حضور و غیاب کلاس</h3><label>کلاس</label><select class="form" id="attClass">${D.gradeSections.map(c=>`<option>${E(c)}</option>`).join('')}</select><label>تاریخ</label><input class="form" id="attDate" type="date" value="${new Date().toISOString().slice(0,10)}"><div id="attStudents"></div><button class="btn" id="saveAttendance">ذخیره حضور و غیاب</button></section>`:'')+
`<section class="panel section-gap"><h3>سوابق ثبت‌شده</h3>${records.length?records.slice().reverse().map(a=>{const m=D.members.find(x=>x.id===a.sid);return `<div class="row"><div class="grow"><b>${E(m?.name||a.sname||'دانش‌آموز')}</b><div class="small">${E(a.className||'')} · ${E(a.date||'')}</div></div><span class="att-status ${a.status==='حاضر'?'present':a.status==='غایب'?'absent':'late'}">${E(a.status)}</span>${staff?`<button class="danger" data-del="attendance:${E(a.id)}">حذف</button>`:''}</div>`}).join(''):'<div class="empty-state">هنوز سابقه‌ای ثبت نشده است.</div>'}</section>`;
}
function disciplineView(){
const staff=isStaff();
let list=D.discipline.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
if(!staff){
 const ids=D.user.role==='parent'?[D.user.studentId].filter(Boolean):[D.user.id];
 list=list.filter(x=>ids.includes(x.sid));
}
return head('موارد انضباطی 🧾',staff?'ثبت و پیگیری موارد انضباطی دانش‌آموزان':'مشاهده موارد ثبت‌شده برای شما')+
(staff?`<section class="panel"><h3>＋ ثبت مورد انضباطی</h3><label>دانش‌آموز</label><select class="form" id="discStudent">${D.members.filter(m=>m.role==='student').map(m=>`<option value="${E(m.id)}">${E(m.name)} · ${E(m.className||'بدون کلاس')}</option>`).join('')}</select><label>تاریخ</label><input class="form" id="discDate" type="date" value="${new Date().toISOString().slice(0,10)}"><label>نوع مورد</label><select class="form" id="discType"><option>تذکر شفاهی</option><option>تأخیر</option><option>عدم رعایت مقررات</option><option>رفتار نامناسب</option><option>سایر</option></select><label>توضیحات</label><textarea class="form" id="discDesc" rows="4" placeholder="شرح دقیق و محترمانه موضوع و توضیحات لازم..."></textarea><button class="btn" id="saveDiscipline">ثبت مورد انضباطی</button></section>`:'')+
`<section class="panel section-gap"><h3>سوابق انضباطی</h3>${list.length?list.map(x=>{const m=D.members.find(y=>y.id===x.sid);return `<article class="discipline-card"><div class="story-meta"><b>${E(m?.name||x.sname||'دانش‌آموز')} · ${E(x.className||'')}</b><span>${E(x.date||'')}</span></div><span class="tag">${E(x.type)}</span><p>${E(x.description)}</p><small class="small">ثبت‌کننده: ${E(x.by||'کادر مدرسه')}</small>${staff?`<button class="danger" data-del="discipline:${E(x.id)}">حذف</button>`:''}</article>`}).join(''):'<div class="empty-state">مورد انضباطی ثبت نشده است.</div>'}</section>`;
}
function paintAttendanceStudents(){
 const box=$('#attStudents');if(!box)return;
 const cl=$('#attClass').value,dt=$('#attDate').value;
 const students=D.members.filter(m=>m.role==='student'&&m.className===cl);
 box.innerHTML=students.length?students.map(m=>{const old=D.attendance.find(a=>a.sid===m.id&&a.date===dt);return `<div class="row"><div class="grow"><b>${E(m.name)}</b><div class="small">${E(m.className||'')}</div></div><select class="form att-select" data-att-student="${E(m.id)}"><option ${(!old||old.status==='حاضر')?'selected':''}>حاضر</option><option ${old?.status==='غایب'?'selected':''}>غایب</option><option ${old?.status==='تأخیر'?'selected':''}>تأخیر</option></select></div>`}).join(''):'<div class="empty-state">برای این کلاس هنوز دانش‌آموزی ثبت نشده است.</div>';
}
function fileRows(){return D.files.map(f=>`<div class="row">📎 <div class="grow">${E(f.name)}<div class="small">${E(f.kind)}</div></div></div>`).join('')||'<p class="small">هنوز فایلی ثبت نشده است.</p>'}
function messengerView(){const rooms=D.rooms.filter(r=>(r.type==='group'||r.type==='channel')&&(!r.members||r.members.includes(D.user.id)||isAdmin()||r.owner===D.user.id)),contacts=people().filter(m=>m.id!==D.user.id);let room=rooms.find(r=>r.id===activeRoom);let contact=contacts.find(m=>m.id===activeRoom);let title=room?room.name:contact?contact.name:'گفت‌وگوی عمومی مدرسه';let messages=D.messages.filter(m=>m.room===rk());return `${head('پیام‌رسان مدرسه 💬','ارتباط با دانش‌آموزان، معلمان، ناظم و مدیر')}<div class="messenger-layout"><aside class="messenger-list"><div class="section-head"><b>مخاطبین</b><span class="tag">${contacts.length}</span></div><input class="form" id="contactSearch" placeholder="جست‌وجوی مخاطب"><div id="contacts">${contacts.map(m=>`<button class="contact ${activeRoom===m.id?'selected':''}" data-contact="${E(m.id)}"><span class="avatar">${E(m.name.slice(0,1))}</span><span><b>${E(m.name)}</b><small>${roleName(m.role)}</small></span></button>`).join('')||'<p class="small">مخاطبی ثبت نشده است. مدیر می‌تواند اعضا را اضافه کند.</p>'}</div><div class="section-head section-gap"><b>گروه‌ها و کانال‌ها</b><span class="tag">${rooms.length}</span></div>${rooms.map(r=>`<button class="contact ${activeRoom===r.id?'selected':''}" data-room="${r.id}"><span class="avatar">${r.type==='channel'?'📢':'👥'}</span><span><b>${E(r.name)}</b><small>${r.type==='channel'?'کانال':'گروه'} · ${(r.members||[]).length} عضو</small></span></button>`).join('')}<div class="create-room">${isStaff()?'<button class="btn secondary" id="createGroup">＋ ایجاد گروه</button><button class="btn secondary" id="createChannel">＋ ایجاد کانال</button>':''}</div></aside><section class="messenger-chat"><header class="chat-head"><div><b>${E(title)}</b><small>${room?(room.type==='channel'?'کانال مدرسه':'گروه مدرسه'):contact?roleName(contact.role):'فضای عمومی نمایشی'}</small></div><button class="text-btn" id="backMain">بازگشت به صفحه اصلی</button></header><div class="chat" id="chatMessages">${messages.map(messageCard).join('')||'<div class="empty-state">هنوز پیامی در این گفت‌وگو نیست. اولین پیام را بفرستید!</div>'}</div>${room&&room.type==='channel'&&!isStaff()?'<div class="notice">فقط کادر مدرسه در کانال پیام می‌گذارد.</div>':'<div class="compose-tools"><label class="attach-btn" title="پیوست عکس، ویدئو، ویس یا فایل">📎<input type="file" id="chatFile" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx"></label><input class="form" id="chatText" placeholder="پیام خود را بنویسید..."><button class="btn" id="sendMessage">ارسال</button></div>'}<div class="small messenger-note">گفت‌وگوی عمومی و پیام خصوصی به‌صورت آنلاین ذخیره می‌شود. گروه‌ها و ارسال فایل هنوز به اتصال تکمیلی نیاز دارند.</div></section></div>`}
function messageCard(m){return `<div class="message ${m.senderId===D.user.id?'outgoing':''}"><div class="msg-head"><small>${E(m.senderName||'عضو مدرسه')}</small>${(m.senderId===D.user.id||isAdmin())?`<button class="msg-delete" data-del-message="${E(m.id)}" title="حذف پیام">حذف</button>`:''}</div>${m.text?`<p>${E(m.text)}</p>`:''}${m.file?`<div class="file-chip">${m.kind==='تصویر'?'🖼️':m.kind==='ویدئو'?'🎬':m.kind==='ویس'?'🎙️':'📎'} ${E(m.file)} · ${E(m.kind)}</div>`:''}<time>${E(m.time||'')}</time></div>`}
function render(){document.documentElement.dataset.theme=D.theme;$('#app').innerHTML=shell();document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));$('#logout').onclick=$('#logout2').onclick=()=>{D.user=null;apiToken='';localStorage.removeItem('schoolApiToken');save();login()};$('#theme').onclick=()=>{D.theme=D.theme==='dark'?'light':'dark';save();render()};$('#content').innerHTML=pageView();wire()}
function go(p){lf='';if(p==='messenger')messengerReturn=page;page=p;render()}
function createRoom(type){
const contacts=people().filter(m=>m.id!==D.user.id);
const modal=document.createElement('div');modal.className='modal';
modal.innerHTML=`<div class="box"><div class="section-head"><h3>${type==='channel'?'ایجاد کانال جدید':'ایجاد گروه جدید'}</h3><button class="text-btn" id="cancelRoom">بستن ✕</button></div><label>نام ${type==='channel'?'کانال':'گروه'}</label><input class="form" id="newRoomName" placeholder="نام دلخواه"><label>انتخاب مخاطبین</label><input class="form" id="roomMemberSearch" placeholder="جست‌وجوی مخاطب"><div class="room-picks" id="roomPicks">${contacts.map(m=>`<label class="pick-row"><input type="checkbox" value="${E(m.id)}" ${type==='channel'?'checked':''}><span class="avatar">${E(m.name.slice(0,1))}</span><span><b>${E(m.name)}</b><small>${roleName(m.role)}${m.className?' · '+E(m.className):''}</small></span></label>`).join('')||'<p class="small">هنوز مخاطبی ثبت نشده است.</p>'}</div><button class="btn" id="confirmRoom">ایجاد ${type==='channel'?'کانال':'گروه'}</button></div>`;
document.body.appendChild(modal);
$('#cancelRoom').onclick=()=>modal.remove();
$('#roomMemberSearch').oninput=e=>document.querySelectorAll('.pick-row').forEach(x=>x.style.display=x.textContent.includes(e.target.value)?'flex':'none');
$('#confirmRoom').onclick=()=>{const name=$('#newRoomName').value.trim();if(!name)return toast('نام را وارد کنید.');const members=[...modal.querySelectorAll('#roomPicks input:checked')].map(x=>x.value);if(type==='group'&&!members.length)return toast('حداقل یک مخاطب برای گروه انتخاب کنید.');if(type==='channel'&&!members.length)members.push(...contacts.map(x=>x.id));const id='room-'+Date.now();D.rooms.push({id,name,type,owner:D.user.id,members:[...new Set([...members,D.user.id])]});activeRoom=id;save();modal.remove();render()};
}
async function loadServerMessages(){
 const room=rk(); if(room!=='school-general'&&!room.startsWith('dm:'))return;
 try{const r=await api('/api/messages?room='+encodeURIComponent(room));const mapped=(r.messages||[]).map(m=>({...m,room}));D.messages=D.messages.filter(m=>m.room!==room).concat(mapped);const box=$('#chatMessages');if(box){box.innerHTML=mapped.map(messageCard).join('')||'<div class="empty-state">هنوز پیامی در این گفت‌وگو نیست.</div>';box.scrollTop=box.scrollHeight;}}
 catch(e){console.warn('message load:',e.message);}
}
function wire(){
if(page==='messenger')loadServerMessages();
if($('#attClass')){paintAttendanceStudents();$('#attClass').onchange=paintAttendanceStudents;$('#attDate').onchange=paintAttendanceStudents;}
if($('#saveAttendance'))$('#saveAttendance').onclick=()=>{const date=$('#attDate').value,cl=$('#attClass').value;if(!date)return toast('تاریخ را انتخاب کنید.');const picks=[...document.querySelectorAll('[data-att-student]')];if(!picks.length)return toast('دانش‌آموزی برای این کلاس ثبت نشده است.');picks.forEach(sel=>{const sid=sel.dataset.attStudent,old=D.attendance.find(a=>a.sid===sid&&a.date===date);const row={id:old?.id||'att'+sid+date,sid,className:cl,date,status:sel.value,by:D.user.name};if(old)Object.assign(old,row);else D.attendance.push(row)});save();toast('حضور و غیاب ذخیره شد.');render()};
if($('#saveDiscipline'))$('#saveDiscipline').onclick=()=>{const sid=$('#discStudent').value,desc=$('#discDesc').value.trim(),date=$('#discDate').value;if(!sid||!desc||!date)return toast('دانش‌آموز، تاریخ و توضیحات را کامل کنید.');const m=D.members.find(x=>x.id===sid);D.discipline.push({id:'d'+Date.now(),sid,sname:m?.name||'',className:m?.className||'',date,type:$('#discType').value,description:desc,by:D.user.name});save();toast('مورد انضباطی ثبت شد.');render()};
document.querySelectorAll('[data-del-message]').forEach(b=>b.onclick=async()=>{const id=b.dataset.delMessage;const m=D.messages.find(x=>String(x.id)===String(id));if(!m||!(m.senderId===D.user.id||isAdmin()))return toast('اجازه حذف این پیام را ندارید.');if(!confirm('این پیام حذف شود؟'))return;try{if((rk()==='school-general'||rk().startsWith('dm:'))&&/^\d+$/.test(String(id)))await api('/api/messages/'+id,'DELETE');D.messages=D.messages.filter(x=>String(x.id)!==String(id));save();render()}catch(e){toast(e.message)}});
if($('#addEv'))$('#addEv').onclick=()=>{const t=$('#evTitle').value.trim(),d=$('#evDate').value;if(!t||!d)return toast('عنوان و تاریخ را وارد کنید.');D.events.push({id:'e'+Date.now(),title:t,date:d});save();render()};
if($('#addGr'))$('#addGr').onclick=()=>{const sid=$('#grStu').value,sc=parseFloat($('#grScore').value);if(isNaN(sc)||sc<0||sc>20)return toast('نمره باید بین ۰ تا ۲۰ باشد.');const m=D.members.find(x=>x.id===sid);D.grades.push({id:'g'+Date.now(),sid,sname:m?m.name:'',subject:$('#grSub').value||'عمومی',score:sc,date:new Date().toLocaleDateString('fa-IR')});save();render()};
document.querySelectorAll('#content [data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
document.querySelectorAll('[data-mtab]').forEach(b=>b.onclick=()=>{mtab=b.dataset.mtab;render()});
document.querySelectorAll('[data-cls]').forEach(b=>b.onclick=()=>{lf=b.dataset.cls;page='lessons';render()});
document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const[c,id]=b.dataset.del.split(':');if(!confirm('حذف شود؟'))return;D[c]=D[c].filter(x=>x.id!==id);if(c==='rooms'){D.messages=D.messages.filter(m=>m.room!==id);if(activeRoom===id)activeRoom='school-general'}save();render()});
if($('#addClass'))$('#addClass').onclick=()=>{const n=$('#clsName').value.trim();if(!n)return toast('نام کلاس را وارد کنید.');D.classes.push({id:'c'+Date.now(),name:n,icon:$('#clsIcon').value.trim()||'📘'});save();render()};
if($('#addRoom'))$('#addRoom').onclick=()=>{const n=$('#roomName').value.trim();if(!n)return toast('نام را وارد کنید.');D.rooms.push({id:'room-'+Date.now(),name:n,type:$('#roomType').value,owner:'admin'});save();render()};
if($('#addNotice'))$('#addNotice').onclick=()=>{const t=$('#noticeText').value.trim();if(!t)return toast('متن اطلاعیه را وارد کنید.');D.notices.push({id:'n'+Date.now(),text:t});save();render()};
if($('#saveName'))$('#saveName').onclick=async()=>{const n=$('#admName').value.trim();if(!n)return toast('نام نمی‌تواند خالی باشد.');try{await api('/api/profile','PUT',{fullName:n});D.admin.name=n;D.user.name=n;save();toast('نام مدیر تغییر کرد.');render()}catch(e){toast(e.message)}};
if($('#savePass'))$('#savePass').onclick=async()=>{const o=$('#oldPass').value,n=$('#newPass').value;if(n.length<12)return toast('رمز جدید باید حداقل ۱۲ نویسه باشد.');try{await api('/api/change-password','POST',{oldPassword:o,newPassword:n});toast('رمز حساب آنلاین با موفقیت تغییر کرد.');$('#oldPass').value='';$('#newPass').value=''}catch(e){toast(e.message)}};
if($('#addMember'))$('#addMember').onclick=async()=>{let name=$('#memberName').value.trim(),id=$('#memberId').value.trim(),r=$('#memberRole').value,pass=$('#memberPass').value,className=$('#memberClass').value,studentId=$('#guardianStudent').value;if(!name||!id||!pass)return toast('همه اطلاعات عضو را کامل کنید.');if(pass.length<12)return toast('رمز عبور باید حداقل ۱۲ نویسه باشد.');try{if(r==='student'){if(!className)return toast('کلاس دانش‌آموز را انتخاب کنید.');const classes=await api('/api/classes');const selected=(classes.classes||[]).find(c=>String(c.name)===String(className));if(!selected)return toast('کلاس در دیتابیس پیدا نشد.');await api('/api/admin/students','POST',{fullName:name,username:id,password:pass,classId:selected.id});}else{if(r==='guardian'&&!studentId)return toast('فرزند این حساب والدین را انتخاب کنید.');await api('/api/admin/users','POST',{fullName:name,username:id,password:pass,role:r==='guardian'?'parent':r,studentUsername:studentId});}await refreshCloudStudents();toast('حساب در دیتابیس آنلاین ثبت شد.');render()}catch(e){toast(e.message||'ثبت حساب انجام نشد.')}};
document.querySelectorAll('[data-del-member]').forEach(b=>b.onclick=async()=>{let id=b.dataset.delMember;if(!confirm('این عضو و سوابق وابسته به حساب او از دیتابیس حذف شود؟'))return;try{await api('/api/admin/users/'+encodeURIComponent(id),'DELETE');await refreshCloudStudents();await pullCloudData();toast('حساب از دیتابیس حذف شد.');render()}catch(e){toast(e.message)}});
if($('#publishStory'))$('#publishStory').onclick=()=>{let title=$('#storyTitle').value.trim(),body=$('#storyBody').value.trim(),f=$('#storyFile').files[0];if(!title||!body)return toast('عنوان و توضیحات خبر را وارد کنید.');D.stories.push({id:'s'+Date.now(),title,body,file:f?.name||'',date:new Date().toLocaleDateString('fa-IR'),by:D.user.name});save();toast('خبر در اخبار مدرسه منتشر شد.');render()};
if($('#publishLesson'))$('#publishLesson').onclick=()=>{let title=$('#lessonTitle').value.trim(),description=$('#lessonDesc').value.trim(),file=$('#lessonFile').files[0],link=$('#lessonLink').value.trim();if(!title||!description)return toast('عنوان و متن تدریس را وارد کنید.');if(link&&!/^https?:\/\//i.test(link))return toast('پیوند باید با http:// یا https:// شروع شود.');D.lessons.push({id:'l'+Date.now(),title,description,subject:$('#lessonSubject').value,link,file:file?.name||'',date:new Date().toLocaleDateString('fa-IR')});save();toast('درس منتشر شد.');render()};
if($('#addtask'))$('#addtask').onclick=()=>{let t=prompt('عنوان تکلیف؟');if(!t)return;let sb=prompt('درس؟','عمومی')||'عمومی',du=prompt('مهلت تحویل؟','')||'تعیین نشده';D.tasks.push({id:'t'+Date.now(),title:t,subject:sb,due:du});save();render()};
if($('#files'))$('#files').onchange=e=>{[...e.target.files].forEach(f=>D.files.unshift({name:f.name,kind:fileKind(f)}));save();toast('نام فایل‌ها در همین دستگاه ثبت شد.');render()};
if($('#ask'))$('#ask').onclick=()=>{let t=$('#question').value.trim();if(t){$('#aimsg').innerHTML+=`<div class="bubble mine">${E(t)}</div><div class="bubble">برای یادگیری بهتر، موضوع را مرحله‌به‌مرحله بررسی کن و یک مثال ساده حل کن. این پاسخ نمونه است.</div>`;$('#question').value=''}};
if($('#createGroup'))$('#createGroup').onclick=()=>createRoom('group');if($('#createChannel'))$('#createChannel').onclick=()=>createRoom('channel');
document.querySelectorAll('[data-contact]').forEach(b=>b.onclick=()=>{activeRoom=b.dataset.contact;render()});document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{activeRoom=b.dataset.room;render()});
if($('#contactSearch'))$('#contactSearch').oninput=e=>{let q=e.target.value.trim();document.querySelectorAll('[data-contact]').forEach(b=>b.style.display=b.textContent.includes(q)?'flex':'none')};
if($('#backMain'))$('#backMain').onclick=()=>{page='home';render()};
if($('#sendMessage'))$('#sendMessage').onclick=sendMessage;
if($('#chatText'))$('#chatText').onkeydown=e=>{if(e.key==='Enter')sendMessage()};
if($('#chatFile'))$('#chatFile').onchange=()=>sendMessage(true);
}
function fileKind(f){return f.type.startsWith('image/')?'تصویر':f.type.startsWith('video/')?'ویدئو':f.type.startsWith('audio/')?'ویس':'فایل'}
async function sendMessage(withFile=false){const text=$('#chatText')?.value.trim()||'',f=$('#chatFile')?.files[0],room=rk();if(!text&&!f)return;if(f)return toast('ارسال فایل هنوز فعال نشده است؛ فعلاً فقط پیام متنی عمومی و خصوصی آنلاین است.');if(room==='school-general'||room.startsWith('dm:')){try{await api('/api/messages','POST',{room,content:text});if($('#chatText'))$('#chatText').value='';await loadServerMessages()}catch(e){toast(e.message)}return;}D.messages.push({id:'msg'+Date.now(),room,text,senderName:D.user.name,senderId:D.user.id,time:new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})});save();render();toast('این گروه هنوز به پیام‌رسان آنلاین متصل نشده است.')}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('service-worker.js').catch(()=>{}));
D.user=null;
if(apiToken){
 api('/api/me').then(x=>{
  const u=x.user;
  D.user={id:String(u.username),name:u.fullName,role:u.role,studentId:u.studentUsername||'',cloudId:u.id};
  if(u.role==='admin')return refreshCloudStudents();
 }).then(async()=>{if(D.user){await startCloudSync();if(D.user.role==='admin')await refreshCloudStudents();save();render()}else login()}).catch(()=>{apiToken='';localStorage.removeItem('schoolApiToken');login()});
}else login();
})();
(()=>{
const $=s=>document.querySelector(s), E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let D;try{D=JSON.parse(localStorage.schoolDemo||'{}')}catch{D={}}
Object.assign(D,{tasks:D.tasks||[],files:D.files||[],notices:D.notices||['به سامانه آموزشی مدرسه خوش آمدید'],messages:D.messages||[],lessons:D.lessons||[],members:D.members||[],stories:D.stories||[],rooms:D.rooms||[],theme:D.theme||'light',admin:D.admin||{name:'مدیر',pass:'1234'},classes:D.classes||[{id:'c1',name:'ریاضی',icon:'➗'},{id:'c2',name:'علوم',icon:'🧪'},{id:'c3',name:'فارسی',icon:'📖'},{id:'c4',name:'زبان انگلیسی',icon:'🔤'}]});
D.notices=D.notices.map((n,i)=>typeof n==='string'?{id:'n'+i,text:n}:n);D.stories.forEach((x,i)=>x.id=x.id||'s'+i);D.lessons.forEach((x,i)=>x.id=x.id||'l'+i);D.tasks.forEach((x,i)=>x.id=x.id||'t'+i);D.grades=D.grades||[];D.events=D.events||[];
D.attendance=D.attendance||[];
D.discipline=D.discipline||[];
D.gradeSections=D.gradeSections||['۷۰۱','۷۰۲','۷۰۳','۷۰۴','۸۰۱','۸۰۲','۸۰۳','۹۰۱','۹۰۲','۹۰۳'];
D.messages.forEach((m,i)=>{if(!m.id)m.id='msg-migrated-'+i});

const rk=()=>people().some(m=>m.id===activeRoom)?'dm:'+[D.user.id,activeRoom].sort().join(':'):activeRoom;const people=()=>[{name:D.admin.name,id:'admin',role:'admin'},...D.members];let mtab='members',lf='';
let role='student',page='home',activeRoom='school-general',messengerReturn='home';
const roles={student:'دانش‌آموز',teacher:'معلم',deputy:'ناظم',guardian:'والدین',admin:'مدیر'};
let syncTimer=null,syncReady=false,syncBusy=false,syncDirty=false;
const save=()=>{try{localStorage.schoolDemo=JSON.stringify(D)}catch{alert('فضای ذخیره مرورگر پر شده است. فایل‌های بزرگ را جداگانه بارگذاری کنید.')}if(apiToken&&syncReady&&D.user){clearTimeout(syncTimer);syncTimer=setTimeout(()=>pushCloudData(),900)}};
async function pullCloudData(){
 const r=await api('/api/school-data');
 if(r.data&&typeof r.data==='object'){
  const cloudUser=D.user;
  Object.assign(D,r.data);
  D.user=cloudUser;
  return true;
 }
 return false;
}
async function pushCloudData(){
 if(!apiToken||!syncReady||!D.user||D.user.role!=='admin')return;
 if(syncBusy){syncDirty=true;return;}
 syncBusy=true;
 try{
  do{
   syncDirty=false;
   const copy={...D};delete copy.user;
   await api('/api/school-data','PUT',{data:copy});
  }while(syncDirty);
 }catch(e){console.error('School cloud sync failed:',e);toast('ذخیره‌سازی آنلاین انجام نشد: '+e.message);}
 finally{syncBusy=false;}
}
async function startCloudSync(){
 syncReady=false;
 const existed=await pullCloudData();
 syncReady=true;
 if(!existed&&D.user?.role==='admin')await pushCloudData();
 else{try{localStorage.schoolDemo=JSON.stringify(D)}catch{}}
}

const toast=t=>alert(t);
const isStaff=()=>['teacher','deputy','admin'].includes(D.user?.role);const isAdmin=()=>D.user?.role==='admin';
const roleName=r=>roles[r]||r;
const API='https://sheikh-school-api.mehradsheikhian92.workers.dev';
let apiToken=localStorage.getItem('schoolApiToken')||'';
async function api(path,method='GET',body=null){
 const headers={};
 if(body!==null)headers['Content-Type']='application/json';
 if(apiToken)headers.Authorization='Bearer '+apiToken;
 const res=await fetch(API+path,{method,headers,body:body?JSON.stringify(body):undefined});
 let data={};try{data=await res.json()}catch{}
 if(!res.ok)throw new Error(data.error||'ارتباط با سرور ناموفق بود');
 return data;
}
async function refreshCloudStudents(){
 const data=await api('/api/admin/students');
 const cloud=(data.students||[]).map(x=>({
   id:String(x.username),name:x.full_name,role:'student',
   className:String(x.class_name||''),cloudId:x.id
 }));
 D.members=[...D.members.filter(m=>m.role!=='student'),...cloud];
 save();
}
function login(){
 const adm=role==='admin';
 $('#app').innerHTML=`<div class="login"><section class="art"><div class="logo">ش</div><h1>مدرسه‌ای برای یادگیری، دوستی و پیشرفت</h1><p>سامانه یکپارچه مدرسه شیخ فضل‌الله نوری</p><div class="art-pills"><span role="button" data-pub="edu">🎓 آموزش</span><span role="button" data-pub="comm">💬 ارتباط</span><span role="button" data-pub="news">🌟 اخبار مدرسه</span></div></section><section class="loginbox"><div class="brand"><div class="logo">ش</div><div>مدرسه شیخ فضل‌الله نوری<small>سامانه هوشمند آموزشی</small></div></div><h2>خوش آمدید 👋</h2><p class="small">${adm?'ورود مدیر با حساب آنلاین مدرسه.':'نقش خود را انتخاب و مشخصات ثبت‌شده را وارد کنید.'}</p><div class="roles">${Object.entries(roles).map(([k,v])=>`<button data-role="${k}" class="${role===k?'sel':''}">${v}</button>`).join('')}</div>${adm?`<label>نام کاربری مدیر</label><input class="form" id="id" value="schooladmin" autocomplete="username">`:`<label>نام و نام خانوادگی</label><input class="form" id="name" placeholder="نام و نام خانوادگی"><label>شناسه / کد ورود</label><input class="form" id="id" placeholder="نام کاربری که مدیر ثبت کرده است">${role==='student'?`<label>کلاس شما</label><select class="form" id="loginClass"><option value="">انتخاب کلاس</option>${D.gradeSections.map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('')}</select>`:''}`}<label>رمز عبور</label><input class="form" id="pass" type="password" placeholder="رمز عبور"><button class="btn" id="enter" style="width:100%;margin-top:14px">ورود به سامانه</button><p class="small">حساب دانش‌آموز باید توسط مدیر ثبت شده باشد. برای ورود از دستگاه‌های مختلف، اتصال اینترنت لازم است.</p></section></div>`;
 document.querySelectorAll('[data-role]').forEach(b=>b.onclick=()=>{role=b.dataset.role;login()});
 document.querySelectorAll('[data-pub]').forEach(b=>b.onclick=()=>pub(b.dataset.pub));
 const go2=async()=>{
  const password=$('#pass').value,username=$('#id').value.trim();
  if(!password||!username)return toast('نام کاربری و رمز عبور را وارد کنید.');
  try{
   const data=await api('/api/login','POST',{username,password});
   if(adm&&data.user.role!=='admin')return toast('این حساب، حساب مدیر نیست.');
   if(!adm&&data.user.role!==role)return toast('نقش انتخاب‌شده با حساب شما مطابقت ندارد.');
   if(!adm&&data.user.fullName!==$('#name').value.trim())return toast('نام و نام خانوادگی مطابقت ندارد.');
   if(role==='student'&&String(data.user.className||'')!==$('#loginClass').value)return toast('کلاس انتخاب‌شده با کلاس ثبت‌شده مطابقت ندارد.');
   apiToken=data.token;localStorage.setItem('schoolApiToken',apiToken);
   D.user={id:String(data.user.username),name:data.user.fullName,role:data.user.role,studentId:'',cloudId:data.user.id};
   if(adm)await refreshCloudStudents();
   await startCloudSync();if(adm)await refreshCloudStudents();
   save();page='home';render();
  }catch(e){toast(e.message||'ورود انجام نشد.')}
 };
 $('#enter').onclick=go2;$('#pass').onkeydown=e=>{if(e.key==='Enter')go2()};
}
function pub(k){const L=(a,f)=>a.length?a.map(f).join(''):'<p class="small">هنوز موردی ثبت نشده است.</p>';let t,b;
if(k==='news'){t='🌟 اخبار مدرسه';b=L(D.stories.slice().reverse(),s=>`<div class="row"><div class="grow"><b>${E(s.title)}</b><div class="small">${E(s.body)}</div></div></div>`)}
else if(k==='edu'){t='🎓 آموزش';b=L(D.classes,c=>`<div class="row">${E(c.icon)}　${E(c.name)}</div>`)+'<h4>درس‌های اخیر</h4>'+L(D.lessons.slice(-5).reverse(),l=>`<div class="row"><div class="grow"><b>${E(l.title)}</b><div class="small">${E(l.subject)}</div></div></div>`)}
else{t='💬 ارتباط';b=L(D.rooms,r=>`<div class="row">${r.type==='channel'?'📢':'👥'}　${E(r.name)}</div>`)+'<p class="small">برای گفت‌وگو و ارسال پیام وارد سامانه شوید.</p>'}
const m=document.createElement('div');m.className='modal';m.innerHTML=`<div class="box"><div class="section-head"><h3>${t}</h3><button class="text-btn" id="closePub">بستن ✕</button></div>${b}</div>`;document.body.appendChild(m);m.onclick=e=>{if(e.target===m||e.target.id==='closePub')m.remove()}}
function nav(){return [['home','⌂','خانه'],['stories','✨','اخبار مدرسه'],['classes','🏫','کلاس‌ها'],['lessons','🎓','درس‌ها'],['tasks','📝','تکالیف'],['library','📚','کتابخانه'],['messenger','💬','پیام‌رسان'],['calendar','📅','تقویم'],['grades','📊','کارنامه'],['attendance','🗓️','حضور و غیاب'],['discipline','🧾','موارد انضباطی'],['upload','📎','ارسال فایل'],...(isAdmin()?[['manage','⚙️','مدیریت']]:[])];}
function shell(){return `<div class="shell"><aside class="side"><div class="brand"><div class="logo">ش</div><div>مدرسه شیخ فضل‌الله<small>سامانه آموزشی</small></div></div><nav class="nav">${nav().map(x=>`<button data-page="${x[0]}" class="${page===x[0]?'active':''}">${x[1]}　${x[2]}</button>`).join('')}</nav><div class="user-strip"><span class="avatar">${E((D.user.name||'م').slice(0,1))}</span><div class="grow"><b>${E(D.user.name)}</b><small>${roleName(D.user.role)}</small></div><button id="logout" class="icon">خروج</button></div></aside><main class="main"><header class="top"><b>مدرسه شیخ فضل‌الله نوری</b><div><span class="tag">${roleName(D.user.role)}</span> <button id="theme">☾</button> <button id="logout2">خروج ↪</button></div></header><div id="content"></div></main></div><nav class="bottom">${nav().filter(x=>['home','stories','lessons','messenger','attendance','discipline',isAdmin()?'manage':'tasks'].includes(x[0])).map(x=>`<button data-page="${x[0]}"><span>${x[1]}</span>${x[2]}</button>`).join('')}</nav>`}
function head(t,d){return `<div class="title"><h1>${t}</h1><p>${d}</p></div>`}
function home(){return `${head('سلام '+E(D.user.name)+'! 👋','به فضای یادگیری و ارتباط مدرسه خوش آمدید')}<section class="hero"><h2>با هم یاد می‌گیریم، با هم رشد می‌کنیم 🌟</h2><p>درس‌ها، تکالیف، خبرهای مدرسه و ارتباط با اعضای مدرسه در یک فضای ساده و زیبا.</p><button class="btn" data-go="messenger">ورود به پیام‌رسان اصلی ←</button></section><div class="stats"><div class="stat">👥<b>${D.members.length}</b><small>اعضای ثبت‌شده</small></div><div class="stat">🎓<b>${D.lessons.length}</b><small>درس منتشرشده</small></div><div class="stat">✨<b>${D.stories.length}</b><small>خبر مدرسه</small></div><div class="stat">💬<b>${D.messages.length}</b><small>پیام ثبت‌شده</small></div></div><section class="panel"><h3>دسترسی سریع</h3><div class="quick">${[['lessons','🎓','درس‌ها'],['tasks','📝','تکالیف'],['stories','✨','اخبار مدرسه'],['messenger','💬','پیام‌رسان'],['library','📚','کتابخانه'],['calendar','📅','تقویم'],['grades','📊','کارنامه'],['attendance','🗓️','حضور و غیاب'],['discipline','🧾','انضباط']].map(x=>`<button data-go="${x[0]}"><i>${x[1]}</i><b>${x[2]}</b></button>`).join('')}</div></section><section class="panel section-gap"><div class="section-head"><h3>آخرین اتفاقات مدرسه</h3><button class="text-btn" data-go="stories">همه خبرها</button></div>${D.stories.slice(-3).reverse().map(storyCard).join('')||'<div class="empty-state">هنوز خبری ثبت نشده است.</div>'}</section><section class="panel section-gap"><h3>اطلاعیه‌ها</h3>${D.notices.map(n=>`<div class="row">📣　${E(n.text)}</div>`).join('')||'<p class="small">اطلاعیه‌ای نیست.</p>'}</section>`}
function storyCard(s){return `<article class="story-card"><div class="story-meta">✨ اخبار مدرسه <span>${E(s.date||'')}</span></div><h3>${E(s.title)}</h3><p>${E(s.body)}</p>${s.file?`<div class="file-chip">📎 ${E(s.file)}</div>`:''}${isAdmin()?`<button class="danger" data-del="stories:${s.id}">حذف</button>`:''}</article>`}
function pageView(){let h='';if(page==='home')return home();
if(page==='stories')h=`${head('اخبار مدرسه ✨','خبرها، رویدادها، جشن‌ها و اتفاقات تازه مدرسه')}${isAdmin()?`<section class="panel"><h3>＋ انتشار اتفاق تازه</h3><input class="form" id="storyTitle" placeholder="عنوان خبر یا اتفاق"><textarea class="form" id="storyBody" rows="4" placeholder="توضیحات خبر را بنویسید..."></textarea><input class="form" type="file" id="storyFile" accept="image/*,video/*"><button class="btn" id="publishStory">انتشار در اخبار مدرسه</button></section>`:''}<section class="panel section-gap">${D.stories.slice().reverse().map(storyCard).join('')||'<div class="empty-state">به‌زودی خبرها و اتفاقات مدرسه در این قسمت قرار می‌گیرند.</div>'}</section>`;
else if(page==='manage')h=manageView();
else if(page==='lessons')h=`${head('درس‌های منتشرشده','محتوای آموزشی معلم‌ها برای کلاس‌ها')}${isStaff()?`<section class="panel"><h3>＋ انتشار درس</h3><input class="form" id="lessonTitle" placeholder="عنوان درس"><select class="form" id="lessonSubject">${[...D.classes.map(c=>c.name),'عمومی'].map(x=>`<option>${E(x)}</option>`).join('')}</select><textarea class="form" id="lessonDesc" rows="4" placeholder="متن تدریس و توضیحات..."></textarea><input class="form" id="lessonLink" placeholder="پیوند ویدئو یا محتوای آنلاین (اختیاری)"><input class="form" type="file" id="lessonFile" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx"><button class="btn" id="publishLesson">انتشار درس</button></section>`:''}<section class="panel section-gap">${lf?`<button class="text-btn" data-go="lessons">نمایش همه درس‌ها (فیلتر: ${E(lf)}) ✕</button>`:''}${D.lessons.slice().reverse().filter(l=>!lf||l.subject===lf).map(l=>`<article class="lesson-card"><div class="story-meta">🎓 ${E(l.subject)} <span>${E(l.date||'')}</span></div><h3>${E(l.title)}</h3><p>${E(l.description)}</p>${l.link?`<a href="${E(l.link)}" target="_blank" rel="noopener">مشاهده محتوای آموزشی ↗</a>`:''}${l.file?`<div class="file-chip">📎 ${E(l.file)}</div>`:''}${isAdmin()?`<button class="danger" data-del="lessons:${l.id}">حذف</button>`:''}</article>`).join('')||'<div class="empty-state">هنوز درسی منتشر نشده است.</div>'}</section>`;
else if(page==='classes')h=`${head('کلاس‌های من','درس‌ها و فعالیت‌های آموزشی')}<div class="grid">${D.classes.map(c=>[c.name,c.icon]).map(x=>`<section class="panel"><h3>${x[1]} ${x[0]}</h3><p class="small">محتوای آموزشی، تکلیف و گفت‌وگوی کلاس</p><button class="btn" data-cls="${E(x[0])}">درس‌های این کلاس</button> <button class="btn secondary" data-go="messenger">گفت‌وگوی کلاس</button></section>`).join('')}</div>`;
else if(page==='tasks')h=`${head('تکالیف','تکالیف و پروژه‌های مدرسه')}<section class="panel">${isStaff()?'<button class="btn" id="addtask">＋ تعریف تکلیف جدید</button>':''}${D.tasks.map(t=>`<div class="row"><div class="grow"><b>${E(t.title)}</b><div class="small">${E(t.subject)} · مهلت ${E(t.due)}</div></div><button class="btn" data-go="upload">ارسال پاسخ</button>${isStaff()?`<button class="danger" data-del="tasks:${t.id}">حذف</button>`:''}</div>`).join('')||'<div class="empty-state">تکلیفی ثبت نشده است.</div>'}</section>`;
else if(page==='library')h=`${head('کتابخانه آموزشی','جزوه، ویدئو، صوت و فایل‌های درسی')}<section class="panel"><button class="btn" data-go="upload">بارگذاری منبع</button>${fileRows()}</section>`;
else if(page==='upload')h=`${head('مرکز بارگذاری فایل','تصویر، ویدئو، ویس و اسناد آموزشی')}<section class="panel"><div class="drop"><div style="font-size:38px">☁️</div><strong>انتخاب عکس، ویدئو، ویس یا سند</strong><p class="small">PDF، Word، PowerPoint و فایل‌های رسانه‌ای</p><input id="files" type="file" multiple accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx" class="form"></div><div class="notice">نسخه فعلی فقط نام فایل‌ها را در همین مرورگر ثبت می‌کند. برای انتقال واقعی فایل به مخاطب، اتصال سرور و فضای ذخیره‌سازی لازم است.</div>${fileRows()}</section>`;
else if(page==='messenger')h=messengerView();
else if(page==='calendar')h=calView();
else if(page==='grades')h=gradesView();
else if(page==='attendance')h=attendanceView();
else if(page==='discipline')h=disciplineView();
return h;}
function manageView(){if(!isAdmin())return head('دسترسی محدود','این بخش مخصوص مدیر است');
const T=[['members','👥 اعضا'],['news','✨ اخبار'],['edu','🎓 آموزش'],['comm','💬 ارتباط'],['notices','📣 اطلاعیه'],['settings','⚙️ تنظیمات']];
const del=(c,id)=>`<button class="danger" data-del="${c}:${E(id)}">حذف</button>`;
const row=(t,sub,c,id)=>`<div class="row"><div class="grow"><b>${E(t)}</b><div class="small">${E(sub)}</div></div>${del(c,id)}</div>`;let b='';
if(mtab==='members')b=`<section class="panel"><h3>＋ ثبت عضو جدید</h3><div class="form-grid"><div><label>نام و نام خانوادگی</label><input class="form" id="memberName"></div><div><label>شناسه / کد ورود</label><input class="form" id="memberId"></div><div><label>نقش</label><select class="form" id="memberRole"><option value="student">دانش‌آموز</option><option value="teacher">معلم</option><option value="deputy">ناظم</option><option value="guardian">والدین</option></select></div><div><label>کلاس (برای دانش‌آموز)</label><select class="form" id="memberClass"><option value="">انتخاب کلاس</option>${D.gradeSections.map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('')}</select></div><div><label>فرزند (برای حساب والدین)</label><select class="form" id="guardianStudent"><option value="">انتخاب دانش‌آموز</option>${D.members.filter(m=>m.role==='student').map(m=>`<option value="${E(m.id)}">${E(m.name)} · ${E(m.className||'بدون کلاس')}</option>`).join('')}</select></div><div><label>رمز عبور</label><input class="form" id="memberPass" type="password"></div></div><p class="small">برای ثبت دانش‌آموز، کلاس را انتخاب کنید. برای حساب والدین، فرزند مربوط را مشخص کنید.</p><button class="btn" id="addMember">ثبت عضو</button></section><section class="panel section-gap"><h3>اعضای ثبت‌شده (${D.members.length})</h3>${D.members.map(m=>`<div class="row member-row"><span class="avatar">${E(m.name.slice(0,1))}</span><div class="grow"><b>${E(m.name)}</b><div class="small">${roleName(m.role)} · شناسه: ${E(m.id)}${m.className?' · کلاس '+E(m.className):''}${m.studentId?' · والدِ '+E(D.members.find(x=>x.id===m.studentId)?.name||'دانش‌آموز حذف‌شده'):''}</div></div><button class="danger" data-del-member="${E(m.id)}">حذف</button></div>`).join('')||'<div class="empty-state">عضوی ثبت نشده است.</div>'}</section>`;
else if(mtab==='news')b=`<section class="panel"><h3>＋ انتشار خبر</h3><input class="form" id="storyTitle" placeholder="عنوان"><textarea class="form" id="storyBody" rows="4" placeholder="متن خبر"></textarea><input class="form" type="file" id="storyFile" accept="image/*,video/*"><button class="btn" id="publishStory">انتشار</button></section><section class="panel section-gap"><h3>اخبار منتشرشده (${D.stories.length})</h3>${D.stories.slice().reverse().map(x=>row(x.title,x.date,'stories',x.id)).join('')||'<div class="empty-state">خبری نیست.</div>'}</section>`;
else if(mtab==='edu')b=`<section class="panel"><h3>＋ کلاس / درس جدید</h3><input class="form" id="clsName" placeholder="نام کلاس یا درس"><input class="form" id="clsIcon" placeholder="ایموجی (اختیاری)"><button class="btn" id="addClass">افزودن کلاس</button> <button class="btn secondary" data-go="lessons">انتشار درس ←</button></section><section class="panel section-gap"><h3>کلاس‌ها</h3>${D.classes.map(c=>row(c.icon+' '+c.name,'','classes',c.id)).join('')||'<div class="empty-state">کلاسی نیست.</div>'}</section><section class="panel section-gap"><h3>درس‌های منتشرشده (${D.lessons.length})</h3>${D.lessons.slice().reverse().map(l=>row(l.title,l.subject+' · '+l.date,'lessons',l.id)).join('')||'<div class="empty-state">درسی نیست.</div>'}</section>`;
else if(mtab==='comm')b=`<section class="panel"><h3>مدیریت پیام‌رسان</h3><p class="small">برای ساخت گروه یا کانال، از میان مخاطبین اعضای دلخواه را انتخاب کنید.</p><button class="btn" data-go="messenger">رفتن به پیام‌رسان و ساخت گروه / کانال ←</button></section><section class="panel section-gap"><h3>گروه‌ها و کانال‌ها (${D.rooms.length})</h3>${D.rooms.map(r=>row(r.name,r.type==='channel'?'کانال':'گروه','rooms',r.id)).join('')||'<div class="empty-state">موردی نیست.</div>'}</section>`;
else if(mtab==='notices')b=`<section class="panel"><h3>＋ اطلاعیه جدید</h3><input class="form" id="noticeText" placeholder="متن اطلاعیه"><button class="btn" id="addNotice">افزودن</button></section><section class="panel section-gap">${D.notices.map(n=>row(n.text,'','notices',n.id)).join('')||'<div class="empty-state">اطلاعیه‌ای نیست.</div>'}</section>`;
else b=`<section class="panel"><h3>نام مدیر</h3><input class="form" id="admName" value="${E(D.admin.name)}"><button class="btn" id="saveName">ذخیره نام</button></section><section class="panel section-gap"><h3>تغییر رمز مدیر</h3><input class="form" id="oldPass" type="password" placeholder="رمز فعلی"><input class="form" id="newPass" type="password" placeholder="رمز جدید"><button class="btn" id="savePass">تغییر رمز</button></section>`;
return head('مدیریت مدرسه','اضافه و حذف اعضا، اخبار، آموزش، ارتباط و اطلاعیه‌ها')+`<div class="tabs">${T.map(t=>`<button data-mtab="${t[0]}" class="${mtab===t[0]?'on':''}">${t[1]}</button>`).join('')}</div>`+b}
function calView(){const st=isStaff();return head('تقویم آموزشی','رویدادها و برنامه‌ها')+(st?`<section class="panel"><h3>＋ رویداد جدید</h3><input class="form" id="evTitle" placeholder="عنوان"><input class="form" type="date" id="evDate"><button class="btn" id="addEv">افزودن</button></section>`:'')+`<section class="panel section-gap">${D.events.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(e=>`<div class="row"><div class="grow"><b>${E(e.title)}</b><div class="small">${E(new Date(e.date).toLocaleDateString('fa-IR'))}</div></div>${st?`<button class="danger" data-del="events:${e.id}">حذف</button>`:''}</div>`).join('')||'<div class="empty-state">رویدادی ثبت نشده است.</div>'}</section>`}
function gradesView(){const st=isStaff(),stu=D.members.filter(m=>m.role==='student'),L=st?D.grades:D.grades.filter(g=>g.sid===D.user.id);return head('کارنامه',st?'ثبت و مدیریت نمرات':'نمرات شما')+(st?(stu.length?`<section class="panel"><h3>＋ ثبت نمره</h3><select class="form" id="grStu">${stu.map(m=>`<option value="${E(m.id)}">${E(m.name)} (${E(m.id)})</option>`).join('')}</select><select class="form" id="grSub">${D.classes.map(c=>`<option>${E(c.name)}</option>`).join('')}</select><input class="form" id="grScore" type="number" min="0" max="20" step="0.25" placeholder="نمره از ۲۰"><button class="btn" id="addGr">ثبت نمره</button></section>`:'<section class="panel"><div class="empty-state">ابتدا مدیر باید دانش‌آموز ثبت کند.</div></section>'):'')+`<section class="panel section-gap">${L.slice().reverse().map(g=>`<div class="row"><div class="grow"><b>${E(g.subject)}</b><div class="small">${st?E(g.sname)+' · ':''}${E(g.date)}</div></div><b>${E(g.score)} از ۲۰</b>${st?`<button class="danger" data-del="grades:${g.id}">حذف</button>`:''}</div>`).join('')||'<div class="empty-state">نمره‌ای ثبت نشده است.</div>'}</section>`}

function attendanceView(){
const staff=isStaff();
let records=D.attendance.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
if(!staff){
 const ids=D.user.role==='guardian'?[D.user.studentId].filter(Boolean):[D.user.id];
 records=records.filter(a=>ids.includes(a.sid));
}
return head('حضور و غیاب 🗓️',staff?'ثبت وضعیت حضور دانش‌آموزان هر کلاس':'مشاهده سوابق حضور و غیاب')+
(staff?`<section class="panel"><h3>ثبت حضور و غیاب کلاس</h3><label>کلاس</label><select class="form" id="attClass">${D.gradeSections.map(c=>`<option>${E(c)}</option>`).join('')}</select><label>تاریخ</label><input class="form" id="attDate" type="date" value="${new Date().toISOString().slice(0,10)}"><div id="attStudents"></div><button class="btn" id="saveAttendance">ذخیره حضور و غیاب</button></section>`:'')+
`<section class="panel section-gap"><h3>سوابق ثبت‌شده</h3>${records.length?records.slice().reverse().map(a=>{const m=D.members.find(x=>x.id===a.sid);return `<div class="row"><div class="grow"><b>${E(m?.name||a.sname||'دانش‌آموز')}</b><div class="small">${E(a.className||'')} · ${E(a.date||'')}</div></div><span class="att-status ${a.status==='حاضر'?'present':a.status==='غایب'?'absent':'late'}">${E(a.status)}</span>${staff?`<button class="danger" data-del="attendance:${E(a.id)}">حذف</button>`:''}</div>`}).join(''):'<div class="empty-state">هنوز سابقه‌ای ثبت نشده است.</div>'}</section>`;
}
function disciplineView(){
const staff=isStaff();
let list=D.discipline.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
if(!staff){
 const ids=D.user.role==='guardian'?[D.user.studentId].filter(Boolean):[D.user.id];
 list=list.filter(x=>ids.includes(x.sid));
}
return head('موارد انضباطی 🧾',staff?'ثبت و پیگیری موارد انضباطی دانش‌آموزان':'مشاهده موارد ثبت‌شده برای شما')+
(staff?`<section class="panel"><h3>＋ ثبت مورد انضباطی</h3><label>دانش‌آموز</label><select class="form" id="discStudent">${D.members.filter(m=>m.role==='student').map(m=>`<option value="${E(m.id)}">${E(m.name)} · ${E(m.className||'بدون کلاس')}</option>`).join('')}</select><label>تاریخ</label><input class="form" id="discDate" type="date" value="${new Date().toISOString().slice(0,10)}"><label>نوع مورد</label><select class="form" id="discType"><option>تذکر شفاهی</option><option>تأخیر</option><option>عدم رعایت مقررات</option><option>رفتار نامناسب</option><option>سایر</option></select><label>توضیحات</label><textarea class="form" id="discDesc" rows="4" placeholder="شرح دقیق و محترمانه موضوع و توضیحات لازم..."></textarea><button class="btn" id="saveDiscipline">ثبت مورد انضباطی</button></section>`:'')+
`<section class="panel section-gap"><h3>سوابق انضباطی</h3>${list.length?list.map(x=>{const m=D.members.find(y=>y.id===x.sid);return `<article class="discipline-card"><div class="story-meta"><b>${E(m?.name||x.sname||'دانش‌آموز')} · ${E(x.className||'')}</b><span>${E(x.date||'')}</span></div><span class="tag">${E(x.type)}</span><p>${E(x.description)}</p><small class="small">ثبت‌کننده: ${E(x.by||'کادر مدرسه')}</small>${staff?`<button class="danger" data-del="discipline:${E(x.id)}">حذف</button>`:''}</article>`}).join(''):'<div class="empty-state">مورد انضباطی ثبت نشده است.</div>'}</section>`;
}
function paintAttendanceStudents(){
 const box=$('#attStudents');if(!box)return;
 const cl=$('#attClass').value,dt=$('#attDate').value;
 const students=D.members.filter(m=>m.role==='student'&&m.className===cl);
 box.innerHTML=students.length?students.map(m=>{const old=D.attendance.find(a=>a.sid===m.id&&a.date===dt);return `<div class="row"><div class="grow"><b>${E(m.name)}</b><div class="small">${E(m.className||'')}</div></div><select class="form att-select" data-att-student="${E(m.id)}"><option ${(!old||old.status==='حاضر')?'selected':''}>حاضر</option><option ${old?.status==='غایب'?'selected':''}>غایب</option><option ${old?.status==='تأخیر'?'selected':''}>تأخیر</option></select></div>`}).join(''):'<div class="empty-state">برای این کلاس هنوز دانش‌آموزی ثبت نشده است.</div>';
}
function fileRows(){return D.files.map(f=>`<div class="row">📎 <div class="grow">${E(f.name)}<div class="small">${E(f.kind)}</div></div></div>`).join('')||'<p class="small">هنوز فایلی ثبت نشده است.</p>'}
function messengerView(){const rooms=D.rooms.filter(r=>(r.type==='group'||r.type==='channel')&&(!r.members||r.members.includes(D.user.id)||isAdmin()||r.owner===D.user.id)),contacts=people().filter(m=>m.id!==D.user.id);let room=rooms.find(r=>r.id===activeRoom);let contact=contacts.find(m=>m.id===activeRoom);let title=room?room.name:contact?contact.name:'گفت‌وگوی عمومی مدرسه';let messages=D.messages.filter(m=>m.room===rk());return `${head('پیام‌رسان مدرسه 💬','ارتباط با دانش‌آموزان، معلمان، ناظم و مدیر')}<div class="messenger-layout"><aside class="messenger-list"><div class="section-head"><b>مخاطبین</b><span class="tag">${contacts.length}</span></div><input class="form" id="contactSearch" placeholder="جست‌وجوی مخاطب"><div id="contacts">${contacts.map(m=>`<button class="contact ${activeRoom===m.id?'selected':''}" data-contact="${E(m.id)}"><span class="avatar">${E(m.name.slice(0,1))}</span><span><b>${E(m.name)}</b><small>${roleName(m.role)}</small></span></button>`).join('')||'<p class="small">مخاطبی ثبت نشده است. مدیر می‌تواند اعضا را اضافه کند.</p>'}</div><div class="section-head section-gap"><b>گروه‌ها و کانال‌ها</b><span class="tag">${rooms.length}</span></div>${rooms.map(r=>`<button class="contact ${activeRoom===r.id?'selected':''}" data-room="${r.id}"><span class="avatar">${r.type==='channel'?'📢':'👥'}</span><span><b>${E(r.name)}</b><small>${r.type==='channel'?'کانال':'گروه'} · ${(r.members||[]).length} عضو</small></span></button>`).join('')}<div class="create-room">${isStaff()?'<button class="btn secondary" id="createGroup">＋ ایجاد گروه</button><button class="btn secondary" id="createChannel">＋ ایجاد کانال</button>':''}</div></aside><section class="messenger-chat"><header class="chat-head"><div><b>${E(title)}</b><small>${room?(room.type==='channel'?'کانال مدرسه':'گروه مدرسه'):contact?roleName(contact.role):'فضای عمومی نمایشی'}</small></div><button class="text-btn" id="backMain">بازگشت به صفحه اصلی</button></header><div class="chat" id="chatMessages">${messages.map(messageCard).join('')||'<div class="empty-state">هنوز پیامی در این گفت‌وگو نیست. اولین پیام را بفرستید!</div>'}</div>${room&&room.type==='channel'&&!isStaff()?'<div class="notice">فقط کادر مدرسه در کانال پیام می‌گذارد.</div>':'<div class="compose-tools"><label class="attach-btn" title="پیوست عکس، ویدئو، ویس یا فایل">📎<input type="file" id="chatFile" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx"></label><input class="form" id="chatText" placeholder="پیام خود را بنویسید..."><button class="btn" id="sendMessage">ارسال</button></div>'}<div class="small messenger-note">امکانات ارسال در این پیش‌نمایش محلی هستند؛ برای تحویل واقعی پیام و فایل به سایر گوشی‌ها باید سرور فعال شود.</div></section></div>`}
function messageCard(m){return `<div class="message ${m.senderId===D.user.id?'outgoing':''}"><div class="msg-head"><small>${E(m.senderName||'عضو مدرسه')}</small>${(m.senderId===D.user.id||isAdmin())?`<button class="msg-delete" data-del-message="${E(m.id)}" title="حذف پیام">حذف</button>`:''}</div>${m.text?`<p>${E(m.text)}</p>`:''}${m.file?`<div class="file-chip">${m.kind==='تصویر'?'🖼️':m.kind==='ویدئو'?'🎬':m.kind==='ویس'?'🎙️':'📎'} ${E(m.file)} · ${E(m.kind)}</div>`:''}<time>${E(m.time||'')}</time></div>`}
function render(){document.documentElement.dataset.theme=D.theme;$('#app').innerHTML=shell();document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));$('#logout').onclick=$('#logout2').onclick=()=>{D.user=null;apiToken='';localStorage.removeItem('schoolApiToken');save();login()};$('#theme').onclick=()=>{D.theme=D.theme==='dark'?'light':'dark';save();render()};$('#content').innerHTML=pageView();wire()}
function go(p){lf='';if(p==='messenger')messengerReturn=page;page=p;render()}
function createRoom(type){
const contacts=people().filter(m=>m.id!==D.user.id);
const modal=document.createElement('div');modal.className='modal';
modal.innerHTML=`<div class="box"><div class="section-head"><h3>${type==='channel'?'ایجاد کانال جدید':'ایجاد گروه جدید'}</h3><button class="text-btn" id="cancelRoom">بستن ✕</button></div><label>نام ${type==='channel'?'کانال':'گروه'}</label><input class="form" id="newRoomName" placeholder="نام دلخواه"><label>انتخاب مخاطبین</label><input class="form" id="roomMemberSearch" placeholder="جست‌وجوی مخاطب"><div class="room-picks" id="roomPicks">${contacts.map(m=>`<label class="pick-row"><input type="checkbox" value="${E(m.id)}" ${type==='channel'?'checked':''}><span class="avatar">${E(m.name.slice(0,1))}</span><span><b>${E(m.name)}</b><small>${roleName(m.role)}${m.className?' · '+E(m.className):''}</small></span></label>`).join('')||'<p class="small">هنوز مخاطبی ثبت نشده است.</p>'}</div><button class="btn" id="confirmRoom">ایجاد ${type==='channel'?'کانال':'گروه'}</button></div>`;
document.body.appendChild(modal);
$('#cancelRoom').onclick=()=>modal.remove();
$('#roomMemberSearch').oninput=e=>document.querySelectorAll('.pick-row').forEach(x=>x.style.display=x.textContent.includes(e.target.value)?'flex':'none');
$('#confirmRoom').onclick=()=>{const name=$('#newRoomName').value.trim();if(!name)return toast('نام را وارد کنید.');const members=[...modal.querySelectorAll('#roomPicks input:checked')].map(x=>x.value);if(type==='group'&&!members.length)return toast('حداقل یک مخاطب برای گروه انتخاب کنید.');if(type==='channel'&&!members.length)members.push(...contacts.map(x=>x.id));const id='room-'+Date.now();D.rooms.push({id,name,type,owner:D.user.id,members:[...new Set([...members,D.user.id])]});activeRoom=id;save();modal.remove();render()};
}
function wire(){
if($('#attClass')){paintAttendanceStudents();$('#attClass').onchange=paintAttendanceStudents;$('#attDate').onchange=paintAttendanceStudents;}
if($('#saveAttendance'))$('#saveAttendance').onclick=()=>{const date=$('#attDate').value,cl=$('#attClass').value;if(!date)return toast('تاریخ را انتخاب کنید.');const picks=[...document.querySelectorAll('[data-att-student]')];if(!picks.length)return toast('دانش‌آموزی برای این کلاس ثبت نشده است.');picks.forEach(sel=>{const sid=sel.dataset.attStudent,old=D.attendance.find(a=>a.sid===sid&&a.date===date);const row={id:old?.id||'att'+sid+date,sid,className:cl,date,status:sel.value,by:D.user.name};if(old)Object.assign(old,row);else D.attendance.push(row)});save();toast('حضور و غیاب ذخیره شد.');render()};
if($('#saveDiscipline'))$('#saveDiscipline').onclick=()=>{const sid=$('#discStudent').value,desc=$('#discDesc').value.trim(),date=$('#discDate').value;if(!sid||!desc||!date)return toast('دانش‌آموز، تاریخ و توضیحات را کامل کنید.');const m=D.members.find(x=>x.id===sid);D.discipline.push({id:'d'+Date.now(),sid,sname:m?.name||'',className:m?.className||'',date,type:$('#discType').value,description:desc,by:D.user.name});save();toast('مورد انضباطی ثبت شد.');render()};
document.querySelectorAll('[data-del-message]').forEach(b=>b.onclick=()=>{const id=b.dataset.delMessage;const m=D.messages.find(x=>x.id===id);if(!m||!(m.senderId===D.user.id||isAdmin()))return toast('اجازه حذف این پیام را ندارید.');if(!confirm('این پیام حذف شود؟'))return;D.messages=D.messages.filter(x=>x.id!==id);save();render()});
if($('#addEv'))$('#addEv').onclick=()=>{const t=$('#evTitle').value.trim(),d=$('#evDate').value;if(!t||!d)return toast('عنوان و تاریخ را وارد کنید.');D.events.push({id:'e'+Date.now(),title:t,date:d});save();render()};
if($('#addGr'))$('#addGr').onclick=()=>{const sid=$('#grStu').value,sc=parseFloat($('#grScore').value);if(isNaN(sc)||sc<0||sc>20)return toast('نمره باید بین ۰ تا ۲۰ باشد.');const m=D.members.find(x=>x.id===sid);D.grades.push({id:'g'+Date.now(),sid,sname:m?m.name:'',subject:$('#grSub').value||'عمومی',score:sc,date:new Date().toLocaleDateString('fa-IR')});save();render()};
document.querySelectorAll('#content [data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
document.querySelectorAll('[data-mtab]').forEach(b=>b.onclick=()=>{mtab=b.dataset.mtab;render()});
document.querySelectorAll('[data-cls]').forEach(b=>b.onclick=()=>{lf=b.dataset.cls;page='lessons';render()});
document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const[c,id]=b.dataset.del.split(':');if(!confirm('حذف شود؟'))return;D[c]=D[c].filter(x=>x.id!==id);if(c==='rooms'){D.messages=D.messages.filter(m=>m.room!==id);if(activeRoom===id)activeRoom='school-general'}save();render()});
if($('#addClass'))$('#addClass').onclick=()=>{const n=$('#clsName').value.trim();if(!n)return toast('نام کلاس را وارد کنید.');D.classes.push({id:'c'+Date.now(),name:n,icon:$('#clsIcon').value.trim()||'📘'});save();render()};
if($('#addRoom'))$('#addRoom').onclick=()=>{const n=$('#roomName').value.trim();if(!n)return toast('نام را وارد کنید.');D.rooms.push({id:'room-'+Date.now(),name:n,type:$('#roomType').value,owner:'admin'});save();render()};
if($('#addNotice'))$('#addNotice').onclick=()=>{const t=$('#noticeText').value.trim();if(!t)return toast('متن اطلاعیه را وارد کنید.');D.notices.push({id:'n'+Date.now(),text:t});save();render()};
if($('#saveName'))$('#saveName').onclick=()=>{const n=$('#admName').value.trim();if(!n)return toast('نام نمی‌تواند خالی باشد.');D.admin.name=n;D.user.name=n;save();toast('نام مدیر تغییر کرد.');render()};
if($('#savePass'))$('#savePass').onclick=()=>{const o=$('#oldPass').value,n=$('#newPass').value;if(o!==D.admin.pass)return toast('رمز فعلی نادرست است.');if(n.length<4)return toast('رمز جدید حداقل ۴ نویسه باشد.');D.admin.pass=n;save();toast('رمز مدیر تغییر کرد.');render()};
if($('#addMember'))$('#addMember').onclick=async()=>{let name=$('#memberName').value.trim(),id=$('#memberId').value.trim(),r=$('#memberRole').value,pass=$('#memberPass').value,className=$('#memberClass').value,studentId=$('#guardianStudent').value;if(!name||!id||!pass)return toast('همه اطلاعات عضو را کامل کنید.');if(r==='student'){if(!className)return toast('کلاس دانش‌آموز را انتخاب کنید.');if(pass.length<12)return toast('رمز دانش‌آموز باید حداقل ۱۲ نویسه باشد.');try{const classes=await api('/api/classes');const selected=(classes.classes||[]).find(c=>String(c.name)===String(className));if(!selected)return toast('کلاس در دیتابیس پیدا نشد.');await api('/api/admin/students','POST',{fullName:name,username:id,password:pass,classId:selected.id});await refreshCloudStudents();toast('دانش‌آموز در دیتابیس آنلاین ثبت شد.');render()}catch(e){toast(e.message||'ثبت دانش‌آموز انجام نشد.')}return;}if(id==='admin'||D.members.some(m=>m.id===id))return toast('این شناسه قبلاً ثبت شده است.');if(r==='guardian'&&!studentId)return toast('فرزند این حساب والدین را انتخاب کنید.');D.members.push({name,id,role:r,pass,className:'',studentId:r==='guardian'?studentId:''});save();toast('عضو با موفقیت ثبت شد.');render()};
document.querySelectorAll('[data-del-member]').forEach(b=>b.onclick=()=>{let id=b.dataset.delMember;if(!confirm('این عضو از فهرست مدرسه حذف شود؟'))return;D.members=D.members.filter(m=>m.id!==id);D.grades=D.grades.filter(g=>g.sid!==id);D.attendance=D.attendance.filter(a=>a.sid!==id);D.discipline=D.discipline.filter(a=>a.sid!==id);D.members.filter(m=>m.role==='guardian'&&m.studentId===id).forEach(m=>m.studentId='');save();render()});
if($('#publishStory'))$('#publishStory').onclick=()=>{let title=$('#storyTitle').value.trim(),body=$('#storyBody').value.trim(),f=$('#storyFile').files[0];if(!title||!body)return toast('عنوان و توضیحات خبر را وارد کنید.');D.stories.push({id:'s'+Date.now(),title,body,file:f?.name||'',date:new Date().toLocaleDateString('fa-IR'),by:D.user.name});save();toast('خبر در اخبار مدرسه منتشر شد.');render()};
if($('#publishLesson'))$('#publishLesson').onclick=()=>{let title=$('#lessonTitle').value.trim(),description=$('#lessonDesc').value.trim(),file=$('#lessonFile').files[0],link=$('#lessonLink').value.trim();if(!title||!description)return toast('عنوان و متن تدریس را وارد کنید.');if(link&&!/^https?:\/\//i.test(link))return toast('پیوند باید با http:// یا https:// شروع شود.');D.lessons.push({id:'l'+Date.now(),title,description,subject:$('#lessonSubject').value,link,file:file?.name||'',date:new Date().toLocaleDateString('fa-IR')});save();toast('درس منتشر شد.');render()};
if($('#addtask'))$('#addtask').onclick=()=>{let t=prompt('عنوان تکلیف؟');if(!t)return;let sb=prompt('درس؟','عمومی')||'عمومی',du=prompt('مهلت تحویل؟','')||'تعیین نشده';D.tasks.push({id:'t'+Date.now(),title:t,subject:sb,due:du});save();render()};
if($('#files'))$('#files').onchange=e=>{[...e.target.files].forEach(f=>D.files.unshift({name:f.name,kind:fileKind(f)}));save();toast('نام فایل‌ها در همین دستگاه ثبت شد.');render()};
if($('#ask'))$('#ask').onclick=()=>{let t=$('#question').value.trim();if(t){$('#aimsg').innerHTML+=`<div class="bubble mine">${E(t)}</div><div class="bubble">برای یادگیری بهتر، موضوع را مرحله‌به‌مرحله بررسی کن و یک مثال ساده حل کن. این پاسخ نمونه است.</div>`;$('#question').value=''}};
if($('#createGroup'))$('#createGroup').onclick=()=>createRoom('group');if($('#createChannel'))$('#createChannel').onclick=()=>createRoom('channel');
document.querySelectorAll('[data-contact]').forEach(b=>b.onclick=()=>{activeRoom=b.dataset.contact;render()});document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{activeRoom=b.dataset.room;render()});
if($('#contactSearch'))$('#contactSearch').oninput=e=>{let q=e.target.value.trim();document.querySelectorAll('[data-contact]').forEach(b=>b.style.display=b.textContent.includes(q)?'flex':'none')};
if($('#backMain'))$('#backMain').onclick=()=>{page='home';render()};
if($('#sendMessage'))$('#sendMessage').onclick=sendMessage;
if($('#chatText'))$('#chatText').onkeydown=e=>{if(e.key==='Enter')sendMessage()};
if($('#chatFile'))$('#chatFile').onchange=()=>sendMessage(true);
}
function fileKind(f){return f.type.startsWith('image/')?'تصویر':f.type.startsWith('video/')?'ویدئو':f.type.startsWith('audio/')?'ویس':'فایل'}
function sendMessage(withFile=false){let text=$('#chatText')?.value.trim()||'',f=$('#chatFile')?.files[0];if(!text&&!f)return;D.messages.push({id:'msg'+Date.now(),room:rk(),text,file:f?.name||'',kind:f?fileKind(f):'',senderName:D.user.name,senderId:D.user.id,time:new Date().toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})});save();render()}
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('service-worker.js').catch(()=>{}));
D.user=null;
if(apiToken){
 api('/api/me').then(x=>{
  const u=x.user;
  D.user={id:String(u.username),name:u.fullName,role:u.role,studentId:'',cloudId:u.id};
  if(u.role==='admin')return refreshCloudStudents();
 }).then(async()=>{if(D.user){await startCloudSync();if(D.user.role==='admin')await refreshCloudStudents();save();render()}else login()}).catch(()=>{apiToken='';localStorage.removeItem('schoolApiToken');login()});
}else login();
})();
