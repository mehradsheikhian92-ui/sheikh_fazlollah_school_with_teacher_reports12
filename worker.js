const enc = new TextEncoder();
const cors = {
  "Access-Control-Allow-Origin": "https://sheikh-fazlollah-school-with-teacher-reports12.pages.dev",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Setup-Secret",
  "Access-Control-Max-Age": "86400"
};
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}
function toBase64Url(bytes){let b="";for(const x of bytes)b+=String.fromCharCode(x);return btoa(b).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"")}
function fromBase64Url(v){const b=v.replace(/-/g,"+").replace(/_/g,"/");const p=b+"=".repeat((4-b.length%4)%4);return Uint8Array.from(atob(p),c=>c.charCodeAt(0))}
function randomSalt(){return [...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function hashPassword(password,salt){const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:100000,hash:"SHA-256"},key,256);return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("")}
async function verifyPassword(password,stored){if(!stored||!stored.includes(":"))return false;const [salt,expected]=stored.split(":");return (await hashPassword(password,salt))===expected}
async function makeToken(id,secret){const payload=toBase64Url(enc.encode(JSON.stringify({id,exp:Math.floor(Date.now()/1000)+86400})));const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);const sig=await crypto.subtle.sign("HMAC",key,enc.encode(payload));return payload+"."+toBase64Url(new Uint8Array(sig))}
async function readToken(req,env){const h=req.headers.get("Authorization")||"";if(!h.startsWith("Bearer "))return null;try{const p=h.slice(7).split(".");if(p.length!==2)return null;const key=await crypto.subtle.importKey("raw",enc.encode(env.JWT_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);if(!await crypto.subtle.verify("HMAC",key,fromBase64Url(p[1]),enc.encode(p[0])))return null;const data=JSON.parse(new TextDecoder().decode(fromBase64Url(p[0])));if(!data.id||data.exp<Math.floor(Date.now()/1000))return null;return await env.DB.prepare("SELECT id,full_name,username,role FROM users WHERE id=?").bind(data.id).first()}catch{return null}}
async function body(req){try{return await req.json()}catch{return {}}}
export default {async fetch(request,env){
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 try{
  if(!env.DB||!env.JWT_SECRET||!env.SETUP_SECRET)return reply({success:false,error:"Server configuration incomplete"},500);
  const url=new URL(request.url),path=url.pathname.replace(/\/+$/,"")||"/";
  if(path==="/api/health"&&request.method==="GET"){await env.DB.prepare("SELECT 1").first();return reply({status:"ok",database:"connected",service:"sheikh-school-api"})}
  if(path==="/api/setup-admin"&&request.method==="POST"){
   if(request.headers.get("X-Setup-Secret")!==env.SETUP_SECRET)return reply({success:false,error:"Unauthorized"},401);
   if(await env.DB.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").first())return reply({success:false,error:"Admin already exists"},409);
   const b=await body(request),name=String(b.fullName||"").trim(),username=String(b.username||"").trim(),password=String(b.password||"");
   if(!name||username.length<3||password.length<12)return reply({success:false,error:"نام، نام کاربری حداقل ۳ حرف و رمز حداقل ۱۲ نویسه لازم است"},400);
   const salt=randomSalt(),hash=await hashPassword(password,salt);
   const r=await env.DB.prepare("INSERT INTO users(full_name,username,password_hash,role) VALUES(?,?,?,'admin')").bind(name,username,salt+":"+hash).run();
   return reply({success:true,id:r.meta.last_row_id},201)
  }
  if(path==="/api/login"&&request.method==="POST"){
   const b=await body(request),username=String(b.username||"").trim(),password=String(b.password||"");
   const u=await env.DB.prepare("SELECT u.id,u.full_name,u.username,u.password_hash,u.role,c.name AS class_name FROM users u LEFT JOIN students s ON s.user_id=u.id LEFT JOIN classes c ON c.id=s.class_id WHERE u.username=?").bind(username).first();
   if(!u||!await verifyPassword(password,u.password_hash))return reply({success:false,error:"نام کاربری یا رمز عبور اشتباه است"},401);
   return reply({success:true,token:await makeToken(u.id,env.JWT_SECRET),user:{id:u.id,fullName:u.full_name,username:u.username,role:u.role,className:u.class_name||""}})
  }
  if(path==="/api/me"&&request.method==="GET"){
   const u=await readToken(request,env);if(!u)return reply({success:false,error:"Unauthorized"},401);
   const extra=await env.DB.prepare("SELECT c.name AS class_name FROM students s LEFT JOIN classes c ON c.id=s.class_id WHERE s.user_id=?").bind(u.id).first();
   return reply({success:true,user:{id:u.id,fullName:u.full_name,username:u.username,role:u.role,className:extra?.class_name||""}})
  }
  if(path==="/api/change-password"&&request.method==="POST"){
   const u=await readToken(request,env);if(!u)return reply({success:false,error:"Unauthorized"},401);
   const b=await body(request),old=String(b.oldPassword||""),next=String(b.newPassword||"");
   if(next.length<12||next.length>200)return reply({success:false,error:"رمز جدید باید حداقل ۱۲ نویسه باشد"},400);
   const row=await env.DB.prepare("SELECT password_hash FROM users WHERE id=?").bind(u.id).first();
   if(!row||!await verifyPassword(old,row.password_hash))return reply({success:false,error:"رمز فعلی اشتباه است"},401);
   const salt=randomSalt();await env.DB.prepare("UPDATE users SET password_hash=? WHERE id=?").bind(salt+":"+await hashPassword(next,salt),u.id).run();
   return reply({success:true})
  }
  if(path==="/api/classes"&&request.method==="GET"){
   if(!await readToken(request,env))return reply({success:false,error:"Unauthorized"},401);
   const r=await env.DB.prepare("SELECT id,name FROM classes ORDER BY name").all();return reply({success:true,classes:r.results||[]})
  }
  if(path==="/api/admin/students"&&request.method==="GET"){
   const a=await readToken(request,env);if(!a)return reply({success:false,error:"Unauthorized"},401);if(a.role!=="admin")return reply({success:false,error:"اجازه دسترسی ندارید"},403);
   const r=await env.DB.prepare("SELECT u.id,u.full_name,u.username,s.class_id,c.name AS class_name,u.created_at FROM students s JOIN users u ON u.id=s.user_id LEFT JOIN classes c ON c.id=s.class_id ORDER BY u.id DESC").all();
   return reply({success:true,students:r.results||[]})
  }
  if(path==="/api/admin/students"&&request.method==="POST"){
   const a=await readToken(request,env);if(!a)return reply({success:false,error:"Unauthorized"},401);if(a.role!=="admin")return reply({success:false,error:"اجازه دسترسی ندارید"},403);
   const b=await body(request),name=String(b.fullName||"").trim(),username=String(b.username||"").trim(),password=String(b.password||""),classId=Number(b.classId);
   if(!name||name.length>150||username.length<3||username.length>80||password.length<12||password.length>200||!Number.isSafeInteger(classId)||classId<1)return reply({success:false,error:"اطلاعات نامعتبر است؛ رمز باید حداقل ۱۲ نویسه باشد"},400);
   if(!await env.DB.prepare("SELECT id FROM classes WHERE id=?").bind(classId).first())return reply({success:false,error:"کلاس انتخاب‌شده وجود ندارد"},400);
   const salt=randomSalt(),stored=salt+":"+await hashPassword(password,salt);
   try{const r=await env.DB.batch([
    env.DB.prepare("INSERT INTO users(full_name,username,password_hash,role) VALUES(?,?,?,'student')").bind(name,username,stored),
    env.DB.prepare("INSERT INTO students(user_id,class_id) SELECT id,? FROM users WHERE username=?").bind(classId,username)
   ]);return reply({success:true,message:"دانش‌آموز با موفقیت ثبت شد",id:r[0].meta.last_row_id},201)}
   catch{return reply({success:false,error:"ثبت انجام نشد؛ احتمالاً نام کاربری تکراری است"},409)}
  }
  return reply({success:false,error:"Not found"},404)
 }catch(e){return reply({success:false,error:"Server error"},500)}
}};
