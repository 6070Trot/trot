import assert from "node:assert/strict";
import {once} from "node:events";
import {createApplication,mediaLink} from "./server.mjs";
const publicOrigin="http://127.0.0.1:6080";
let person;
const mockGoogle=async (url,options)=>{
  if(url.includes("/token")){
    assert.equal(options.body.get("redirect_uri"),publicOrigin+"/auth/google/callback");
    assert.ok(options.body.get("code_verifier"));
    assert.ok(options.body.get("code"));
    return Response.json({access_token:"test-only-access-token"});
  }
  assert.equal(url,"https://openidconnect.googleapis.com/v1/userinfo");
  assert.equal(options.headers.Authorization,"Bearer test-only-access-token");
  return Response.json(person);
};
const app=await createApplication({DATA_FILE:":memory:",PUBLIC_ORIGIN:publicOrigin,GOOGLE_CLIENT_ID:"test-id",GOOGLE_CLIENT_SECRET:"test-secret",ADMIN_EMAILS:"owner@example.test"},mockGoogle);
app.server.listen(0,"127.0.0.1");
await once(app.server,"listening");
const local="http://127.0.0.1:"+app.server.address().port;
const get=(path,cookie="")=>fetch(local+path,{redirect:"manual",headers:{Cookie:cookie}});
const post=(path,cookie,values={},origin=publicOrigin)=>fetch(local+path,{method:"POST",redirect:"manual",headers:{Cookie:cookie,Origin:origin},body:new URLSearchParams(values)});
const setCookie=(res,name)=>res.headers.getSetCookie().find(x=>x.startsWith(name+"="))?.split(";")[0];
async function signIn(profile,next="/studio/"){
  person=profile;
  const begin=await get("/auth/google?next="+encodeURIComponent(next));
  assert.equal(begin.status,303);
  const auth=new URL(begin.headers.get("location"));
  assert.equal(auth.hostname,"accounts.google.com");
  assert.equal(auth.searchParams.get("code_challenge_method"),"S256");
  const state=auth.searchParams.get("state"), cookie=setCookie(begin,"yanadu_oauth");
  const callback="/auth/google/callback?code=valid-code&state="+state;
  assert.equal((await get(callback)).status,400);
  const response=await get(callback,cookie);
  assert.equal((await get(callback,cookie)).status,400);
  return response;
}
try{
  const homepage=await (await get("/")).text();
  assert.match(homepage,/trotpd/);assert.match(homepage,/UChETaTGP7jI3uG-RKK1Hdtw/);assert.match(homepage,/UC6cE2ttUdmgl09TKjFJkHew/);
  assert.match(await (await get("/studio/")).text(),/Google로 로그인/);
  assert.equal((await get("/studio/app.js")).status,401);
  assert.equal((await post("/board","",{title:"hello",body:"anon"})).status,401);
  assert.equal((await get("/admin")).status,403);
  const ownerLogin=await signIn({sub:"owner",email:"owner@example.test",email_verified:true,name:"운영자"},"https://other.example");
  assert.equal(ownerLogin.headers.get("location"),"/account");
  const owner=setCookie(ownerLogin,"yanadu_session");
  assert.match(ownerLogin.headers.get("set-cookie"),/HttpOnly/);
  assert.equal((await get("/admin",owner)).status,200);
  const memberLogin=await signIn({sub:"member",email:"member@example.test",email_verified:true,name:"회원"});
  const member=setCookie(memberLogin,"yanadu_session");
  assert.equal((await get("/studio/",member)).headers.get("location"),"/account");
  assert.equal((await get("/studio/app.js",member)).status,403);
  assert.equal((await post("/account/request",member)).status,303);
  assert.match(await (await get("/admin",owner)).text(),/승인 대기/);
  assert.equal((await post("/admin/member",member,{id:"member",action:"approve"})).status,403);
  assert.equal((await post("/admin/member",owner,{id:"member",action:"approve"},"https://other.example")).status,403);
  assert.equal((await post("/admin/member",owner,{id:"member",action:"approve"})).status,303);
  const studio=await (await get("/studio/",member)).text(), otherStudio=await (await get("/studio/",owner)).text();
  const scope=x=>x.match(/name="studio-account" content="([^"]+)"/)?.[1];
  assert.ok(scope(studio));assert.notEqual(scope(studio),scope(otherStudio));
  for(const file of ["app.js","model.js","style.css","exports.js","catalog.js"])assert.equal((await get("/studio/"+file,member)).status,200);
  assert.equal((await post("/board",member,{title:"<친목>",body:"가나다",link:"https://youtu.be/abc12345678"})).status,303);
  const board=await (await get("/board")).text();
  assert.match(board,/&lt;친목&gt;/);assert.match(board,/youtube-nocookie.com\/embed\/abc12345678/);
  assert.equal((await post("/admin/post",member,{category:"notice",title:"금지"})).status,403);
  assert.equal((await post("/admin/post",owner,{category:"notice",title:"공지 테스트"})).status,303);
  assert.match(await (await get("/notice")).text(),/공지 테스트/);
  assert.equal((await post("/admin/post",owner,{category:"library",title:"음악 테스트",link:"https://drive.google.com/file/d/1234567890abc/view?resourcekey=0-test"})).status,303);
  assert.match(await (await get("/library")).text(),/1234567890abc\/preview\?resourcekey=0-test/);
  assert.equal((await post("/admin/post",owner,{category:"featured",title:"대표 영상 테스트",link:"https://www.youtube.com/watch?v=abc12345678"})).status,303);
  assert.match(await (await get("/")).text(),/대표 영상 테스트/);
  assert.throws(()=>mediaLink("https://youtube.com.example.invalid/watch?v=abc12345678"));
  assert.equal((await post("/post/delete",member,{id:"2"})).status,403);
  assert.equal((await post("/post/delete",member,{id:"1"})).status,303);
  assert.doesNotMatch(await (await get("/board")).text(),/친목/);
  assert.equal((await post("/admin/member",owner,{id:"member",action:"revoke"})).status,303);
  assert.equal((await get("/studio/app.js",member)).status,403);
  assert.equal((await post("/logout",owner)).status,303);
  assert.equal((await get("/admin",owner)).status,403);
  const denied=await signIn({sub:"unverified",email:"owner@example.test",email_verified:false});
  assert.equal(denied.status,403);
  app.db.close();
  console.log("PASS: public pages, OAuth State/PKCE, login, permissions, approval/revocation, member board, media embeds, logout");
}finally{
  await new Promise(resolve=>app.server.close(resolve));
}