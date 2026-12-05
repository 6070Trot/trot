const h=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const titles={board:"자유게시판",notice:"공지사항",library:"음악 자료실"};
const channels=[
 ["트로트PD","https://www.youtube.com/@trotpd"],
 ["운영 채널 2","https://www.youtube.com/channel/UChETaTGP7jI3uG-RKK1Hdtw"],
 ["운영 채널 3","https://www.youtube.com/channel/UC6cE2ttUdmgl09TKjFJkHew"]
];
const external=(url,label)=>'<a href="'+h(url)+'" target="_blank" rel="noopener">'+h(label)+'</a>';
const date=s=>new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",year:"numeric",month:"long",day:"numeric"}).format(s*1000);
const remove=id=>'<form method="post" action="/post/delete" data-confirm="이 글을 삭제할까요?"><input type="hidden" name="id" value="'+id+'"><button class="quiet" type="submit">삭제</button></form>';
function media(post){
  const {media_kind:kind,media_id:id}=post;
  if(kind==="youtube")return '<iframe class="player video" title="'+h(post.title)+' YouTube 영상" src="https://www.youtube-nocookie.com/embed/'+h(id)+'" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe><div class="media-link">'+external("https://www.youtube.com/watch?v="+id,"YouTube에서 보기")+'</div>';
  if(kind==="drive"){
    const [file,query=""]=id.split("?");
    const path="https://drive.google.com/file/d/"+file;
    const suffix=query?"?"+query:"";
    return '<iframe class="player drive" title="'+h(post.title)+' Google Drive 음악 미리보기" src="'+h(path+"/preview"+suffix)+'" loading="lazy" allow="autoplay"></iframe><div class="media-link">'+external(path+"/view"+suffix,"Google Drive에서 열기")+'</div>';
  }
  return "";
}
function postCard(post,user=null){
  return '<article class="card post"><h2>'+h(post.title)+'</h2><p class="meta">'+h(post.author_name)+' · '+date(post.created)+'</p>'+
    (post.body?'<p class="body-text">'+h(post.body)+'</p>':'')+media(post)+
    (user&&(user.admin||(post.category==="board"&&post.author===user.id))?remove(post.id):"")+'</article>';
}
export function page(title,content,user=null){
  const nav=[["/","홈"],["/board","자유게시판"],["/notice","공지사항"],["/library","음악 자료실"]];
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="6070 인생트로트의 음악, 유튜브 채널, 작사·작곡 스튜디오"><title>'+h(title)+' | 6070 인생트로트</title><link rel="stylesheet" href="/site.css"><script src="/site.js" defer></script></head><body>'+
    '<a class="skip" href="#main">본문으로</a><header class="site-header"><div class="wrap header-inner"><a class="brand" href="/"><span class="mark" aria-hidden="true">♫</span><span>6070 인생트로트</span></a><nav aria-label="주 메뉴">'+nav.map(([url,label])=>'<a href="'+url+'">'+label+'</a>').join("")+
    (user?.admin?'<a href="/admin">관리자</a>':'')+'</nav><div class="header-actions">'+(user?'<a href="/account" class="account">내 계정</a>':'')+'<a class="button gold" href="/studio/">스튜디오 실행</a></div></div></header>'+
    '<main id="main" class="wrap">'+content+'</main><footer class="site-footer"><div class="wrap"><strong>6070 인생트로트</strong><span>yanadu.com</span></div></footer></body></html>';
}
export function landing(featured,notices,library){
  return '<section class="hero"><div class="hero-copy"><h1>6070 인생트로트</h1><p>추억을 담은 노래를 듣고, 당신의 이야기를 한 곡으로 만들어 보세요.</p><div class="actions"><a class="button gold" href="/library">음악 듣기</a><a class="button" href="/studio/">작사·작곡 스튜디오</a></div></div><div class="record" aria-hidden="true"><span></span></div></section>'+
    '<section class="home-section"><h2>유튜브 채널</h2>'+
    (featured?'<article class="card featured"><h3>'+h(featured.title)+'</h3>'+media(featured)+(featured.body?'<p class="body-text">'+h(featured.body)+'</p>':'')+'</article>':'')+
    '<div class="channel-grid">'+channels.map(([name,url])=>'<article class="card channel"><span class="play-icon" aria-hidden="true">▶</span><h3>'+name+'</h3>'+external(url,"채널 보기")+'</article>').join("")+'</div></section>'+
    '<div class="two"><section class="home-section"><div class="section-title"><h2>음악 자료실</h2><a href="/library">전체 보기</a></div>'+
    (library.length?library.map(x=>postCard(x)).join(""):'<p class="card muted">등록된 음악이 없습니다.</p>')+'</section>'+
    '<section class="home-section"><div class="section-title"><h2>공지사항</h2><a href="/notice">전체 보기</a></div>'+
    (notices.length?notices.map(x=>'<article class="card post"><h3>'+h(x.title)+'</h3><p class="meta">'+date(x.created)+'</p><p class="body-text">'+h(x.body.slice(0,220))+'</p></article>').join(""):'<p class="card muted">등록된 공지가 없습니다.</p>')+'</section></div>';
}
function postForm(action,isAdmin=false){
  return '<form class="form" method="post" action="'+action+'">'+
    (isAdmin?'<label>게시 위치<select name="category"><option value="featured">메인 대표 영상</option><option value="notice">공지사항</option><option value="library">음악 자료실</option></select></label>':'')+
    '<label>제목<input name="title" maxlength="100" required></label><label>내용<textarea name="body" maxlength="4000" '+(isAdmin?'':'required')+' rows="5"></textarea></label>'+
    '<label>YouTube 영상 또는 Google Drive 파일 링크<input name="link" type="url" maxlength="1000" placeholder="https://"></label><div><button class="gold">등록</button></div></form>';
}
export function postsPage(category,posts,user){
  return '<div class="page-heading"><h1>'+titles[category]+'</h1></div>'+
    (category==="board"?user?'<details class="card"><summary>글 쓰기</summary>'+postForm("/board")+'</details>':'<div class="card prompt"><span>회원은 로그인 후 글을 쓸 수 있습니다.</span><a class="button" href="/account?next=%2Fboard">글쓰기 로그인</a></div>':'')+
    (posts.length?posts.map(x=>postCard(x,user)).join(""):'<p class="card muted">등록된 글이 없습니다.</p>');
}
export function accountPage(user,enabled,next){
  if(!user)return '<section class="card narrow"><h1>Google로 로그인</h1><p>처음 로그인하면 회원 계정이 만들어집니다. 스튜디오를 이용하려면 로그인 후 사용을 신청해 주세요.</p>'+
    (enabled?'<a class="button gold" href="/auth/google?next='+encodeURIComponent(next)+'">Google 계정으로 계속</a>':'<p class="muted">Google 로그인 연결을 준비 중입니다.</p>')+'</section>';
  const status=user.admin?"관리자":user.approved?"승인 완료":user.requested?"관리자 승인 대기":"미신청";
  return '<section class="card narrow"><h1>'+h(user.name)+'님의 계정</h1><p>'+h(user.email)+'</p><h2>스튜디오 이용 상태</h2><p class="badge">'+status+'</p>'+
    (user.admin||user.approved?'<p><a class="button gold" href="/studio/">스튜디오 열기</a></p>':
    user.requested?'<p>관리자가 신청을 승인하면 스튜디오를 열 수 있습니다.</p>':'<form method="post" action="/account/request"><button class="gold">스튜디오 사용 신청</button></form>')+
    '<form class="logout" method="post" action="/logout"><button class="quiet">로그아웃</button></form></section>';
}
export function adminPage(users,featured){
  return '<div class="page-heading"><h1>사이트 관리</h1></div><section class="card"><h2>대표 영상·공지·자료 등록</h2><p class="muted">구글 드라이브 음악은 공개 재생이 가능한 파일 공유 링크를 사용하세요. 가장 최근에 등록한 대표 영상이 홈에 표시됩니다.</p>'+
    postForm("/admin/post")+'</section><section class="card" id="members"><h2>스튜디오 사용 승인</h2>'+
    (users.length?'<div class="table"><table><thead><tr><th scope="col">회원</th><th scope="col">상태</th><th scope="col">권한 변경</th></tr></thead><tbody>'+
      users.map(u=>'<tr><td>'+h(u.name)+'<br><span class="meta">'+h(u.email)+'</span></td><td>'+(u.approved?"승인 완료":u.requested?"승인 대기":"미신청")+
      '</td><td><form method="post" action="/admin/member"><input type="hidden" name="id" value="'+h(u.id)+'"><button name="action" value="'+(u.approved?"revoke":"approve")+'">'+(u.approved?"권한 해제":"승인")+'</button></form></td></tr>').join("")+
    '</tbody></table></div>':'<p class="muted">가입한 회원이 없습니다.</p>')+'</section>'+
    (featured.length?'<section class="card"><h2>등록된 대표 영상</h2>'+featured.map(x=>'<div class="prompt"><span>'+h(x.title)+'</span>'+remove(x.id)+'</div>').join("")+'</section>':'');
}