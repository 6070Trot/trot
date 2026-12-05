function mediaLink(input) {
  let url;
  try { url=new URL(input); } catch { return null; }
  if(url.protocol!=="https:"||url.port||url.username||url.password)return null;
  const segments=url.pathname.split("/").filter(Boolean);
  const videoId=url.hostname==="youtu.be"?segments[0]:
    ["youtube.com","www.youtube.com","m.youtube.com","www.youtube-nocookie.com"].includes(url.hostname)?
      (segments[0]==="watch"?url.searchParams.get("v"):["embed","shorts","live"].includes(segments[0])?segments[1]:null):null;
  if(videoId&&/^[\w-]{11}$/.test(videoId)){
    return {label:"YouTube에서 보기",action:"영상 재생",className:"video",frame:"https://www.youtube-nocookie.com/embed/"+videoId+"?autoplay=1",link:"https://www.youtube.com/watch?v="+videoId};
  }
  if(url.hostname!=="drive.google.com")return null;
  const file=segments[0]==="file"&&segments[1]==="d"?segments[2]:segments[0]==="open"?url.searchParams.get("id"):null;
  if(!file||!/^[\w-]{10,160}$/.test(file))return null;
  const key=url.searchParams.get("resourcekey");
  if(key&&!/^[\w-]{1,160}$/.test(key))return null;
  const base="https://drive.google.com/file/d/"+file, suffix=key?"?resourcekey="+encodeURIComponent(key):"";
  return {label:"Google Drive에서 열기",action:"Drive 재생기 열기",className:"drive",frame:base+"/preview"+suffix,link:base+"/view"+suffix};
}
function node(tag,text="",className=""){
  const element=document.createElement(tag);
  element.textContent=text;
  if(className)element.className=className;
  return element;
}
function mediaCard(item,media){
  const card=node("article","","card post");
  const title=String(item.title||"제목 없음");
  card.append(node("h3",title));
  if(item.description)card.append(node("p",item.description,"body-text"));
  const playerSlot=node("div","","player-slot");
  const bar=node("div","","actions");
  const load=node("button",media.action,"gold");
  load.type="button";
  load.setAttribute("aria-label",title+" "+media.action);
  load.onclick=()=>{
    const frame=node("iframe","","player "+media.className);
    frame.src=media.frame;
    frame.title=title+" 재생기";
    frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen=true;
    frame.referrerPolicy="strict-origin-when-cross-origin";
    playerSlot.replaceChildren(frame);
    load.hidden=true;
    frame.focus();
  };
  const external=node("a",media.label);
  external.href=media.link;
  external.target="_blank";
  external.rel="noopener";
  bar.append(load,external);
  card.append(playerSlot,bar);
  return card;
}
function renderMedia(id,items,onlyVideo=false){
  const cards=[];
  for(const item of items){
    if(!item||typeof item!=="object")continue;
    const media=mediaLink(item.url);
    if(media&&(!onlyVideo||media.className==="video"))cards.push(mediaCard(item,media));
  }
  if(cards.length)document.getElementById(id).replaceChildren(...cards);
}
function renderNotices(items){
  const cards=[];
  for(const item of items){
    if(!item?.title)continue;
    const card=node("article","","card post");
    card.append(node("h3",item.title));
    if(item.date)card.append(node("p",item.date,"meta"));
    if(item.body)card.append(node("p",item.body,"body-text"));
    cards.push(card);
  }
  if(cards.length)document.getElementById("notice-list").replaceChildren(...cards);
}
if(typeof document!=="undefined"){
  renderMedia("featured",siteContent.featured,true);
  renderMedia("music-list",siteContent.music);
  renderNotices(siteContent.notices);
}