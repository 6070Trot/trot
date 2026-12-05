import {createServer} from "node:http";
import {randomBytes,createHash} from "node:crypto";
import {readFile,mkdir} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {DatabaseSync} from "node:sqlite";
import {page,landing,postsPage,accountPage,adminPage} from "./views.mjs";

const token=()=>randomBytes(32).toString("base64url");
const hash=s=>createHash("sha256").update(s).digest("base64url");
const seconds=()=>Math.floor(Date.now()/1000);
const assetNames=new Set(["index.html","app.js","model.js","catalog.js","exports.js","style.css"]);
const MIME={html:"text/html; charset=utf-8",js:"text/javascript; charset=utf-8",css:"text/css; charset=utf-8"};
class HttpError extends Error {constructor(status,message){super(message);this.status=status;}}
const bad=(status,message)=>{throw new HttpError(status,message);};
function cookies(req){
  return Object.fromEntries((req.headers.cookie??"").split(";").map(x=>x.trim().split(/=(.*)/s,2)).filter(x=>x.length===2));
}
function redirect(res,target){res.writeHead(303,{Location:target}).end();}
const safeReturn=s=>["/studio/","/board","/account"].includes(s)?s:"/account";
function cookie(res,name,value,age,secure){
  res.appendHeader("Set-Cookie",name+"="+value+"; Path=/; HttpOnly; SameSite=Lax; Max-Age="+age+(secure?"; Secure":""));
}
function response(req,res,status,body,type="text/html; charset=utf-8"){
  res.writeHead(status,{"Content-Type":type});
  res.end(req.method==="HEAD"?undefined:body);
}
async function fields(req){
  if(!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers["content-type"]??""))bad(415,"웹사이트 양식을 사용해 주세요.");
  const chunks=[];let length=0;
  for await(const chunk of req){
    length+=chunk.length;
    if(length>32768)bad(413,"입력한 내용이 너무 깁니다.");
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}
function limited(form,key,maximum,required=false){
  const value=(form.get(key)??"").trim();
  if((required&&!value)||Array.from(value).length>maximum)bad(400,"필수 항목과 글자 수를 확인해 주세요.");
  return value;
}
export function mediaLink(input){
  if(!input)return {kind:"",id:""};
  let url;
  try{url=new URL(input);}catch{bad(400,"올바른 YouTube 영상 또는 Google Drive 파일 링크를 입력해 주세요.");}
  if(url.protocol!=="https:"||url.port||url.username||url.password)bad(400,"HTTPS 공유 링크를 입력해 주세요.");
  const segments=url.pathname.split("/").filter(Boolean);
  const id=url.hostname==="youtu.be"?segments[0]:
    ["www.youtube.com","youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(url.hostname)?
      (segments[0]==="watch"?url.searchParams.get("v"):["shorts","embed","live"].includes(segments[0])?segments[1]:null):null;
  if(id&&/^[A-Za-z0-9_-]{11}$/.test(id))return {kind:"youtube",id};
  if(url.hostname==="drive.google.com"){
    const file=segments[0]==="file"&&segments[1]==="d"?segments[2]:segments[0]==="open"?url.searchParams.get("id"):null;
    if(file&&/^[A-Za-z0-9_-]{10,160}$/.test(file)){
      const resource=url.searchParams.get("resourcekey");
      if(resource&&!/^[A-Za-z0-9_-]{1,160}$/.test(resource))bad(400,"Drive 공유 링크의 리소스 키를 확인해 주세요.");
      return {kind:"drive",id:file+(resource?"?resourcekey="+resource:"")};
    }
  }
  bad(400,"YouTube 개별 영상 또는 Google Drive 개별 파일 공유 링크를 입력해 주세요.");
}
export async function createApplication(env=process.env,request=fetch){
  const base=new URL(env.PUBLIC_ORIGIN||"http://127.0.0.1:6080");
  if(!["https:","http:"].includes(base.protocol)||base.pathname!=="/"||base.search||base.hash||base.username||base.password)throw Error("PUBLIC_ORIGIN must be an HTTP(S) origin.");
  const secure=base.protocol==="https:";
  if(!secure&&!["127.0.0.1","localhost"].includes(base.hostname))throw Error("HTTPS is required for a public host.");
  const origin=base.origin, support=Boolean(env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET);
  const admins=new Set((env.ADMIN_EMAILS??"").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean));
  const location=env.DATA_FILE===":memory:"?":memory:":resolve(env.DATA_FILE||"./data/yanadu.sqlite");
  if(location!==":memory:")await mkdir(dirname(location),{recursive:true,mode:0o700});
  const db=new DatabaseSync(location);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL, name TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0, requested INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS oauth (id TEXT PRIMARY KEY, verifier TEXT NOT NULL, return_to TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, author TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL, body TEXT NOT NULL, media_kind TEXT NOT NULL, media_id TEXT NOT NULL, created INTEGER NOT NULL, featured INTEGER NOT NULL DEFAULT 0);
  `);
  const sessionName=secure?"__Host-yanadu_session":"yanadu_session";
  const oauthName=secure?"__Host-yanadu_oauth":"yanadu_oauth";
  const who=req=>{
    const value=cookies(req)[sessionName];
    if(!value||!/^[\w-]{43}$/.test(value))return null;
    const user=db.prepare("SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.id=? AND expires>?").get(hash(value),seconds());
    return user?{...user,admin:admins.has(user.email.toLowerCase())}:null;
  };
  const allowed=user=>Boolean(user&&(user.admin||user.approved));
  const list=category=>db.prepare("SELECT p.*,u.name AS author_name FROM posts p JOIN users u ON u.id=p.author WHERE p.category=? ORDER BY p.created DESC,p.id DESC LIMIT 100").all(category);
  const openLogin=(req,res,to)=>response(req,res,200,page("Google 로그인",accountPage(null,support,to)));
  const finish=(req,res,user,title,content)=>response(req,res,200,page(title,content,user));
  function requireUser(user){if(!user)bad(401,"로그인한 회원만 이용할 수 있습니다.");}
  function requireAdmin(user){if(!user?.admin)bad(403,"관리자만 이용할 수 있습니다.");}

  const server=createServer(async(req,res)=>{
    res.setHeader("Cache-Control","private, no-store");
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");
    res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; frame-src https://www.youtube-nocookie.com https://drive.google.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if(secure)res.setHeader("Strict-Transport-Security","max-age=31536000");
    let user;
    try{
      const url=new URL(req.url,origin), path=url.pathname;
      if(url.origin!==origin||!["GET","HEAD","POST"].includes(req.method))bad(405,"지원하지 않는 요청입니다.");
      if(req.method==="POST"&&req.headers.origin!==origin)bad(403,"이 홈페이지에서 다시 시도해 주세요.");
      user=who(req);
      if(req.method==="POST"){
        if(path==="/logout"){
          if(user)db.prepare("DELETE FROM sessions WHERE id=?").run(hash(cookies(req)[sessionName]));
          cookie(res,sessionName,"",0,secure);return redirect(res,"/");
        }
        if(path==="/account/request"){
          requireUser(user);db.prepare("UPDATE users SET requested=1 WHERE id=? AND approved=0").run(user.id);
          return redirect(res,"/account");
        }
        if(path==="/board"){
          requireUser(user);
          const form=await fields(req), media=mediaLink(limited(form,"link",1000));
          db.prepare("INSERT INTO posts(category,author,title,body,media_kind,media_id,created) VALUES(?,?,?,?,?,?,?)").run("board",user.id,limited(form,"title",100,true),limited(form,"body",4000,true),media.kind,media.id,seconds());
          return redirect(res,"/board");
        }
        if(path==="/admin/member"){
          requireAdmin(user);const form=await fields(req), id=limited(form,"id",255,true), action=form.get("action");
          if(!["approve","revoke"].includes(action))bad(400,"승인 또는 해제를 선택해 주세요.");
          const member=db.prepare("SELECT email FROM users WHERE id=?").get(id);
          if(!member||admins.has(member.email.toLowerCase()))bad(400,"변경할 회원을 확인해 주세요.");
          db.prepare("UPDATE users SET approved=?,requested=0 WHERE id=?").run(action==="approve"?1:0,id);
          return redirect(res,"/admin#members");
        }
        if(path==="/admin/post"){
          requireAdmin(user);const form=await fields(req), category=form.get("category");
          if(!["notice","library","featured"].includes(category))bad(400,"게시 위치를 확인해 주세요.");
          const title=limited(form,"title",100,true), body=limited(form,"body",4000), media=mediaLink(limited(form,"link",1000));
          if(category==="featured"&&media.kind!=="youtube")bad(400,"대표 영상은 YouTube 개별 영상 링크를 입력해 주세요.");
          if(category==="library"&&!media.kind)bad(400,"자료실에 등록할 파일 또는 영상 링크가 필요합니다.");
          db.prepare("INSERT INTO posts(category,author,title,body,media_kind,media_id,created,featured) VALUES(?,?,?,?,?,?,?,?)").run(category,user.id,title,body,media.kind,media.id,seconds(),category==="featured"?1:0);
          return redirect(res,category==="featured"?"/":"/"+category);
        }
        if(path==="/post/delete"){
          requireUser(user);const form=await fields(req),id=Number(form.get("id"));
          const post=Number.isSafeInteger(id)?db.prepare("SELECT * FROM posts WHERE id=?").get(id):null;
          if(!post)bad(404,"글을 찾을 수 없습니다.");
          if(!user.admin&&(post.author!==user.id||post.category!=="board"))bad(403,"이 글을 삭제할 권한이 없습니다.");
          db.prepare("DELETE FROM posts WHERE id=?").run(id);
          return redirect(res,post.category==="featured"?"/admin":"/"+post.category);
        }
        bad(404,"페이지를 찾을 수 없습니다.");
      }
      if(path==="/auth/google"){
        if(!support)bad(503,"Google 로그인이 아직 설정되지 않았습니다.");
        if(req.method==="HEAD")return response(req,res,200,"");
        const state=token(),verifier=token();
        db.prepare("DELETE FROM oauth WHERE expires<=?").run(seconds());
        db.prepare("INSERT INTO oauth VALUES(?,?,?,?)").run(hash(state),verifier,safeReturn(url.searchParams.get("next")),seconds()+600);
        cookie(res,oauthName,state,600,secure);
        const target=new URL("https://accounts.google.com/o/oauth2/v2/auth");
        target.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:origin+"/auth/google/callback",response_type:"code",scope:"openid email profile",state,code_challenge:hash(verifier),code_challenge_method:"S256"});
        return redirect(res,target.toString());
      }
      if(path==="/auth/google/callback"){
        if(req.method!=="GET"||!support)bad(400,"로그인을 다시 시작해 주세요.");
        const state=url.searchParams.get("state"), code=url.searchParams.get("code");
        if(!state||state!==cookies(req)[oauthName]||!code||code.length>4096)bad(400,"로그인이 취소되었거나 만료되었습니다. 다시 시도해 주세요.");
        const flow=db.prepare("DELETE FROM oauth WHERE id=? AND expires>? RETURNING *").get(hash(state),seconds());
        cookie(res,oauthName,"",0,secure);
        if(!flow)bad(400,"로그인 요청이 만료되었습니다. 다시 시작해 주세요.");
        const auth=await request("https://oauth2.googleapis.com/token",{method:"POST",redirect:"error",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:origin+"/auth/google/callback",grant_type:"authorization_code",code_verifier:flow.verifier}),signal:AbortSignal.timeout(12000)});
        if(!auth.ok)bad(502,"Google 로그인 연결에 실패했습니다. 다시 시도해 주세요.");
        const result=await auth.json();
        if(typeof result.access_token!=="string"||!result.access_token)bad(502,"Google 로그인 응답을 확인할 수 없습니다.");
        const profile=await request("https://openidconnect.googleapis.com/v1/userinfo",{redirect:"error",headers:{Authorization:"Bearer "+result.access_token},signal:AbortSignal.timeout(12000)});
        if(!profile.ok)bad(502,"Google 계정 정보를 확인할 수 없습니다.");
        const identity=await profile.json();
        if(identity.email_verified!==true||typeof identity.sub!=="string"||!/^[A-Za-z0-9_-]{1,255}$/.test(identity.sub)||typeof identity.email!=="string"||!identity.email)bad(403,"이메일이 확인된 Google 계정으로 로그인해 주세요.");
        const id=identity.sub,email=identity.email.toLowerCase(),name=(typeof identity.name==="string"?identity.name.trim():"").slice(0,100)||"회원";
        db.prepare("INSERT INTO users(id,email,name,created) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name").run(id,email,name,seconds());
        db.prepare("DELETE FROM sessions WHERE expires<=? OR id=?").run(seconds(),hash(cookies(req)[sessionName]??""));
        const session=token(), days=7*24*3600;
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(hash(session),id,seconds()+days);
        cookie(res,sessionName,session,days,secure);
        return redirect(res,flow.return_to);
      }
      if(path==="/studio")return redirect(res,"/studio/");
      if(path.startsWith("/studio/")){
        const name=path.slice(8)||"index.html";
        if(!assetNames.has(name))bad(404,"파일을 찾을 수 없습니다.");
        if(!allowed(user)){
          if(name!=="index.html")bad(user?403:401,"승인된 회원만 이용할 수 있습니다.");
          return user?redirect(res,"/account"):openLogin(req,res,"/studio/");
        }
        let data=await readFile(new URL("./studio/"+name,import.meta.url));
        if(name==="index.html")data=data.toString("utf8").replace("<head>",'<head><meta name="studio-account" content="'+hash(user.id)+'">').replace("<header>",'<header><a href="/" class="link">홈페이지</a>');
        return response(req,res,200,data,MIME[name.split(".").at(-1)]);
      }
      if(path==="/site.css"||path==="/site.js")return response(req,res,200,await readFile(new URL("."+path,import.meta.url)),MIME[path.split(".").at(-1)]);
      if(path==="/")return finish(req,res,user,"6070 인생트로트",landing(list("featured")[0],list("notice").slice(0,3),list("library").slice(0,3)));
      if(path==="/account")return finish(req,res,user,"회원 및 스튜디오",accountPage(user,support,safeReturn(url.searchParams.get("next"))));
      if(["/board","/library","/notice"].includes(path))return finish(req,res,user,{"board":"자유게시판","library":"음악 자료실","notice":"공지사항"}[path.slice(1)],postsPage(path.slice(1),list(path.slice(1)),user));
      if(path==="/admin"){
        requireAdmin(user);
        const users=db.prepare("SELECT id,email,name,approved,requested FROM users ORDER BY requested DESC,created DESC").all().filter(x=>!admins.has(x.email.toLowerCase()));
        return finish(req,res,user,"관리자",adminPage(users,list("featured")));
      }
      bad(404,"페이지를 찾을 수 없습니다.");
    }catch(error){
      if(res.headersSent){res.end();return;}
      const status=error.status??500;
      if(status===500)console.error("Request failed:",error.name,error.code??"");
      response(req,res,status,page("안내",'<section class="card"><h1>'+status+'</h1><p>'+
        (error.status?error.message:"일시적인 오류가 발생했습니다.")+'</p><a href="/">홈으로</a></section>',user));
    }
  });
  return {server,db};
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename)){
  const app=await createApplication();
  const port=Number(process.env.PORT||6080);
  app.server.listen(port,process.env.HOST||"127.0.0.1",()=>console.log("Yanadu server on port "+port));
}
