const libraryKeys=["music","videos","library"];
const perPage=15;
const selectedPages={music:1,videos:1,library:1};

function mediaUrl(value){
  try {
    const url=new URL(value);
    return url.protocol==="https:"&&!url.username&&!url.password&&!url.port?url:null;
  } catch {return null;}
}
function youtubeVideo(value){
  const url=mediaUrl(value);
  if(!url)return null;
  const parts=url.pathname.split("/").filter(Boolean);
  let id;
  if(url.hostname==="youtu.be")id=parts[0];
  else if(["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(url.hostname)){
    if(parts[0]==="watch")id=url.searchParams.get("v");
    else if(["shorts","embed","live"].includes(parts[0]))id=parts[1];
  }
  if(!id||!/^[A-Za-z0-9_-]{11}$/.test(id))return null;
  const shorts=parts[0]==="shorts";
  return {
    id,shorts,
    watch:"https://www.youtube.com/"+(shorts?"shorts/"+id:"watch?v="+id),
    embed:"https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&playsinline=1"
  };
}
function drivePreview(value){
  const url=mediaUrl(value);
  if(!url||url.hostname!=="drive.google.com")return "";
  const path=/^\/file\/d\/([A-Za-z0-9_-]{10,160})(?:\/|$)/.exec(url.pathname);
  const id=path?.[1]||(url.pathname==="/open"?url.searchParams.get("id"):"");
  if(!id||!/^[A-Za-z0-9_-]{10,160}$/.test(id))return "";
  const resource=url.searchParams.get("resourcekey");
  return "https://drive.google.com/file/d/"+id+"/preview"+
    (resource&&/^[A-Za-z0-9_-]{1,160}$/.test(resource)?"?resourcekey="+resource:"");
}
function pageNumbers(total,current){
  return [...new Set([1,current-1,current,current+1,total])].filter(n=>n>=1&&n<=total).sort((a,b)=>a-b);
}
function make(tag,text="",className=""){
  const el=document.createElement(tag);
  el.textContent=text;
  if(className)el.className=className;
  return el;
}
function external(url,text,className=""){
  const anchor=make("a",text,className);
  anchor.href=url;
  anchor.target="_blank";
  anchor.rel="noopener";
  return anchor;
}
function player(src,title,className=""){
  const frame=make("iframe","",className);
  frame.title=title;
  frame.src=src;
  frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen=true;
  frame.referrerPolicy="strict-origin-when-cross-origin";
  return frame;
}
const activeYouTube=new Map();
function stopYouTube(){
  for(const [slot,cover] of activeYouTube)slot.replaceChildren(cover);
  activeYouTube.clear();
}
function channelCard(channel){
  const url=mediaUrl(channel.channel);
  if(!url||!["youtube.com","www.youtube.com","m.youtube.com"].includes(url.hostname))return null;
  const card=external(url.href,"","channel");
  const image=make("img");
  image.src=channel.banner;
  image.alt="";
  image.width=1707;
  image.height=282;
  const caption=make("div","","channel-body");
  caption.append(make("b",channel.name),make("span","채널 보기"));
  card.append(image,caption);
  return card;
}
function youtubeCard(channel,video){
  const card=make("article","","video-panel"+(video.shorts?" is-shorts":""));
  const slot=make("div","","youtube-slot");
  const cover=make("button","","youtube-cover");
  cover.type="button";
  cover.setAttribute("aria-label",channel.name+(video.shorts?" 쇼츠 재생":" 영상 재생"));
  const thumbnail=make("img");
  thumbnail.src="https://i.ytimg.com/vi/"+video.id+"/hqdefault.jpg";
  thumbnail.alt="";
  thumbnail.loading="lazy";
  thumbnail.addEventListener("error",()=>thumbnail.remove(),{once:true});
  const symbol=make("span","▶","video-play");
  symbol.setAttribute("aria-hidden","true");
  cover.append(thumbnail,symbol);
  cover.onclick=()=>{
    stopYouTube();
    const frame=player(video.embed,channel.name+" YouTube 재생기");
    slot.replaceChildren(frame);
    activeYouTube.set(slot,cover);
    frame.focus();
  };
  slot.append(cover);
  const caption=make("div","","video-caption");
  const captionTitle=make("div");
  captionTitle.append(make("h3",channel.name));
  if(video.shorts)captionTitle.append(make("span","쇼츠","video-kind"));
  caption.append(captionTitle,external(video.watch,"YouTube에서 보기"));
  card.append(slot,caption);
  return card;
}
function renderHome(){
  const channelList=document.getElementById("channel-list");
  const youtubeList=document.getElementById("youtube-list");
  for(const channel of siteContent.channels){
    const card=channelCard(channel);
    if(card)channelList.append(card);
    const video=youtubeVideo(channel.video);
    if(video)youtubeList.append(youtubeCard(channel,video));
  }
  if(!youtubeList.childElementCount)youtubeList.closest("section").hidden=true;
  const notice=document.getElementById("notice-body");
  notice.textContent=siteContent.notices.filter(Boolean).join("\n");
  notice.closest("section").hidden=!notice.textContent;
  for(const key of libraryKeys){
    const label=document.querySelector('[data-library-count="'+key+'"]');
    label.textContent="등록 "+siteContent[key].length+"개";
  }
}
function titleRow(item,index,id){
  const row=make("li","","title-item");
  const body=make("div","","title-row");
  const copy=make("div");
  copy.append(make("span",item.title,"row-title"));
  if(item.type)copy.append(make("span",item.type,"row-note"));
  body.append(make("span",String(index+1).padStart(2,"0"),"row-index"),copy);
  const src=drivePreview(item.url);
  if(src||item.body){
    const action=src&&id!=="library"?"재생기":"자료";
    const button=make("button",action+" 열기","button primary");
    button.type="button";
    button.setAttribute("aria-expanded","false");
    button.onclick=()=>{
      const open=row.querySelector(".entry-content");
      if(open){
        open.remove();
        button.textContent=action+" 열기";
        button.setAttribute("aria-expanded","false");
        return;
      }
      const detail=make("div","","entry-content");
      if(item.body)detail.append(make("p",item.body,"entry-note"));
      if(src){
        const className=id==="music"?"music-frame":id==="library"?"document-frame":"video-frame";
        detail.append(player(src,item.title+" 미리보기",className));
      }
      row.append(detail);
      button.textContent=action+" 닫기";
      button.setAttribute("aria-expanded","true");
    };
    body.append(button);
  }
  row.append(body);
  return row;
}
function renderList(panel,id,focus=false){
  const items=siteContent[id];
  const total=Math.max(1,Math.ceil(items.length/perPage));
  const page=Math.max(1,Math.min(total,selectedPages[id]));
  const first=(page-1)*perPage;
  selectedPages[id]=page;
  panel.querySelector(".list-summary").textContent="등록 "+items.length+"개 · "+page+" / "+total+" 페이지";
  const rows=items.slice(first,first+perPage).map((item,i)=>titleRow(item,first+i,id));
  panel.querySelector(".title-list").replaceChildren(...(rows.length?rows:[make("li","등록된 자료가 없습니다.","empty-row")]));
  const pager=panel.querySelector(".pager");
  pager.replaceChildren();
  pager.hidden=total<=1;
  if(total<=1)return;
  function add(label,target,disabled=false,current=false){
    const button=make("button",label);
    button.type="button";
    button.disabled=disabled;
    if(current)button.setAttribute("aria-current","page");
    if(/^\d+$/.test(label))button.setAttribute("aria-label",label+" 페이지");
    button.onclick=()=>{selectedPages[id]=target;renderList(panel,id,true);};
    pager.append(button);
    if(focus&&current)button.focus({preventScroll:true});
  }
  add("이전",page-1,page===1);
  let previous=0;
  for(const n of pageNumbers(total,page)){
    if(n-previous>1){
      const ellipsis=make("span","…","page-ellipsis");
      ellipsis.setAttribute("aria-hidden","true");
      pager.append(ellipsis);
    }
    add(String(n),n,false,n===page);
    previous=n;
  }
  add("다음",page+1,page===total);
}
function navigate(){
  const anchor=location.hash.slice(1);
  const page=libraryKeys.includes(anchor)?anchor:"home";
  if(page!=="home")stopYouTube();
  for(const panel of document.querySelectorAll("[data-panel]")){
    panel.hidden=panel.dataset.panel!==page;
    if(panel.hidden)for(const details of panel.querySelectorAll(".entry-content"))details.remove();
    else if(page!=="home")renderList(panel,page);
  }
  for(const link of document.querySelectorAll("[data-page]")){
    if(link.dataset.page===page&&anchor!=="notices")link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
  if(anchor==="notices")document.getElementById("notices").scrollIntoView();
  else window.scrollTo(0,0);
}
if(typeof document!=="undefined"){
  renderHome();
  window.addEventListener("hashchange",navigate);
  navigate();
}