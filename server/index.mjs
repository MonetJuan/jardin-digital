import { createServer } from 'node:http';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
const port = Number(process.env.PORT || 3000);
const dbFile = resolve(process.env.DATA_FILE || 'data/garden.json');
const root = resolve(process.env.STATIC_DIR || 'dist');
const secret = process.env.JWT_SECRET || randomBytes(32).toString('hex');
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) throw Error('Configure JWT_SECRET');
const seed = [
 {id:'1',title:'Aprender a mirar',tag:'Reflexión',body:'A veces una idea necesita tiempo. Escribir es una forma de volver a mirar lo cotidiano.',author:'Jardín digital',owner:null,created:'2026-11-21'},
 {id:'2',title:'Un cuaderno sin prisa',tag:'Escritura',body:'Guardar una nota breve puede ser el principio de una conversación con nuestro yo del futuro.',author:'Jardín digital',owner:null,created:'2026-11-23'},
 {id:'3',title:'La música y el silencio',tag:'Música',body:'El silencio también forma parte de una melodía. No todo espacio tiene que estar lleno.',author:'Jardín digital',owner:null,created:'2026-11-25'}];
mkdirSync(dirname(dbFile),{recursive:true});
let db=existsSync(dbFile)?JSON.parse(readFileSync(dbFile,'utf8')):{users:[],posts:seed};
function save(){writeFileSync(dbFile,JSON.stringify(db,null,2));}
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(value));};
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const sign=x=>createHmac('sha256',secret).update(x).digest('base64url');
function token(user){const data=b64({alg:'HS256',typ:'JWT'})+'.'+b64({sub:user.id,exp:Math.floor(Date.now()/1000)+3600});return data+'.'+sign(data);}
function current(req){try{const [h,p,s,...rest]=(req.headers.authorization||'').replace(/^Bearer /,'').split('.');if(rest.length||!s)return null;const a=Buffer.from(s),b=Buffer.from(sign(h+'.'+p));if(a.length!==b.length||!timingSafeEqual(a,b))return null;const claims=JSON.parse(Buffer.from(p,'base64url'));if(claims.exp<=Date.now()/1000)return null;return db.users.find(u=>u.id===claims.sub)||null;}catch{return null;}}
const publicUser=({id,name,email})=>({id,name,email});
function hash(password,salt){return scryptSync(password,salt,64).toString('hex');}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>32000)throw Object.assign(Error('Solicitud demasiado grande'),{status:413});}try{const parsed=JSON.parse(raw||'{}');if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error();return parsed;}catch{throw Object.assign(Error('JSON inválido'),{status:400});}}
const clean=(x,max)=>typeof x==='string'?x.trim().slice(0,max):'';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png'};
createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');const path=url.pathname, method=req.method;
 if(path==='/api/health')return json(res,200,{ok:true});
 if(path==='/api/auth/register'&&method==='POST'){
  const v=await body(req),name=clean(v.name,60),email=clean(v.email,120).toLowerCase(),password=v.password;
  if(!name||!/^\S+@\S+\.\S+$/.test(email)||typeof password!=='string'||password.length<8||password.length>128)return json(res,400,{message:'Completa los datos y usa una contraseña de 8 a 128 caracteres.'});
  if(db.users.some(u=>u.email===email))return json(res,409,{message:'Este correo ya está registrado.'});
  const salt=randomBytes(16).toString('hex'),user={id:randomUUID(),name,email,salt,password:hash(password,salt)};db.users.push(user);save();return json(res,201,{user:publicUser(user),token:token(user)});
 }
 if(path==='/api/auth/login'&&method==='POST'){
  const v=await body(req),user=db.users.find(u=>u.email===clean(v.email,120).toLowerCase());
  if(!user||typeof v.password!=='string'||v.password.length>128||!timingSafeEqual(Buffer.from(user.password,'hex'),Buffer.from(hash(v.password,user.salt),'hex')))return json(res,401,{message:'Correo o contraseña incorrectos.'});
  return json(res,200,{user:publicUser(user),token:token(user)});
 }
 if(path==='/api/posts'&&method==='GET'){
  const tag=url.searchParams.get('tag');return json(res,200,{posts:db.posts.filter(p=>!tag||p.tag===tag)});
 }
 if(path==='/api/auth/me'||path==='/api/my-posts'||(path==='/api/posts'&&method==='POST')||path.startsWith('/api/posts/')){
  const user=current(req);if(!user)return json(res,401,{message:'Inicia sesión para continuar.'});
  if(path==='/api/auth/me'&&method==='GET')return json(res,200,{user:publicUser(user)});
  if(path==='/api/my-posts'&&method==='GET')return json(res,200,{posts:db.posts.filter(p=>p.owner===user.id)});
  let post;
  if(path.startsWith('/api/posts/')){post=db.posts.find(p=>p.id===path.split('/')[3]);if(!post)return json(res,404,{message:'Publicación no encontrada.'});if(post.owner!==user.id)return json(res,403,{message:'Solo el autor puede modificar esta publicación.'});}
  if(method==='DELETE'&&post){db.posts=db.posts.filter(p=>p.id!==post.id);save();return json(res,200,{id:post.id,deleted:true});}
  if((method==='POST'&&path==='/api/posts')||(method==='PUT'&&post)){
   const v=await body(req),title=clean(v.title,100),tag=clean(v.tag,40),text=clean(v.body,4000);
   if(!title||!tag||!text)return json(res,400,{message:'Título, etiqueta y contenido son obligatorios.'});
   const data={title,tag,body:text};if(post){Object.assign(post,data);save();return json(res,200,{post});}
   post={...data,id:randomUUID(),author:user.name,owner:user.id,created:new Date().toISOString().slice(0,10)};db.posts.unshift(post);save();return json(res,201,{post});
  }
 }
 if(path.startsWith('/api/'))return json(res,404,{message:'Ruta no encontrada.'});
 const file=resolve(root,'.'+path);if(file!==root&&!file.startsWith(root+'/'))return json(res,403,{message:'Acceso denegado.'});
 const target=path==='/'||!extname(file)?resolve(root,'index.html'):file;
 if(!existsSync(target))return json(res,404,{message:'Archivo no encontrado. Ejecute npm run build.'});
 res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});res.end(readFileSync(target));
}catch(e){console.error(e.message);json(res,e.status||500,{message:e.status?e.message:'Error interno del servidor.'});}}).listen(port,'0.0.0.0',()=>console.log('Jardín digital: http://localhost:'+port));
